/** Короткие русские слова, которые не должны оставаться в конце строки. */
const SHORT_WORDS = new Set([
  "в",
  "во",
  "на",
  "по",
  "за",
  "из",
  "от",
  "до",
  "у",
  "к",
  "с",
  "со",
  "о",
  "об",
  "при",
  "для",
  "про",
  "над",
  "под",
  "без",
  "через",
  "не",
  "ни",
  "и",
  "а",
  "но",
  "что",
  "как",
  "или",
  "же",
  "бы",
  "ли",
  "то",
  "та",
  "тот",
  "эта",
  "этот",
]);

const SHORT_WORD = /(^|[ \u00A0(«„"])([А-Яа-яЁё]+) /g;

/**
 * Приклеивает короткое слово к следующему неразрывным пробелом.
 * Не трогает значения (номера, id) — вызывать только на подписях.
 */
export function withNoBreakSpaces(text: string): string {
  let result = text;
  let previous: string;

  do {
    previous = result;
    result = result.replace(SHORT_WORD, (match, before: string, word: string) =>
      SHORT_WORDS.has(word.toLowerCase()) ? `${before}${word}\u00A0` : match,
    );
    // Повторный проход нужен для цепочек коротких слов («и в доме»).
  } while (result !== previous);

  return result;
}
