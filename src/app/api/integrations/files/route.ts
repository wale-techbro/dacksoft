import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { requireTenantMembership } from "@/lib/supabase/server";
import { parseBusinessWorkbook } from "@/lib/integrations/import";

export const runtime = "nodejs";
export const maxDuration = 120;
const MAX_BYTES = 12 * 1024 * 1024;
const MAX_REQUEST_BYTES = MAX_BYTES + 64_000;
const uuid = z.string().uuid();
const uniqueById = <T extends { external_id: string }>(rows: T[]) => [...new Map(rows.map((row) => [row.external_id, row])).values()];

async function boundedRequest(request: Request) {
  if (!request.body) throw new Error("Upload body is empty.");
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > MAX_REQUEST_BYTES) {
      await reader.cancel();
      throw new Error("Spreadsheet must be 12 MB or smaller.");
    }
    chunks.push(value);
  }
  const body = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) { body.set(chunk, offset); offset += chunk.byteLength; }
  return new Request(request.url, { method: request.method, headers: request.headers, body });
}

export async function GET(request: Request) {
  const tenantId = new URL(request.url).searchParams.get("tenantId");
  if (!tenantId || !uuid.safeParse(tenantId).success) return NextResponse.json({ error: "A valid tenantId is required." }, { status: 400 });
  const access = await requireTenantMembership(tenantId);
  if ("error" in access) return NextResponse.json({ error: "Workspace access is required." }, { status: access.error === "unauthenticated" ? 401 : 403 });
  const { data, error } = await access.supabase.from("integrations").select("id, connector_id, display_name, status, last_tested_at, last_synced_at, last_attempt_at, last_error, record_counts").eq("tenant_id", tenantId).eq("kind", "external").order("last_attempt_at", { ascending: false });
  if (error) return NextResponse.json({ error: "Could not load import status." }, { status: 500 });
  return NextResponse.json({ integrations: data });
}

export async function POST(request: Request) {
  const length = Number(request.headers.get("content-length") ?? 0);
  if (length > MAX_BYTES + 64_000) return NextResponse.json({ error: "Spreadsheet must be 12 MB or smaller." }, { status: 413 });
  let form: FormData;
  try { form = await (await boundedRequest(request)).formData(); } catch (cause) {
    const tooLarge = cause instanceof Error && cause.message.includes("12 MB");
    return NextResponse.json({ error: tooLarge ? cause.message : "Upload must be a valid multipart form." }, { status: tooLarge ? 413 : 400 });
  }
  const tenantId = form.get("tenantId"); const file = form.get("file");
  if (typeof tenantId !== "string" || !uuid.safeParse(tenantId).success || !(file instanceof File)) return NextResponse.json({ error: "A workspace and CSV/XLSX/XLS file are required." }, { status: 400 });
  if (!file.size || file.size > MAX_BYTES) return NextResponse.json({ error: "Spreadsheet must be between 1 byte and 12 MB." }, { status: 413 });
  const ext = file.name.toLowerCase().split(".").pop();
  if (!ext || !["csv", "xlsx", "xls"].includes(ext)) return NextResponse.json({ error: "Upload a CSV, XLSX or XLS file." }, { status: 415 });
  const access = await requireTenantMembership(tenantId);
  if ("error" in access) return NextResponse.json({ error: "Workspace access is required." }, { status: access.error === "unauthenticated" ? 401 : 403 });
  if (!["owner", "admin", "agent"].includes(access.membership.role)) return NextResponse.json({ error: "Only workspace owners, admins and agents can import business data." }, { status: 403 });

  const connectorId = `file-${createHash("sha256").update(file.name.normalize("NFKC").toLowerCase()).digest("hex").slice(0, 24)}`;
  const displayName = file.name.normalize("NFKC").replace(/[\u0000-\u001f/\\]+/g, "_").slice(0, 120);
  const startedAt = new Date().toISOString();
  const integration = await access.supabase.from("integrations").upsert({ tenant_id: tenantId, connector_id: connectorId, kind: "external", display_name: displayName, status: "syncing", capabilities: ["customers.read", "orders.read", "products.read"], last_attempt_at: startedAt, last_error: null }, { onConflict: "tenant_id,connector_id" }).select("id").single();
  if (integration.error || !integration.data) return NextResponse.json({ error: "Could not start the import." }, { status: 500 });
  try {
    const imported = parseBusinessWorkbook(new Uint8Array(await file.arrayBuffer()), file.name);
    const importedAt = new Date().toISOString();
    const customers = uniqueById(imported.customers).map((row) => ({ ...row, tenant_id: tenantId, source_integration_id: integration.data.id, source_synced_at: importedAt }));
    const products = uniqueById(imported.products).map((row) => ({ ...row, tenant_id: tenantId, source_integration_id: integration.data.id, source_synced_at: importedAt }));
    const orders = uniqueById(imported.orders);
    for (const [table, rows] of [["customers", customers], ["products", products], ["orders", orders]] as const) {
      const externalIds = rows.map((row) => row.external_id);
      if (!externalIds.length) continue;
      const { data: existing, error } = await access.supabase.from(table).select("external_id,source_integration_id").eq("tenant_id", tenantId).in("external_id", externalIds);
      if (error) throw new Error(`Could not check existing ${table} records before import.`);
      if ((existing ?? []).some((record) => record.source_integration_id !== integration.data.id)) throw new Error(`Import stopped because one or more ${table} IDs already belong to another or untracked data source.`);
    }
    for (const table of ["customers", "products", "orders"] as const) {
      const { error } = await access.supabase.from(table).update({ source_synced_at: null }).eq("tenant_id", tenantId).eq("source_integration_id", integration.data.id);
      if (error) throw new Error(`Could not mark prior ${table} rows stale before replacing this file snapshot.`);
    }
    const { error: customerError } = customers.length ? await access.supabase.from("customers").upsert(customers, { onConflict: "tenant_id,external_id" }) : { error: null };
    if (customerError) throw new Error("Customer rows could not be imported.");
    const { error: productError } = products.length ? await access.supabase.from("products").upsert(products, { onConflict: "tenant_id,external_id" }) : { error: null };
    if (productError) throw new Error("Product rows could not be imported.");
    const customerRows: Array<{ id: string; external_id: string; email: string; phone: string | null }> = [];
    for (let offset = 0; offset <= 20_000; offset += 1_000) {
      const { data, error } = await access.supabase.from("customers").select("id,external_id,email,phone").eq("tenant_id", tenantId).order("id").range(offset, offset + 999);
      if (error) throw new Error("Could not match order rows to this workspace's customers.");
      customerRows.push(...(data ?? []));
      if ((data ?? []).length < 1_000) break;
      if (offset >= 20_000) throw new Error("This workspace has too many customer rows to match safely in one import. Include fewer records or split the source file.");
    }
    const orderRows = orders.map((row) => {
      const match = (customerRows ?? []).find((customer) => (row.customer_external_id && customer.external_id.toLowerCase() === row.customer_external_id.toLowerCase()) || (row.customer_email && customer.email.toLowerCase() === row.customer_email) || (row.customer_phone && customer.phone?.replace(/\D/g, "") === row.customer_phone.replace(/\D/g, "")));
      return { tenant_id: tenantId, source_integration_id: integration.data.id, source_synced_at: importedAt, external_id: row.external_id, customer_id: match?.id ?? null, status: row.status, payment_status: row.payment_status, fulfilment_status: row.fulfilment_status, carrier: row.carrier, tracking_number: row.tracking_number, estimated_delivery: row.estimated_delivery, delivered_at: row.delivered_at, placed_at: row.placed_at, total_minor: row.total_minor, currency: row.currency };
    });
    if (orderRows.some((row) => !row.customer_id)) throw new Error("One or more orders could not be matched to a customer in this workspace. Include customer email, phone or external ID and import those customer records first.");
    const { error: orderError } = orderRows.length ? await access.supabase.from("orders").upsert(orderRows, { onConflict: "tenant_id,external_id" }) : { error: null };
    if (orderError) throw new Error("Order rows could not be imported.");
    const counts = { customers: customers.length, products: products.length, orders: orderRows.length };
    const { error: finishError } = await access.supabase.from("integrations").update({ status: "connected", record_counts: counts, last_tested_at: new Date().toISOString(), last_synced_at: new Date().toISOString(), last_error: null }).eq("tenant_id", tenantId).eq("id", integration.data.id);
    if (finishError) throw new Error("Imported data but could not update import status.");
    return NextResponse.json({ integrationId: integration.data.id, status: "connected", counts }, { status: 200 });
  } catch (cause) {
    const errorMessage = cause instanceof Error ? cause.message : "File import failed.";
    const { error: statusError } = await access.supabase.from("integrations").update({ status: "error", last_error: errorMessage }).eq("tenant_id", tenantId).eq("id", integration.data.id);
    if (statusError) return NextResponse.json({ error: `${errorMessage} The integration status could not be updated; refresh it before retrying.` }, { status: 500 });
    return NextResponse.json({ error: errorMessage, integrationId: integration.data.id }, { status: 422 });
  }
}
