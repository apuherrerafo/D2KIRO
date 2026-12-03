import { NextResponse, type NextRequest } from "next/server";
import { mintAccountToken } from "./lib/account-token";
import { isAccountAllowedNow, isBetaAccessEnforced } from "./lib/beta-access";
import { getCanonicalOrigin } from "./lib/canonical-origin";
import { hasDraftAccess } from "./lib/identity-service";
import { getSession, renewSessionIfNeeded, type SessionCookieStore } from "./lib/session";

// TSK-219: Dota's Game State Integration has no session cookie -- its ingest path is public here and
// authenticated by the link token in the engine (app/api/live/gsi/[liveId]/route.ts). Exactly this
// prefix: `/api/live/gsi-config` (the cfg download) still needs a session.
const GSI_INGEST_PREFIX = "/api/live/gsi/";
// Local visual capture (the Player's PC derives hero ids from the Dota window): same public door, same link
// credential, checked by the engine. Facts only -- never a frame.
const VISUAL_INGEST_PREFIX = "/api/live/visual/";
// D2KIRO Companion heartbeat: same public door, same link credential, checked by the engine. Exactly this prefix:
// `/api/live/companion-installer` (the personal download) still needs a session.
const COMPANION_INGEST_PREFIX = "/api/live/companion/";

// Waitlist: las dos pantallas y las dos rutas que cualquiera puede usar sin cuenta. Lista exacta (no prefijo): lo que se agregue debajo de
// ellas exige sesión. Ninguna crea sesión, así que estar en la waitlist no abre nada de lo demás.
const WAITLIST_PUBLIC_PATHS: ReadonlySet<string> = new Set(["/waitlist", "/waitlist/confirm", "/api/waitlist", "/api/waitlist/confirm", "/api/waitlist/invitation"]);
const PUBLIC_CONTENT_PATHS = ["/esports-live", "/blog", "/discover"] as const;
const PUBLIC_METADATA_PATHS: ReadonlySet<string> = new Set(["/robots.txt", "/sitemap.xml"]);
const PUBLIC_ENGINE_PATHS: ReadonlySet<string> = new Set(["/engine/api/esports/live"]);

function isPublicContentPath(pathname: string): boolean {
  return PUBLIC_CONTENT_PATHS.some((path) => pathname === path || pathname.startsWith(`${path}/`));
}

function isPublicPath(pathname: string): boolean {
  return WAITLIST_PUBLIC_PATHS.has(pathname) || PUBLIC_METADATA_PATHS.has(pathname) || PUBLIC_ENGINE_PATHS.has(pathname) || isPublicContentPath(pathname) || pathname === "/" || pathname === "/login" || pathname === "/access-denied" || pathname === "/healthz" || pathname.startsWith("/api/auth/") || pathname.startsWith(GSI_INGEST_PREFIX) || pathname.startsWith(VISUAL_INGEST_PREFIX) || pathname.startsWith(COMPANION_INGEST_PREFIX);
}

const DRAFT_COPILOT_PATHS: readonly string[] = ["/draft", "/live-draft", "/random-draft", "/simulator", "/hero-pool", "/team-groups"];

function isDraftCopilotPath(pathname: string): boolean {
  return DRAFT_COPILOT_PATHS.some((path) => pathname === path || pathname.startsWith(`${path}/`))
    || (isEngineRewrite(pathname) && !PUBLIC_ENGINE_PATHS.has(pathname));
}

function isEngineRewrite(pathname: string): boolean {
  return pathname.startsWith("/engine/");
}

function cookieStoreFor(request: NextRequest, response: NextResponse): SessionCookieStore {
  return {
    get: (name) => request.cookies.get(name),
    set: (name, value, options) => response.cookies.set(name, value, options as never),
  };
}

function loginRedirect(): NextResponse {
  const origin = getCanonicalOrigin();
  if (origin === null) return new NextResponse("Authentication unavailable", { status: 503 });
  return NextResponse.redirect(new URL("/login", origin));
}

function draftAccessRedirect(): NextResponse {
  const origin = getCanonicalOrigin();
  if (origin === null) return new NextResponse("Authentication unavailable", { status: 503 });
  // Keep the public session: lack of beta access must not log a person out of public D2KIRO.
  return NextResponse.redirect(new URL("/access-denied", origin));
}

async function revokedAccessRedirect(request: NextRequest): Promise<NextResponse> {
  const redirect = draftAccessRedirect();
  if (redirect.status !== 307) return redirect;
  (await getSession(cookieStoreFor(request, redirect))).destroy();
  return redirect;
}

// SECURITY-001: ninguna pantalla usa `next/image`, pero `/_next/image` es una ruta pública de Next (el matcher la excluía del gate de
// sesión) y el endpoint de los avisos críticos de sharp/libvips. Se corta acá, antes de cualquier trabajo. Next la reconoce por
// PREFIJO (`startsWith('/_next/image')`), así que el corte hace lo mismo y no depende de que `images.unoptimized` siga en `true`.
const IMAGE_OPTIMIZER_PATH = "/_next/image";

function isImageOptimizerPath(pathname: string): boolean {
  return pathname.startsWith(IMAGE_OPTIMIZER_PATH);
}

export async function proxy(request: NextRequest) {
  if (isImageOptimizerPath(request.nextUrl.pathname)) return new NextResponse(null, { status: 404 });

  if (isPublicPath(request.nextUrl.pathname)) return NextResponse.next();

  const internalSecret = process.env.INTERNAL_AUTH_SECRET;
  if (!internalSecret || internalSecret.length < 32) {
    return new NextResponse("Authentication unavailable", { status: 503 });
  }

  const requestHeaders = new Headers(request.headers);
  const response = NextResponse.next({ request: { headers: requestHeaders } });
  const session = await getSession(cookieStoreFor(request, response));
  if (!await renewSessionIfNeeded(session)) return loginRedirect();

  if (isDraftCopilotPath(request.nextUrl.pathname)) {
    // The established beta allowlist remains a valid admission source while the
    // database-backed invitation lifecycle is rolled out. Check it before the
    // identity service: an empty identity record must not lock out an existing
    // owner or a legacy approved invite merely because the engine is available.
    if (isBetaAccessEnforced() && isAccountAllowedNow(session.accountId)) {
      // The fixed allowlist, beta admins, and legacy approved invitations are
      // already evaluated fail-closed by isAccountAllowedNow.
    } else {
      const access = await hasDraftAccess(session.accountId);
      if (access !== null) {
        if (access.kind !== "admitted") return draftAccessRedirect();
      } else if (isBetaAccessEnforced() && !isAccountAllowedNow(session.accountId)) {
        return revokedAccessRedirect(request);
      }
    }
  }

  if (!isEngineRewrite(request.nextUrl.pathname)) return response;

  requestHeaders.set("x-account-token", mintAccountToken(session.accountId, internalSecret));
  const engineResponse = NextResponse.next({ request: { headers: requestHeaders } });
  for (const cookie of response.cookies.getAll()) engineResponse.cookies.set(cookie);
  return engineResponse;
}

export const config = {
  // Las dos rutas de la waitlist que reciben cuerpo quedan fuera: por el proxy, Next copia en memoria hasta 10 MB y no entrega la
  // petición hasta recibirla entera, antes del tope de 8 KB del handler. Son públicas y se protegen solas, así que aquí no pierden
  // ningún control; cualquier control nuevo de este archivo NO corre para ellas. El `$` deja la exclusión exacta.
  matcher: ["/((?!_next/static|favicon.ico|api/waitlist$|api/waitlist/confirm$|api/waitlist/invitation$).*)"],
};
