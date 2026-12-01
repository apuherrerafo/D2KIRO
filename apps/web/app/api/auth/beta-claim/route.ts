import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { getCanonicalOrigin } from "@/lib/canonical-origin";

const CLAIM = /^[A-Za-z0-9_-]{43}$/;

/** Stores an approved invite only in an httpOnly, short-lived cookie before Steam proves ownership. */
export async function GET(request: Request) {
  const token = new URL(request.url).searchParams.get("token");
  const origin = getCanonicalOrigin();
  if (origin === null || token === null || !CLAIM.test(token)) return new Response("Invalid beta invitation", { status: 400 });
  (await cookies()).set("d2k_beta_claim", token, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", maxAge: 15 * 60, path: "/" });
  return NextResponse.redirect(new URL("/api/auth/steam/login", origin));
}
