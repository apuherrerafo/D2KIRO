// El portero de la waitlist: Cloudflare Turnstile verificado en el servidor. El token del navegador no vale nada hasta que Siteverify lo
// confirma (developers.cloudflare.com/turnstile/get-started/server-side-validation).
//
// Sin ninguna de las dos claves el portero está apagado y el registro sigue como antes. Con una sola, o con Cloudflare sin responder,
// no entra nadie (falla cerrado): nunca se manda un correo sin verificar creyendo que está verificado.

const SITEVERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify";
const TIMEOUT_MS = 5000;

export const TURNSTILE_ACTION = "waitlist";
export const MAX_TURNSTILE_TOKEN_CHARS = 2048;

export type TurnstileOutcome = "passed" | "failed" | "unavailable";

export interface TurnstileVerifier {
  /** Falta una de las dos claves: no se acepta a nadie, venga o no token. */
  misconfigured?: boolean;
  verify(token: string, expectedHostname: string): Promise<TurnstileOutcome>;
}

type Env = Record<string, string | undefined>;

function keys(env: Env): { siteKey: string; secretKey: string } {
  return { siteKey: env.TURNSTILE_SITE_KEY?.trim() ?? "", secretKey: env.TURNSTILE_SECRET_KEY?.trim() ?? "" };
}

/** La clave pública para pintar la casilla, o null si el portero está apagado o a medias. */
export function turnstileSiteKey(env: Env): string | null {
  const { siteKey, secretKey } = keys(env);
  if (siteKey === "" || secretKey === "") return null;
  return siteKey;
}

/** null = apagado a propósito (ninguna clave). */
export function createTurnstileVerifier(env: Env, fetchImpl: typeof fetch = fetch): TurnstileVerifier | null {
  const { siteKey, secretKey } = keys(env);
  if (siteKey === "" && secretKey === "") return null;
  if (siteKey === "" || secretKey === "") return { misconfigured: true, verify: async () => "unavailable" };
  return {
    async verify(token, expectedHostname) {
      try {
        const response = await fetchImpl(SITEVERIFY_URL, {
          method: "POST",
          body: new URLSearchParams({ secret: secretKey, response: token }),
          signal: AbortSignal.timeout(TIMEOUT_MS),
        });
        if (!response.ok) return "unavailable";
        const result = (await response.json()) as { success?: unknown; hostname?: unknown; action?: unknown; "error-codes"?: unknown };
        if (result.success === true) {
          if (result.hostname === expectedHostname && result.action === TURNSTILE_ACTION) return "passed";
          return "failed";
        }
        const codes = Array.isArray(result["error-codes"]) ? result["error-codes"] : [];
        // Un token malo, vencido o repetido es culpa del intento; cualquier otro código es problema nuestro o de Cloudflare.
        if (codes.some((code) => code === "invalid-input-response" || code === "timeout-or-duplicate")) return "failed";
        return "unavailable";
      } catch {
        return "unavailable";
      }
    },
  };
}
