import { NextResponse } from "next/server";
import { z } from "zod";
import { runPublicSupportChat } from "@/lib/ai/public-chat";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { checkPublicRateLimit, hashPublicSessionToken, newPublicSessionToken, resolvePublicBusiness, verifyWidgetToken } from "@/lib/support/public";
import { canonicalWebsiteOrigin } from "@/lib/support/public";

export const runtime = "nodejs";
const schema = z.object({ message: z.string().trim().min(1).max(4000), conversationId: z.string().uuid().optional(), sessionToken: z.string().min(32).max(100).optional(), widgetToken: z.string().max(2048).optional() }).strict();
const day = 30 * 24 * 60 * 60 * 1000;

async function resolveSession(admin: ReturnType<typeof createSupabaseAdminClient>, tenantId: string, conversationId: string, sessionToken: string) {
  const hash = hashPublicSessionToken(sessionToken);
  const { data, error } = await admin.from("conversations").select("id").eq("tenant_id", tenantId).eq("id", conversationId).eq("public_session_hash", hash).gt("public_session_expires_at", new Date().toISOString()).maybeSingle();
  return !error && data ? hash : null;
}

export async function GET(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const url = new URL(request.url);
  const conversationId = url.searchParams.get("conversationId");
  const sessionToken = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? "";
  if (!conversationId || sessionToken.length < 32) return NextResponse.json({ error: "This support session could not be found." }, { status: 400 });
  try {
    const admin = createSupabaseAdminClient();
    const business = await resolvePublicBusiness(admin, slug);
    if (!business || !await resolveSession(admin, business.id, conversationId, sessionToken)) return NextResponse.json({ error: "This support session could not be found." }, { status: 404 });
    const { data, error } = await admin.from("messages").select("id,role,content,created_at").eq("tenant_id", business.id).eq("conversation_id", conversationId).in("role", ["customer", "assistant"]).order("created_at", { ascending: true }).limit(100);
    if (error) return NextResponse.json({ error: "Conversation history is temporarily unavailable." }, { status: 503 });
    return NextResponse.json({ messages: data ?? [] }, { headers: { "Cache-Control": "no-store" } });
  } catch { return NextResponse.json({ error: "Customer support is temporarily unavailable." }, { status: 503 }); }
}

export async function POST(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  let body: unknown;
  const declaredLength = Number(request.headers.get("content-length") ?? 0);
  if (Number.isFinite(declaredLength) && declaredLength > 12_000) return NextResponse.json({ error: "Request body is too large." }, { status: 413 });
  try {
    const rawBody = await request.text();
    if (Buffer.byteLength(rawBody, "utf8") > 12_000) return NextResponse.json({ error: "Request body is too large." }, { status: 413 });
    body = JSON.parse(rawBody);
  } catch { return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 }); }
  const parsed = schema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Enter a message of up to 4,000 characters." }, { status: 400 });
  try {
    const admin = createSupabaseAdminClient();
    const business = await resolvePublicBusiness(admin, slug);
    if (!business) return NextResponse.json({ error: "This support page is unavailable." }, { status: 404 });
    if (!process.env.BRIDGE_API_KEY) return NextResponse.json({ error: "Business support is temporarily unavailable." }, { status: 503 });
    if (parsed.data.widgetToken) {
      const widget = verifyWidgetToken(parsed.data.widgetToken, slug);
      if (!widget || widget.origin !== canonicalWebsiteOrigin(business.website_url)) return NextResponse.json({ error: "This support widget is no longer authorized." }, { status: 403 });
    }
    let conversationId = parsed.data.conversationId;
    const sessionToken = conversationId ? parsed.data.sessionToken ?? "" : newPublicSessionToken();
    if (!sessionToken) return NextResponse.json({ error: "This support session could not be found." }, { status: 400 });
    const rateKey = conversationId ? sessionToken : request.headers.get("x-real-ip") ?? "unknown-client";
    if (!await checkPublicRateLimit(admin, business.id, rateKey)) return NextResponse.json({ error: "Please wait a moment before sending another message." }, { status: 429 });
    if (conversationId) {
      if (!await resolveSession(admin, business.id, conversationId, sessionToken)) return NextResponse.json({ error: "This support session could not be found." }, { status: 404 });
    } else {
      const { data, error } = await admin.from("conversations").insert({ tenant_id: business.id, status: "ai_handling", public_session_hash: hashPublicSessionToken(sessionToken), public_session_expires_at: new Date(Date.now() + day).toISOString() }).select("id").single();
      if (error || !data) return NextResponse.json({ error: "Could not start a support conversation." }, { status: 503 });
      conversationId = data.id;
    }
    if (!conversationId) return NextResponse.json({ error: "Could not start a support conversation." }, { status: 503 });
    const outcome = await runPublicSupportChat({ tenantId: business.id, conversationId, message: parsed.data.message, supabase: admin });
    if ("error" in outcome) return NextResponse.json({ error: outcome.error, conversationId, ...(parsed.data.sessionToken ? {} : { sessionToken }) }, { status: outcome.status || 502 });
    return NextResponse.json({ answer: outcome.answer, conversationId, ...(parsed.data.sessionToken ? {} : { sessionToken }) }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "Customer support is temporarily unavailable." }, { status: 503 });
  }
}
