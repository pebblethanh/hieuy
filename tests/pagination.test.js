import { describe, it, expect } from "vitest";
import { paginate, pageNums, pager } from "../src/lib/views.js";

describe("pagination", () => {
  it("keeps short lists on one page", () => {
    expect(paginate(12, 1)).toEqual({ pages: 1, cur: 1, start: 0, end: 12 });
    expect(paginate(0, 1)).toEqual({ pages: 1, cur: 1, start: 0, end: 0 });
    expect(pager(1, 1)).toBe("");
  });
  it("balances pages instead of leaving a short last page", () => {
    expect(paginate(16, 1)).toMatchObject({ pages: 2, start: 0, end: 8 });
    expect(paginate(16, 2)).toMatchObject({ start: 8, end: 16 });
    expect(paginate(23, 2)).toMatchObject({ pages: 2, start: 12, end: 23 });
    expect(paginate(99, 9)).toMatchObject({ pages: 9, start: 88, end: 99 });
  });
  it("clamps bad page numbers", () => {
    expect(paginate(23, 7).cur).toBe(2);
    expect(paginate(23, "x").cur).toBe(1);
    expect(paginate(23, -3).cur).toBe(1);
  });
  it("shortens long page lists with gaps", () => {
    expect(pageNums(1, 5)).toEqual([1, 2, 3, 4, 5]);
    expect(pageNums(5, 9)).toEqual([1, 0, 4, 5, 6, 0, 9]);
    expect(pageNums(1, 9)).toEqual([1, 2, 0, 9]);
  });
  it("renders links or buttons, marking the current page", () => {
    const links = pager(2, 3, (n) => `/chu-de/mxh/${n}`);
    expect(links).toContain('href="/chu-de/mxh/3"');
    expect(links).toMatch(/aria-current="page" aria-label="Trang 2"/);
    expect(pager(1, 3)).toContain('data-pg="2"');
  });
});
