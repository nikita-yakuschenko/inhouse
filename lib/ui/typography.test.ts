import { describe, expect, it } from "vitest";

import { withNoBreakSpaces } from "@/lib/ui/typography";

const NBSP = "\u00A0";

describe("withNoBreakSpaces", () => {
  it("приклеивает короткое слово к следующему", () => {
    expect(withNoBreakSpaces("Проекты компании с расчётом")).toBe(
      `Проекты компании с${NBSP}расчётом`,
    );
  });

  it("обрабатывает цепочку коротких слов", () => {
    expect(withNoBreakSpaces("и в доме")).toBe(`и${NBSP}в${NBSP}доме`);
  });

  it("не трогает длинные слова и значения", () => {
    expect(withNoBreakSpaces("Зав. № домокомплекта")).toBe("Зав. № домокомплекта");
    expect(withNoBreakSpaces("ДГ-125-0001")).toBe("ДГ-125-0001");
  });

  it("идемпотентна", () => {
    const once = withNoBreakSpaces("Открыть расчёт из списка");
    expect(withNoBreakSpaces(once)).toBe(once);
  });
});
