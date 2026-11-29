"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { PasswordField } from "@/components/auth/password-field";

export default function ResetPasswordPage() {
  const [valid, setValid] = useState(false);
  const [checking, setChecking] = useState(true);
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("authError") === "recovery") { queueMicrotask(() => setChecking(false)); return; }
    const supabase = createSupabaseBrowserClient();
    supabase.auth.getUser().then(({ data, error: authError }) => { setValid(Boolean(data.user && !authError)); setChecking(false); });
  }, []);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError(""); setMessage("");
    if (password.length < 10) { setError("Password must contain at least 10 characters."); return; }
    if (password !== confirmation) { setError("Passwords do not match."); return; }
    setBusy(true);
    try {
      const { error: updateError } = await createSupabaseBrowserClient().auth.updateUser({ password });
      if (updateError) throw updateError;
      setMessage("Your password has been updated. You can now sign in with your new password."); setValid(false);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Password could not be changed. The reset link may have expired."); }
    finally { setBusy(false); }
  }
  return <main className="auth-shell"><form className="auth-card" onSubmit={submit}><Link className="auth-brand" href="/login">Dacksoft</Link><h1>Choose a new password</h1>{checking ? <p>Checking your reset link…</p> : valid ? <><p>Use at least 10 characters, then confirm your new password.</p><label htmlFor="new-password">New password<PasswordField id="new-password" name="new-password" autoComplete="new-password" minLength={10} value={password} onChange={(event) => setPassword(event.target.value)} required /></label><label htmlFor="confirm-password">Confirm password<PasswordField id="confirm-password" name="confirm-password" autoComplete="new-password" minLength={10} value={confirmation} onChange={(event) => setConfirmation(event.target.value)} required /></label><button className="primary-button" disabled={busy}>{busy ? "Updating…" : "Update password"}</button></> : <p role="alert">This password reset link is invalid or expired. <Link href="/forgot-password">Request another link</Link>.</p>}{message && <p role="status" className="auth-notice">{message}</p>}{error && <p role="alert" className="auth-notice">{error}</p>}</form></main>;
}
