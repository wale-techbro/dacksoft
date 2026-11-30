import { describe, expect, it } from "vitest";
import * as XLSX from "xlsx";
import { parseBusinessWorkbook } from "./import";

describe("business workbook importer", () => {
  it("normalizes CSV customers and orders with supported headers", () => {
    const csv = [
      "record_type,id,name,email,phone",
      "customer,C-1,Sample Customer,sample@example.test,+234 800 000 0000",
      "",
    ].join("\n");
    const result = parseBusinessWorkbook(new TextEncoder().encode(csv), "sample.csv");
    expect(result.customers).toEqual([{ external_id: "C-1", full_name: "Sample Customer", email: "sample@example.test", phone: "+234 800 000 0000" }]);
  });

  it("parses multiple Excel sheets and normalizes amounts to minor currency units", () => {
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, XLSX.utils.json_to_sheet([{ customer_id: "C-1", name: "Sample Customer", email: "sample@example.test" }]), "Customers");
    XLSX.utils.book_append_sheet(workbook, XLSX.utils.json_to_sheet([{ order_id: "O-1", customer_id: "C-1", status: "Processing", order_date: "2026-01-02", total: "149.50" }]), "Orders");
    XLSX.utils.book_append_sheet(workbook, XLSX.utils.json_to_sheet([{ sku: "P-1", name: "Sample Product", price: 12 }]), "Products");
    const bytes = XLSX.write(workbook, { type: "array", bookType: "xlsx" });
    const result = parseBusinessWorkbook(new Uint8Array(bytes), "sample.xlsx");
    expect(result.customers).toHaveLength(1);
    expect(result.orders[0]).toMatchObject({ external_id: "O-1", customer_external_id: "c-1", total_minor: 14950, currency: "NGN" });
    expect(result.products[0]).toMatchObject({ external_id: "P-1", price_minor: 1200 });
  });

  it("rejects unsupported row types, invalid contacts and missing amounts", () => {
    expect(() => parseBusinessWorkbook(new TextEncoder().encode("kind,id,name\nwidget,1,Thing"), "bad.csv")).toThrow("unsupported");
    expect(() => parseBusinessWorkbook(new TextEncoder().encode("type,id,name,email\ncustomer,1,Person,not-an-email"), "bad.csv")).toThrow("valid ID, name and email");
    expect(() => parseBusinessWorkbook(new TextEncoder().encode("type,id,name,price\nproduct,1,Thing,"), "bad.csv")).toThrow("missing a required amount");
  });
});
