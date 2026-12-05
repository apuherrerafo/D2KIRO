import "@/test-support/happy-dom";
import { act, cleanup, render, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it } from "bun:test";
import { LandingWaitlist } from "./LandingWaitlist";

const originalFetch = globalThis.fetch;

afterEach(() => {
  cleanup();
  globalThis.fetch = originalFetch;
  delete window.turnstile;
});

it("opens the protected signup, requires the challenge, and submits its token", async () => {
  let solve: (token: string) => void = () => {};
  let body: unknown;
  window.turnstile = { render: (_container, options) => { solve = options.callback as (token: string) => void; return "widget"; }, remove: () => {} };
  globalThis.fetch = (async (_url: string, init: { body: string }) => { body = JSON.parse(init.body); return Response.json({ status: "check_inbox" }, { status: 202 }); }) as unknown as typeof fetch;
  const user = userEvent.setup({ document: window.document });
  const view = render(<LandingWaitlist siteKey="site" />);
  await user.click(view.getByRole("button", { name: "Join the waitlist" }));
  const email = view.getByTestId("waitlist-email");
  expect(document.activeElement).toBe(email);
  await user.type(email, "fan@example.com");
  const submit = view.getByTestId("waitlist-submit") as HTMLButtonElement;
  expect(submit.disabled).toBe(true);
  act(() => solve("token"));
  await user.click(submit);
  await waitFor(() => expect(view.getByTestId("waitlist-signup-done")).toBeDefined());
  expect(body).toEqual({ email: "fan@example.com", website: "", turnstileToken: "token" });
});
