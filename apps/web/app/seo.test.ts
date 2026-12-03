import { afterEach, describe, expect, it } from "bun:test";
import robots from "./robots";
import sitemap from "./sitemap";

const originalPublicBaseUrl = process.env.PUBLIC_BASE_URL;

afterEach(() => {
  if (originalPublicBaseUrl === undefined) delete process.env.PUBLIC_BASE_URL;
  else process.env.PUBLIC_BASE_URL = originalPublicBaseUrl;
});

describe("public discovery SEO", () => {
  it("publishes only editorial and discovery routes in the sitemap", () => {
    const urls = sitemap().map((entry) => entry.url);
    expect(urls).toContain("http://localhost:3000/blog");
    expect(urls).toContain("http://localhost:3000/discover");
    expect(urls).toContain("http://localhost:3000/blog/draft-basics");
    expect(urls).not.toContain("http://localhost:3000/live-draft");
  });

  it("points crawlers at the canonical sitemap", () => {
    expect(robots()).toMatchObject({
      sitemap: "http://localhost:3000/sitemap.xml",
      rules: { allow: "/", userAgent: "*" },
    });
  });

  it("resolves SEO URLs from the deployment origin at request time", () => {
    process.env.PUBLIC_BASE_URL = "https://copilot.example/ignored-path";

    expect(sitemap().some((entry) => entry.url === "https://copilot.example/blog/draft-basics")).toBe(true);
    expect(robots()).toMatchObject({ sitemap: "https://copilot.example/sitemap.xml", host: "https://copilot.example" });
  });
});
