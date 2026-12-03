import { getCanonicalOrigin } from "@/lib/canonical-origin";
import { redeemDraftInvitation } from "@/lib/identity-service";

const TOKEN = /^[A-Za-z0-9_-]{43}$/;

export async function POST(request: Request) {
  const origin = getCanonicalOrigin();
  if (origin === null || request.headers.get("origin") !== new URL(origin).origin) return Response.json({ error: "forbidden" }, { status: 403 });
  const body = await request.json().catch(() => null) as { token?: unknown } | null;
  if (typeof body?.token !== "string" || !TOKEN.test(body.token)) return Response.json({ error: "invalid_link" }, { status: 400 });
  const result = await redeemDraftInvitation(body.token, Date.now());
  if (result?.kind === "admitted") return Response.json({ status: "admitted" });
  if (result?.kind === "expired") return Response.json({ error: "expired_link" }, { status: 410 });
  return Response.json({ error: "invalid_link" }, { status: 400 });
}
