// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import PublicSupportChat from "./PublicSupportChat";

describe("PublicSupportChat", () => {
  const fetchMock = vi.fn();
  beforeEach(() => {
    window.sessionStorage.clear();
    vi.stubGlobal("fetch", fetchMock);
    let messageNumber = 0;
    vi.stubGlobal("crypto", { ...crypto, randomUUID: () => `message-${++messageNumber}` });
    HTMLElement.prototype.scrollIntoView = vi.fn();
  });
  afterEach(() => { cleanup(); vi.unstubAllGlobals(); fetchMock.mockReset(); });

  it("sends to the business-scoped public endpoint and keeps a session token", async () => {
    fetchMock.mockResolvedValueOnce(new Response(JSON.stringify({ answer: "Our return window is 30 days.", conversationId: "7e260ec4-d7ef-47a7-8d53-a53725f92bc4", sessionToken: "a".repeat(43) }), { status: 200 }));
    render(<PublicSupportChat slug="support-store-123" businessName="Example Store" widgetToken="signed-widget-token" />);
    fireEvent.change(screen.getByLabelText("Your message"), { target: { value: "What is your return window?" } });
    fireEvent.click(screen.getByRole("button", { name: "Send message" }));
    expect(await screen.findByText("Our return window is 30 days.")).toBeTruthy();
    expect(fetchMock).toHaveBeenCalledWith("/api/public/support/support-store-123/chat", expect.objectContaining({ method: "POST" }));
    const request = fetchMock.mock.calls[0][1] as RequestInit;
    expect(JSON.parse(String(request.body))).toMatchObject({ message: "What is your return window?", widgetToken: "signed-widget-token" });
    expect(window.sessionStorage.getItem("dacksoft-public-support:support-store-123:token")).toBe("a".repeat(43));
  });

  it("restores history only for its saved business session", async () => {
    window.sessionStorage.setItem("dacksoft-public-support:support-store-123:token", "b".repeat(43));
    window.sessionStorage.setItem("dacksoft-public-support:support-store-123:conversation", "7e260ec4-d7ef-47a7-8d53-a53725f92bc4");
    fetchMock.mockResolvedValueOnce(new Response(JSON.stringify({ messages: [{ id: "m1", role: "assistant", content: "Hello from Example Store." }] }), { status: 200 }));
    render(<PublicSupportChat slug="support-store-123" businessName="Example Store" />);
    expect(await screen.findByText("Hello from Example Store.")).toBeTruthy();
    expect(fetchMock.mock.calls[0][0]).toContain("conversationId=7e260ec4-d7ef-47a7-8d53-a53725f92bc4");
  });
});
