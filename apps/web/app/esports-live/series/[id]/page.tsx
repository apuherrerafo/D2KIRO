import type { Metadata } from "next";
import { parseSyntheticMode, readRealDataFlag, resolveSourceKind, SeriesDetailPage } from "@/features/esports-live";

// Detalle de una serie de ggcopilot LIVE. Misma puerta que el listado: sesión + beta en `proxy.ts`, en el servidor.
export const metadata: Metadata = {
  title: "Serie · ggcopilot LIVE",
};

type Params = Promise<{ id: string }>;
type SearchParams = Promise<Record<string, string | string[] | undefined>>;

const MAX_ID_LENGTH = 64;

function first(value: string | string[] | undefined): string | null {
  if (Array.isArray(value)) return value[0] ?? null;
  return value ?? null;
}

/** El id llega por URL: se acota antes de usarlo (solo se compara contra la lectura actual, nunca se consulta afuera). */
function safeId(raw: string): string {
  try {
    return decodeURIComponent(raw).slice(0, MAX_ID_LENGTH);
  } catch {
    return raw.slice(0, MAX_ID_LENGTH);
  }
}

export default async function EsportsLiveSeriesRoute({ params, searchParams }: { params: Params; searchParams: SearchParams }) {
  const [{ id }, query] = await Promise.all([params, searchParams]);
  return <SeriesDetailPage id={safeId(id)} mode={parseSyntheticMode(first(query.sim))} source={resolveSourceKind(readRealDataFlag())} />;
}
