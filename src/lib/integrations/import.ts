import * as XLSX from "xlsx";
import { z } from "zod";

export type ImportedCustomer = { external_id: string; full_name: string; email: string; phone: string | null };
export type ImportedProduct = { external_id: string; name: string; description: string | null; price_minor: number; currency: string };
export type ImportedOrder = { external_id: string; customer_external_id: string | null; customer_email: string | null; customer_phone: string | null; status: string; payment_status: string; fulfilment_status: string; carrier: string | null; tracking_number: string | null; estimated_delivery: string | null; delivered_at: string | null; placed_at: string; total_minor: number; currency: string };
export type ImportedBusinessData = { customers: ImportedCustomer[]; products: ImportedProduct[]; orders: ImportedOrder[] };

const MAX_RECORDS = 10_000;
const rowLimit = z.array(z.record(z.string(), z.unknown())).max(MAX_RECORDS);
const key = (value: string) => value.toLowerCase().trim().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "");
const text = (row: Record<string, unknown>, ...names: string[]) => {
  for (const name of names) {
    const value = row[key(name)];
    if (value !== undefined && value !== null && String(value).trim()) return String(value).trim();
  }
  return "";
};
const moneyMinor = (value: string) => {
  if (!value.trim()) throw new Error("A row is missing a required amount.");
  const amount = Number(value.replace(/[,$\s]/g, ""));
  if (!Number.isFinite(amount) || amount < 0 || amount > 1_000_000_000) throw new Error("A row contains an invalid amount.");
  return Math.round(amount * 100);
};
const currencyCode = (value: string) => {
  const code = (value || "NGN").toUpperCase();
  if (!/^[A-Z]{3}$/.test(code)) throw new Error("A row contains an invalid currency code.");
  return code;
};
const dateOnly = (value: string) => {
  if (!value) return null;
  const parsed = new Date(value);
  if (!Number.isFinite(parsed.getTime())) throw new Error("A row contains an invalid date.");
  return parsed.toISOString().slice(0, 10);
};

export function parseBusinessWorkbook(bytes: Uint8Array, filename: string): ImportedBusinessData {
  const ext = filename.toLowerCase().split(".").pop();
  if (ext !== "csv" && ext !== "xlsx" && ext !== "xls") throw new Error("Upload a CSV, XLSX or XLS file.");
  const workbook = XLSX.read(bytes, { type: "array", cellDates: true, dense: true });
  const result: ImportedBusinessData = { customers: [], products: [], orders: [] };
  let rowCount = 0;
  for (const sheetName of workbook.SheetNames) {
    const sheet = workbook.Sheets[sheetName];
    if (!sheet) continue;
    const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: "", raw: false });
    rowCount += rawRows.length;
    if (rowCount > MAX_RECORDS) throw new Error(`A file may contain no more than ${MAX_RECORDS} data rows.`);
    const rows = rowLimit.parse(rawRows).map((raw) => Object.fromEntries(Object.entries(raw).map(([header, value]) => [key(header), value])));
    for (const row of rows) {
      const type = text(row, "record_type", "type").toLowerCase() || sheetName.toLowerCase().replace(/s$/, "");
      if (type === "customer") {
        const external_id = text(row, "external_id", "customer_id", "customer_number", "id");
        const full_name = text(row, "full_name", "customer_name", "name");
        const email = text(row, "email", "customer_email").toLowerCase();
        if (!external_id || !full_name || !z.string().email().safeParse(email).success) throw new Error("Customer rows require a valid ID, name and email.");
        result.customers.push({ external_id, full_name, email, phone: text(row, "phone", "phone_number", "customer_phone") || null });
      } else if (type === "product") {
        const external_id = text(row, "external_id", "product_id", "sku", "id");
        const name = text(row, "name", "product_name");
        if (!external_id || !name) throw new Error("Product rows require an ID/SKU and name.");
        result.products.push({ external_id, name, description: text(row, "description") || null, price_minor: moneyMinor(text(row, "price", "unit_price", "amount")), currency: currencyCode(text(row, "currency")) });
      } else if (type === "order") {
        const external_id = text(row, "external_id", "order_id", "order_number", "id");
        const status = text(row, "status", "order_status");
        const placed = text(row, "placed_at", "created_at", "order_date", "date");
        if (!external_id || !status || !placed) throw new Error("Order rows require an ID, status and order date.");
        result.orders.push({ external_id, customer_external_id: text(row, "customer_external_id", "customer_id").toLowerCase() || null, customer_email: text(row, "customer_email", "email").toLowerCase() || null, customer_phone: text(row, "customer_phone", "phone", "phone_number") || null, status, payment_status: text(row, "payment_status", "financial_status") || "unknown", fulfilment_status: text(row, "fulfilment_status", "fulfillment_status", "shipping_status") || "unknown", carrier: text(row, "carrier") || null, tracking_number: text(row, "tracking_number", "tracking") || null, estimated_delivery: dateOnly(text(row, "estimated_delivery")), delivered_at: dateOnly(text(row, "delivered_at")), placed_at: new Date(placed).toISOString(), total_minor: moneyMinor(text(row, "total", "total_amount", "amount")), currency: currencyCode(text(row, "currency")) });
      } else throw new Error(`Sheet or row type “${type || sheetName}” is unsupported. Use customers, orders or products.`);
    }
  }
  if (!rowCount) throw new Error("The workbook contains no data rows.");
  return result;
}
