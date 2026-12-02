import { NextResponse } from "next/server";
import { z } from "zod";
import { requireTenantMembership } from "@/lib/supabase/server";

export async function GET(request: Request) {
  const tenantId = new URL(request.url).searchParams.get("tenantId");
  if (!z.string().uuid().safeParse(tenantId).success) return NextResponse.json({ error: "A valid workspace is required." }, { status: 400 });
  const access = await requireTenantMembership(tenantId!);
  if ("error" in access) return NextResponse.json({ error: "Workspace access is required." }, { status: access.error === "unauthenticated" ? 401 : 403 });
  const { data, error } = await access.supabase.from("business_tenants").select("id,name,public_support_slug,website_url,environment").eq("id", tenantId!).maybeSingle();
  if (error || !data || data.environment !== "production") return NextResponse.json({ error: "Customer support access is unavailable for this workspace." }, { status: 404 });
  const missingConfiguration = [
    !process.env.NEXT_PUBLIC_SUPABASE_URL && "NEXT_PUBLIC_SUPABASE_URL",
    !process.env.SUPABASE_SERVICE_ROLE_KEY && "SUPABASE_SERVICE_ROLE_KEY",
    !process.env.BRIDGE_API_KEY && "BRIDGE_API_KEY",
    (!process.env.SUPPORT_WIDGET_SECRET || Buffer.byteLength(process.env.SUPPORT_WIDGET_SECRET, "utf8") < 32) && "SUPPORT_WIDGET_SECRET (at least 32 bytes)",
  ].filter((item): item is string => Boolean(item));
  const supportReady = missingConfiguration.length === 0;
  const widgetReady = supportReady && Boolean(data.website_url);
  const vercelBaseUrl = process.env.VERCEL_ENV === "preview" ? process.env.VERCEL_URL : process.env.VERCEL_PROJECT_PRODUCTION_URL;
  const appBaseUrl = process.env.NEXT_PUBLIC_APP_URL || vercelBaseUrl || (process.env.NODE_ENV === "development" ? "localhost:3000" : "dacksoft.vercel.app");
  const normalizedBaseUrl = /^https?:\/\//i.test(appBaseUrl) ? appBaseUrl.replace(/\/$/, "") : `${process.env.NODE_ENV === "development" && appBaseUrl === "localhost:3000" ? "http" : "https"}://${appBaseUrl.replace(/\/$/, "")}`;
  return NextResponse.json({ business: { name: data.name, slug: data.public_support_slug, websiteUrl: data.website_url }, appBaseUrl: normalizedBaseUrl, supportReady, widgetReady, missingConfiguration });
}
