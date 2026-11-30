// Timestamp UTC normalizado. Tipo nominal: un string plano no es asignable. El tipo no valida por sí mismo datos
// externos; sólo el constructor `utcTimestamp` rechaza valores que no estén normalizados.
// Forma normalizada: ISO 8601 en UTC con sufijo "Z", segundos obligatorios y fracción opcional de 1 a 3 dígitos,
// por ejemplo "2030-01-02T12:00:00Z" o "2030-01-02T12:00:00.250Z". Sin offsets, sin fechas sin hora.
export type UtcTimestamp = string & { readonly __utc: true };
const NORMALIZED_UTC = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?Z$/;
// Rechaza (lanza) formas no normalizadas y fechas imposibles (por ejemplo 30 de febrero). No convierte zonas horarias
// ni completa campos faltantes.
export function utcTimestamp(value: string): UtcTimestamp {
  if (typeof value !== "string" || !NORMALIZED_UTC.test(value)) {
    throw new Error("utcTimestamp: se esperaba ISO 8601 UTC normalizado (YYYY-MM-DDTHH:mm:ss[.SSS]Z)");
  }
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 19) !== value.slice(0, 19)) {
    throw new Error("utcTimestamp: fecha u hora imposible");
  }
  return value as UtcTimestamp;
}
