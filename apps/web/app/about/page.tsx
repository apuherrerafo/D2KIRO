import type { Metadata } from "next";
import { PublicContent } from "@/features/public-content/PublicContent";

const title = "About ggcopilot — Dota 2 draft coach";
const description = "Meet ggcopilot: a personalized Dota 2 draft coach in development and a planned professional match-following experience.";
export const metadata: Metadata = { title, description, alternates: { canonical: "/about" }, openGraph: { title, description, type: "website", images: ["/opengraph-image"] }, twitter: { card: "summary_large_image", title, description, images: ["/opengraph-image"] } };

export default function AboutPage() {
  return <PublicContent current="about" eyebrow="About ggcopilot" title="A clearer view of your Dota 2 draft." intro="ggcopilot is building a personalized draft coach for Dota 2 and a way to follow professional matches.">
    <section><h2>What is the draft coach?</h2><p>The draft coach in development is designed to consider picks and bans, your position and your play context, including your hero pool. Its intended suggestions include reasons such as counters, team synergy and position fit.</p></section>
    <section><h2>What happens when evidence is limited?</h2><p>The example illustrates how the coach can mark thin evidence and show a neutral starting view. A recommendation is information to consider, not a guarantee of a result.</p></section>
    <section><h2>Who is it for?</h2><p>For Dota 2 players who want to understand the reasons behind a draft recommendation and make their own decision.</p></section>
    <section><h2>What is coming next?</h2><p>ggcopilot LIVE is planned as a way to follow professional Dota 2 matches. The vision includes scores, drafts, statistics and broadcasts, with availability and sources still to be confirmed. The current LIVE example uses synthetic data; the service is not publicly available yet.</p></section>
    <section><h2>Beyond Dota 2</h2><p>The longer-term vision is to explore experiences for other games and their communities. Dota 2 is the current focus; other games and community features have not been announced as available.</p></section>
    <section><h2>Access</h2><p>The personalized draft coach is in development. You can join the waitlist for updates; joining does not provide immediate access.</p></section>
  </PublicContent>;
}
