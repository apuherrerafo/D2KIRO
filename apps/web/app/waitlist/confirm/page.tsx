import type { Metadata } from "next";
import { CONFIRM_COPY } from "@/features/waitlist/constants";
import { WaitlistConfirmPanel } from "@/features/waitlist";
import { PublicFormShell } from "@/features/public-content/PublicFormShell";

export const metadata: Metadata = { title: "Confirm your email · ggcopilot", robots: { index: false } };

export default function WaitlistConfirmPage() {
  return (
    <PublicFormShell><main className="ap-main ap-main--center pc-form" lang="en" data-testid="waitlist-confirm-page">
      <h1 className="ap-title">{CONFIRM_COPY.title}</h1>
      <WaitlistConfirmPanel />
    </main></PublicFormShell>
  );
}
