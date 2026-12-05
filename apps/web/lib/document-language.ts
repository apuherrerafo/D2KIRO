const ENGLISH_PATHS = new Set(["/about", "/blog", "/contact", "/faq", "/how-it-works", "/methodology", "/privacy", "/terms", "/waitlist", "/waitlist/confirm"]);

export function languageForPath(pathname: string, signedIn: boolean): "en" | "es" {
  if (pathname === "/") return signedIn ? "es" : "en";
  return ENGLISH_PATHS.has(pathname) ? "en" : "es";
}
