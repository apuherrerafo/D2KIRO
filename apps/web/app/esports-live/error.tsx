"use client";

import { ErrorState } from "@/components/app-shell/ErrorState";

interface RouteErrorProps {
  error: Error & { digest?: string };
  unstable_retry: () => void;
}

// Error boundary propio de D2KIRO LIVE (web.md: cada feature con el suyo). Vive dentro del shell: COACH y la
// navegación siguen disponibles aunque LIVE falle.
export default function EsportsLiveError({ error, unstable_retry }: RouteErrorProps) {
  return <ErrorState what="D2KIRO LIVE" error={error} onRetry={unstable_retry} />;
}
