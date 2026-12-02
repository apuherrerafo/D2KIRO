import "@/test-support/happy-dom";

import { cleanup, render, waitFor } from "@testing-library/react";
import { afterEach, expect, test } from "bun:test";
import { EsportsLivePage } from "..";

const originalFetch = globalThis.fetch;

afterEach(() => {
  globalThis.fetch = originalFetch;
  cleanup();
});

function reply(body: unknown): typeof fetch {
  return (async () => Response.json(body)) as unknown as typeof fetch;
}

test("una fuente real vacía declara la cobertura disponible sin sustituirla por un fixture", async () => {
  globalThis.fetch = reply({ matches: [] });
  const screen = render(<EsportsLivePage mode="ok" source="real" tournament={null} view="upcoming" />);

  await waitFor(() => expect(screen.getByTestId("live-source-empty")).toBeTruthy());
  expect(screen.getByTestId("live-source-scope").textContent).toContain("calendario verificable");
  expect(screen.queryByTestId("live-origin-synthetic")).toBeNull();
});

test("un collector deshabilitado se muestra como indisponible, no como calendario vacío", async () => {
  globalThis.fetch = reply({ status: "unavailable", collector: { status: "disabled" }, matches: [] });
  const screen = render(<EsportsLivePage mode="ok" source="real" tournament={null} view="live" />);

  await waitFor(() => expect(screen.getByTestId("live-source-unavailable")).toBeTruthy());
  expect(screen.queryByTestId("live-source-empty")).toBeNull();
});

test("una lectura real atrasada conserva el scoreboard y lo marca como potencialmente viejo", async () => {
  globalThis.fetch = reply({
    matches: [{
      steamMatchId: "stale-1",
      dataStatus: "stale",
      latest: { presentation: { teams: { radiant: { name: "Radiant" }, dire: { name: "Dire" } } }, players: [] },
    }],
  });
  const screen = render(<EsportsLivePage mode="ok" source="real" tournament={null} view="live" />);

  await waitFor(() => expect(screen.getByTestId("live-unconfirmed")).toBeTruthy());
  expect(screen.container.querySelector('[data-flag="STALE_LIVE"]')?.textContent).toContain("último dato puede estar viejo");
  expect(screen.container.querySelector('[data-flag="MAP_INDEX_UNKNOWN"]')).toBeTruthy();
});
