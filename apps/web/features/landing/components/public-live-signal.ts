export type PublicLiveSignal = {
  schema: "live-signal/v1";
  state: "live_reported" | "none" | "unknown";
  observedAt: string | null;
  expiresAt: string | null;
};

export const UNKNOWN_SIGNAL: PublicLiveSignal = { schema: "live-signal/v1", state: "unknown", observedAt: null, expiresAt: null };
const MAX_SIGNAL_AGE_MS = 90_000;

export function parseLiveSignal(value: unknown, now: number): PublicLiveSignal {
  if (!value || typeof value !== "object" || Array.isArray(value)) return UNKNOWN_SIGNAL;
  const data = value as Record<string, unknown>;
  if (data.schema !== "live-signal/v1" || !["live_reported", "none", "unknown"].includes(String(data.state))) return UNKNOWN_SIGNAL;
  if (data.state === "unknown") return UNKNOWN_SIGNAL;
  if (typeof data.observedAt !== "string" || typeof data.expiresAt !== "string") return UNKNOWN_SIGNAL;
  const observed = Date.parse(data.observedAt);
  const expires = Date.parse(data.expiresAt);
  if (!Number.isFinite(now) || !Number.isFinite(observed) || !Number.isFinite(expires) || observed > now || expires <= now || expires <= observed || expires - observed > MAX_SIGNAL_AGE_MS) return UNKNOWN_SIGNAL;
  return { schema: "live-signal/v1", state: data.state as "live_reported" | "none", observedAt: data.observedAt, expiresAt: data.expiresAt };
}
