import { describe, expect, test } from "bun:test";
import { paginateMatches } from "./pagination";

describe("match pagination", () => {
  test("shows at most 12 and reaches each entry once", () => {
    const entries = Array.from({ length: 27 }, (_, index) => index);
    expect(paginateMatches(entries, 1).items).toEqual(entries.slice(0, 12));
    expect(paginateMatches(entries, 2).items).toEqual(entries.slice(12, 24));
    expect(paginateMatches(entries, 3).items).toEqual(entries.slice(24));
  });
  test("clamps current page when the list changes or becomes empty", () => {
    expect(paginateMatches([1, 2], 3)).toMatchObject({ page: 1, pages: 1, items: [1, 2] });
    expect(paginateMatches([], 2)).toMatchObject({ page: 1, pages: 1, items: [] });
  });
});
