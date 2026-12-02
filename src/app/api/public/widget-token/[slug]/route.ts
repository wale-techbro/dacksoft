import { NextResponse } from "next/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { canonicalWebsiteOrigin, resolvePublicBusiness, signWidgetToken } from "@/lib/support/public";

export const runtime = "nodejs";

export async function OPTIONS(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  try {
    const origin = canonicalWebsiteOrigin(request.headers.get("origin"));
    const admin = createSupabaseAdminClient();
    const business = await resolvePublicBusiness(admin, slug);
    if (!origin || !business || origin !== canonicalWebsiteOrigin(business.website_url)) return new Response(null, { status: 403 });
    return new Response(null, { status: 204, headers: { "Access-Control-Allow-Origin": origin, "Access-Control-Allow-Methods": "POST, OPTIONS", "Access-Control-Allow-Headers": "Content-Type", "Access-Control-Max-Age": "600", Vary: "Origin" } });
  } catch { return new Response(null, { status: 503 }); }
}

export async function POST(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const origin = canonicalWebsiteOrigin(request.headers.get("origin"));
  try {
    const admin = createSupabaseAdminClient();
    const business = await resolvePublicBusiness(admin, slug);
    if (!origin || !business || origin !== canonicalWebsiteOrigin(business.website_url)) return NextResponse.json({ error: "This website is not enabled for the support widget." }, { status: 403 });
    const token = signWidgetToken(slug, origin);
    return NextResponse.json({ token }, { headers: { "Access-Control-Allow-Origin": origin, "Access-Control-Allow-Methods": "POST, OPTIONS", Vary: "Origin", "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "The support widget is temporarily unavailable." }, { status: 503 });
  }
}
