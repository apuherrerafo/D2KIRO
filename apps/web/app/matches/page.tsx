import { notFound } from "next/navigation";
import { MatchesPage } from "@/features/matches/MatchesPage";
import { isLivePreviewEnabled } from "@/lib/live-preview";

export const metadata = { title: "Dota 2 matches — ggcopilot", robots: { index: false, follow: false } };
export default function Page() {
  if (!isLivePreviewEnabled()) notFound();
  return <MatchesPage />;
}
