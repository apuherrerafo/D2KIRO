import { createHash } from "node:crypto";

export const CLAIM_TTL_MS = 24 * 60 * 60 * 1000;

export type AdmissionStatus = "pending" | "approved" | "rejected" | "revoked" | "claimed";

export interface AdmissionEntry {
  applicantId: string;
  emailHash: string;
  status: AdmissionStatus;
  createdAt: number;
  updatedAt: number;
  claimHash?: string;
  claimExpiresAt?: number;
  steam32?: number;
}

export interface AdmissionStore {
  version: 1;
  entries: AdmissionEntry[];
  audit: AdmissionAudit[];
}

export interface AdmissionAudit {
  applicantId: string;
  action: "approved" | "rejected" | "revoked" | "claimed";
  at: number;
}

export type AdmissionResult =
  | { kind: "approved"; claimToken: string }
  | { kind: "rejected" | "revoked" | "claimed"; applicantId: string }
  | { kind: "invalid_transition" | "not_found" | "invalid_token" | "expired_token" | "steam_already_claimed" };

const empty = (): AdmissionStore => ({ version: 1, entries: [], audit: [] });
const hash = (value: string): string => createHash("sha256").update(value).digest("hex");

export function parseAdmissionStore(raw: string): AdmissionStore {
  try {
    const value = JSON.parse(raw) as AdmissionStore;
    if (value.version !== 1 || !Array.isArray(value.entries)) return empty();
    const entries = value.entries.filter((entry): entry is AdmissionEntry => typeof entry === "object" && entry !== null
      && typeof entry.applicantId === "string" && /^[a-zA-Z0-9_-]{8,128}$/.test(entry.applicantId)
      && typeof entry.emailHash === "string" && /^[a-f0-9]{64}$/.test(entry.emailHash)
      && ["pending", "approved", "rejected", "revoked", "claimed"].includes(entry.status)
      && Number.isFinite(entry.createdAt) && Number.isFinite(entry.updatedAt)
      && (entry.claimHash === undefined || /^[a-f0-9]{64}$/.test(entry.claimHash))
      && (entry.claimExpiresAt === undefined || Number.isFinite(entry.claimExpiresAt))
      && (entry.steam32 === undefined || (Number.isInteger(entry.steam32) && entry.steam32 >= 1 && entry.steam32 <= 4_294_967_295)));
    const audit = Array.isArray(value.audit) ? value.audit.filter((item): item is AdmissionAudit => typeof item === "object" && item !== null
      && typeof item.applicantId === "string" && /^[a-zA-Z0-9_-]{8,128}$/.test(item.applicantId)
      && ["approved", "rejected", "revoked", "claimed"].includes(item.action)
      && Number.isFinite(item.at)).slice(-1000) : [];
    return { version: 1, entries, audit };
  } catch {
    return empty();
  }
}

export function createApplicant(applicantId: string, emailHash: string, now: number): AdmissionStore {
  if (!/^[a-zA-Z0-9_-]{8,128}$/.test(applicantId) || !/^[a-f0-9]{1,128}$/.test(emailHash)) throw new Error("invalid_applicant");
  return { version: 1, entries: [{ applicantId, emailHash: emailHash.padEnd(64, "0").slice(0, 64), status: "pending", createdAt: now, updatedAt: now }], audit: [] };
}

function replace(store: AdmissionStore, target: AdmissionEntry, next: AdmissionEntry): AdmissionStore {
  return { version: 1, entries: store.entries.map((entry) => entry === target ? next : entry), audit: store.audit };
}

function record(store: AdmissionStore, applicantId: string, action: AdmissionAudit["action"], at: number): AdmissionStore {
  return { ...store, audit: [...store.audit, { applicantId, action, at }].slice(-1000) };
}

export function approveApplicant(store: AdmissionStore, applicantId: string, now: number, token: () => string): { store: AdmissionStore; result: AdmissionResult } {
  const entry = store.entries.find((item) => item.applicantId === applicantId);
  if (entry === undefined) return { store, result: { kind: "not_found" } };
  if (entry.status !== "pending") return { store, result: { kind: "invalid_transition" } };
  const claimToken = token();
  if (!/^[A-Za-z0-9_-]{8,256}$/.test(claimToken)) throw new Error("invalid_claim_token");
  return { store: record(replace(store, entry, { ...entry, status: "approved", updatedAt: now, claimHash: hash(claimToken), claimExpiresAt: now + CLAIM_TTL_MS }), applicantId, "approved", now), result: { kind: "approved", claimToken } };
}

export function rejectApplicant(store: AdmissionStore, applicantId: string, now: number): { store: AdmissionStore; result: AdmissionResult } {
  const entry = store.entries.find((item) => item.applicantId === applicantId);
  if (entry === undefined) return { store, result: { kind: "not_found" } };
  if (entry.status !== "pending") return { store, result: { kind: "invalid_transition" } };
  return { store: record(replace(store, entry, { ...entry, status: "rejected", updatedAt: now }), applicantId, "rejected", now), result: { kind: "rejected", applicantId } };
}

export function revokeApplicant(store: AdmissionStore, applicantId: string, now: number): { store: AdmissionStore; result: AdmissionResult } {
  const entry = store.entries.find((item) => item.applicantId === applicantId);
  if (entry === undefined) return { store, result: { kind: "not_found" } };
  if (entry.status !== "approved" && entry.status !== "claimed") return { store, result: { kind: "invalid_transition" } };
  return { store: record(replace(store, entry, { ...entry, status: "revoked", updatedAt: now, claimHash: undefined, claimExpiresAt: undefined }), applicantId, "revoked", now), result: { kind: "revoked", applicantId } };
}

export function claimApplicant(store: AdmissionStore, claimToken: string, steam32: number, now: number): { store: AdmissionStore; result: AdmissionResult } {
  const entry = store.entries.find((item) => item.status === "approved" && item.claimHash === hash(claimToken));
  if (entry === undefined) return { store, result: { kind: "invalid_token" } };
  if (entry.claimExpiresAt === undefined || now >= entry.claimExpiresAt) return { store, result: { kind: "expired_token" } };
  if (!Number.isInteger(steam32) || steam32 < 1 || steam32 > 4_294_967_295) return { store, result: { kind: "invalid_token" } };
  if (store.entries.some((item) => item.steam32 === steam32)) return { store, result: { kind: "steam_already_claimed" } };
  return { store: record(replace(store, entry, { ...entry, status: "claimed", updatedAt: now, steam32, claimHash: undefined, claimExpiresAt: undefined }), entry.applicantId, "claimed", now), result: { kind: "claimed", applicantId: entry.applicantId } };
}
