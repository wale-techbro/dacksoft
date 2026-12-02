"use client";

import { useState } from "react";
import { ArrowRight, Check, CircleHelp, ShieldCheck, Sparkles } from "lucide-react";
import { calculateSupportRoi } from "./roi";

const initial = { conversationsPerMonth: "1000", handlingMinutes: "8", hourlyCostNgn: "2500", assistSharePercent: "30", promptsPerAssistedConversation: "10" };
const numberFormat = new Intl.NumberFormat("en-NG", { maximumFractionDigits: 0 });
const naira = (value: number) => `₦${numberFormat.format(Math.round(value))}`;

function MetricField({ id, label, value, min, max, step = 1, unit, hint, onChange }: { id: string; label: string; value: string; min: number; max: number; step?: number; unit: string; hint: string; onChange: (value: string) => void }) {
  const number = Number(value);
  const sliderValue = Number.isFinite(number) ? Math.min(max, Math.max(min, number)) : min;
  return <div className="roi-field">
    <div className="roi-field-top"><label htmlFor={id}>{label}</label><span>{value ? `${numberFormat.format(sliderValue)} ${unit}` : "Enter a value"}</span></div>
    <input className="roi-range" aria-label={`${label} slider`} type="range" min={min} max={max} step={step} value={sliderValue} onChange={(event) => onChange(event.currentTarget.value)} />
    <div className="roi-field-bottom"><small>{hint}</small><input id={id} className="roi-number" type="number" min={min} max={max} step={step} value={value} onChange={(event) => onChange(event.currentTarget.value)} inputMode="numeric" /></div>
  </div>;
}

export function RoiCalculator() {
  const [values, setValues] = useState(initial);
  const [showAssumptions, setShowAssumptions] = useState(false);
  const numeric = {
    conversationsPerMonth: Number(values.conversationsPerMonth),
    handlingMinutes: Number(values.handlingMinutes),
    hourlyCostNgn: Number(values.hourlyCostNgn),
    assistSharePercent: Number(values.assistSharePercent),
    promptsPerAssistedConversation: Number(values.promptsPerAssistedConversation),
  };
  const ranges = { conversationsPerMonth: [0, 100000], handlingMinutes: [1, 120], hourlyCostNgn: [100, 100000], assistSharePercent: [0, 100], promptsPerAssistedConversation: [1, 100] } as const;
  const valid = (Object.entries(numeric) as Array<[keyof typeof numeric, number]>).every(([key, value]) => Number.isFinite(value) && value >= ranges[key][0] && value <= ranges[key][1]);
  const result = valid ? calculateSupportRoi(numeric) : null;
  const update = (key: keyof typeof values, value: string) => setValues((current) => ({ ...current, [key]: value }));
  return <div className="roi-calculator">
    <section className="roi-input-card" aria-labelledby="roi-input-title">
      <div className="roi-card-title"><span className="roi-icon"><Sparkles size={17} aria-hidden="true" /></span><div><h3 id="roi-input-title">Your support workload</h3><p>Adjust the inputs to match your current operation.</p></div></div>
      <MetricField id="monthly-conversations" label="Customer issues per month" value={values.conversationsPerMonth} min={0} max={100000} step={100} unit="issues / mo" hint="Count enquiries or issues received" onChange={(value) => update("conversationsPerMonth", value)} />
      <MetricField id="handling-minutes" label="Average handling time" value={values.handlingMinutes} min={1} max={120} unit="minutes / issue" hint="Time an agent usually spends per issue" onChange={(value) => update("handlingMinutes", value)} />
      <MetricField id="support-hourly-cost" label="Loaded support cost per hour" value={values.hourlyCostNgn} min={100} max={100000} step={100} unit="NGN / hour" hint="Include salary and operating costs" onChange={(value) => update("hourlyCostNgn", value)} />
      <MetricField id="assistance-share" label="Work AI may assist with" value={values.assistSharePercent} min={0} max={100} unit="% assisted" hint="An estimate you can adjust" onChange={(value) => update("assistSharePercent", value)} />
      <div className="roi-field roi-prompts-field"><div className="roi-field-top"><label htmlFor="prompts-per-issue">Estimated AI prompts per assisted issue</label><span>₦1 / prompt</span></div><div className="roi-field-bottom"><small>Planning assumption; your actual usage may differ.</small><input id="prompts-per-issue" className="roi-number" type="number" min="1" max="100" step="1" value={values.promptsPerAssistedConversation} onChange={(event) => update("promptsPerAssistedConversation", event.currentTarget.value)} inputMode="numeric" /></div></div>
      {!valid && <p className="roi-validation" role="alert">Enter values within the stated ranges to see an estimate.</p>}
      <button type="button" className="assumptions-toggle" aria-expanded={showAssumptions} onClick={() => setShowAssumptions((open) => !open)}><CircleHelp size={15} /> How this estimate works</button>
      {showAssumptions && <p className="roi-assumption-detail">We estimate assisted issues as your monthly volume × the assistance share. Potential agent capacity is assisted issues × handling minutes. Estimated AI usage is assisted issues × prompts per issue × ₦1. These figures do not predict actual resolution, staffing changes, service costs, or guaranteed savings.</p>}
    </section>
    <section className="roi-result-card" aria-labelledby="roi-result-title" aria-live="polite">
      <div className="roi-result-kicker">ILLUSTRATIVE MONTHLY ESTIMATE</div><h3 id="roi-result-title">Potential capacity to give back</h3>
      <div className="roi-result-primary"><span>Estimated assisted issues</span><strong>{result ? numberFormat.format(Math.round(result.assistedConversations)) : "—"}</strong><small>based on the share you selected</small></div>
      <div className="roi-result-metrics"><div><span>Potential agent time</span><strong>{result ? `${numberFormat.format(Math.round(result.hoursFreed))} hrs` : "—"}</strong><small>capacity per month</small></div><div><span>Estimated AI usage</span><strong>{result ? naira(result.estimatedAiCostNgn) : "—"}</strong><small>at ₦1 per prompt</small></div></div>
      <div className="roi-net-value"><span>Illustrative net capacity value</span><strong>{result ? naira(result.estimatedNetCapacityNgn) : "—"}<small> / month</small></strong><span>Gross time value less estimated prompt costs</span></div>
      <p className="roi-disclaimer"><ShieldCheck size={14} /> This is a planning estimate, not a forecast or promise of savings. AI may assist a portion of work; people remain responsible for customer support.</p>
    </section>
  </div>;
}

export function DemoRequestForm() {
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ type: "success" | "error"; message: string } | null>(null);
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true); setResult(null);
    const form = event.currentTarget;
    const data = new FormData(form);
    try {
      const response = await fetch("/api/demo-request", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: data.get("name"), email: data.get("email"), company: data.get("company"), message: data.get("message"), website: data.get("website") }) });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(body.error ?? "We could not send your request. Please email us directly.");
      setResult({ type: "success", message: "Your demo request has been sent. We’ll be in touch by email." }); form.reset();
    } catch (error) {
      setResult({ type: "error", message: error instanceof Error ? error.message : "We could not send your request. Please email hello.davidolawale@gmail.com." });
    } finally { setBusy(false); }
  }
  return <form className="demo-form" onSubmit={submit}>
    <div className="demo-form-grid"><label htmlFor="demo-name">Name <span aria-hidden="true">*</span><input id="demo-name" name="name" autoComplete="name" required maxLength={120} /></label><label htmlFor="demo-email">Work email <span aria-hidden="true">*</span><input id="demo-email" name="email" type="email" autoComplete="email" required maxLength={254} /></label><label htmlFor="demo-company">Company <span aria-hidden="true">*</span><input id="demo-company" name="company" autoComplete="organization" required maxLength={160} /></label><label htmlFor="demo-message">How can we help? <span className="demo-optional">(optional)</span><textarea id="demo-message" name="message" rows={4} maxLength={2000} /></label></div>
    <div className="demo-honeypot" aria-hidden="true"><label htmlFor="demo-website">Leave this field empty<input id="demo-website" name="website" tabIndex={-1} autoComplete="off" /></label></div>
    <div className="demo-form-actions"><button className="marketing-button marketing-button-primary" disabled={busy}>{busy ? "Sending…" : "Request a demo"} <ArrowRight size={16} aria-hidden="true" /></button><span><ShieldCheck size={14} /> Your details are used to respond to this request.</span></div>
    {result && <p className={`demo-form-result ${result.type}`} role={result.type === "error" ? "alert" : "status"}>{result.type === "success" && <Check size={16} />}{result.message}{result.type === "error" && <> <a href="mailto:hello.davidolawale@gmail.com">Email us directly.</a></>}</p>}
    <span className="sr-only">Submitting the form sends your details to Dacksoft’s demo team.</span>
  </form>;
}
