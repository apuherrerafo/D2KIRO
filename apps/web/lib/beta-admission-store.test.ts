import { afterEach, describe, expect, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { admissionAction, claimAdmission, ensureApplicant, isAdmissionAllowed, listAdmissions } from "./beta-admission-store";

const dirs: string[] = [];
function file() { const dir = mkdtempSync(join(tmpdir(), "d2k-admission-")); dirs.push(dir); return join(dir, "admission.json"); }
afterEach(() => { for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true }); });

describe("persisted beta admission", () => {
  test("admission is fail-closed until an approved token is consumed by exactly one Steam account", () => {
    const path = file();
    ensureApplicant(path, "applicant_001", "a@example.test", 1);
    ensureApplicant(path, "applicant_001", "a@example.test", 2);
    expect(listAdmissions(path)).toHaveLength(1);
    const approval = admissionAction(path, "approve", "applicant_001", 3);
    expect(approval.kind).toBe("approved");
    if (approval.kind !== "approved") throw new Error("unreachable");
    expect(isAdmissionAllowed(path, 42)).toBe(false);
    expect(claimAdmission(path, approval.claimToken, 42, 4)).toEqual({ kind: "claimed", applicantId: "applicant_001" });
    expect(isAdmissionAllowed(path, 42)).toBe(true);
    expect(claimAdmission(path, approval.claimToken, 42, 5).kind).toBe("invalid_token");
  });

  test("revocation closes an already authenticated beta admission", () => {
    const path = file();
    ensureApplicant(path, "applicant_002", "b@example.test", 1);
    const approval = admissionAction(path, "approve", "applicant_002", 2);
    if (approval.kind !== "approved") throw new Error("unreachable");
    claimAdmission(path, approval.claimToken, 88, 3);
    expect(admissionAction(path, "revoke", "applicant_002", 4)).toEqual({ kind: "revoked", applicantId: "applicant_002" });
    expect(isAdmissionAllowed(path, 88)).toBe(false);
  });
});
