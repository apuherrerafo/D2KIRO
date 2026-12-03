import { cookies } from "next/headers";
import { getIronSession, type SessionOptions } from "iron-session";
import { sessionOptions, type SessionCookieStore } from "./session";

interface ActivationSession { memberId: string; issuedAt: number }

function options(): SessionOptions { return { ...sessionOptions(), cookieName: "d2k_activation", ttl: 60 * 60 }; }

async function session(store?: SessionCookieStore) {
  return getIronSession<ActivationSession>((store ?? await cookies()) as never, options());
}

export async function saveActivation(memberId: string): Promise<void> { const active = await session(); active.memberId = memberId; active.issuedAt = Date.now(); await active.save(); }
export async function consumeActivation(): Promise<string | null> { const active = await session(); const valid = typeof active.memberId === "string" && /^[A-Za-z0-9_-]{8,128}$/.test(active.memberId) && Number.isSafeInteger(active.issuedAt) && Date.now() - active.issuedAt <= 60 * 60 * 1000; const memberId = valid ? active.memberId : null; active.destroy(); return memberId; }
