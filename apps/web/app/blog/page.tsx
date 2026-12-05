import type { Metadata } from "next";
import Link from "next/link";
import { PublicContent } from "@/features/public-content/PublicContent";

const title = "Dota 2 draft guide — ggcopilot";
const description = "Understand the draft signals ggcopilot presents: picks, bans, counters, synergy, position and evidence.";
export const metadata: Metadata = { title, description, alternates: { canonical: "/blog" }, openGraph: { title, description, type: "website", images: ["/opengraph-image"] }, twitter: { card: "summary_large_image", title, description, images: ["/opengraph-image"] } };

export default function BlogPage() {
  return <PublicContent current="blog" eyebrow="Draft guide" title="How to read a Dota 2 draft with ggcopilot" intro="A draft decision depends on more than a hero name. The coach is in development; its illustrative draft shows signals that may help you interpret a decision.">
    <section><h2>Start with the draft state</h2><p>Look at the heroes already picked or banned, which enemy picks are visible and the position you need to fill. The available information changes as the draft progresses.</p></section>
    <section><h2>Consider counters and team synergy</h2><p>A recommendation can reflect how a hero relates to revealed opponents and to allies already selected. The example displays those reasons beside suggested heroes so you can weigh them in context.</p></section>
    <section><h2>Include your position and play context</h2><p>Position fit and your own hero pool and match history can add context to a call. The example shows signals that can contribute to a recommendation.</p></section>
    <section><h2>Read the evidence carefully</h2><p>Not every draft has the same amount of evidence. When information is limited, the example illustrates how uncertainty can be marked and a neutral starting view shown. Use the suggestions as support for your decision, not as a promise of a win.</p></section>
    <section><h2>How to interpret a score</h2><p>The score compares candidates for the draft shown; it is not a predicted chance of winning. Look at the reasons beside each suggested hero and whether the available evidence is sufficient before making your choice.</p></section>
    <section><h2>Continue exploring</h2><p>See <Link href="/how-it-works">how the draft coach works</Link>, read the <Link href="/methodology">methodology and sources</Link>, or find answers about access and recommendations in the <Link href="/faq">FAQ</Link>.</p></section>
  </PublicContent>;
}
