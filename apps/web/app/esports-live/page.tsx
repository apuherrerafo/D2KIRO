import type { Metadata } from "next";
import { EsportsLivePage, parseLiveView, parseSyntheticMode, readRealDataFlag, resolveSourceKind } from "@/features/esports-live";

// ggcopilot LIVE dentro del producto. La ruta NO es pública: `proxy.ts` exige sesión de Steam y acceso a la beta en el
// servidor antes de que esta página se renderice (no figura en su lista de rutas públicas). Los datos reales siguen
// detrás de ENABLE_ESPORTS_LIVE_REAL_DATA (apagado por defecto, leído solo aquí, en el servidor).
export const metadata: Metadata = {
  title: "ggcopilot LIVE",
};

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function first(value: string | string[] | undefined): string | null {
  if (Array.isArray(value)) return value[0] ?? null;
  return value ?? null;
}

export default async function EsportsLiveRoute({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  return (
    <EsportsLivePage
      mode={parseSyntheticMode(first(params.sim))}
      source={resolveSourceKind(readRealDataFlag())}
      tournament={first(params.t)}
      view={parseLiveView(first(params.view))}
    />
  );
}
