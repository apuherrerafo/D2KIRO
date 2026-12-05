import { expect, test } from "bun:test";
import { GET } from "./route";

test("the route fails closed without credentials and never exposes secrets", async () => {
  const id = process.env.TWITCH_CLIENT_ID;
  const secret = process.env.TWITCH_CLIENT_SECRET;
  delete process.env.TWITCH_CLIENT_ID;
  delete process.env.TWITCH_CLIENT_SECRET;
  try {
    const response = await GET();
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(await response.json()).toEqual({ state: "unknown" });
  } finally {
    if (id !== undefined) process.env.TWITCH_CLIENT_ID = id;
    if (secret !== undefined) process.env.TWITCH_CLIENT_SECRET = secret;
  }
});
