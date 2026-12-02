import Link from "next/link";
import { ArrowRight } from "lucide-react";

export function Brand() {
  return <Link href="/" className="marketing-brand" aria-label="Dacksoft home"><span className="marketing-brand-mark">d</span><span>Dacksoft</span></Link>;
}

export function RequestDemoLink({ className = "" }: { className?: string }) {
  return <Link className={`marketing-button marketing-button-primary ${className}`} href="/about#contact">Request a demo <ArrowRight size={16} aria-hidden="true" /></Link>;
}

export function MarketingHeader() {
  return <header className="marketing-header">
    <div className="marketing-header-inner"><Brand />
      <nav className="marketing-nav" aria-label="Main navigation"><Link href="/#platform">Platform</Link><Link href="/#knowledge">Knowledge</Link><Link href="/#visibility">AI activity</Link><Link href="/about">About</Link></nav>
      <div className="marketing-header-actions"><Link className="marketing-signin" href="/login">Sign in</Link><RequestDemoLink className="header-cta" /></div>
      <details className="marketing-mobile-nav"><summary aria-label="Open navigation"><span></span><span></span><span></span></summary><nav aria-label="Mobile navigation"><Link href="/#platform">Platform</Link><Link href="/#knowledge">Knowledge</Link><Link href="/#visibility">AI activity</Link><Link href="/about">About</Link><Link href="/legal#privacy-policy">Privacy Policy</Link><Link href="/legal#terms-of-use">Terms of Use</Link><Link href="/login">Sign in</Link><RequestDemoLink /></nav></details>
    </div>
  </header>;
}

export function MarketingFooter() {
  return <footer className="marketing-footer"><div className="marketing-container footer-main">
    <div className="footer-brand-block"><Brand /><p>Dacksoft brings customer conversations, business knowledge, and AI-assisted support workflows together in one workspace.</p></div>
    <div className="footer-column"><b>Explore</b><Link href="/#platform">Platform</Link><Link href="/#knowledge">Knowledge</Link><Link href="/#visibility">AI activity</Link><Link href="/about">About</Link></div>
    <div className="footer-column"><b>Get in touch</b><a href="mailto:hello.davidolawale@gmail.com">hello.davidolawale@gmail.com</a><Link href="/about#contact">Request a demo</Link><Link href="/login">Sign in</Link></div>
    <div className="footer-column"><b>Legal</b><Link href="/legal#privacy-policy">Privacy Policy</Link><Link href="/legal#terms-of-use">Terms of Use</Link></div>
  </div><div className="marketing-container footer-bottom"><span>Operational support servers: Supabase Europe Servers · <Link href="/legal#terms-of-use">Terms &amp; Conditions</Link> · © 2026 Dacksoft AI Support. All Rights Reserved.</span></div></footer>;
}
