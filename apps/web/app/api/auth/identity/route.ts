import { NextResponse } from "next/server";
import { deleteIdentityAccount, unsubscribeIdentityAccount } from "@/lib/identity-service";
import { getSession, renewSessionIfNeeded } from "@/lib/session";

export async function POST(request: Request) {
  const session = await getSession();
  if (!await renewSessionIfNeeded(session)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const body = await request.json().catch(() => null) as { action?: unknown } | null;
  if (body?.action !== "unsubscribe" && body?.action !== "delete") return NextResponse.json({ error: "bad_request" }, { status: 400 });
  const result = body.action === "unsubscribe" ? await unsubscribeIdentityAccount(session.accountId, Date.now()) : await deleteIdentityAccount(session.accountId);
  if (result?.kind !== undefined && result.kind !== "ok") return NextResponse.json({ error: "unavailable" }, { status: 503 });
  session.destroy();
  return NextResponse.json({ ok: true });
}
