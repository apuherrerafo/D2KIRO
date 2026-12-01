import { describe, expect, test } from "bun:test";
import {
  approveApplicant,
  claimApplicant,
  createApplicant,
  parseAdmissionStore,
  rejectApplicant,
  revokeApplicant,
} from "./beta-admission";

const NOW = 1_700_000_000_000;

describe("beta admission state machine", () => {
  test("moves a confirmed applicant through approval, one-time Steam claim, and revocation", () => {
    const pending = createApplicant("app_opaque", "a".repeat(64), NOW);
    const approved = approveApplicant(pending, "app_opaque", NOW + 1, () => "claim-secret");
    expect(approved.result.kind).toBe("approved");
    const claimed = claimApplicant(approved.store, "claim-secret", 42, NOW + 2);
    expect(claimed.result).toEqual({ kind: "claimed", applicantId: "app_opaque" });
    expect(claimed.store.audit.map((event) => event.action)).toEqual(["approved", "claimed"]);
    expect(claimApplicant(claimed.store, "claim-secret", 42, NOW + 3).result.kind).toBe("invalid_token");
    expect(revokeApplicant(claimed.store, "app_opaque", NOW + 4).store.entries[0]?.status).toBe("revoked");
  });

  test("rejects duplicate applicant and Steam claims without consuming a second account", () => {
    const first = createApplicant("applicant_one", "a".repeat(64), NOW);
    const second = createApplicant("applicant_two", "b".repeat(64), NOW);
    const one = approveApplicant(first, "applicant_one", NOW, () => "one_token").store;
    const two = approveApplicant({ version: 1, entries: [...one.entries, ...second.entries], audit: one.audit }, "applicant_two", NOW, () => "two_token").store;
    const claimed = claimApplicant(two, "one_token", 99, NOW);
    expect(claimApplicant(claimed.store, "two_token", 99, NOW).result).toEqual({ kind: "steam_already_claimed" });
    expect(rejectApplicant(claimed.store, "applicant_one", NOW).result.kind).toBe("invalid_transition");
  });

  test("fails closed for malformed persisted data and expired claims", () => {
    expect(parseAdmissionStore("not json").entries).toEqual([]);
    const pending = createApplicant("app_opaque", "a".repeat(64), NOW);
    const approved = approveApplicant(pending, "app_opaque", NOW, () => "expired_token").store;
    expect(claimApplicant(approved, "expired_token", 10, NOW + 25 * 60 * 60 * 1000).result.kind).toBe("expired_token");
  });
});
