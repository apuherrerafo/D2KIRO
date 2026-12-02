import { getCanonicalOrigin } from "./canonical-origin";
import { createWaitlistHandlers } from "./waitlist-handler";
import { createResendMailer } from "./waitlist-mailer";

/** Las dependencias reales de las rutas `/api/waitlist*`. */
export function waitlistHandlers() {
  // The file-backed PR #176 flow is retained only for the one-time importer during the DB migration.
  // Real delivery remains closed until the DB routes, unsubscribe and scheduled purge are configured.
  const deliveryAllowed = process.env.NODE_ENV !== "production" || process.env.IDENTITY_EMAIL_DELIVERY_ENABLED === "true";
  return createWaitlistHandlers({
    env: process.env,
    publicOrigin: getCanonicalOrigin(),
    now: Date.now,
    mailer: deliveryAllowed ? createResendMailer(process.env) : null,
  });
}
