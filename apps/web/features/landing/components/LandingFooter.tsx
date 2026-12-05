import Link from "next/link";
import { AsciiBackground } from "@/components/app-shell/AsciiBackground";
import { GgMark } from "@/components/brand/GgMark";
import { GgWordmark } from "@/components/brand/GgWordmark";
import { HomeLink } from "./HomeLink";

export function LandingFooter() {
  return (
    <footer className="ld-footer">
      <div className="ld-footer-art" aria-hidden="true">
        <AsciiBackground minAspect={1.15} lazy />
        <svg className="ld-footer-waves" viewBox="0 0 1600 400" preserveAspectRatio="none" focusable="false">
          <defs><linearGradient id="ld-footer-wave" x1="0" y1="0" x2="1" y2="0"><stop stopColor="var(--r3-spec-lime)" /><stop offset=".5" stopColor="var(--r3-spec-cyan)" /><stop offset="1" stopColor="var(--r3-spec-pink)" /></linearGradient></defs>
          <path d="M-80 330 C180 420 250 160 490 225 S810 370 1030 240 S1370 115 1680 240" />
          <path d="M-80 390 C230 440 350 245 560 285 S840 410 1110 290 S1440 215 1680 290" />
        </svg>
      </div>
      <div className="ld-wrap">
        <div className="ld-footer-callout">
          <p className="ld-footer-kicker">DOTA 2 · LIVE PREVIEW</p>
          <h2>Stay close to the game.</h2>
          <p>ggcopilot LIVE is planned for following professional Dota 2 matches.</p>
          <Link className="ld-footer-cta" href="/faq">Learn about LIVE <span aria-hidden="true">↗</span></Link>
        </div>
        <div className="ld-footer-main">
          <div className="ld-footer-brand">
            <HomeLink className="ld-footer-logo" label="ggcopilot home"><GgMark /><GgWordmark /></HomeLink>
            <p>A Dota 2 draft coach in development, with more planned for professional matches.</p>
          </div>
          <nav className="ld-footer-nav" aria-label="Footer navigation">
            <div><h3>Product</h3><HomeLink>Home</HomeLink><Link href="/how-it-works">How it works</Link><Link href="/methodology">Methodology</Link><Link href="/faq">About LIVE</Link></div>
            <div><h3>Explore</h3><Link href="/about">About</Link><Link href="/faq">FAQ</Link><Link href="/blog">Draft guide</Link><Link href="/contact">Contact &amp; team</Link></div>
            <div><h3>Information</h3><Link href="/login">Sign in</Link><Link href="/privacy">Privacy draft</Link><Link href="/terms">Terms draft</Link></div>
          </nav>
        </div>
        <div className="ld-footer-bottom"><span>© {new Date().getFullYear()} ggcopilot</span><p className="ld-legal">ggcopilot is an independent project, not affiliated with or endorsed by Valve.</p></div>
      </div>
    </footer>
  );
}
