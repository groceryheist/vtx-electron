// UI language handling. The original app localized some strings into all seven
// languages, some into English/Japanese/Chinese, and some only into
// English/Japanese. `L` mirrors that: pass as many translations as exist and
// anything missing falls back to English.

export const LANGUAGES = ['English', '日本語', '中文', 'Українська', 'Русский', '한국어', 'Español'];
export const LANGUAGE_CODES = ['en', 'ja', 'zh', 'uk', 'ru', 'ko', 'es'];

let current = 0;

export function setUiLanguage(index) {
  current = Math.max(0, Math.min(LANGUAGES.length - 1, index | 0));
}
export function uiLanguage() { return current; }
export function isJapanese() { return current === 1; }
export function isChinese() { return current === 2; }

/** L(en, ja, zh, uk, ru, ko, es) with English fallback for missing entries. */
export function L(en, ...rest) {
  const value = current === 0 ? en : rest[current - 1];
  return value === undefined || value === null ? en : value;
}

/** Same as L but for a specific language index (used by content builders). */
export function pick(index, en, ...rest) {
  const value = index === 0 ? en : rest[index - 1];
  return value === undefined || value === null ? en : value;
}
