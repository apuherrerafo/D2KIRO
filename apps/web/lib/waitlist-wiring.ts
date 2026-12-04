import { getCanonicalOrigin } from "./canonical-origin";
import { createWaitlistHandlers } from "./waitlist-handler";
import { createResendMailer } from "./waitlist-mailer";
import { createTurnstileVerifier } from "./waitlist-turnstile";

/** Las dependencias reales de las rutas `/api/waitlist*`. */
export function waitlistHandlers() {
  return createWaitlistHandlers({
    env: process.env,
    publicOrigin: getCanonicalOrigin(),
    now: Date.now,
    mailer: createResendMailer(process.env),
    turnstile: createTurnstileVerifier(process.env),
  });
}
