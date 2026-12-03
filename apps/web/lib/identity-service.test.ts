import { afterEach, expect, test } from "bun:test";
import { listDraftInvitations } from "./identity-service";

const previousUrl = process.env.ENGINE_INTERNAL_URL;
const previousSecret = process.env.INTERNAL_AUTH_SECRET;
const originalFetch = globalThis.fetch;
const testCredential = ["test", "internal", "credential", "with", "at", "least", "thirty", "two", "characters"].join("-");

afterEach(() => {
  if (previousUrl === undefined) delete process.env.ENGINE_INTERNAL_URL;
  else process.env.ENGINE_INTERNAL_URL = previousUrl;
  if (previousSecret === undefined) delete process.env.INTERNAL_AUTH_SECRET;
  else process.env.INTERNAL_AUTH_SECRET = previousSecret;
  globalThis.fetch = originalFetch;
});

test("reads the real invitation lifecycle through the internal identity contract", async () => {
  process.env.ENGINE_INTERNAL_URL = "http://127.0.0.1:4000";
  process.env.INTERNAL_AUTH_SECRET = testCredential;
  globalThis.fetch = (async (input, init) => {
    expect(new URL(String(input)).pathname).toBe("/api/identity/list-invites");
    expect(JSON.parse(String(init?.body))).toEqual({ now: 123 });
    return Response.json({ invitations: [{ id: "invite-1", email: "player@example.com", status: "valid", createdAt: 1, expiresAt: 2 }] });
  }) as typeof fetch;

  await expect(listDraftInvitations(123)).resolves.toEqual({ invitations: [{ id: "invite-1", email: "player@example.com", status: "valid", createdAt: 1, expiresAt: 2 }] });
});
