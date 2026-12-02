import { getCanonicalOrigin } from "@/lib/canonical-origin";
import { registerWaitlist } from "@/lib/identity-waitlist-handler";
import { waitlistHandlers } from "@/lib/waitlist-wiring";

export const dynamic = "force-dynamic";

// Puerta pública: registrar un correo en la waitlist. No abre sesión.
export async function POST(request: Request) {
  // Local compatibility only: production never reads the JSON source after the DB migration.
  if (process.env.NODE_ENV !== "production" && process.env.WAITLIST_FILE) return waitlistHandlers().signup(request);
  return registerWaitlist(request, getCanonicalOrigin());
}
