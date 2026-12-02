import { afterEach, describe, expect, it } from "bun:test";
import "@/test-support/happy-dom";
import { getConsent, setConsent } from "./consent";
import { trackEvent } from "./events";

describe("growth analytics", () => {
  afterEach(() => {
    localStorage.clear();
  });

  it("does not emit measurement before consent", () => {
    const received: Event[] = [];
    function capture(event: Event) {
      received.push(event);
    }
    window.addEventListener("d2copilot:analytics", capture);

    const tracked = trackEvent({ name: "content_viewed", properties: { contentType: "guide", contentId: "draft-basics" } });

    window.removeEventListener("d2copilot:analytics", capture);
    expect(tracked).toBe(false);
    expect(received).toHaveLength(0);
  });

  it("emits a typed, non-identifying event only after its purpose is accepted", () => {
    setConsent({ measurement: true, advertising: false });
    const received: CustomEvent[] = [];
    function capture(event: Event) {
      received.push(event as CustomEvent);
    }
    window.addEventListener("d2copilot:analytics", capture);

    const tracked = trackEvent({ name: "content_viewed", properties: { contentType: "guide", contentId: "draft-basics" } });

    window.removeEventListener("d2copilot:analytics", capture);
    expect(tracked).toBe(true);
    expect(received).toHaveLength(1);
    expect(received[0]?.detail).toMatchObject({
      name: "content_viewed",
      properties: { contentType: "guide", contentId: "draft-basics" },
    });
    expect(JSON.stringify(received[0]?.detail)).not.toContain("account");
  });

  it("keeps advertising disabled when only measurement is accepted", () => {
    setConsent({ measurement: true, advertising: false });

    const tracked = trackEvent({
      name: "ad_impression",
      properties: { placement: "content-inline", campaign: "d2copilot" },
    });

    expect(tracked).toBe(false);
    expect(getConsent()).toEqual({ measurement: true, advertising: false });
  });
});
