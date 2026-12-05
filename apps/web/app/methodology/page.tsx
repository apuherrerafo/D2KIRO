import type { Metadata } from "next";
import Link from "next/link";
import { PublicContent } from "@/features/public-content/PublicContent";

const title = "Methodology and sources — ggcopilot";
const description = "Learn how ggcopilot combines draft signals, where its data comes from and the limits of its recommendations.";
export const metadata: Metadata = { title, description, alternates: { canonical: "/methodology" }, openGraph: { title, description, type: "website", images: ["/opengraph-image"] }, twitter: { card: "summary_large_image", title, description, images: ["/opengraph-image"] } };

export default function MethodologyPage() {
  return <PublicContent current="methodology" eyebrow="Methodology and sources" title="What goes into a draft recommendation?" intro="The draft coach is in development. Its approach combines information about the draft with data and curated knowledge. The result is a suggestion to consider, not a guarantee of a win.">
    <section><h2>Signals from the draft</h2><p>The recommendation considers the available draft state, including picks, bans, revealed enemies and the position being filled. Depending on the available information, it can also consider your hero pool and other play context.</p></section>
    <section><h2>How candidates are evaluated</h2><p>The engine combines multiple signals. These include counter matchups, team composition and position fit. Counter information can combine curated relationships with statistical matchup data when available. Team synergy uses curated descriptions of hero capabilities to reason about what a team may need; it is not simply a table of historical teammate win rates.</p></section>
    <section><h2>Data sources</h2><p>The project uses <a href="https://github.com/odota/docs">OpenDota</a> data for parts of its meta and matchup information when that data is available. Position data also includes a versioned offline snapshot from the <a href="https://stratz.com/">STRATZ</a> API; the snapshot recorded in this version was retrieved on September 22, 2026. Hero capabilities and some counter relationships are maintained as curated project data. These sources are not interchangeable, and availability can vary.</p></section>
    <section><h2>Freshness and uncertainty</h2><p>Data can be missing, old or based on a small sample. The engine accounts for missing signals and stale meta in its confidence assessment. Its matchup calculation also reduces the influence of small samples. The STRATZ position snapshot does not independently verify its Dota patch, and OpenDota does not report a patch for the project’s synchronization label; neither label should be treated as proof of current-patch coverage.</p></section>
    <section><h2>What the recommendation cannot promise</h2><p>Historical statistics and curated rules cannot capture every player, strategy or in-game event. A score is a comparative signal for a draft, not a predicted win probability or a guarantee of an outcome. The example on the home page is illustrative, with synthetic numbers.</p></section>
    <section><h2>Explore further</h2><p>Read <Link href="/how-it-works">how ggcopilot works</Link> and the <Link href="/faq">frequently asked questions</Link> for an overview of the product and private beta.</p></section>
  </PublicContent>;
}
