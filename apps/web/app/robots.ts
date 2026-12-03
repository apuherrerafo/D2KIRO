import type { MetadataRoute } from "next";
import { getCanonicalOrigin } from "@/lib/canonical-origin";

// Keep robots aligned with the deployment's canonical origin, not with the build machine.
export const dynamic = "force-dynamic";

export default function robots(): MetadataRoute.Robots {
  const origin = getCanonicalOrigin();
  if (origin === null) return { rules: { userAgent: "*", disallow: "/" } };
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/api/", "/admin/", "/settings", "/live-draft", "/draft", "/simulator"] },
    sitemap: new URL("/sitemap.xml", `${origin}/`).toString(),
    host: origin,
  };
}
