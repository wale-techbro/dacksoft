"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import { ArrowUp, LoaderCircle, MessageCircle, ShieldCheck } from "lucide-react";

type ChatMessage = { id: string; role: "customer" | "assistant"; content: string };
export default function PublicSupportChat({ slug, businessName, widgetToken }: { slug: string; businessName: string; widgetToken?: string }) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [conversationId, setConversationId] = useState(() => typeof window === "undefined" ? "" : window.sessionStorage.getItem(`dacksoft-public-support:${slug}:conversation`) ?? "");
  const sessionTokenRef = useRef("");
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const prefix = `dacksoft-public-support:${slug}:`;
    const savedSession = window.sessionStorage.getItem(`${prefix}token`) ?? "";
    const savedConversation = window.sessionStorage.getItem(`${prefix}conversation`) ?? "";
    sessionTokenRef.current = savedSession;
    if (!savedSession || !savedConversation) return;
    void fetch(`/api/public/support/${encodeURIComponent(slug)}/chat?conversationId=${encodeURIComponent(savedConversation)}`, { headers: { Authorization: `Bearer ${savedSession}` } }).then(async (response) => {
      const body = await response.json();
      if (response.ok && Array.isArray(body.messages)) setMessages(body.messages.filter((item: ChatMessage) => item.role === "customer" || item.role === "assistant"));
      else if (response.status === 404) { window.sessionStorage.removeItem(`${prefix}token`); window.sessionStorage.removeItem(`${prefix}conversation`); sessionTokenRef.current = ""; setConversationId(""); }
    }).catch(() => {});
  }, [slug]);

  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" }); }, [messages, busy]);

  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const content = input.trim();
    if (!content || busy) return;
    setBusy(true); setError(""); setInput("");
    const customerMessage: ChatMessage = { id: crypto.randomUUID(), role: "customer", content };
    setMessages((items) => [...items, customerMessage]);
    try {
      const response = await fetch(`/api/public/support/${encodeURIComponent(slug)}/chat`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: content, ...(conversationId ? { conversationId } : {}), ...(sessionTokenRef.current ? { sessionToken: sessionTokenRef.current } : {}), ...(widgetToken ? { widgetToken } : {}) }),
      });
      const body = await response.json();
      if (body.conversationId && body.sessionToken) { setConversationId(body.conversationId); sessionTokenRef.current = body.sessionToken; window.sessionStorage.setItem(`dacksoft-public-support:${slug}:conversation`, body.conversationId); window.sessionStorage.setItem(`dacksoft-public-support:${slug}:token`, body.sessionToken); }
      if (!response.ok) throw new Error(body.error ?? "Your message could not be sent. Please try again.");
      if (body.conversationId) { setConversationId(body.conversationId); window.sessionStorage.setItem(`dacksoft-public-support:${slug}:conversation`, body.conversationId); }
      if (body.sessionToken) { sessionTokenRef.current = body.sessionToken; window.sessionStorage.setItem(`dacksoft-public-support:${slug}:token`, body.sessionToken); }
      setMessages((items) => [...items, { id: crypto.randomUUID(), role: "assistant", content: body.answer ?? "I couldn't form an answer. Please try again." }]);
    } catch (cause) {
      setMessages((items) => items.filter((item) => item.id !== customerMessage.id));
      setInput(content);
      setError(cause instanceof Error ? cause.message : "Your message could not be sent. Please try again.");
    } finally { setBusy(false); }
  }

  return <main className={`public-support-shell${widgetToken ? " embedded" : ""}`}>
    <section className="public-support-card" aria-label={`${businessName} customer support`}>
      <header className="public-support-header"><div className="public-support-logo"><MessageCircle size={20} /></div><div><strong>{businessName}</strong><span>Customer support</span></div><span className="public-support-presence" aria-label="Support assistant available" /></header>
      <div className="public-support-welcome"><span className="public-support-shield"><ShieldCheck size={16} /></span><div><h1>How can we help?</h1><p>Ask a question or tell us what you need help with.</p></div></div>
      <div className="public-support-messages" aria-live="polite">
        {!messages.length && <div className="public-support-empty"><MessageCircle size={21} /><p>Start a conversation with {businessName} support.</p></div>}
        {messages.map((message) => <article className={`public-support-message ${message.role}`} key={message.id}><span>{message.content}</span></article>)}
        {busy && <div className="public-support-thinking"><LoaderCircle size={15} className="support-spin" />Preparing a reply…</div>}
        <div ref={bottomRef} />
      </div>
      {error && <p className="public-support-error" role="alert">{error}</p>}
      <form className="public-support-compose" onSubmit={send}><label className="sr-only" htmlFor="public-support-message">Your message</label><textarea id="public-support-message" value={input} maxLength={4000} rows={1} placeholder="Write your message…" onChange={(event) => setInput(event.currentTarget.value)} onKeyDown={(event) => { if (event.key === "Enter" && !event.shiftKey) { event.preventDefault(); event.currentTarget.form?.requestSubmit(); } }} disabled={busy} /><button type="submit" aria-label="Send message" disabled={busy || !input.trim()}><ArrowUp size={18} /></button></form>
      <footer className="public-support-footer">Powered by Dacksoft AI · Never share passwords or payment card details</footer>
    </section>
  </main>;
}
