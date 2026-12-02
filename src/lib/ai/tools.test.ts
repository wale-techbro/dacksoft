import { afterEach, describe, expect, it, vi } from "vitest";
import { executeBusinessTool, matchesOrderContact } from "./tools";

describe("NexaStore demo order tool", () => {
  afterEach(() => vi.useRealTimers());
  it("returns the seeded milestone order from the synthetic dataset", async () => {
    const result = await executeBusinessTool("get_order_status", JSON.stringify({ order_id: "ORD-1004", email: "zainab.okafor@example.test" }));
    expect(result).toMatchObject({ found: true, id: "ORD-1004", status: "In transit", trackingNumber: "NX730004812" });
  });
  it("validates tool arguments before lookup", async () => {
    await expect(executeBusinessTool("get_order_status", JSON.stringify({ order_id: "ORD-1004", email: "not-an-email" }))).rejects.toThrow();
  });
  it("does not execute unregistered tools", async () => {
    await expect(executeBusinessTool("run_sql", "{}" )).rejects.toThrow("not registered");
  });
  it("returns a predictable missing-order result", async () => {
    const result = await executeBusinessTool("get_order_status", JSON.stringify({ order_id: "ORD-999999", email: "valid@example.test" }));
    expect(result).toMatchObject({ found: false });
  });
  it("requires an order ID and an associated email or phone before lookup", async () => {
    await expect(executeBusinessTool("get_order_status", JSON.stringify({ order_id: "ORD-1004" }))).rejects.toThrow();
    const wrong = await executeBusinessTool("get_order_status", JSON.stringify({ order_id: "ORD-1004", email: "wrong@example.test" }));
    expect(wrong).toMatchObject({ found: false, verified: false });
    const verified = await executeBusinessTool("get_order_status", JSON.stringify({ order_id: "ORD-1004", phone: "2348010015838" }));
    expect(verified).toMatchObject({ found: true, verified: true });
  });
  it("compares contact details exactly while accepting phone formatting differences", () => {
    const customer = { email: "sample@example.test", phone: "+234 801-234-5678" };
    expect(matchesOrderContact(customer, { email: "SAMPLE@example.test" })).toBe(true);
    expect(matchesOrderContact(customer, { phone: "2348012345678" })).toBe(true);
    expect(matchesOrderContact(customer, { email: "sample+wrong@example.test" })).toBe(false);
    expect(matchesOrderContact(customer, { email: "sample@example.test", phone: "2348000000000" })).toBe(false);
  });
  it("checks return eligibility with a deterministic delivered-date rule", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-11-01T12:00:00Z"));
    const eligible = await executeBusinessTool("check_return_eligibility", JSON.stringify({ order_id: "ORD-1084" }));
    const expired = await executeBusinessTool("check_return_eligibility", JSON.stringify({ order_id: "ORD-1085" }));
    expect(eligible).toMatchObject({ found: true, eligible: true });
    expect(expired).toMatchObject({ found: true, eligible: false });
  });
  it("searches only the synthetic policy collection and returns source metadata", async () => {
    const result = await executeBusinessTool("search_knowledge_base", JSON.stringify({ query: "return window" }));
    expect(result).toMatchObject({ search_mode: "synthetic keyword demo", matches: [{ title: "Returns & refunds policy", section: "Return window" }] });
  });
  it("creates and deduplicates support tickets for known customers", async () => {
    const args = JSON.stringify({ customer_id: "CUS-1001", subject: "Delivery help", description: "Customer asked for a human follow-up." });
    const first = await executeBusinessTool("create_support_ticket", args);
    const second = await executeBusinessTool("create_support_ticket", args);
    expect(first).toMatchObject({ created: true });
    expect(second).toMatchObject({ created: false, duplicate: true });
  });
});
