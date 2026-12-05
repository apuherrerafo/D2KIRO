"use client";

/* LANDING-01B · top bar. The only action here is the quiet one: the single spectral commitment of the
   first view is the hero's, so the nav never competes with it. */
import type { KeyboardEvent, MouseEvent } from "react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { ActionQuiet } from "@/design/canonical/primitives";
import { GgMark } from "@/components/brand/GgMark";
import { GgWordmark } from "@/components/brand/GgWordmark";
import { CTA_LABEL, NAV_LINKS } from "../copy";
import { ENTRY_PATH } from "./EntrySection";
import { HomeLink } from "./HomeLink";

function NavLinks() {
  return (
    <ul className="ld-nav-links">
      {[{ href: "/how-it-works", label: "How it works" }, { href: "/about", label: "About" }, { href: "/faq", label: "FAQ" }, ...NAV_LINKS].map((link) => <li key={link.href}><Link className="ld-nav-link" prefetch={true} href={link.href.startsWith("#") ? `/${link.href}` : link.href}>{link.label}</Link></li>)}
    </ul>
  );
}

// Edge displacement map inspired by React Bits GlassSurface (MIT).
const GLASS_MAP = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="400" height="80"><defs><linearGradient id="x"><stop stop-color="#ff8080"/><stop offset="1" stop-color="#008080"/></linearGradient><linearGradient id="y" x2="0" y2="1"><stop stop-color="#80ff80"/><stop offset="1" stop-color="#800080"/></linearGradient><filter id="blur"><feGaussianBlur stdDeviation="11"/></filter></defs><rect width="400" height="80" rx="40" fill="url(#x)"/><rect width="400" height="80" rx="40" fill="url(#y)" style="mix-blend-mode:difference"/><rect x="5" y="5" width="390" height="70" rx="35" fill="#808080" filter="url(#blur)"/></svg>')}`;

export function LandingNav() {
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const update = () => setScrolled(window.scrollY > 48);
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, []);
  function handleJoin() {
    window.location.assign(ENTRY_PATH);
  }
  function handleMenuClick(event: MouseEvent<HTMLDetailsElement>) {
    if ((event.target as HTMLElement).closest("a")) event.currentTarget.open = false;
  }
  function handleMenuKeyDown(event: KeyboardEvent<HTMLDetailsElement>) {
    if (event.key !== "Escape" || !event.currentTarget.open) return;
    event.preventDefault();
    event.currentTarget.open = false;
    event.currentTarget.querySelector("summary")?.focus();
  }
  return (
    <nav aria-label="ggcopilot" className="ld-nav">
      <svg className="ld-nav-filter" aria-hidden="true" focusable="false">
        <defs>
          <filter id="ld-nav-refraction" x="-20%" y="-50%" width="140%" height="200%" colorInterpolationFilters="sRGB">
            <feImage href={GLASS_MAP} x="0" y="0" width="100%" height="100%" preserveAspectRatio="none" result="surface" />
            <feDisplacementMap in="SourceGraphic" in2="surface" scale="-32" xChannelSelector="R" yChannelSelector="G" />
          </filter>
        </defs>
      </svg>
      <div className="ld-wrap ld-nav-row" data-scrolled={scrolled}>
        <HomeLink className="ld-wordmark ld-brand-lockup" label="ggcopilot home"><GgMark /><GgWordmark /></HomeLink>
        <NavLinks />
        <ActionQuiet onPress={handleJoin}>{CTA_LABEL}</ActionQuiet>
        <details className="ld-nav-mobile" onClick={handleMenuClick} onKeyDown={handleMenuKeyDown}>
          <summary aria-label="Section navigation">Menu</summary>
          <NavLinks />
        </details>
      </div>
    </nav>
  );
}
