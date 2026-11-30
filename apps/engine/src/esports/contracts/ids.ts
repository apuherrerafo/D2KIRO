// Identificadores externos (I01, I02) e identificador de héroe seleccionado (I07).
// Todo identificador externo de entidad es un string en el dominio normalizado: los IDs de 64 bits de Steam no caben
// en un number de JavaScript. Los espacios de identidad de PandaScore y Steam son tipos distintos y no se mezclan.
export type Provider = "pandascore" | "steam";
export type PandaScoreId = string & { readonly __provider: "pandascore" };
export type SteamId = string & { readonly __provider: "steam" };
// Hero ID de un héroe SELECCIONADO (constante de Dota 2, no identidad de proveedor). Es un tipo nominal: un number
// plano, y en particular el literal 0, no es asignable. 0 en la fuente significa "sin héroe seleccionado" y se
// representa con la AUSENCIA del campo o de la asignación, nunca con un HeroId (I07). El tipo no valida por sí mismo
// datos externos: sólo el constructor `heroId` rechaza valores inválidos, y quien lo invoque decide qué hacer con ellos.
export type HeroId = number & { readonly __heroId: true };
function requireNonEmpty(value: string, label: string): string {
  if (typeof value !== "string" || value.trim() === "") {
    throw new Error(`${label}: el identificador debe ser un string no vacío`);
  }
  return value;
}
export function pandaScoreId(value: string): PandaScoreId {
  return requireNonEmpty(value, "pandaScoreId") as PandaScoreId;
}
export function steamId(value: string): SteamId {
  return requireNonEmpty(value, "steamId") as SteamId;
}
// Rechaza (lanza) todo valor que no sea un entero seguro positivo. No convierte ni redondea: 0, negativos, decimales,
// NaN e Infinity son errores, no "sin héroe".
export function heroId(value: number): HeroId {
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value <= 0) {
    throw new Error("heroId: debe ser un entero seguro mayor que 0 (0 significa 'sin héroe' y no es un HeroId)");
  }
  return value as HeroId;
}
