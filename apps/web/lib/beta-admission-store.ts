import { createHash, randomBytes } from "node:crypto";
import { mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { approveApplicant, claimApplicant, createApplicant, parseAdmissionStore, rejectApplicant, revokeApplicant, type AdmissionEntry, type AdmissionResult, type AdmissionStore } from "./beta-admission";

type Env = Record<string, string | undefined>;

export function betaAdmissionFilePath(env: Env): string | null {
  if (env.BETA_ADMISSION_FILE) return env.BETA_ADMISSION_FILE;
  if (env.RAILWAY_VOLUME_MOUNT_PATH) return join(env.RAILWAY_VOLUME_MOUNT_PATH, "beta-admission.json");
  if (env.WAITLIST_FILE) return join(dirname(env.WAITLIST_FILE), "beta-admission.json");
  if (env.NODE_ENV === "production") return null;
  return join(process.cwd(), "data", "beta-admission.json");
}

function read(path: string): AdmissionStore {
  try { return parseAdmissionStore(readFileSync(path, "utf8")); } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return { version: 1, entries: [], audit: [] };
    throw new Error("beta_admission_unreadable");
  }
}

function write(path: string, store: AdmissionStore): void {
  mkdirSync(dirname(path), { recursive: true });
  const temporary = `${path}.${process.pid}.tmp`;
  writeFileSync(temporary, JSON.stringify(store), { encoding: "utf8", mode: 0o600 });
  renameSync(temporary, path);
}

const emailHash = (email: string): string => createHash("sha256").update(email).digest("hex");

/** Idempotently mirrors confirmed waitlist members into the admission ledger. */
export function ensureApplicant(path: string, applicantId: string, email: string, now: number): void {
  const store = read(path);
  if (store.entries.some((entry) => entry.applicantId === applicantId)) return;
  const created = createApplicant(applicantId, emailHash(email), now).entries[0]!;
  write(path, { ...store, entries: [...store.entries, created] });
}

export function listAdmissions(path: string): readonly AdmissionEntry[] { return read(path).entries; }

export function admissionAction(path: string, action: "approve" | "reject" | "revoke", applicantId: string, now: number): AdmissionResult {
  const store = read(path);
  const outcome = action === "approve"
    ? approveApplicant(store, applicantId, now, () => randomBytes(32).toString("base64url"))
    : action === "reject" ? rejectApplicant(store, applicantId, now) : revokeApplicant(store, applicantId, now);
  if (outcome.store !== store) write(path, outcome.store);
  return outcome.result;
}

/** Consumes a claim atomically. A claimed entry, and only a claimed entry, is beta-authorized. */
export function claimAdmission(path: string, token: string, steam32: number, now: number): AdmissionResult {
  const store = read(path);
  const outcome = claimApplicant(store, token, steam32, now);
  if (outcome.store !== store) write(path, outcome.store);
  return outcome.result;
}

export function isAdmissionAllowed(path: string | null, steam32: number): boolean {
  if (path === null) return false;
  try { return read(path).entries.some((entry) => entry.status === "claimed" && entry.steam32 === steam32); } catch { return false; }
}
