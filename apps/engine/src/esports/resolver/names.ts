// Normalización genérica de nombres de equipo, sin diccionarios ni alias mantenidos a mano: minúsculas, sin
// diacríticos ni puntuación y sin palabras de organización. Una igualdad de nombre sigue siendo evidencia débil.
const ORGANIZATION_WORDS: ReadonlySet<string> = new Set(["team", "esports", "esport", "gaming", "club"]);

export function normalizeTeamName(name: string | undefined): string | undefined {
  if (name === undefined) return undefined;
  const base = name
    .normalize("NFKD")
    .replace(/\p{M}+/gu, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
  if (base === "") return undefined;
  const tokens = base.split(" ");
  const core = tokens.filter((token) => !ORGANIZATION_WORDS.has(token));
  return (core.length > 0 ? core : tokens).join(" ");
}
