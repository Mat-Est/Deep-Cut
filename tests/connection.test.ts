import { describe, expect, it } from "vitest";
import {
  type Connection,
  type KeyValueStorage,
  clearConnections,
  loadConnections,
  maskKey,
  saveConnections,
} from "../src/auth/connection";

function memoryStorage(): KeyValueStorage & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    get: (k) => data.get(k) ?? null,
    set: (k, v) => void data.set(k, v),
    remove: (k) => void data.delete(k),
  };
}

const gemini: Connection = {
  provider: "gemini",
  model: "gemini-3.8-flash",
  modelLabel: "Gemini 3.8 Flash",
  apiKey: "k1",
};
const groq: Connection = {
  provider: "groq",
  model: "openai/gpt-oss-120b",
  modelLabel: "GPT-OSS 120B",
  apiKey: "k2",
};

describe("connections storage", () => {
  it("round-trips a main AI and its backup, then clears everything", () => {
    const storage = memoryStorage();
    expect(loadConnections(storage)).toEqual([]);
    saveConnections(storage, [gemini, groq]);
    expect(loadConnections(storage)).toEqual([gemini, groq]);
    clearConnections(storage);
    expect(loadConnections(storage)).toEqual([]);
    expect(storage.data.size).toBe(0);
  });

  it("migrates the single connection saved by earlier versions", () => {
    const storage = memoryStorage();
    storage.set(
      "deep-cut:connection",
      JSON.stringify({ provider: "anthropic", model: "claude-opus-5-5", apiKey: "k" }),
    );
    expect(loadConnections(storage)).toMatchObject([
      { provider: "anthropic", modelLabel: "claude-opus-5-5" },
    ]);
    saveConnections(storage, loadConnections(storage));
    expect(storage.data.has("deep-cut:connection")).toBe(false);
  });

  it("drops invalid entries and survives corrupted data", () => {
    const storage = memoryStorage();
    storage.set(
      "deep-cut:connections",
      JSON.stringify([gemini, { provider: "gemini", apiKey: "no-model" }, { provider: "x" }]),
    );
    expect(loadConnections(storage)).toEqual([gemini]);
    storage.set("deep-cut:connections", "{not json");
    expect(loadConnections(storage)).toEqual([]);
  });

  it("masks keys", () => {
    expect(maskKey("AQ.Ab8RN6abcdefghijk-WXYZ")).toBe("AQ.Ab8R…WXYZ");
    expect(maskKey("short")).toBe("••••");
  });
});
