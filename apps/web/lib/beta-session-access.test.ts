import { describe, expect, test } from "bun:test";
import { canAccessBetaSession } from "./beta-session-access";

describe("beta session admission", () => {
  const env = { BETA_ALLOWED_STEAM_IDS: "111" };
  test("admite una invitación de base de datos aunque no esté en la lista fija", async () => {
    expect(await canAccessBetaSession(222, env, async () => ({ kind: "admitted" }))).toBe(true);
  });
  test("rechaza revocación y error del servicio", async () => {
    expect(await canAccessBetaSession(222, env, async () => ({ kind: "denied" }))).toBe(false);
    expect(await canAccessBetaSession(222, env, async () => null)).toBe(false);
  });
  test("conserva lista fija y falla cerrado con lista mal formada", async () => {
    expect(await canAccessBetaSession(111, env, async () => null)).toBe(true);
    expect(await canAccessBetaSession(222, { BETA_ALLOWED_STEAM_IDS: "111,invalid" }, async () => ({ kind: "admitted" }))).toBe(false);
  });
});
