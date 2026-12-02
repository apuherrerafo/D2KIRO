import type { MetadataRoute } from "next";
import { CONTENT_ITEMS } from "@/content";
import { getCanonicalOrigin } from "@/lib/canonical-origin";

// `PUBLIC_BASE_URL` is deployment configuration. Resolve it at request time so the sitemap never
// bakes a local or absent build-time origin into a production artifact.
export const dynamic = "force-dynamic";

function absoluteUrl(origin: string, path: string): string {
  return new URL(path, `${origin}/`).toString();
}

export default function sitemap(): MetadataRoute.Sitemap {
  const origin = getCanonicalOrigin();
  if (origin === null) return [];
  const editorial = CONTENT_ITEMS.map((item) => ({
    url: absoluteUrl(origin, `/blog/${item.slug}`),
    lastModified: item.updatedAt,
    changeFrequency: "monthly" as const,
    priority: 0.7,
  }));
  return [
    { url: absoluteUrl(origin, "/"), changeFrequency: "weekly", priority: 1 },
    { url: absoluteUrl(origin, "/blog"), changeFrequency: "weekly", priority: 0.8 },
    { url: absoluteUrl(origin, "/discover"), changeFrequency: "weekly", priority: 0.8 },
    ...editorial,
  ];
}
