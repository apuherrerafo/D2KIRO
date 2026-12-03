import { afterEach, describe, expect, test } from "bun:test";
import { LANDING_METADATA } from "../features/landing/metadata";
import robots from "./robots";
import sitemap from "./sitemap";

const ORIGINAL_BASE_URL = process.env.PUBLIC_BASE_URL;

function restoreBaseUrl() {
  if (ORIGINAL_BASE_URL === undefined) delete process.env.PUBLIC_BASE_URL;
  else process.env.PUBLIC_BASE_URL = ORIGINAL_BASE_URL;
}

afterEach(restoreBaseUrl);

describe("robots y sitemap sin dirección utilizable", () => {
  test("una dirección configurada pero inválida no publica ninguna URL", () => {
    process.env.PUBLIC_BASE_URL = "no-es-una-direccion";
    expect(sitemap()).toEqual([]);
    expect(robots().sitemap).toBeUndefined();
  });
});

describe("tarjeta de la portada", () => {
  test("se comparte como tarjeta grande con la marca", () => {
    expect(LANDING_METADATA.twitter).toMatchObject({ card: "summary_large_image", title: "ggcopilot — Draft coach for Dota 2" });
    expect(LANDING_METADATA.openGraph).toMatchObject({ siteName: "ggcopilot", type: "website" });
    expect(LANDING_METADATA.alternates?.canonical).toBe("/");
  });
});
