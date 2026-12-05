import { waitlistHandlers } from "@/lib/waitlist-wiring";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  return waitlistHandlers().remove(request);
}
