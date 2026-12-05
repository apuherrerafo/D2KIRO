import type { Metadata } from "next";
import Link from "next/link";
import { PublicContent } from "@/features/public-content/PublicContent";

const title = "Privacy information draft — ggcopilot";
const description = "Draft privacy information for ggcopilot, including areas still to be defined.";
export const metadata: Metadata = { title, description, robots: { index: false, follow: true }, alternates: { canonical: "/privacy" } };

export default function PrivacyPage() {
  return <PublicContent current="privacy" eyebrow="Draft · not final" title="Privacy information" intro="This is an incomplete draft for review. It is not a final privacy notice; the operator and contact details, retention periods, applicable rights and other items below still need to be confirmed.">
    <section><h2>Account and sign-in</h2><p>ggcopilot uses Steam sign-in and a session cookie. The application stores a player’s hero pool and teams with their account. The full data inventory and purposes still need to be documented.</p></section>
    <section><h2>Waitlist</h2><p>The waitlist asks for an email address. The current sign-up text says it is used to run the waitlist and send news about the beta and ggcopilot LIVE. The sign-up flow uses Cloudflare Turnstile when configured. Retention, deletion and communications preferences still need to be defined.</p></section>
    <section><h2>Feedback</h2><p>Signed-in players can send feedback with text and, where enabled, screenshots. The feedback form states that it includes the current screen, window size, language and browser. User-submitted text and images may contain personal information.</p></section>
    <section><h2>What remains to be defined</h2><p>The responsible operator and a working privacy contact, complete data and provider inventory, purposes and applicable legal bases, retention and deletion periods, international transfers where applicable, and how people can exercise their rights all require confirmation and review. The address shown on the <Link href="/contact">contact page</Link> is not active.</p></section>
  </PublicContent>;
}
