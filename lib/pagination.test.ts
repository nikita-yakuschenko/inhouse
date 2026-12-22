import { describe, expect, it } from "vitest";

import { paginationWindow } from "@/lib/pagination";

describe("paginationWindow", () => {
  it("делит 25 записей на 2 страницы по 20", () => {
    expect(paginationWindow(25, 1, 20)).toEqual({ page: 1, pages: 2, skip: 0 });
    expect(paginationWindow(25, 2, 20)).toEqual({ page: 2, pages: 2, skip: 20 });
  });

  it("не пускает страницу за пределы списка и не берёт мусор из URL", () => {
    expect(paginationWindow(5, 99, 20)).toEqual({ page: 1, pages: 1, skip: 0 });
    expect(paginationWindow(0, 3, 20)).toEqual({ page: 1, pages: 1, skip: 0 });
    expect(paginationWindow(40, Number.NaN, 20)).toEqual({ page: 1, pages: 2, skip: 0 });
  });
});
