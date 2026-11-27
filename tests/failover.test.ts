import { beforeEach, describe, expect, it, vi } from "vitest";
import { FailoverProvider } from "../src/providers";
import { type LLMProvider, ProviderError } from "../src/providers/types";

const answering = (text: string): LLMProvider => ({
  id: "ok",
  verify: async () => {},
  chat: async (req) => {
    req.onText?.(text);
    return { text, truncated: false, model: "m" };
  },
});
const failing = (code: ProviderError["code"]): LLMProvider => ({
  id: "ko",
  verify: async () => {},
  chat: async () => {
    throw new ProviderError(code, "");
  },
});
const request = { system: "S", messages: [{ role: "user" as const, text: "hi" }] };

beforeEach(() => {
  vi.spyOn(console, "info").mockImplementation(() => {});
});

describe("FailoverProvider (main AI + backup)", () => {
  it("uses the main AI when it answers", async () => {
    const chain = new FailoverProvider([
      { provider: answering("main"), label: "Gemini" },
      { provider: answering("backup"), label: "Groq" },
    ]);
    expect(await chain.chat(request)).toMatchObject({ text: "main" });
  });

  it.each(["overloaded", "rate_limit", "timeout", "network"] as const)(
    "switches to the backup when the main AI fails with %s",
    async (code) => {
      const statuses: unknown[] = [];
      const chain = new FailoverProvider([
        { provider: failing(code), label: "Gemini" },
        { provider: answering("backup"), label: "GPT-OSS 120B (Groq)" },
      ]);
      expect(await chain.chat({ ...request, onStatus: (s) => statuses.push(s) })).toMatchObject({
        text: "backup",
        fallbackModel: "GPT-OSS 120B (Groq)",
      });
      expect(statuses).toEqual([{ type: "switching", from: "Gemini", to: "GPT-OSS 120B (Groq)" }]);
    },
  );

  it("does not hide a wrong key behind the backup", async () => {
    const chain = new FailoverProvider([
      { provider: failing("auth"), label: "Gemini" },
      { provider: answering("backup"), label: "Groq" },
    ]);
    await expect(chain.chat(request)).rejects.toMatchObject({ code: "auth" });
  });
});
