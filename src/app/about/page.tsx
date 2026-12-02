import type { Metadata } from "next";
import Link from "next/link";
import { ArrowDown, ArrowRight, BookOpen, Inbox, ShieldCheck, Sparkles } from "lucide-react";
import { MarketingFooter, MarketingHeader } from "@/components/marketing/MarketingChrome";
import { DemoRequestForm, RoiCalculator } from "./AboutExperience";

export const metadata: Metadata = {
  title: "About Dacksoft | Request a demo",
  description: "See how Dacksoft brings customer conversations, business knowledge and AI-assisted workflows together for growing support teams.",
};

export default function AboutPage() {
  return <main className="marketing-site">
    <MarketingHeader />
    <section className="marketing-hero about-hero"><div className="marketing-container about-hero-grid">
      <div className="hero-copy"><p className="marketing-eyebrow"><span /> CUSTOMER SUPPORT, WITH CONTEXT</p><h1>One workspace for conversations, knowledge, and AI-assisted support.</h1><p className="hero-intro">Dacksoft helps growing businesses bring customer conversations and the information behind them into one workspace, so support teams can respond with more context while staying in control.</p><div className="hero-actions"><Link className="marketing-button marketing-button-primary" href="#contact">Request a demo <ArrowRight size={16} /></Link><a className="marketing-button marketing-button-quiet" href="#roi-calculator">Explore the calculator <ArrowDown size={16} /></a></div></div>
      <div className="about-hero-visual" aria-label="Dacksoft brings three parts of customer support together"><div className="about-orbit"><span className="about-orbit-center"><span className="marketing-brand-mark">d</span><strong>Dacksoft</strong><small>ONE SUPPORT WORKSPACE</small></span><span className="about-orbit-item orbit-inbox"><Inbox size={18} /><b>Conversations</b><small>Shared team inbox</small></span><span className="about-orbit-item orbit-knowledge"><BookOpen size={18} /><b>Business knowledge</b><small>Relevant information</small></span><span className="about-orbit-item orbit-ai"><Sparkles size={18} /><b>AI assistance</b><small>Team stays in control</small></span></div><p>Illustrative product overview</p></div>
    </div></section>
    <section className="about-intro-section"><div className="marketing-container about-intro-grid"><div><p className="marketing-eyebrow">BUILT AROUND YOUR TEAM</p><h2>Useful context should be close to the conversation.</h2></div><p>Dacksoft combines a shared inbox, searchable Knowledge Base, and business data imports. AI can help retrieve information and prepare responses; your team can review and manage the customer experience.</p></div></section>
    <section className="roi-section" id="roi-calculator"><div className="marketing-container"><div className="section-heading roi-heading"><p className="marketing-eyebrow">PLAN WITH TRANSPARENT ASSUMPTIONS</p><h2>Estimate the support capacity AI could assist.</h2><p>Use your own volume, handling time, and cost assumptions. Every result is illustrative, and actual outcomes depend on your workflows and usage.</p></div><RoiCalculator /></div></section>
    <section className="demo-contact-section" id="contact"><div className="marketing-container contact-grid"><div className="contact-copy"><p className="marketing-eyebrow">LET’S TALK ABOUT YOUR TEAM</p><h2>See whether Dacksoft fits your support workflow.</h2><p>Tell us a little about your business. Our team will follow up to arrange a product walkthrough.</p><p className="contact-email"><ShieldCheck size={16} /> Prefer email? <a href="mailto:hello.davidolawale@gmail.com">hello.davidolawale@gmail.com</a></p><div className="contact-assurance"><Sparkles size={17} /><span>Share only what’s needed to arrange a demo. <Link href="/legal#privacy-policy">Read our Privacy Policy</Link>.</span></div></div><div className="demo-form-card"><div className="demo-form-heading"><span className="demo-form-icon"><Inbox size={17} /></span><div><h3>Request a demo</h3><p>We’ll respond using your work email.</p></div></div><DemoRequestForm /></div></div></section>
    <section className="final-cta"><div className="cta-orb" aria-hidden="true" /><div className="marketing-container final-cta-inner"><p className="marketing-eyebrow">CUSTOMER SUPPORT, WITH CONTEXT</p><h2>Bring your support workflow into focus.</h2><p>See the shared inbox, Knowledge Base, and AI-assisted workflow together.</p><div><Link className="marketing-button marketing-button-primary" href="#contact">Request a demo <ArrowRight size={16} /></Link><Link className="marketing-button marketing-button-outline" href="/login">Sign in</Link></div></div></section>
    <MarketingFooter />
  </main>;
}
