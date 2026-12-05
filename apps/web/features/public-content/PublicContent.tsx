import Link from "next/link";
import { AsciiBackground } from "@/components/app-shell/AsciiBackground";
import { LandingNav } from "@/features/landing/components/LandingNav";
import { LandingFooter } from "@/features/landing/components/LandingFooter";
import copilotHero from "@/public/brand/copilot-hero-clean.png";
import copilotHow from "@/public/brand/copilot-how-scene.png";
import copilotAbout from "@/public/brand/copilot-about-scene.png";
import copilotFaq from "@/public/brand/copilot-faq-scene.png";
import copilotHowBlink from "@/public/brand/copilot-how-scene-blink.png";
import copilotAboutBlink from "@/public/brand/copilot-about-scene-blink.png";
import copilotFaqBlink from "@/public/brand/copilot-faq-scene-blink.png";
import { PublicMascot } from "./PublicMascot";
import "@/features/landing/landing.css";
import type { ReactNode } from "react";
import "./public-content.css";

export function PublicContent({ eyebrow, title, intro, current, children }: { eyebrow: string; title: string; intro: string; current: "about" | "blog" | "how" | "faq" | "methodology" | "contact" | "privacy" | "terms"; children: ReactNode }) {
  const variants = { how: [copilotHow, copilotHowBlink], about: [copilotAbout, copilotAboutBlink], faq: [copilotFaq, copilotFaqBlink] };
  const pair = current === "how" || current === "about" || current === "faq" ? variants[current] : null;
  const character = pair?.[0] ?? copilotHero;
  return <div className="pc-page" data-theme="dark" lang="en">
    <div className="pc-background" aria-hidden="true"><AsciiBackground minAspect={1.15} /></div>
    <LandingNav />
    <main className="pc-content" data-public-page={current}>
      <header className="pc-hero">
        <div className="pc-hero-copy"><p className="pc-eyebrow">{eyebrow}</p><h1>{title}</h1><p className="pc-intro">{intro}</p></div>
        <PublicMascot open={character.src} closed={pair?.[1].src} />
      </header>
      <article className="pc-article">{children}</article>
      <aside className="pc-next"><div><p className="pc-eyebrow">GGCOPILOT · DOTA 2</p><h2>Explore ggcopilot</h2><p>See an illustrative draft and join the waitlist for the coach in development.</p></div><Link href="/">Explore the home page <span aria-hidden="true">→</span></Link></aside>
    </main>
    <LandingFooter />
  </div>;
}
