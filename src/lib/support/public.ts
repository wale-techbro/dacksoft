import "server-only";
import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";

const WIDGET_TOKEN_TTL_SECONDS = 15 * 60;
export const newPublicSessionToken = () => randomBytes(32).toString("base64url");
export const hashPublicSessionToken = (token: string) => createHash("sha256").update(token).digest("hex");

function widgetSecret() {
  const secret = process.env.SUPPORT_WIDGET_SECRET;
  if (!secret || Buffer.byteLength(secret, "utf8") < 32) throw new Error("SUPPORT_WIDGET_SECRET must contain at least 32 bytes.");
  return secret;
}

export function canonicalWebsiteOrigin(value: string | null | undefined) {
  if (!value) return null;
  try {
    const url = new URL(value);
    if (!["http:", "https:"].includes(url.protocol) || url.username || url.password) return null;
    return url.origin;
  } catch { return null; }
}

export function signWidgetToken(slug: string, origin: string) {
  const payload = Buffer.from(JSON.stringify({ slug, origin, exp: Math.floor(Date.now() / 1000) + WIDGET_TOKEN_TTL_SECONDS })).toString("base64url");
  const signature = createHmac("sha256", widgetSecret()).update(payload).digest("base64url");
  return `${payload}.${signature}`;
}

export function verifyWidgetToken(token: string, slug: string) {
  const [payload, suppliedSignature, extra] = token.split(".");
  if (!payload || !suppliedSignature || extra) return null;
  const expected = createHmac("sha256", widgetSecret()).update(payload).digest();
  let actual: Buffer;
  try { actual = Buffer.from(suppliedSignature, "base64url"); } catch { return null; }
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) return null;
  try {
    const value = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as { slug?: string; origin?: string; exp?: number };
    if (value.slug !== slug || !value.origin || !Number.isInteger(value.exp) || (value.exp ?? 0) <= Math.floor(Date.now() / 1000)) return null;
    return { origin: value.origin };
  } catch { return null; }
}

export async function resolvePublicBusiness(admin: SupabaseClient, slug: string) {
  const { data, error } = await admin.from("business_tenants").select("id,name,public_support_slug,website_url,environment").eq("public_support_slug", slug).maybeSingle();
  if (error || !data || data.environment !== "production") return null;
  return { ...data, slug: data.public_support_slug };
}

export async function checkPublicRateLimit(admin: SupabaseClient, tenantId: string, key: string) {
  const keyHash = createHmac("sha256", widgetSecret()).update(key).digest("hex");
  const { data, error } = await admin.rpc("consume_public_support_rate_limit", { p_tenant_id: tenantId, p_key_hash: keyHash });
  if (error) throw new Error("Public support rate limiting is not configured.");
  return Boolean(data);
}

export const validWidgetOrigin = canonicalWebsiteOrigin;
