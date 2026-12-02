import type { SupabaseClient } from "@supabase/supabase-js";
import type { ChatCompletionMessageParam } from "openai/resources/chat/completions";
import { getBridgeClient, safeProviderError } from "@/lib/ai/bridge";
import { executeBusinessTool, toolDefinitions } from "@/lib/ai/tools";
import { productionSystemPrompt } from "@/lib/ai/prompts";

const publicTools = toolDefinitions.filter((tool) => ["search_knowledge_base", "get_order_status", "search_products"].includes(tool.function.name));

export async function runPublicSupportChat(args: { tenantId: string; conversationId: string; message: string; supabase: SupabaseClient }): Promise<{ answer: string; citations: unknown[] } | { error: string; status: number }> {
  const startedAt = Date.now();
  const trace: Array<Record<string, unknown>> = [];
  try {
    if (!process.env.BRIDGE_API_KEY) return { error: "Business support is temporarily unavailable.", status: 503 };
    const { data: history, error: historyError } = await args.supabase.from("messages").select("role,content").eq("tenant_id", args.tenantId).eq("conversation_id", args.conversationId).in("role", ["customer", "assistant"]).order("created_at", { ascending: true }).limit(40);
    if (historyError) throw new Error("Conversation history could not be loaded.");
    const { error: customerError } = await args.supabase.from("messages").insert({ tenant_id: args.tenantId, conversation_id: args.conversationId, role: "customer", content: args.message });
    if (customerError) throw new Error("Could not save the customer message.");
    const messages: ChatCompletionMessageParam[] = [
      { role: "system", content: productionSystemPrompt },
      ...(history ?? []).map((item) => ({ role: item.role === "assistant" ? "assistant" as const : "user" as const, content: item.content })),
      { role: "user", content: args.message },
    ];
    const citations = new Map<string, { sourceId: string; documentId: string; title: string; pageNumber: number | null; section: string | null }>();
    let answer = "";
    const usage = { promptTokens: 0, completionTokens: 0, totalTokens: 0 };
    let hasUsage = false;
    for (let round = 0; round <= 3; round += 1) {
      const response = await getBridgeClient().chat.completions.create({ model: process.env.BRIDGE_MODEL || "auto", messages, tools: publicTools, tool_choice: round === 3 ? "none" : "auto" });
      const assistant = response.choices[0]?.message;
      if (!assistant) throw new Error("Bridge returned no completion choices.");
      if (response.usage) { hasUsage = true; usage.promptTokens += response.usage.prompt_tokens; usage.completionTokens += response.usage.completion_tokens; usage.totalTokens += response.usage.total_tokens; }
      const calls = assistant.tool_calls?.filter((call) => call.type === "function") ?? [];
      if (calls.length > 6) throw new Error("Bridge requested too many tools in one turn.");
      trace.push({ type: "model_response", round: round + 1, toolCalls: calls.map((call) => call.function.name) });
      if (!calls.length) {
        answer = assistant.content ?? "I couldn't form an answer. Please contact the business through its website.";
        if (citations.size) answer += `\n\nSources: ${[...citations.values()].map((source) => source.title).join("; ")}`;
        break;
      }
      messages.push(assistant);
      for (const call of calls) {
        try {
          if (!publicTools.some((tool) => tool.function.name === call.function.name)) throw new Error("Tool unavailable");
          const result = await executeBusinessTool(call.function.name, call.function.arguments, { supabase: args.supabase, tenantId: args.tenantId, environment: "production", publicAccess: true });
          if (call.function.name === "search_knowledge_base" && result && typeof result === "object" && "matches" in result && Array.isArray(result.matches)) {
            for (const entry of result.matches) if (entry && typeof entry === "object" && "source_id" in entry && "document_id" in entry && "title" in entry) {
              const source = entry as { source_id: string; document_id: string; title: string; page_number?: number | null; section?: string | null };
              citations.set(source.source_id, { sourceId: source.source_id, documentId: source.document_id, title: source.title, pageNumber: source.page_number ?? null, section: source.section ?? null });
            }
          }
          trace.push({ type: "tool_execution", name: call.function.name, status: "success" });
          messages.push({ role: "tool", tool_call_id: call.id, content: JSON.stringify(result) });
        } catch {
          trace.push({ type: "tool_execution", name: call.function.name, status: "error" });
          messages.push({ role: "tool", tool_call_id: call.id, content: JSON.stringify({ error: "Tool execution failed." }) });
        }
      }
    }
    const citationRows = [...citations.values()];
    const duration = Date.now() - startedAt;
    const [{ error: messageError }, { error: logError }, { error: conversationError }] = await Promise.all([
      args.supabase.from("messages").insert({ tenant_id: args.tenantId, conversation_id: args.conversationId, role: "assistant", content: answer, citations: citationRows }),
      args.supabase.from("ai_execution_logs").insert({ tenant_id: args.tenantId, conversation_id: args.conversationId, provider: "bridge", model: process.env.BRIDGE_MODEL || "auto", status: "succeeded", duration_ms: duration, provider_usage: hasUsage ? usage : null, trace }),
      args.supabase.from("conversations").update({ status: "open", updated_at: new Date().toISOString() }).eq("tenant_id", args.tenantId).eq("id", args.conversationId),
    ]);
    if (messageError || logError || conversationError) throw new Error("The assistant response could not be fully saved.");
    return { answer, citations: citationRows };
  } catch (error) {
    const provider = safeProviderError(error);
    const duration = Date.now() - startedAt;
    trace.push({ type: "provider_error", code: provider.code, status: provider.status });
    await Promise.all([
      args.supabase.from("ai_execution_logs").insert({ tenant_id: args.tenantId, conversation_id: args.conversationId, provider: "bridge", model: process.env.BRIDGE_MODEL || "auto", status: "failed", duration_ms: duration, trace }),
      args.supabase.from("conversations").update({ status: "open", updated_at: new Date().toISOString() }).eq("tenant_id", args.tenantId).eq("id", args.conversationId),
    ]);
    return { error: provider.message, status: provider.status };
  }
}
