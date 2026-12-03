import type { MetadataRoute } from "next";
import { getCanonicalOrigin } from "@/lib/canonical-origin";

// El origen sale de una variable de runtime: sin esto Next lo congelaría en el build.
export const dynamic = "force-dynamic";

export default function robots(): MetadataRoute.Robots {
  const origin = getCanonicalOrigin();
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/api/", "/engine/"] },
    sitemap: origin === null ? undefined : `${origin}/sitemap.xml`,
  };
}
