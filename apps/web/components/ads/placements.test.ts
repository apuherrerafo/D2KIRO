import { describe, expect, it } from "bun:test";
import { canActivateNetworkAd } from "./network";
import { AD_PLACEMENTS, isSafeAdDestination } from "./placements";

describe("advertising placements", () => {
  it("reserves reusable placements for Home, LIVE and content without a network", () => {
    expect(Object.keys(AD_PLACEMENTS)).toEqual(["home-inline", "live-sidebar", "content-inline"]);
    expect(Object.values(AD_PLACEMENTS).every((placement) => placement.campaign === "d2copilot")).toBe(true);
  });

  it("allows only relative or HTTPS campaign destinations", () => {
    expect(isSafeAdDestination("/waitlist")).toBe(true);
    expect(isSafeAdDestination("https://partner.example/campaign")).toBe(true);
    expect(isSafeAdDestination("javascript:alert(1)")).toBe(false);
    expect(isSafeAdDestination("//untrusted.example")).toBe(false);
    expect(isSafeAdDestination("/\\untrusted.example")).toBe(false);
  });

  it("cannot activate a future network before advertising consent", () => {
    const adapter = { mount: () => undefined };
    expect(canActivateNetworkAd(false, adapter)).toBe(false);
    expect(canActivateNetworkAd(true, null)).toBe(false);
    expect(canActivateNetworkAd(true, adapter)).toBe(true);
  });
});
