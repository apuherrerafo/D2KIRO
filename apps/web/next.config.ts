import type { NextConfig } from "next";
import { buildSecurityHeaders } from "./lib/security-headers";

const ENGINE_INTERNAL_URL = process.env.ENGINE_INTERNAL_URL ?? "http://127.0.0.1:4000";

const ENGINE_REWRITE_SOURCES = [
  "/engine/api/esports/live",
  "/engine/api/esports/live/:id",
  "/engine/api/heroes",
  "/engine/api/meta/status",
  "/engine/api/meta/sync",
  "/engine/api/meta/hero-stats",
  "/engine/api/suggestions/preview",
  "/engine/api/account",
  "/engine/api/hero-pool",
  "/engine/api/hero-pool/calculate",
  "/engine/api/simulator/sessions",
  "/engine/api/simulator/sessions/:sessionId/state",
  "/engine/api/team-groups",
  "/engine/api/team-groups/:id",
  // Hero Pools V2 (F4): el ÚNICO camino de escritura de un pool por jugador y posición. Sin esta entrada el guardado da 404.
  "/engine/api/team-groups/:id/members/:memberId/pools/:position",
  // TSK-214: rutas que apps/web llamaba desde el NAVEGADOR contra http://127.0.0.1:4000.
  // En Railway ese loopback no existe para el navegador del usuario, así que fallaban todas en
  // silencio -- los picks del simulador nunca llegaban al motor y el tablero quedaba congelado.
  // Van por el mismo proxy que el resto; el gate de sesión de proxy.ts sigue siendo el perímetro.
  "/engine/api/session/manual",
  "/engine/api/session/protocol",
  "/engine/api/session/protocol/:sessionId",
  "/engine/api/session/protocol/:sessionId/command",
  "/engine/api/session/protocol/:sessionId/bot-selection",
  "/engine/api/session/protocol/:sessionId/auto-drive",
  "/engine/api/session/protocol/:sessionId/yield",
  // AP Ranked Roles V1 (Wave 1): server-side BanResolutionPolicy. Without this entry the browser gets
  // a 404 through the proxy and the Simulator (correctly, fail closed) refuses to start Round 1.
  "/engine/api/session/protocol/:sessionId/resolve-bans",
  "/engine/api/session/protocol/:sessionId/simulator-authority",
  // R1 S7 (Blocker 2 investigation) -- missing from this allowlist since TSK-214 added the rest of
  // this family: fetchRecommendations() (protocol-client.ts) has been 404ing through this proxy in
  // EVERY browser session (AP and CM alike) since it was written. Never caught before because
  // copilot-intelligence.spec.ts's assertions only check the Copilot panel's text is non-empty and
  // free of sentinel substrings -- "No se pudo calcular la recomendación." (the real failure
  // message shown when fetchRecommendations throws) satisfies both checks. Real bug, not a CM-only
  // gap: confirmed via curl direct-to-engine (200, real RecommendationSet/v2) vs through this proxy
  // (404) with the exact same session id.
  "/engine/api/session/protocol/:sessionId/recommendations",
  // Wave 5 (product certification): coach-client.ts `assignOwnCoachPosition` posts here when the Player assigns a
  // position to an own Flex hero. It was missing from this allowlist, so the call 404ed through the proxy and the
  // Own-Flex assignment silently did nothing in the real product (found by the Wave 5 browser journey).
  "/engine/api/session/protocol/:sessionId/position-assignment",
  // Team Coach Board (/simulator and /live-draft): every human position ranked against one snapshot.
  "/engine/api/session/protocol/:sessionId/team-recommendations",
  // Live Dota capture: open/claim a live session, read capture status, report a fact by hand (fallback).
  "/engine/api/session/protocol/live",
  "/engine/api/session/protocol/:sessionId/live-status",
  "/engine/api/session/protocol/:sessionId/live-observation",
  // TSK-219: the browser reads (GET) and revokes (DELETE) its Dota GSI link. Issuing one is NOT here on
  // purpose: only the server-side cfg download (app/api/live/gsi-config) may receive a link token.
  "/engine/api/live/gsi-link",
  // Live Dota + Party 5: select (PUT) or clear the account's own team preset for its live session. The body only
  // NAMES a preset (teamGroupId); the engine loads its pools server-side, scoped to the signed-in account.
  "/engine/api/live/team-group",
  // Live Dota: the Player declares their own seat ("I am Pos N", null clears it). The body is one position; the
  // engine resolves the session from the account's own Dota link, so a client can never name another account's.
  "/engine/api/live/human-position",
  "/engine/api/session/:sessionId/feedback",
  "/engine/api/session/:sessionId/draft-paths",
  "/engine/api/v1/draft/pro-recommendations",
  "/engine/api/pro-drafter/low-confidence-report",
  // MVP client telemetry relay: telemetry-client.ts posts client errors here
  "/engine/api/telemetry/error",
] as const;

const nextConfig: NextConfig = {
  // Allow the local network preview to load Next development resources.
  allowedDevOrigins: ["127.0.0.1", "192.168.18.3"],
  // TSK-217: el E2E levanta su propio servidor de desarrollo. Next sólo admite UNO a la vez por
  // directorio de build, así que sin esto la prueba choca con el `bun run dev` que el
  // desarrollador tenga abierto — y peor, le pisaría su `.next`. Con un `distDir` propio, ambos
  // conviven. Sin la variable, el valor es exactamente el de siempre.
  distDir: process.env.NEXT_DIST_DIR ?? ".next",
  // SECURITY-001: no anunciar el framework y mandar las cabeceras de seguridad en toda ruta.
  poweredByHeader: false,
  async headers() {
    const headers = buildSecurityHeaders(process.env.NODE_ENV === "production");
    if (process.env.GGCOPILOT_STAGING_BUILD === "1") headers.push({ key: "X-Robots-Tag", value: "noindex, nofollow" });
    return [{ source: "/:path*", headers }];
  },
  // SECURITY-001: ninguna pantalla usa `next/image`, así que el optimizador no tiene razón de existir. Con `unoptimized: true` el
  // servidor de Next (`next start`, verificado en next-server.js de 16.4.6) responde 404 a todo `/_next/image*` ANTES de decodificar
  // nada; `proxy.ts` repite el corte por su cuenta para no depender de esa sola línea. `remotePatterns`/`formats` son defensa en
  // profundidad: ni imágenes remotas ni AVIF si algún día se reactivara el optimizador.
  images: { unoptimized: true, remotePatterns: [], formats: ["image/webp"] },
  async rewrites() {
    return ENGINE_REWRITE_SOURCES.map((source) => ({
      source,
      destination: `${ENGINE_INTERNAL_URL}${source.replace(/^\/engine/, "")}`,
    }));
  },
};

export default nextConfig;
