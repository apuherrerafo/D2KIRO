import { applyAccessAction, betaAccessFilePath, readAccessStore, toPublicEntries, type AccessAction } from "./beta-access-store";
import { isBetaAdmin } from "./beta-access";
import { parseBetaAllowedSteamIds } from "./beta-allowlist";
import { admissionAction, betaAdmissionFilePath, ensureApplicant, listAdmissions } from "./beta-admission-store";
import { verifiedWaitlistMembers, waitlistFilePath } from "./waitlist-store";

// Administración de invitados de la beta: lista de pedidos pendientes, invitados y aprobar / rechazar / retirar.
// Solo la cuenta que figura en BETA_ADMIN_STEAM_IDS puede usarla (el resto recibe 403, incluidos los invitados aprobados).
// Responde nombre, avatar y una referencia opaca: jamás un Steam32.

export interface BetaAdminDependencies {
  /** Steam32 de la sesión válida, o null si no hay sesión. */
  accountId: () => Promise<number | null>;
  env: Record<string, string | undefined>;
  /** Origen público del sitio (el enlace que se comparte con los amigos). */
  publicOrigin: string | null;
  now: () => number;
}

const ACTIONS: ReadonlySet<string> = new Set<AccessAction>(["approve", "reject", "revoke"]);
const REF_PATTERN = /^[0-9a-f]{16}$/;
const APPLICANT_PATTERN = /^[a-zA-Z0-9_-]{8,128}$/;

function json(body: unknown, status = 200): Response {
  return Response.json(body, { status, headers: { "cache-control": "no-store" } });
}

async function authorizedAdmin(dependencies: BetaAdminDependencies): Promise<Response | null> {
  const accountId = await dependencies.accountId();
  if (accountId === null) return json({ error: "unauthorized" }, 401);
  if (!isBetaAdmin(accountId, dependencies.env)) return json({ error: "forbidden" }, 403);
  return null;
}

function refSecret(env: Record<string, string | undefined>): string | null {
  const secret = env.SESSION_SECRET;
  return typeof secret === "string" && secret.length >= 32 ? secret : null;
}

export function createBetaAdminHandlers(dependencies: BetaAdminDependencies) {
  const { env } = dependencies;
  return {
    async GET(): Promise<Response> {
      const denied = await authorizedAdmin(dependencies);
      if (denied !== null) return denied;
      const secret = refSecret(env);
      if (secret === null) return json({ error: "unavailable" }, 503);
      const store = readAccessStore(betaAccessFilePath(env));
      const waitlist = waitlistFilePath(env);
      const admission = betaAdmissionFilePath(env);
      if (waitlist !== null && admission !== null) {
        try { for (const member of verifiedWaitlistMembers(waitlist)) ensureApplicant(admission, member.id, member.email, member.verifiedAt); } catch { return json({ error: "unavailable" }, 503); }
      }
      return json({
        shareUrl: dependencies.publicOrigin,
        requests: toPublicEntries(store.requests, secret),
        invited: toPublicEntries(store.invited, secret),
        fixedCount: parseBetaAllowedSteamIds(env.BETA_ALLOWED_STEAM_IDS).validIds.size,
        admissions: admission === null ? [] : listAdmissions(admission).map((entry) => ({ applicantId: entry.applicantId, status: entry.status, at: entry.updatedAt })),
        capacity: { used: parseBetaAllowedSteamIds(env.BETA_ALLOWED_STEAM_IDS).validIds.size + store.invited.length + (admission === null ? 0 : listAdmissions(admission).filter((entry) => entry.status === "claimed").length), maximum: 500 },
      });
    },

    async POST(request: Request): Promise<Response> {
      const denied = await authorizedAdmin(dependencies);
      if (denied !== null) return denied;
      // Acción de la propia pantalla: mismo origen y JSON (un formulario de otro sitio no puede mandar esto).
      const origin = request.headers.get("origin");
      if (dependencies.publicOrigin !== null && origin !== null && origin !== new URL(dependencies.publicOrigin).origin) return json({ error: "forbidden" }, 403);
      if (!(request.headers.get("content-type") ?? "").toLowerCase().startsWith("application/json")) return json({ error: "bad_request" }, 400);
      const secret = refSecret(env);
      if (secret === null) return json({ error: "unavailable" }, 503);
      let body: unknown;
      try {
        body = await request.json();
      } catch {
        return json({ error: "bad_request" }, 400);
      }
      const { action, ref, applicantId } = (typeof body === "object" && body !== null ? body : {}) as { action?: unknown; ref?: unknown; applicantId?: unknown };
      if (typeof action !== "string" || !ACTIONS.has(action)) return json({ error: "bad_request" }, 400);
      if (typeof applicantId === "string" && APPLICANT_PATTERN.test(applicantId)) {
        const admission = betaAdmissionFilePath(env);
        if (admission === null) return json({ error: "unavailable" }, 503);
        try {
          const result = admissionAction(admission, action as AccessAction, applicantId, dependencies.now());
          if (result.kind === "approved") return json({ ok: true, claimToken: result.claimToken });
          return result.kind === "rejected" || result.kind === "revoked" ? json({ ok: true }) : json({ error: result.kind }, 409);
        } catch { return json({ error: "unavailable" }, 503); }
      }
      if (typeof ref !== "string" || !REF_PATTERN.test(ref)) return json({ error: "bad_request" }, 400);
      const done = applyAccessAction(betaAccessFilePath(env), action as AccessAction, ref, secret, dependencies.now());
      return done ? json({ ok: true }) : json({ error: "not_found" }, 404);
    },
  };
}
