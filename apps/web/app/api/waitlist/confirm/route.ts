import { getCanonicalOrigin } from "@/lib/canonical-origin";
import { saveActivation } from "@/lib/activation-session";
import { confirmWaitlist } from "@/lib/identity-waitlist-handler";
import { waitlistHandlers } from "@/lib/waitlist-wiring";

export const dynamic = "force-dynamic";

// Puerta pública: consumir el enlace de verificación. Solo POST, para que un escáner de correo que abre el enlace no lo gaste.
export async function POST(request: Request) {
  if (process.env.NODE_ENV !== "production" && process.env.WAITLIST_FILE) return waitlistHandlers().confirm(request);
  return confirmWaitlist(request, getCanonicalOrigin(), saveActivation);
}
