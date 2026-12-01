// Único lugar del módulo de esports con acceso a la red. Un GET acotado (tiempo y tamaño) sin credenciales ni
// cabeceras de usuario; el resultado nunca incluye la URL ni el cuerpo recibido en sus errores.
export type FetchFailure = "network" | "timeout" | "http_status" | "too_large";
export type FetchOutcome = { readonly ok: true; readonly text: string } | { readonly ok: false; readonly code: FetchFailure };
export interface FetchLimits {
  readonly timeoutMs: number;
  readonly maxBytes: number;
}
export type FetchText = (url: string, limits: FetchLimits) => Promise<FetchOutcome>;

// Cliente genérico: sin datos del proyecto ni del usuario en la cabecera.
const USER_AGENT = "d2kiro-live/0.1 (league catalog, service-level polling)";

async function readLimited(response: Response, maxBytes: number): Promise<string | undefined> {
  const declared = Number(response.headers.get("content-length"));
  if (Number.isFinite(declared) && declared > maxBytes) {
    await response.body?.cancel();
    return undefined;
  }
  if (response.body === null) return "";
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel();
      return undefined;
    }
    chunks.push(value);
  }
  return new TextDecoder().decode(Buffer.concat(chunks));
}

export function createFetchText(fetchImpl: typeof fetch = fetch): FetchText {
  return async (url, limits) => {
    try {
      const response = await fetchImpl(url, {
        headers: { "User-Agent": USER_AGENT, Accept: "application/json" },
        signal: AbortSignal.timeout(limits.timeoutMs),
        redirect: "error",
      });
      if (!response.ok) return { ok: false, code: "http_status" };
      const text = await readLimited(response, limits.maxBytes);
      return text === undefined ? { ok: false, code: "too_large" } : { ok: true, text };
    } catch (error) {
      return { ok: false, code: error instanceof Error && error.name === "TimeoutError" ? "timeout" : "network" };
    }
  };
}
