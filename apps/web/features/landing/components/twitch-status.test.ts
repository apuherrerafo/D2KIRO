import { describe, expect, test } from "bun:test";
import { classifyTwitchStream } from "./twitch-status";

describe("Twitch observation", () => {
  test("excludes replay titles without claiming a match is verified", () => {
    for (const title of ["HIGHLIGHTS: YANDEX vs PARIVISION", "Replay DreamLeague", "VOD DreamLeague"]) {
      expect(classifyTwitchStream({ data: [{ user_login: "esl_dota2", type: "live", game_id: "29595", title }] })).toBe("excluded");
    }
    expect(classifyTwitchStream({ data: [{ user_login: "esl_dota2", type: "live", game_id: "29595", title: "DreamLeague LIVE" }] })).toBe("candidate");
  });
  test("treats offline and malformed observations separately", () => {
    expect(classifyTwitchStream({ data: [] })).toBe("offline");
    expect(classifyTwitchStream({ data: [{ user_login: "other", type: "live", game_id: "29595", title: "LIVE" }] })).toBe("unknown");
    expect(classifyTwitchStream({ data: [{ user_login: "esl_dota2", type: "live", game_id: "other", title: "LIVE" }] })).toBe("excluded");
    expect(classifyTwitchStream({ data: [{}] })).toBe("unknown");
    expect(classifyTwitchStream({ data: [{}, {}] })).toBe("unknown");
  });
});
