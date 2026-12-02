import { NextResponse } from "next/server";
import nodemailer from "nodemailer";
import { z } from "zod";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const recipient = "hello.davidolawale@gmail.com";
const schema = z.object({
  name: z.string().trim().min(1).max(120),
  email: z.email().max(254),
  company: z.string().trim().min(1).max(160),
  message: z.string().trim().max(2000).optional().default(""),
  website: z.string().max(300).optional().default(""),
}).strict();
const recentRequests = new Map<string, { count: number; expiresAt: number }>();
const WINDOW_MS = 10 * 60 * 1000;
const MAX_REQUESTS_PER_WINDOW = 3;

function sameOrigin(request: Request) {
  const origin = request.headers.get("origin");
  if (!origin) return false;
  try { return new URL(origin).origin === new URL(request.url).origin; } catch { return false; }
}

function isRateLimited(request: Request) {
  const now = Date.now();
  for (const [key, entry] of recentRequests) if (entry.expiresAt <= now) recentRequests.delete(key);
  const ip = request.headers.get("x-real-ip") ?? request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown-client";
  const current = recentRequests.get(ip);
  if (current && current.count >= MAX_REQUESTS_PER_WINDOW) return true;
  recentRequests.set(ip, { count: current ? current.count + 1 : 1, expiresAt: current?.expiresAt ?? now + WINDOW_MS });
  return false;
}

async function readLimitedBody(request: Request, maxBytes: number) {
  const reader = request.body?.getReader();
  if (!reader) return "";
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxBytes) { await reader.cancel(); throw new Error("Request body too large."); }
      chunks.push(value);
    }
  } finally { reader.releaseLock(); }
  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
  return new TextDecoder().decode(bytes);
}

export async function POST(request: Request) {
  if (!sameOrigin(request)) return NextResponse.json({ error: "This request could not be verified. Please try again from the Dacksoft website." }, { status: 403 });
  if (isRateLimited(request)) return NextResponse.json({ error: "Please wait a little while before sending another request." }, { status: 429 });
  const declaredLength = Number(request.headers.get("content-length") ?? 0);
  if (Number.isFinite(declaredLength) && declaredLength > 10_000) return NextResponse.json({ error: "The request is too large." }, { status: 413 });
  let body: unknown;
  try {
    const raw = await readLimitedBody(request, 10_000);
    body = JSON.parse(raw);
  } catch (error) { return NextResponse.json({ error: error instanceof Error && error.message === "Request body too large." ? "The request is too large." : "Please check the form and try again." }, { status: error instanceof Error && error.message === "Request body too large." ? 413 : 400 }); }
  const parsed = schema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Please provide your name, work email, and company." }, { status: 400 });
  if (parsed.data.website) return NextResponse.json({ error: "This request could not be verified. Please try again." }, { status: 400 });

  const host = process.env.SMTP_HOST;
  const port = Number(process.env.SMTP_PORT);
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;
  const from = process.env.DEMO_REQUEST_FROM_EMAIL;
  if (host !== "smtp.gmail.com" || port !== 587 || !user || !pass || !from || /[\r\n]/.test(from) || !/^.+@.+\..+$/.test(from)) {
    return NextResponse.json({ error: "Demo requests are not available yet. Please email hello.davidolawale@gmail.com directly." }, { status: 503 });
  }

  const { name, email, company, message } = parsed.data;
  try {
    const transporter = nodemailer.createTransport({
      host,
      port,
      secure: false,
      requireTLS: true,
      auth: { user, pass },
      connectionTimeout: 12_000,
      greetingTimeout: 12_000,
      socketTimeout: 12_000,
    });
    await transporter.sendMail({
      from,
      to: recipient,
      replyTo: email,
      subject: "New Dacksoft demo request",
      text: [`Name: ${name}`, `Work email: ${email}`, `Company: ${company}`, message ? `Message:\n${message}` : ""].filter(Boolean).join("\n"),
    });
    return NextResponse.json({ sent: true }, { status: 200, headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "We could not send your request right now. Please email hello.davidolawale@gmail.com directly." }, { status: 502 });
  }
}
