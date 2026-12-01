"use client";

import { ErrorState } from "@/components/app-shell/ErrorState";

// Next 16.4 entrega a un error boundary `retry` (estable desde 16.3: vuelve a pedir y pintar la ruta) y `reset`; no
// `unstable_retry`, que solo existió en 16.2. Usar el nombre viejo deja el botón «Reintentar» sin función.
interface EsportsLiveErrorProps {
  error: Error & { digest?: string };
  retry: () => void;
}

// Error boundary propio de D2KIRO LIVE (web.md: cada feature con el suyo). Vive dentro del shell: COACH y la
// navegación siguen disponibles aunque LIVE falle.
export default function EsportsLiveError({ error, retry }: EsportsLiveErrorProps) {
  return <ErrorState what="D2KIRO LIVE" error={error} onRetry={retry} testId="esports-live-error" />;
}
