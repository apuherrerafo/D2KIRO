import { expect, test } from "bun:test";
import { GET } from "./route";

test("the manual broadcast route is unavailable outside development", async () => {
  const environment: Record<string, string | undefined> = process.env;
  const previous = environment.NODE_ENV;
  try {
    environment.NODE_ENV = "production";
    expect((await GET()).status).toBe(404);
  } finally {
    if (previous === undefined) delete environment.NODE_ENV;
    else environment.NODE_ENV = previous;
  }
});
