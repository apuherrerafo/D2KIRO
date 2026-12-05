import type { MetadataRoute } from "next";
import { getCanonicalOrigin } from "@/lib/canonical-origin";

export const dynamic = "force-dynamic";

// Solo páginas que un visitante sin sesión puede ver. `/login` no aporta nada a un buscador.
const INDEXABLE_PATHS = ["/", "/waitlist", "/about", "/blog", "/how-it-works", "/faq", "/methodology"] as const;

export default function sitemap(): MetadataRoute.Sitemap {
  const origin = getCanonicalOrigin();
  if (origin === null) return [];
  return INDEXABLE_PATHS.map((path) => ({ url: `${origin}${path}` }));
}
