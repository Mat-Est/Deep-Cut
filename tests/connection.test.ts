import { describe, expect, it } from "vitest";
import {
  type KeyValueStorage,
  clearConnection,
  loadConnection,
  maskKey,
  saveConnection,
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

describe("connection storage", () => {
  it("round-trips a connection and clears it", () => {
    const storage = memoryStorage();
    expect(loadConnection(storage)).toBeNull();
    saveConnection(storage, { provider: "anthropic", model: "claude-opus-5-5", apiKey: "k" });
    expect(loadConnection(storage)).toEqual({
      provider: "anthropic",
      model: "claude-opus-5-5",
      apiKey: "k",
    });
    clearConnection(storage);
    expect(loadConnection(storage)).toBeNull();
    expect(storage.data.size).toBe(0);
  });

  it("treats corrupted or incomplete data as not connected", () => {
    const storage = memoryStorage();
    storage.set("deep-cut:connection", "{not json");
    expect(loadConnection(storage)).toBeNull();
    storage.set("deep-cut:connection", JSON.stringify({ provider: "anthropic" }));
    expect(loadConnection(storage)).toBeNull();
  });

  it("falls back to the default model", () => {
    const storage = memoryStorage();
    storage.set("deep-cut:connection", JSON.stringify({ provider: "anthropic", apiKey: "k" }));
    expect(loadConnection(storage)?.model).toBe("claude-opus-5-5");
  });

  it("masks keys", () => {
    expect(maskKey("sk-ant-api03-abcdefghijklmnop-WXYZ")).toBe("sk-ant-…WXYZ");
    expect(maskKey("short")).toBe("••••");
  });
});
