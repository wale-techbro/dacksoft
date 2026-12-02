import type { Metadata } from "next";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { resolvePublicBusiness, verifyWidgetToken } from "@/lib/support/public";
import PublicSupportChat from "./PublicSupportChat";
import "./support.css";

export const dynamic = "force-dynamic";
export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  try {
    const business = await resolvePublicBusiness(createSupabaseAdminClient(), slug);
    return { title: business ? `${business.name} Support` : "Customer Support" };
  } catch { return { title: "Customer Support" }; }
}

export default async function PublicSupportPage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ widget?: string }> }) {
  const [{ slug }, query] = await Promise.all([params, searchParams]);
  let business: Awaited<ReturnType<typeof resolvePublicBusiness>> = null;
  let unavailable = false;
  try {
    business = await resolvePublicBusiness(createSupabaseAdminClient(), slug);
  } catch { unavailable = true; }
  if (unavailable) return <main className="public-support-unavailable"><section><strong>Dacksoft support</strong><h1>Support is temporarily unavailable</h1><p>Please try again shortly or contact the business through its website.</p></section></main>;
  if (!business) return <main className="public-support-unavailable"><section><strong>Dacksoft support</strong><h1>This support page isn’t available</h1><p>Check the link and try again, or contact the business through its website.</p></section></main>;
  const widgetToken = query.widget && verifyWidgetToken(query.widget, slug) ? query.widget : undefined;
  return <PublicSupportChat slug={business.slug} businessName={business.name} widgetToken={widgetToken} />;
}
