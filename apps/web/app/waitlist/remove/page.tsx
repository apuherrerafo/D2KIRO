import type { Metadata } from "next";
import { PublicFormShell } from "@/features/public-content/PublicFormShell";
import { RemoveWaitlistPanel } from "@/features/waitlist/RemoveWaitlistPanel";

export const metadata: Metadata = { title: "Leave the waitlist · ggcopilot", robots: { index: false, follow: false } };

export default function RemovePage() {
  return <PublicFormShell><main className="ap-main ap-main--center pc-form" lang="en"><h1 className="ap-title">Leave the waitlist</h1><RemoveWaitlistPanel /></main></PublicFormShell>;
}
