import type { Metadata } from "next";
import Link from "next/link";
import { PublicFormShell } from "@/features/public-content/PublicFormShell";
import copilotPlayer from "@/public/brand/copilot-player.jpg";
import { ContactForm } from "./contact-form";
import "./contact.css";

const title = "Contact and team — ggcopilot";
const description = "Learn about ggcopilot and how private beta participants can share feedback.";
export const metadata: Metadata = { title, description, robots: { index: false, follow: true }, alternates: { canonical: "/contact" }, openGraph: { title, description, type: "website", images: ["/opengraph-image"] }, twitter: { card: "summary_large_image", title, description, images: ["/opengraph-image"] } };

export default function ContactPage() {
  return <PublicFormShell><main className="contact-page" lang="en">
    <div className="contact-card">
      <div className="contact-visual">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={copilotPlayer.src} alt="" />
        <div className="contact-visual-copy"><p>GGCOPILOT · DOTA 2</p><h2>Every draft starts a conversation.</h2><span>A personalized draft coach in development.</span></div>
      </div>
      <div className="contact-content">
        <p className="contact-kicker">CONTACT &amp; TEAM</p>
        <h1>Let’s talk.</h1>
        <p>Questions, ideas, or feedback? We’re building a place to hear from the ggcopilot community.</p>
        <ContactForm />
        <section><h2>Already in the beta?</h2><p>Use the feedback button inside the app to send a report or suggestion.</p><Link href="/login">Sign in to the beta <span aria-hidden="true">↗</span></Link></section>
        <div className="contact-links"><Link href="/about">About ggcopilot</Link><Link href="/faq">Frequently asked questions</Link></div>
      </div>
    </div>
  </main></PublicFormShell>;
}
