import type { Metadata } from "next";
import { FileText, ShieldCheck } from "lucide-react";
import { LegalDocument } from "@/components/marketing/LegalDocument";
import { MarketingFooter, MarketingHeader } from "@/components/marketing/MarketingChrome";
import { privacyMarkdown, termsMarkdown } from "@/content/legal-content";

export const metadata: Metadata = {
  title: "Privacy Policy and Terms of Use | Dacksoft",
  description: "Read the Dacksoft Privacy Policy and Terms of Use.",
};

export default function LegalPage() {
  return <main className="marketing-site legal-page">
    <MarketingHeader />
    <section className="marketing-hero legal-hero"><div className="marketing-container legal-hero-inner"><p className="marketing-eyebrow"><span /> TRANSPARENCY &amp; TRUST</p><h1>Privacy and terms for Dacksoft.</h1><p>How Dacksoft handles information and the terms that apply when you use the service.</p></div></section>
    <div className="marketing-container legal-content-wrap">
      <div className="legal-draft-note" role="note"><ShieldCheck size={18} /><p><strong>Draft for owner review.</strong> The supplied policy text is presented here for review. Confirm the company details, data practices, service providers, legal references and terms with the appropriate owner before treating it as final.</p></div>
      <nav className="legal-tabs" aria-label="Legal documents"><a className="legal-tab" href="#privacy-policy"><ShieldCheck size={16} /> Privacy Policy</a><a className="legal-tab" href="#terms-of-use"><FileText size={16} /> Terms of Use</a></nav>
      <section id="privacy-policy" className="legal-document-panel" aria-label="Privacy Policy"><div className="legal-document-meta"><span>Privacy Policy</span><a href="#terms-of-use">Read Terms of Use ↓</a></div><article className="legal-document"><LegalDocument markdown={privacyMarkdown} /></article></section>
      <section id="terms-of-use" className="legal-document-panel" aria-label="Terms of Use"><div className="legal-document-meta"><span>Terms of Use</span><a href="#privacy-policy">↑ Privacy Policy</a></div><article className="legal-document"><LegalDocument markdown={termsMarkdown} /></article></section>
    </div>
    <MarketingFooter />
  </main>;
}
