import { isSessionStillAllowed } from "./beta-access";
import { parseBetaAllowedSteamIds } from "./beta-allowlist";
import { hasDraftAccess } from "./identity-service";

type Env = Record<string, string | undefined>;

/** La sesión no concede Draft por sí sola: respeta lista fija y grants revocables. */
export async function canAccessBetaSession(
  accountId: number,
  env: Env = process.env,
  lookup: (accountId: number) => Promise<{ kind: string } | null> = hasDraftAccess,
): Promise<boolean> {
  if (parseBetaAllowedSteamIds(env.BETA_ALLOWED_STEAM_IDS).malformed) return false;
  if (isSessionStillAllowed(accountId, env)) return true;
  return (await lookup(accountId))?.kind === "admitted";
}
