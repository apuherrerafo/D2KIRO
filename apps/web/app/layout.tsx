import type { Metadata } from "next";
import "./globals.css";
import { AppShell } from "@/components/app-shell";
import { ConsentBanner } from "@/components/consent";
import { getCanonicalOrigin } from "@/lib/canonical-origin";
import { hasActiveSession } from "@/lib/session";
import { Providers } from "./providers";

export const dynamic = "force-dynamic";

const canonicalOrigin = getCanonicalOrigin();

export const metadata: Metadata = {
  metadataBase: canonicalOrigin === null ? undefined : new URL(canonicalOrigin),
  title: { default: "D2 Copilot", template: "%s · D2 Copilot" },
  applicationName: "D2 Copilot",
  description: "Coach de draft para Dota 2: lee bans, picks y tu pool de héroes y te dice qué elegir, con el porqué.",
  openGraph: { type: "website", locale: "es_ES", siteName: "D2 Copilot" },
  twitter: { card: "summary" },
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const signedIn = await hasActiveSession();
  return (
    <html lang="es" className="h-full antialiased">
      <body className="min-h-full flex flex-col">
        <Providers>
          <AppShell signedIn={signedIn}>{children}</AppShell>
          <ConsentBanner />
        </Providers>
      </body>
    </html>
  );
}
