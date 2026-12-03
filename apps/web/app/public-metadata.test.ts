import { describe, expect, test } from "bun:test";
import { metadata as login } from "./login/page";
import { metadata as waitlist } from "./waitlist/page";

describe("metadatos de las páginas públicas", () => {
  test("/login lleva título propio y no se indexa", () => {
    expect(login.title).toBe("Entrar · ggcopilot");
    expect(login.robots).toEqual({ index: false });
  });

  test("/waitlist declara su dirección oficial", () => {
    expect(waitlist.title).toBe("Waitlist · ggcopilot");
    expect(waitlist.alternates?.canonical).toBe("/waitlist");
  });
});
