import { NextResponse } from "next/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { resolvePublicBusiness } from "@/lib/support/public";

export const runtime = "nodejs";

export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  try {
    const business = await resolvePublicBusiness(createSupabaseAdminClient(), slug);
    if (!business) return NextResponse.json({ error: "This support page is unavailable." }, { status: 404 });
    return NextResponse.json({ business: { name: business.name, slug: business.slug, websiteUrl: business.website_url } }, { headers: { "Cache-Control": "public, max-age=60, stale-while-revalidate=300" } });
  } catch {
    return NextResponse.json({ error: "Customer support is temporarily unavailable." }, { status: 503 });
  }
}
