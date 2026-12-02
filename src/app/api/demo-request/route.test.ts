import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { createTransportMock, sendMailMock } = vi.hoisted(() => {
  const sendMailMock = vi.fn();
  const createTransportMock = vi.fn(() => ({ sendMail: sendMailMock }));
  return { createTransportMock, sendMailMock };
});

vi.mock("nodemailer", () => ({ default: { createTransport: createTransportMock } }));

describe("demo request route", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.clearAllMocks();
    sendMailMock.mockResolvedValue({ messageId: "mail-id" });
    vi.stubEnv("SMTP_HOST", "smtp.gmail.com");
    vi.stubEnv("SMTP_PORT", "587");
    vi.stubEnv("SMTP_USER", "sender@example.test");
    vi.stubEnv("SMTP_PASS", "test-app-password");
    vi.stubEnv("DEMO_REQUEST_FROM_EMAIL", "Dacksoft <hello@example.test>");
  });
  afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

  const makeRequest = (body: unknown, ip = "192.0.2.1") => new Request("https://dacksoft.test/api/demo-request", {
    method: "POST",
    headers: { origin: "https://dacksoft.test", "content-type": "application/json", "x-real-ip": ip },
    body: JSON.stringify(body),
  });
  const validBody = { name: "Taylor", email: "taylor@example.test", company: "Example Co", message: "Please show us the inbox.", website: "" };

  it("sends validated requests through the server-side mail provider", async () => {
    const { POST } = await import("./route");
    const response = await POST(makeRequest(validBody));
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ sent: true });
    expect(createTransportMock).toHaveBeenCalledWith(expect.objectContaining({
      host: "smtp.gmail.com", port: 587, secure: false, requireTLS: true,
      auth: { user: "sender@example.test", pass: "test-app-password" },
    }));
    expect(sendMailMock).toHaveBeenCalledWith(expect.objectContaining({
      from: "Dacksoft <hello@example.test>", to: "hello.davidolawale@gmail.com",
      replyTo: "taylor@example.test", subject: "New Dacksoft demo request",
      text: expect.stringContaining("Please show us the inbox."),
    }));
  });

  it("does not send when provider settings are missing", async () => {
    vi.stubEnv("SMTP_PASS", "");
    const { POST } = await import("./route");
    const response = await POST(makeRequest(validBody));
    expect(response.status).toBe(503);
    expect(createTransportMock).not.toHaveBeenCalled();
    expect(sendMailMock).not.toHaveBeenCalled();
  });

  it("returns a send error when the SMTP server rejects delivery", async () => {
    sendMailMock.mockRejectedValueOnce(new Error("SMTP delivery failed"));
    const { POST } = await import("./route");
    const response = await POST(makeRequest(validBody, "192.0.2.3"));
    expect(response.status).toBe(502);
    expect(await response.json()).toMatchObject({ error: expect.stringContaining("could not send") });
  });

  it("rejects cross-origin and honeypot requests without emailing them", async () => {
    const { POST } = await import("./route");
    const crossOrigin = new Request("https://dacksoft.test/api/demo-request", { method: "POST", headers: { origin: "https://attacker.test", "content-type": "application/json" }, body: JSON.stringify(validBody) });
    expect((await POST(crossOrigin)).status).toBe(403);
    expect((await POST(makeRequest({ ...validBody, website: "spam" }, "192.0.2.2"))).status).toBe(400);
    expect(createTransportMock).not.toHaveBeenCalled();
    expect(sendMailMock).not.toHaveBeenCalled();
  });
});
