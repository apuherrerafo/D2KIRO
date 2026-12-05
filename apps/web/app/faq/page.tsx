import type { Metadata } from "next";
import Link from "next/link";
import { PublicContent } from "@/features/public-content/PublicContent";
import { StructuredData, faqData } from "@/features/public-content/structured-data";

const title = "Frequently asked questions — ggcopilot";
const description = "Answers about the upcoming ggcopilot Dota 2 draft coach, waitlist, match previews and recommendations.";
export const metadata: Metadata = { title, description, alternates: { canonical: "/faq" }, openGraph: { title, description, type: "website", images: ["/opengraph-image"] }, twitter: { card: "summary_large_image", title, description, images: ["/opengraph-image"] } };

const questions = [
  { question: "What is ggcopilot?", answer: "ggcopilot is building a personalized Dota 2 draft coach and a professional match-following experience. The draft coach is in development." },
  { question: "How do I join the waitlist?", answer: "You can find the waitlist entry on the home page. Enter your email and confirm it to receive updates about ggcopilot." },
  { question: "Does joining the waitlist give me immediate access?", answer: "No. The personalized draft coach is in development, and joining the waitlist does not give immediate access." },
  { question: "What information can affect a recommendation?", answer: "The illustrative draft shows signals including picks and bans, revealed opponents, team synergy, the position being filled and your play context. See how it works for an overview." },
  { question: "Does a recommendation guarantee a win?", answer: "No. Recommendations are information to consider, not a guarantee of a game result. The example shows how limited evidence can be marked." },
  { question: "What is ggcopilot LIVE?", answer: "ggcopilot LIVE is a planned experience for following professional Dota 2 matches. The vision includes match scores, drafts, statistics and broadcasts; availability and sources are still to be confirmed. The current LIVE example uses synthetic data." },
  { question: "Is ggcopilot LIVE public?", answer: "ggcopilot LIVE is planned as a match-following experience and is not publicly available yet. Its current example uses synthetic data." },
  { question: "Will ggcopilot support other games?", answer: "The longer-term vision includes other games and communities. Dota 2 is the current focus; other games and community features are not available yet." },
  { question: "Is ggcopilot affiliated with Valve?", answer: "No. ggcopilot is an independent project and is not affiliated with or endorsed by Valve." },
] as const;

export default function FaqPage() {
  return <PublicContent current="faq" eyebrow="Frequently asked questions" title="Questions about ggcopilot?" intro="The essentials about the draft coach, recommendations and private beta access.">
    <StructuredData data={faqData(questions)} />
    {questions.map(({ question, answer }) => {
      const link = question === "How do I join the waitlist?" ? { label: "home page", href: "/" } : question === "What information can affect a recommendation?" ? { label: "how it works", href: "/how-it-works" } : null;
      const parts = link ? answer.split(link.label) : null;
      return <section key={question}><h2>{question}</h2><p>{link && parts ? <>{parts[0]}<Link href={link.href}>{link.label}</Link>{parts[1]}</> : answer}</p></section>;
    })}
  </PublicContent>;
}
