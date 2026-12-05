import type { Metadata } from "next";
import { headers } from "next/headers";
import "./globals.css";
import { AppShell } from "@/components/app-shell";
import { LiveWidget } from "@/features/landing/components/LiveWidget";
import { getCanonicalOrigin } from "@/lib/canonical-origin";
import { hasActiveSession } from "@/lib/session";
import { Providers } from "./providers";
import { DocumentLanguage } from "./document-language";
import { languageForPath } from "@/lib/document-language";
import { isLivePreviewEnabled } from "@/lib/live-preview";

export const dynamic = "force-dynamic";

const canonicalOrigin = getCanonicalOrigin();

export const metadata: Metadata = {
  metadataBase: canonicalOrigin === null ? undefined : new URL(canonicalOrigin),
  title: "ggcopilot — Dota 2 draft coach",
  description: "Coach de draft para Dota 2: lee bans, picks y tu pool de héroes y te dice qué elegir, con el porqué.",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const signedIn = await hasActiveSession();
  const pathname = (await headers()).get("x-gg-pathname") ?? "";
  const language = languageForPath(pathname, signedIn);
  return (
    <html lang={language} className="h-full antialiased">
      <body className="min-h-full flex flex-col">
        <DocumentLanguage signedIn={signedIn} />
        <Providers>
          <AppShell signedIn={signedIn}>{children}</AppShell>
          <LiveWidget fullCalendar={isLivePreviewEnabled()} />
        </Providers>
      </body>
    </html>
  );
}
