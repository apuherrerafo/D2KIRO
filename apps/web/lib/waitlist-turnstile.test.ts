import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { isDisposableEmail } from "./disposable-email";
import { CHALLENGES_PER_HOUR, CLIENT_PER_DAY, createSignupLimits, type SignupLimits } from "./waitlist-abuse";
import { createWaitlistHandlers } from "./waitlist-handler";
import type { OutgoingEmail } from "./waitlist-mailer";
import { MAX_EMAILS_PER_DAY, reserveEmailSend } from "./waitlist-quota";
import { createTurnstileVerifier, turnstileSiteKey, type TurnstileOutcome, type TurnstileVerifier } from "./waitlist-turnstile";

// Cero red: Cloudflare se reemplaza por una función. Correo en memoria, archivo en carpeta temporal.

const ORIGIN = "https://beta.example";
const KEYS = { TURNSTILE_SITE_KEY: "site-" + "fixture", TURNSTILE_SECRET_KEY: "private-" + "fixture" };
let dir = "";
let file = "";
let outbox: OutgoingEmail[] = [];
let limits: SignupLimits;

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "d2k-turnstile-"));
  file = join(dir, "waitlist.json");
  outbox = [];
  limits = createSignupLimits();
});

afterEach(() => rmSync(dir, { recursive: true, force: true }));

function answering(body: unknown, status = 200) {
  const sent: string[] = [];
  const fetchImpl = (async (_url: string, init: { body: URLSearchParams }) => {
    sent.push(init.body.toString());
    return Response.json(body, { status });
  }) as unknown as typeof fetch;
  return { sent, verifier: createTurnstileVerifier(KEYS, fetchImpl) as TurnstileVerifier };
}

const gate = (outcome: TurnstileOutcome): TurnstileVerifier => ({ verify: async () => outcome });

async function signup(turnstile: TurnstileVerifier | null, body: Record<string, unknown> = {}, ip = "203.0.113.9") {
  const handlers = createWaitlistHandlers({
    env: { WAITLIST_FILE: file },
    publicOrigin: ORIGIN,
    now: () => 1_800_000_000_000,
    mailer: { send: async (email) => void outbox.push(email) },
    limits,
    turnstile,
  });
  const response = await handlers.signup(new Request(`${ORIGIN}/api/waitlist`, {
    method: "POST",
    headers: { origin: ORIGIN, "content-type": "application/json", "x-real-ip": ip },
    body: JSON.stringify({ email: "player@example.com", turnstileToken: "token", ...body }),
  }));
  return { status: response.status, error: ((await response.json()) as { error?: string }).error };
}

describe("verificación contra Cloudflare", () => {
  const good = { success: true, hostname: "beta.example", action: "waitlist" };

  test("pasa solo con éxito, nuestro dominio y nuestra acción", async () => {
    const { sent, verifier } = answering(good);
    expect(await verifier.verify("abc", "beta.example")).toBe("passed");
    expect(new URLSearchParams(sent[0]).get("response")).toBe("abc");
    expect(await answering({ ...good, hostname: "evil.example" }).verifier.verify("abc", "beta.example")).toBe("failed");
    expect(await answering({ ...good, action: "other" }).verifier.verify("abc", "beta.example")).toBe("failed");
  });

  test("un token malo o repetido falla; un problema nuestro o de Cloudflare es «no disponible»", async () => {
    for (const code of ["invalid-input-response", "timeout-or-duplicate"]) {
      expect(await answering({ success: false, "error-codes": [code] }).verifier.verify("abc", "beta.example")).toBe("failed");
    }
    expect(await answering({ success: false, "error-codes": ["invalid-input-secret"] }).verifier.verify("abc", "beta.example")).toBe("unavailable");
    expect(await answering(good, 500).verifier.verify("abc", "beta.example")).toBe("unavailable");
    const down = createTurnstileVerifier(KEYS, (async () => { throw new Error("down"); }) as unknown as typeof fetch);
    expect(await down?.verify("abc", "beta.example")).toBe("unavailable");
  });

  test("sin claves está apagado; con una sola no entra nadie", async () => {
    expect(createTurnstileVerifier({})).toBeNull();
    const half = createTurnstileVerifier({ TURNSTILE_SITE_KEY: KEYS.TURNSTILE_SITE_KEY });
    expect(await half?.verify("abc", "beta.example")).toBe("unavailable");
    expect(turnstileSiteKey({ TURNSTILE_SITE_KEY: KEYS.TURNSTILE_SITE_KEY })).toBeNull();
    expect(turnstileSiteKey(KEYS)).toBe(KEYS.TURNSTILE_SITE_KEY);
  });
});

describe("el portero en el registro", () => {
  test("sin token, con token rechazado o con Cloudflare caído no se guarda ni se envía nada", async () => {
    expect(await signup(gate("passed"), { turnstileToken: undefined })).toEqual({ status: 403, error: "challenge_failed" });
    expect(await signup(gate("passed"), { turnstileToken: "x".repeat(2049) })).toEqual({ status: 403, error: "challenge_failed" });
    expect(await signup(gate("failed"))).toEqual({ status: 403, error: "challenge_failed" });
    expect(await signup(gate("unavailable"))).toEqual({ status: 503, error: "unavailable" });
    expect(outbox).toEqual([]);
    expect(existsSync(file)).toBe(false);
  });

  test("con una sola clave, el envío sin token responde «no disponible»", async () => {
    const half = createTurnstileVerifier({ TURNSTILE_SITE_KEY: KEYS.TURNSTILE_SITE_KEY });
    expect(await signup(half, { turnstileToken: undefined })).toEqual({ status: 503, error: "unavailable" });
    expect(outbox).toEqual([]);
  });

  test("lo que no pasa el portero no gasta los intentos de la conexión", async () => {
    for (let index = 0; index < CLIENT_PER_DAY + 3; index += 1) await signup(gate("failed"));
    expect((await signup(gate("passed"))).status).toBe(202);
    expect(outbox).toHaveLength(1);
  });

  test("una conexión no puede preguntarle a Cloudflare sin fin", async () => {
    let asked = 0;
    const counting: TurnstileVerifier = { verify: async () => { asked += 1; return "failed"; } };
    for (let index = 0; index < CHALLENGES_PER_HOUR + 5; index += 1) await signup(counting);
    expect(asked).toBe(CHALLENGES_PER_HOUR);
  });

  test("si el día se llena mientras se verifica, no se pasa del tope", async () => {
    const slow: TurnstileVerifier = {
      verify: async () => {
        for (let index = 0; index < MAX_EMAILS_PER_DAY; index += 1) reserveEmailSend(file, 1_800_000_000_000);
        return "passed";
      },
    };
    expect(await signup(slow)).toEqual({ status: 503, error: "daily_limit" });
    expect(outbox).toEqual([]);
  });
});

describe("correos desechables", () => {
  test("se rechazan, también en subdominios, sin guardar ni preguntar a Cloudflare", async () => {
    expect(await signup(gate("unavailable"), { email: "a@mailinator.com" })).toEqual({ status: 400, error: "disposable_email" });
    expect(isDisposableEmail("a@x.mailinator.com")).toBe(true);
    expect(outbox).toEqual([]);
  });

  test("los proveedores normales pasan", () => {
    for (const domain of ["gmail.com", "outlook.com", "hotmail.com", "yahoo.com", "icloud.com", "proton.me", "example.com"]) {
      expect([domain, isDisposableEmail(`a@${domain}`)]).toEqual([domain, false]);
    }
  });
});
