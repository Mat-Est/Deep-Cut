/**
 * Tiny i18n helper (no library: we only need key lookup + {placeholders}).
 * French is the default language; English is available.
 */
import fr from "./fr.json";
import en from "./en.json";

export type Language = "fr" | "en";
export type MessageKey = keyof typeof fr;

// `satisfies` makes TypeScript fail the build if en.json misses a key from fr.json.
const dictionaries = { fr, en: en satisfies Record<MessageKey, string> } as const;

export const DEFAULT_LANGUAGE: Language = "fr";

let current: Language = DEFAULT_LANGUAGE;

export function setLanguage(lang: Language): void {
  current = lang;
}

export function getLanguage(): Language {
  return current;
}

/** Normalise any value (stored setting, Spotify locale...) to a supported language. */
export function toLanguage(value: string | null | undefined): Language {
  return value?.toLowerCase().startsWith("en") ? "en" : DEFAULT_LANGUAGE;
}

/**
 * Translate a key, replacing `{name}`-style placeholders.
 * Unknown placeholders are left untouched so mistakes stay visible.
 */
export function t(key: MessageKey, vars: Record<string, string | number> = {}): string {
  const template = dictionaries[current][key];
  return template.replace(/\{(\w+)\}/g, (match, name: string) =>
    name in vars ? String(vars[name]) : match,
  );
}
