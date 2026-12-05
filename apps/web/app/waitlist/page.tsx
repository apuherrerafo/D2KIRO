import type { Metadata } from "next";
import { connection } from "next/server";
import { SIGNUP_COPY } from "@/features/waitlist/constants";
import { WaitlistSignupPanel } from "@/features/waitlist";
import { turnstileSiteKey } from "@/lib/waitlist-turnstile";
import { PublicFormShell } from "@/features/public-content/PublicFormShell";

export const metadata: Metadata = { title: "Waitlist · ggcopilot", description: SIGNUP_COPY.lede, alternates: { canonical: "/waitlist" }, openGraph: { title: "Waitlist · ggcopilot", description: SIGNUP_COPY.lede, type: "website", images: ["/opengraph-image"] }, twitter: { card: "summary_large_image", title: "Waitlist · ggcopilot", description: SIGNUP_COPY.lede, images: ["/opengraph-image"] } };

export default async function WaitlistPage() {
  // La clave se lee al servir la página, no al compilarla.
  await connection();
  return (
    <PublicFormShell><main className="ap-main ap-main--center pc-form" lang="en" data-testid="waitlist-page">
      <h1 className="ap-title">{SIGNUP_COPY.title}</h1>
      <p className="ap-hint">{SIGNUP_COPY.lede}</p>
      <WaitlistSignupPanel siteKey={turnstileSiteKey(process.env)} />
      <p className="ap-hint"><a href="/waitlist/remove">Leave the waitlist</a></p>
    </main></PublicFormShell>
  );
}
