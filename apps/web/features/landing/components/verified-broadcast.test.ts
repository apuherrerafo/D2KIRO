import { expect, test } from "bun:test";
import { projectReportedBroadcast, projectReviewedBroadcast, projectReviewedBroadcasts } from "./verified-broadcast";

const now = Date.parse("2030-01-01T12:00:00Z");
const review = { seriesId: "42", matchId: "900", channel: "esl_dota2ember", teams: ["Alpha", "Beta"], reviewedAt: new Date(now - 10_000).toISOString(), method: "human-video" };
const feed = { schema: "live-matches/v1", state: "reported", partial: false, observedAt: new Date(now).toISOString(), expiresAt: new Date(now + 90_000).toISOString(), tournaments: ["Test League"], series: [{ seriesId: "42", tournament: "Test League", teams: ["Alpha", "Beta"], score: [0, 0], map: { status: "reported", matchId: "900" }, broadcast: "unverified" }] };

test("a recent human video review of the same active map exposes the selected channel", () => {
  expect(projectReviewedBroadcast(review, feed, now)).toMatchObject({ state: "verified", channel: "esl_dota2ember", teams: ["Alpha", "Beta"] });
});

test("a human-reviewed tournament channel remains available between maps and between series", () => {
  const channel = { method: "human-video", scope: "tournament", channel: "esl_dota2ember", tournament: "Test League", reviewedAt: new Date(now - 10_000).toISOString() };
  const result = projectReviewedBroadcasts({ reviews: [channel] }, { ...feed, state: "none", series: [] }, now);
  expect(result.state).toBe("verified");
  if (result.state === "verified") expect(result.channels[0]).toMatchObject({ channel: "esl_dota2ember", tournament: "Test League", teams: null });
});

test("several independent reviewed channels can be offered without inventing match identities", () => {
  const base = { method: "human-video", scope: "tournament", tournament: "Test League", reviewedAt: new Date(now - 10_000).toISOString() };
  const result = projectReviewedBroadcasts({ reviews: [{ ...base, channel: "esl_dota2ember" }, { ...base, channel: "esl_dota2storm" }] }, null, now);
  expect(result.state).toBe("verified");
  if (result.state === "verified") expect(result.channels.map(c => c.channel)).toEqual(["esl_dota2ember", "esl_dota2storm"]);
});

test("loss of map confirmation removes the matchup but preserves the reviewed tournament channel", () => {
  const eventReview = { ...review, scope: "tournament", tournament: "Test League" };
  const active = projectReviewedBroadcasts({ reviews: [eventReview] }, feed, now);
  expect(active.state).toBe("verified");
  if (active.state === "verified") expect(active.channels[0]).toMatchObject({ teams: ["Alpha", "Beta"], seriesId: "42" });
  const between = projectReviewedBroadcasts({ reviews: [eventReview] }, { ...feed, series: [{ ...feed.series[0], map: { status: "unknown" } }] }, now);
  expect(between.state).toBe("verified");
  if (between.state === "verified") expect(between.channels[0]).toMatchObject({ channel: "esl_dota2ember", teams: null, seriesId: null });
});

test("expired or conflicting reviews never expose a tournament channel", () => {
  const base = { method: "human-video", scope: "tournament", tournament: "Test League", reviewedAt: new Date(now - 10_000).toISOString(), channel: "esl_dota2ember" };
  expect(projectReviewedBroadcasts({ reviews: [{ ...base, reviewedAt: new Date(now - 120_000).toISOString() }] }, feed, now).state).toBe("unknown");
  expect(projectReviewedBroadcasts({ reviews: [base, { ...base, tournament: "Other League" }] }, feed, now).state).toBe("unknown");
});

test("expired, future, mismatched, unsafe or unavailable evidence cannot expose a stream", () => {
  for (const bad of [null, { ...review, reviewedAt: new Date(now - 120_000).toISOString() }, { ...review, reviewedAt: new Date(now + 1000).toISOString() }, { ...review, teams: ["Alpha", "Other"] }, { ...review, channel: "evil.example/path" }, { ...review, method: "name-match" }]) {
    expect(projectReviewedBroadcast(bad, feed, now).state).toBe("unknown");
  }
  expect(projectReviewedBroadcast(review, { ...feed, state: "unknown" }, now).state).toBe("unknown");
  expect(projectReviewedBroadcast(review, { ...feed, series: [{ ...feed.series[0], map: { status: "unknown" } }] }, now).state).toBe("unknown");
  expect(projectReviewedBroadcast(review, { ...feed, series: [{ ...feed.series[0], map: { status: "reported", matchId: "901" } }] }, now).state).toBe("unknown");
  expect(projectReviewedBroadcast(review, { ...feed, expiresAt: new Date(now).toISOString() }, now).state).toBe("unknown");
});


test("reported tournament channels contain no invented match and expire", () => {
  const input = { state: "reported", observedAt: new Date(now - 1000).toISOString(), expiresAt: new Date(now + 59_000).toISOString(), channels: [{ channel: "esl_dota2" }] };
  expect(projectReportedBroadcast(input, now)).toMatchObject({ state: "reported", channels: [{ channel: "esl_dota2", teams: null, seriesId: null }] });
  expect(projectReportedBroadcast(input, now + 60_000)).toEqual({ state: "unknown" });
  expect(projectReportedBroadcast({ ...input, channels: [{ channel: "unrelated_channel" }] }, now)).toEqual({ state: "unknown" });
});
