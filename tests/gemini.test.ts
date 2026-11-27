import { describe, expect, it } from "vitest";
import {
  filterChatModels,
  parseSse,
  pickDefaultModel,
  toGeminiError,
} from "../src/providers/gemini";

const raw = (name: string, methods = ["generateContent"]) => ({
  name: `models/${name}`,
  displayName: name.toUpperCase(),
  supportedGenerationMethods: methods,
});

describe("Gemini model list", () => {
  const models = filterChatModels([
    raw("gemini-2.5-flash"),
    raw("gemini-3.0-flash"),
    raw("gemini-3.0-flash-lite"),
    raw("gemini-3.0-pro"),
    raw("gemini-3.0-flash-preview-tts"),
    raw("gemini-3.0-flash-image"),
    raw("text-embedding-004", ["embedContent"]),
    raw("gemma-3-27b-it"),
  ]);

  it("keeps only Gemini chat models, newest first", () => {
    expect(models.map((m) => m.id)).toEqual([
      "gemini-3.0-flash",
      "gemini-3.0-flash-lite",
      "gemini-3.0-pro",
      "gemini-2.5-flash",
    ]);
  });

  it("picks the newest stable Flash by default", () => {
    expect(pickDefaultModel(models)?.id).toBe("gemini-3.0-flash");
  });

  it("falls back when there is no stable Flash", () => {
    const only = filterChatModels([raw("gemini-4-flash-preview"), raw("gemini-4-pro")]);
    expect(pickDefaultModel(only)?.id).toBe("gemini-4-flash-preview");
    expect(pickDefaultModel([])).toBeUndefined();
  });
});

describe("parseSse", () => {
  it("returns complete events and keeps the unfinished rest", () => {
    const { events, rest } = parseSse('data: {"a":1}\r\n\r\ndata: {"b":2}\n\ndata: {"c"');
    expect(events).toEqual(['{"a":1}', '{"b":2}']);
    expect(rest).toBe('data: {"c"');
  });
});

describe("toGeminiError", () => {
  it("detects an invalid key from the structured reason", () => {
    const body = {
      error: {
        code: 400,
        message: "API key not valid.",
        status: "INVALID_ARGUMENT",
        details: [{ reason: "API_KEY_INVALID" }],
      },
    };
    expect(toGeminiError(400, body).code).toBe("auth");
  });

  it.each([
    [403, "permission"],
    [404, "not_found"],
    [429, "rate_limit"],
    [503, "overloaded"],
    [400, "bad_request"],
    [418, "unknown"],
  ])("maps HTTP %i to %s", (status, code) => {
    expect(toGeminiError(status, { error: { message: "m" } }).code).toBe(code);
  });
});
