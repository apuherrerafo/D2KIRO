import type { Metadata } from "next";
import { connection } from "next/server";
import { SIGNUP_COPY } from "@/features/waitlist/constants";
import { WaitlistSignupPanel } from "@/features/waitlist";
import { turnstileSiteKey } from "@/lib/waitlist-turnstile";

export const metadata: Metadata = { title: "Waitlist · ggcopilot", description: SIGNUP_COPY.lede, alternates: { canonical: "/waitlist" } };

export default async function WaitlistPage() {
  // La clave se lee al servir la página, no al compilarla.
  await connection();
  return (
    <main className="ap-main ap-main--center" lang="en" data-testid="waitlist-page">
      <h1 className="ap-title">{SIGNUP_COPY.title}</h1>
      <p className="ap-hint">{SIGNUP_COPY.lede}</p>
      <WaitlistSignupPanel siteKey={turnstileSiteKey(process.env)} />
    </main>
  );
}
