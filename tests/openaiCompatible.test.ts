import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  GROQ,
  OpenAICompatibleProvider,
  listOpenAIModels,
  prettyModelName,
  toOpenAIError,
} from "../src/providers/openaiCompatible";
import { resetAdaptiveOptions } from "../src/providers/stream";

const chunk = (content: string, finish: string | null = null) =>
  `data: ${JSON.stringify({ model: "openai/gpt-oss-120b", choices: [{ delta: { content }, finish_reason: finish }] })}\n\n`;

beforeEach(() => {
  resetAdaptiveOptions();
  vi.spyOn(console, "info").mockImplementation(() => {});
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("Groq (OpenAI-compatible)", () => {
  it("lists chat models, preferred first, without speech/moderation models", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        Response.json({
          data: [
            { id: "whisper-large-v3" },
            { id: "openai/gpt-oss-20b" },
            { id: "meta-llama/llama-prompt-guard-2-22m" },
            { id: "openai/gpt-oss-120b" },
            { id: "old-model", active: false },
          ],
        }),
      ),
    );
    expect(await listOpenAIModels(GROQ, "gsk_x")).toEqual([
      { id: "openai/gpt-oss-120b", label: "GPT-OSS 120B" },
      { id: "openai/gpt-oss-20b", label: "GPT-OSS 20B" },
    ]);
  });

  it("streams an answer with low reasoning effort and the key in a header", async () => {
    const fetchMock = vi.fn<(url: string, init?: RequestInit) => Promise<Response>>(
      async () =>
        new Response(chunk("Hello ") + chunk("world", "stop") + "data: [DONE]\n\n", {
          status: 200,
        }),
    );
    vi.stubGlobal("fetch", fetchMock);
    const provider = new OpenAICompatibleProvider({
      preset: GROQ,
      apiKey: "gsk_secret",
      model: "openai/gpt-oss-120b",
    });
    const deltas: string[] = [];
    const result = await provider.chat({
      system: "S",
      messages: [{ role: "user", text: "hi" }],
      onText: (d) => deltas.push(d),
    });
    expect(result).toMatchObject({ text: "Hello world", truncated: false });
    expect(deltas).toEqual(["Hello ", "world"]);
    // (another call loads the model list in the background, for fallbacks)
    const [url, init] = fetchMock.mock.calls.find(([u]) => u.endsWith("/chat/completions")) ?? [];
    expect(url).toBe("https://api.groq.com/openai/v1/chat/completions");
    expect(url).not.toContain("gsk_secret");
    expect((init?.headers as Record<string, string>).Authorization).toBe("Bearer gsk_secret");
    expect(JSON.parse(String(init?.body))).toMatchObject({
      model: "openai/gpt-oss-120b",
      stream: true,
      reasoning_effort: "low",
      messages: [
        { role: "system", content: "S" },
        { role: "user", content: "hi" },
      ],
    });
  });

  it("maps errors", () => {
    expect(toOpenAIError(401, null).code).toBe("auth");
    expect(toOpenAIError(429, null).code).toBe("rate_limit");
    expect(toOpenAIError(413, null).code).toBe("rate_limit");
    expect(toOpenAIError(503, null).code).toBe("overloaded");
    expect(toOpenAIError(400, { error: { message: "bad" } })).toMatchObject({
      code: "bad_request",
      message: "bad",
    });
  });

  it("names models nicely", () => {
    expect(prettyModelName("qwen/qwen3.8-27b")).toBe("Qwen3.8 27B");
  });
});
