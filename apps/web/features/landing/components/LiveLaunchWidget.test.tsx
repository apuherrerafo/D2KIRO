import "@/test-support/happy-dom";

import { cleanup, render, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, test } from "bun:test";
import { SYNTHETIC_SNAPSHOT } from "@/features/esports-live";
import type { LiveSnapshot } from "@/features/esports-live/types";
import { LiveLaunchWidget } from "./LiveLaunchWidget";

afterEach(cleanup);

function snapshotWith(status: "LIVE" | "SCHEDULED" | "FINISHED"): LiveSnapshot {
  return { ...SYNTHETIC_SNAPSHOT, series: SYNTHETIC_SNAPSHOT.series.filter((series) => series.status === status) };
}

describe("LiveLaunchWidget", () => {
  test("shows loading, live, next, latest result and absence through the existing LIVE showcase", async () => {
    let resolveLoading: (snapshot: LiveSnapshot) => void = () => {};
    const loading = new Promise<LiveSnapshot>((resolve) => {
      resolveLoading = resolve;
    });
    const screen = render(<LiveLaunchWidget eager loader={async () => loading} source="synthetic" />);
    await waitFor(() => expect(screen.container.querySelector('[data-live-state="loading"]')).not.toBeNull());
    resolveLoading(SYNTHETIC_SNAPSHOT);
    await waitFor(() => expect(screen.getByTestId("showcase-match").getAttribute("aria-label")).toContain("Series in progress"));

    cleanup();
    const upcoming = render(<LiveLaunchWidget eager loader={async () => snapshotWith("SCHEDULED")} source="synthetic" />);
    await waitFor(() => expect(upcoming.getByTestId("showcase-match").getAttribute("aria-label")).toContain("Next series"));

    cleanup();
    const result = render(<LiveLaunchWidget eager loader={async () => snapshotWith("FINISHED")} source="synthetic" />);
    await waitFor(() => expect(result.getByTestId("showcase-match").getAttribute("aria-label")).toContain("Latest result"));

    cleanup();
    const empty = render(<LiveLaunchWidget eager loader={async () => ({ ...SYNTHETIC_SNAPSHOT, series: [] })} source="synthetic" />);
    await waitFor(() => expect(empty.getByTestId("showcase-empty")).toBeTruthy());
  });

  test("shows a visible error with a retry affordance", async () => {
    const screen = render(<LiveLaunchWidget eager loader={async () => { throw new Error("offline"); }} source="synthetic" />);
    await waitFor(() => expect(screen.container.querySelector('[data-live-state="error"]')).not.toBeNull());
    expect(screen.getByRole("button", { name: "Retry LIVE" })).toBeTruthy();
  });
});
