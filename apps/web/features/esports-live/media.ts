// ggcopilot LIVE · validación de imágenes de equipo antes de renderizar (web.md: nunca una URL arbitraria de la fuente).
// Los retratos de héroe no pasan por aquí: salen del catálogo canónico (`@/design/canonical/hero-media`), que ya valida
// su host contra la allowlist del CDN de Valve.

export const TEAM_LOGO_HOSTS: readonly string[] = ["steamcdn-a.akamaihd.net", "cdn.cloudflare.steamstatic.com", "cdn.steamstatic.com", "shared.akamai.steamstatic.com"];

/** Devuelve el logo solo si es https y su host está en la allowlist; si no, null (se dibuja el monograma). */
export function safeTeamLogo(url: string | null | undefined): string | null {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "https:" || !TEAM_LOGO_HOSTS.includes(parsed.host)) return null;
    return parsed.toString();
  } catch {
    return null;
  }
}
