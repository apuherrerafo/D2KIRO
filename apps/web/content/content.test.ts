import { describe, expect, it } from "bun:test";
import { CONTENT_ITEMS, getContentBySlug } from "./index";

describe("initial editorial content", () => {
  it("ships one useful item for each launch content format", () => {
    expect(CONTENT_ITEMS.map((item) => item.type)).toEqual([
      "patch-analysis",
      "pro-scene",
      "news",
      "guide",
      "original-analysis",
      "community-feed",
    ]);
  });

  it("keeps every published path stable and versioned", () => {
    const slugs = CONTENT_ITEMS.map((item) => item.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
    expect(CONTENT_ITEMS.every((item) => item.version === "1.0.0" && item.body.length >= 2)).toBe(true);
    expect(getContentBySlug("draft-basics")).toMatchObject({ type: "guide", slug: "draft-basics" });
  });
});
