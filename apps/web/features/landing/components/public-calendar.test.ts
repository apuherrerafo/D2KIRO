import { describe, expect, test } from "bun:test";
import { parseCalendar } from "./public-calendar";
const now = Date.parse("2026-12-04T12:00:00Z");
const sample = { status: "available", acquiredAt: new Date(now).toISOString(), matches: [{ id: 7, tournament: "DreamLeague Season 30", leagueId: 20635, startsAt: "2026-12-05T12:00:00Z", teams: ["RISE", "OG"], logos: ["https://cdn-api.pandascore.co/images/team/image/1/logo.png", "https://evil.example/logo.png"] }] };
describe("local widget calendar", () => {
  test("accepts fresh upcoming matches and removes started matches", () => {
    expect(parseCalendar(sample, now).matches).toHaveLength(1);
    expect(parseCalendar(sample, now).matches[0].logos).toEqual(["/api/local-team-logo?match=7&team=0", null]);
    expect(parseCalendar(sample, Date.parse("2026-12-05T12:00:00Z")).status).toBe("unavailable");
    expect(parseCalendar({ ...sample, matches: [{ ...sample.matches[0], startsAt: new Date(now).toISOString() }] }, now).matches).toHaveLength(0);
  });
  test("rejects stale, future, malformed and unavailable responses", () => {
    expect(parseCalendar(sample, now + 600_000).status).toBe("unavailable");
    expect(parseCalendar(sample, now - 1).status).toBe("unavailable");
    expect(parseCalendar({ ...sample, status: "unavailable" }, now).matches).toHaveLength(0);
    expect(parseCalendar({ ...sample, matches: [{ ...sample.matches[0], teams: ["TBD", "OG"] }] }, now).matches).toHaveLength(0);
    expect(parseCalendar(null, now).status).toBe("unavailable");
  });
  test("shows scheduled TBD teams without inventing a participant", () => {
    expect(parseCalendar({ ...sample, matches: [{ ...sample.matches[0], teams: ["TBD", "TBD"] }] }, now).matches[0].teams).toEqual(["TBD", "TBD"]);
  });
});
