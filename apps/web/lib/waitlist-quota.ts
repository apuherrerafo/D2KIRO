import { mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

// Tope de correos de la waitlist: todo envío (confirmación, «ya estás» y bienvenida) pide cupo aquí. Se guarda en disco, junto a la
// lista, para que un reinicio no lo ponga en cero. Solo horas de envío: ningún correo. Un envío que falla también cuenta (el
// proveedor pudo haberlo contado).

/** Por debajo del techo del proveedor (100 al día en su plan gratis): quedan 10 de margen. */
export const MAX_EMAILS_PER_DAY = 90;

const DAY_MS = 24 * 60 * 60 * 1000;

function sendsPath(waitlistFile: string): string {
  return join(dirname(waitlistFile), "waitlist-sends.json");
}

/** Envíos de las últimas 24 h. Solo un archivo ausente es «ninguno»: uno ilegible lanza y no se envía nada. */
function recentSends(path: string, now: number): number[] {
  let raw: string;
  try {
    raw = readFileSync(path, "utf8");
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return [];
    throw new Error("waitlist_quota_unreadable");
  }
  try {
    const sentAt = (JSON.parse(raw) as { sentAt?: unknown }).sentAt;
    if (Array.isArray(sentAt) && sentAt.every((at) => typeof at === "number" && Number.isFinite(at))) {
      return (sentAt as number[]).filter((at) => now - at < DAY_MS);
    }
  } catch {
    // cae al error de abajo
  }
  throw new Error("waitlist_quota_unreadable");
}

export function hasEmailQuota(waitlistFile: string, now: number, cap = MAX_EMAILS_PER_DAY): boolean {
  return recentSends(sendsPath(waitlistFile), now).length < cap;
}

/** Aparta un envío. false si el día ya está lleno. Síncrono a propósito: entre leer y escribir no entra otra petición. */
export function reserveEmailSend(waitlistFile: string, now: number, cap = MAX_EMAILS_PER_DAY): boolean {
  const path = sendsPath(waitlistFile);
  const sentAt = recentSends(path, now);
  if (sentAt.length >= cap) return false;
  mkdirSync(dirname(path), { recursive: true });
  const temporary = `${path}.${process.pid}.tmp`;
  writeFileSync(temporary, JSON.stringify({ sentAt: [...sentAt, now] }), { encoding: "utf8", mode: 0o600 });
  renameSync(temporary, path);
  return true;
}
