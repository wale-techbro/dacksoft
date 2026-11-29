import { NextResponse, type NextRequest } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

function getSafeNextPath(value: string | null) {
  if (value && value.startsWith("/") && !value.startsWith("//")) return value;
  return "/onboarding";
}

function confirmationError(request: NextRequest, next: string | null) {
  if (next === "/reset-password") {
    const reset = new URL("/reset-password", request.url);
    reset.searchParams.set("authError", "recovery");
    return NextResponse.redirect(reset);
  }
  const login = new URL("/login", request.url);
  login.searchParams.set("authError", "confirmation");
  return NextResponse.redirect(login);
}

export async function GET(request: NextRequest) {
  const requestUrl = new URL(request.url);
  const code = requestUrl.searchParams.get("code");
  const next = requestUrl.searchParams.get("next");
  if (!code) return confirmationError(request, next);

  try {
    const supabase = await createSupabaseServerClient();
    const flowId = requestUrl.searchParams.get("sb_flow_id");
    const { error } = await supabase.auth.exchangeCodeForSession(code, flowId ? { flowId } : undefined);
    if (error) return confirmationError(request, next);

    return NextResponse.redirect(new URL(getSafeNextPath(requestUrl.searchParams.get("next")), requestUrl.origin));
  } catch {
    return confirmationError(request, next);
  }
}
