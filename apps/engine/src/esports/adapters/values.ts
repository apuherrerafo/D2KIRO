// Validación de borde de valores sueltos. Regla común: un campo ausente o null se omite en silencio (la fuente no lo
// entregó); un campo presente pero inválido se omite y deja un rechazo. Nunca se sustituye por 0, false o vacío.
import { heroId, utcTimestamp } from "../contracts";
import type { HeroId, UtcTimestamp } from "../contracts";
import type { Reject, RejectionCode } from "./rejection";

export type Raw = Readonly<Record<string, unknown>>;

export function isRecord(value: unknown): value is Raw {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

// Devuelve una copia sin los campos ausentes.
export function compact<T extends object>(fields: { [K in keyof T]: T[K] | undefined }): T {
  const result: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(fields)) {
    if (value !== undefined) result[key] = value;
  }
  return result as T;
}

// undefined cuando no quedó ningún campo: un objeto vacío no se emite.
export function nonEmpty<T extends object>(value: T): T | undefined {
  return Object.keys(value).length === 0 ? undefined : value;
}

export function nonEmptyList<T>(items: readonly T[]): readonly T[] | undefined {
  return items.length === 0 ? undefined : items;
}

function field<T>(check: (value: unknown) => T | undefined, code: RejectionCode) {
  return (source: Raw, key: string, path: string, reject: Reject): T | undefined => {
    const value = source[key];
    if (value === undefined || value === null) return undefined;
    const result = check(value);
    if (result === undefined) reject(code, `${path}.${key}`);
    return result;
  };
}

function safeInteger(value: unknown, minimum: number): number | undefined {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= minimum ? value : undefined;
}

function finite(value: unknown): number | undefined {
  return typeof value === "number" && Number.isFinite(value) ? value : undefined;
}

export const count = field((value) => safeInteger(value, 0), "invalid_number");
export const positive = field((value) => safeInteger(value, 1), "invalid_number");
export const amount = field((value) => {
  const result = finite(value);
  return result === undefined || result < 0 ? undefined : result;
}, "invalid_number");
export const coordinate = field(finite, "invalid_number");
export const flag = field((value) => (typeof value === "boolean" ? value : undefined), "invalid_boolean");

export function text(source: Raw, key: string, path: string, reject: Reject): string | undefined {
  const value = source[key];
  if (value === undefined || value === null) return undefined;
  if (typeof value !== "string") {
    reject("invalid_text", `${path}.${key}`);
    return undefined;
  }
  // Texto vacío = la fuente no lo informa.
  return value.trim() === "" ? undefined : value.trim();
}

// Identificador externo: entero positivo seguro, o string de dígitos (así entrega parseRawJson los de 64 bits).
const ID_DIGITS = /^[1-9]\d{0,19}$/;
const MAX_UINT64 = 18446744073709551615n;

export function externalId(value: unknown): string | undefined {
  if (typeof value === "number") return Number.isSafeInteger(value) && value > 0 ? String(value) : undefined;
  if (typeof value !== "string" || !ID_DIGITS.test(value)) return undefined;
  return BigInt(value) <= MAX_UINT64 ? value : undefined;
}

// 0 significa "sin identificador".
export function optionalId(source: Raw, key: string, path: string, reject: Reject): string | undefined {
  const value = source[key];
  if (value === undefined || value === null || value === 0) return undefined;
  const result = externalId(value);
  if (result === undefined) reject("invalid_id", `${path}.${key}`);
  return result;
}

// 0 = sin héroe seleccionado (I07): ausencia, no rechazo.
export function optionalHero(source: Raw, key: string, path: string, reject: Reject): HeroId | undefined {
  const value = source[key];
  if (value === undefined || value === null || value === 0) return undefined;
  const id = safeInteger(value, 1);
  if (id === undefined) {
    reject("invalid_hero_id", `${path}.${key}`);
    return undefined;
  }
  return heroId(id);
}

export function timestamp(source: Raw, key: string, path: string, reject: Reject): UtcTimestamp | undefined {
  const value = source[key];
  if (value === undefined || value === null) return undefined;
  try {
    return utcTimestamp(value as string);
  } catch {
    reject("invalid_timestamp", `${path}.${key}`);
    return undefined;
  }
}

// Segundos Unix a UtcTimestamp. 0 significa "sin fecha" y se omite.
export function unixTimestamp(source: Raw, key: string, path: string, reject: Reject): UtcTimestamp | undefined {
  const value = source[key];
  if (value === undefined || value === null || value === 0) return undefined;
  const seconds = safeInteger(value, 1);
  const date = seconds === undefined ? undefined : new Date(seconds * 1000);
  if (date === undefined || Number.isNaN(date.getTime())) {
    reject("invalid_number", `${path}.${key}`);
    return undefined;
  }
  return utcTimestamp(date.toISOString().replace(".000Z", "Z"));
}

// Claves que aparecen más de una vez en una lista. Un identificador repetido es una contradicción de la fuente: ninguna de
// sus apariciones se acepta (elegir "la primera" sería arbitrario) y lo que dependía de él queda sin clasificar.
export function duplicatedKeys(items: readonly unknown[], read: (item: Raw) => string | undefined): Set<string> {
  const seen = new Set<string>();
  const duplicated = new Set<string>();
  for (const item of items) {
    const key = isRecord(item) ? read(item) : undefined;
    if (key === undefined) continue;
    if (seen.has(key)) duplicated.add(key);
    seen.add(key);
  }
  return duplicated;
}

export interface Entry {
  readonly record: Raw;
  readonly path: string;
}

// Un elemento que no es objeto deja rechazo; el resto se conserva.
export function recordItems(items: readonly unknown[], path: string, reject: Reject): Entry[] {
  const result: Entry[] = [];
  items.forEach((item, index) => {
    if (isRecord(item)) result.push({ record: item, path: `${path}[${index}]` });
    else reject("invalid_record", `${path}[${index}]`);
  });
  return result;
}

export function records(source: Raw, key: string, path: string, reject: Reject): Entry[] {
  const value = source[key];
  if (value === undefined || value === null) return [];
  if (!Array.isArray(value)) {
    reject("invalid_shape", `${path}.${key}`);
    return [];
  }
  return recordItems(value, `${path}.${key}`, reject);
}

export function child(source: Raw, key: string, path: string, reject: Reject): Raw | undefined {
  const value = source[key];
  if (value === undefined || value === null) return undefined;
  if (isRecord(value)) return value;
  reject("invalid_shape", `${path}.${key}`);
  return undefined;
}
