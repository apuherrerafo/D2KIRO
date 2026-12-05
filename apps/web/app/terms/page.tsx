import type { Metadata } from "next";
import Link from "next/link";
import { PublicContent } from "@/features/public-content/PublicContent";

const title = "Terms of use draft — ggcopilot";
const description = "Draft terms for ggcopilot, with unresolved terms clearly identified.";
export const metadata: Metadata = { title, description, robots: { index: false, follow: true }, alternates: { canonical: "/terms" } };

export default function TermsPage() {
  return <PublicContent current="terms" eyebrow="Draft · not final" title="Terms of use" intro="This page is an incomplete draft for review. It does not state final terms; important conditions and the operator’s details still need to be defined and reviewed.">
    <section><h2>About the product</h2><p>ggcopilot is an independent Dota 2 draft coach. It is not affiliated with or endorsed by Valve. Recommendations are intended to support a player’s decision and do not guarantee an outcome.</p></section>
    <section><h2>Access and waitlist</h2><p>The personalized draft coach is in development. Joining the waitlist does not itself grant access. See the <Link href="/faq">FAQ</Link> for the current product overview.</p></section>
    <section><h2>What remains to be defined</h2><p>The responsible operator, eligibility, acceptable use, availability, intellectual property, liability, termination, dispute handling, applicable law and the process for changes to the terms require confirmation and review before final terms can be published.</p></section>
    <section><h2>Contact</h2><p>A working public contact channel has not been listed yet. The proposed address on the <Link href="/contact">contact page</Link> is not active.</p></section>
  </PublicContent>;
}
