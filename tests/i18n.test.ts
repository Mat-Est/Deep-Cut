import { afterEach, describe, expect, it } from "vitest";
import { DEFAULT_LANGUAGE, setLanguage, t, toLanguage } from "../src/i18n";
import fr from "../src/i18n/fr.json";
import en from "../src/i18n/en.json";

afterEach(() => setLanguage(DEFAULT_LANGUAGE));

describe("i18n", () => {
  it("defaults to French", () => {
    expect(DEFAULT_LANGUAGE).toBe("fr");
    expect(t("drawer.close")).toBe("Fermer");
  });

  it("switches to English", () => {
    setLanguage("en");
    expect(t("drawer.close")).toBe("Close");
  });

  it("replaces placeholders and keeps unknown ones visible", () => {
    expect(t("quota.remaining", { remaining: 38, limit: 50 })).toBe(
      "38 / 50 requêtes restantes aujourd'hui",
    );
    expect(t("quota.remaining", { remaining: 38 })).toBe(
      "38 / {limit} requêtes restantes aujourd'hui",
    );
  });

  it("has the same keys in every language", () => {
    expect(Object.keys(en).sort()).toEqual(Object.keys(fr).sort());
  });

  it("maps locales to supported languages", () => {
    expect(toLanguage("en-GB")).toBe("en");
    expect(toLanguage("fr-FR")).toBe("fr");
    expect(toLanguage("de")).toBe("fr");
    expect(toLanguage(null)).toBe("fr");
  });
});
