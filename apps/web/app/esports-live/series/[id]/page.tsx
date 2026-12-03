import type { Metadata } from "next";
import { SeriesDetailPage } from "@/features/esports-live";

// Detalle de una serie de D2KIRO LIVE. Misma puerta que el listado: sesión + beta en `proxy.ts`, en el servidor.
export const metadata: Metadata = {
  title: "Serie · D2KIRO LIVE",
};

type Params = Promise<{ id: string }>;
const MAX_ID_LENGTH = 64;

/** El id llega por URL: se acota antes de usarlo (solo se compara contra la lectura actual, nunca se consulta afuera). */
function safeId(raw: string): string {
  try {
    return decodeURIComponent(raw).slice(0, MAX_ID_LENGTH);
  } catch {
    return raw.slice(0, MAX_ID_LENGTH);
  }
}

export default async function EsportsLiveSeriesRoute({ params }: { params: Params }) {
  const { id } = await params;
  return <SeriesDetailPage id={safeId(id)} mode="ok" source="real" />;
}
