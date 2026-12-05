import type { Metadata } from "next";
import { PublicContent } from "@/features/public-content/PublicContent";

const title = "How ggcopilot works — Dota 2 draft coach";
const description = "See how ggcopilot reads a Dota 2 draft, presents hero recommendations and shows the evidence behind them.";
export const metadata: Metadata = { title, description, alternates: { canonical: "/how-it-works" }, openGraph: { title, description, type: "website", images: ["/opengraph-image"] }, twitter: { card: "summary_large_image", title, description, images: ["/opengraph-image"] } };

export default function HowItWorksPage() {
  return <PublicContent current="how" eyebrow="How it works" title="From draft state to a clearer call." intro="The personalized Dota 2 draft coach is in development. This overview explains how its illustrative example presents recommendations and their signals.">
    <section><h2>1. Read the draft</h2><p>The example considers picks and bans, which enemy heroes have been revealed and the position you are filling. The coach is intended to use play context, including your hero pool.</p></section>
    <section><h2>2. See the recommendations</h2><p>The example shows suggested heroes with reasons such as counter matchups, team synergy and position fit. As the draft changes, the recommendations can change too.</p></section>
    <section><h2>3. Check the evidence</h2><p>The example illustrates how limited evidence can be marked and a neutral starting view shown. A recommendation is not a promise of a game result.</p></section>
    <section><h2>Try the example</h2><p>The home page includes an illustrative draft showing how recommendations can change as picks are revealed. Its numbers are an example, not a prediction for a real game.</p></section>
  </PublicContent>;
}
