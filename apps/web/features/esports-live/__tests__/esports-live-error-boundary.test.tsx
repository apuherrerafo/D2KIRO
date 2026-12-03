import "@/test-support/happy-dom";

import { cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, describe, expect, spyOn, test } from "bun:test";
import EsportsLiveError from "@/app/esports-live/error";

afterEach(cleanup);

// Hallazgo MEDIA de la revisión independiente (Codex) sobre b2471c49: el boundary leía `unstable_retry`, prop que Next 16.4
// ya no entrega (solo `retry` y `reset`, ver node_modules/next/dist/client/components/error-boundary.js), así que
// «Reintentar» llamaba a undefined. Se renderiza con exactamente las props que pasa Next.
describe("error boundary de ggcopilot LIVE", () => {
  test("«Reintentar» llama al `retry` que entrega Next", () => {
    const silence = spyOn(console, "error").mockImplementation(() => undefined);
    let calls = 0;
    function retry() {
      calls += 1;
    }
    function reset() {
      throw new Error("no debe usarse reset: no vuelve a pedir la ruta");
    }
    const nextProps = { error: new Error("falla de render"), retry, reset };
    const screen = render(<EsportsLiveError {...nextProps} />);
    expect(screen.container.textContent).toContain("No pudimos mostrar ggcopilot LIVE");
    fireEvent.click(screen.getByRole("button", { name: "Reintentar" }));
    expect(calls).toBe(1);
    silence.mockRestore();
  });
});
