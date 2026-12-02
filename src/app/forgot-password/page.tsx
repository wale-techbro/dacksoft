"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { getAuthCallbackUrl } from "@/lib/auth/callback-url";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError(""); setMessage("");
    try {
      const supabase = createSupabaseBrowserClient();
      const { error: resetError } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: getAuthCallbackUrl(window.location.origin, "/reset-password") });
      if (resetError) throw resetError;
      setMessage("If an account exists for that email, a password reset link has been sent.");
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not send a password reset email."); }
    finally { setBusy(false); }
  }
  return <main className="auth-shell"><form className="auth-card" onSubmit={submit}><Link className="auth-brand" href="/login">Dacksoft</Link><h1>Reset your password</h1><p>Enter your account email and we’ll send a secure reset link.</p><label htmlFor="recovery-email">Email<input id="recovery-email" name="email" type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} required /></label>{message && <p role="status" className="auth-notice">{message}</p>}{error && <p role="alert" className="auth-notice">{error}</p>}<button className="primary-button" disabled={busy}>{busy ? "Sending…" : "Send reset link"}</button><Link className="auth-toggle" href="/login">Back to sign in</Link></form></main>;
}
