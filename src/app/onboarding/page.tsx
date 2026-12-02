"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

export default function OnboardingPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [website, setWebsite] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError("");
    try {
      const supabase = createSupabaseBrowserClient();
      const normalizedWebsite = new URL(/^https?:\/\//i.test(website) ? website : `https://${website}`);
      if (!/^https?:$/.test(normalizedWebsite.protocol) || !normalizedWebsite.hostname.includes(".")) throw new Error("Enter a valid website URL.");
      const { error: createError } = await supabase.rpc("create_tenant_for_current_user_with_website", { tenant_name: name, website_url: normalizedWebsite.toString() });
      if (createError) throw createError;
      router.push("/dashboard");
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Workspace could not be created."); }
    finally { setBusy(false); }
  }
  return <main className="auth-shell"><form className="auth-card" onSubmit={submit}><strong className="auth-brand">Dacksoft</strong><h1>Set up your workspace</h1><p>Your account is ready. Add your business details to create a private workspace.</p><label>Business name<input name="organization" autoComplete="organization" value={name} onChange={(event) => setName(event.target.value)} minLength={2} maxLength={100} required /></label><label>Website URL<input name="url" type="url" autoComplete="url" placeholder="https://example.com" value={website} onChange={(event) => setWebsite(event.target.value)} required /></label>{error && <p className="auth-notice" role="alert">{error}</p>}<button className="primary-button" disabled={busy}>{busy ? "Creating…" : "Create workspace"}</button></form></main>;
}
