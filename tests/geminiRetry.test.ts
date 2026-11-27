import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GeminiProvider, pickFallbackModels } from "../src/providers/gemini";
import { resetAdaptiveOptions } from "../src/providers/stream";

/** One SSE answer from Google, as the real API streams it. */
function sse(text: string): Response {
  const event = { candidates: [{ content: { parts: [{ text }] }, finishReason: "STOP" }] };
  return new Response(`data: ${JSON.stringify(event)}\r\n\r\n`, { status: 200 });
}
const httpError =
  (status: number, extra: object = {}) =>
  () =>
    new Response(JSON.stringify({ error: { code: status, message: `HTTP ${status}`, ...extra } }), {
      status,
    });
const overloaded = httpError(503);
const quota = httpError(429);
const modelList = () =>
  new Response(
    JSON.stringify({
      models: [
        "gemini-3.8-flash",
        "gemini-3.5-flash-lite",
        "gemini-3.6-flash",
        "gemini-4-hydrogen",
      ].map((id) => ({
        name: `models/${id}`,
        displayName: id.toUpperCase(),
        supportedGenerationMethods: ["generateContent"],
      })),
    }),
    { status: 200 },
  );

interface Call {
  model: string;
  thinking?: string | undefined;
}

/** Route fake responses by model: `answers[modelId]` is a queue of responses. */
function fakeGoogle(answers: Record<string, (() => Response)[]>) {
  const calls: Call[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init?: RequestInit) => {
      if (url.includes("/models?")) return modelList();
      const model = /models\/([^:]+):/.exec(url)?.[1] ?? "?";
      const body = JSON.parse(String(init?.body ?? "{}")) as {
        generationConfig?: { thinkingConfig?: { thinkingLevel?: string } };
      };
      calls.push({ model, thinking: body.generationConfig?.thinkingConfig?.thinkingLevel });
      const next = answers[model]?.shift();
      return next ? next() : overloaded();
    }),
  );
  return calls;
}

const noWait = vi.fn(async () => {});
const provider = (model = "gemini-3.8-flash") =>
  new GeminiProvider({ apiKey: "key", model, modelLabel: "Gemini 3.8 Flash", sleep: noWait });
const ask = (p: GeminiProvider, onStatus?: (s: unknown) => void) =>
  p.chat({
    system: "S",
    messages: [{ role: "user", text: "hi" }],
    ...(onStatus ? { onStatus } : {}),
  });

beforeEach(() => {
  resetAdaptiveOptions();
  vi.spyOn(console, "info").mockImplementation(() => {});
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  noWait.mockClear();
});

describe("Gemini speed settings", () => {
  it("asks for minimal thinking first", async () => {
    const calls = fakeGoogle({ "gemini-3.8-flash": [() => sse("Hello")] });
    expect((await ask(provider())).text).toBe("Hello");
    expect(calls).toEqual([{ model: "gemini-3.8-flash", thinking: "MINIMAL" }]);
  });

  it("falls back to a level the model accepts, and remembers it", async () => {
    const calls = fakeGoogle({
      "gemini-3.8-flash": [
        httpError(400, { status: "INVALID_ARGUMENT" }),
        () => sse("A"),
        () => sse("B"),
      ],
    });
    const p = provider();
    expect((await ask(p)).text).toBe("A");
    expect((await ask(p)).text).toBe("B");
    expect(calls.map((c) => c.thinking)).toEqual(["MINIMAL", "LOW", "LOW"]);
  });
});

describe("Gemini fallbacks", () => {
  it("switches to another Flash model at once when one is overloaded", async () => {
    const calls = fakeGoogle({
      "gemini-3.8-flash": [overloaded],
      "gemini-3.6-flash": [() => sse("From 3.6")],
    });
    const statuses: unknown[] = [];
    const result = await ask(provider(), (s) => statuses.push(s));
    expect(result).toMatchObject({ text: "From 3.6", fallbackModel: "GEMINI-3.6-FLASH" });
    expect(calls.map((c) => c.model)).toEqual(["gemini-3.8-flash", "gemini-3.6-flash"]);
    expect(statuses).toEqual([
      { type: "switching", from: "Gemini 3.8 Flash", to: "GEMINI-3.6-FLASH" },
    ]);
    expect(noWait).not.toHaveBeenCalled();
  });

  it("switches model when the free quota is used up", async () => {
    fakeGoogle({ "gemini-3.8-flash": [quota], "gemini-3.6-flash": [() => sse("ok")] });
    expect((await ask(provider())).text).toBe("ok");
  });

  it("retries the chosen model once more if every model was overloaded", async () => {
    const calls = fakeGoogle({ "gemini-3.8-flash": [overloaded, () => sse("finally")] });
    expect((await ask(provider())).text).toBe("finally");
    expect(calls.map((c) => c.model)).toEqual([
      "gemini-3.8-flash",
      "gemini-3.6-flash",
      "gemini-3.5-flash-lite",
      "gemini-3.8-flash",
    ]);
    expect(noWait).toHaveBeenCalledTimes(1);
  });

  it("gives up with 'overloaded' when everything stays busy", async () => {
    fakeGoogle({});
    await expect(ask(provider())).rejects.toMatchObject({ code: "overloaded" });
  });

  it("never retries an invalid key", async () => {
    const calls = fakeGoogle({
      "gemini-3.8-flash": [httpError(400, { details: [{ reason: "API_KEY_INVALID" }] })],
    });
    await expect(ask(provider())).rejects.toMatchObject({ code: "auth" });
    expect(calls).toHaveLength(1);
  });

  it("does not retry once text was shown (no duplicated answers)", async () => {
    const midStreamError = () => {
      const ok = { candidates: [{ content: { parts: [{ text: "Hal" }] } }] };
      const err = { error: { code: 503, message: "overloaded" } };
      return new Response(`data: ${JSON.stringify(ok)}\n\ndata: ${JSON.stringify(err)}\n\n`, {
        status: 200,
      });
    };
    const calls = fakeGoogle({ "gemini-3.8-flash": [midStreamError] });
    await expect(ask(provider())).rejects.toMatchObject({ code: "overloaded" });
    expect(calls).toHaveLength(1);
  });

  it("gives up on a silent model and switches to another one", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string, init?: RequestInit) => {
        if (url.includes("/models?")) return modelList();
        if (url.includes("gemini-3.8-flash:")) {
          // Never answers: only our timeout (via the abort signal) ends it.
          return new Promise<Response>((_, reject) =>
            init?.signal?.addEventListener("abort", () =>
              reject(new DOMException("aborted", "AbortError")),
            ),
          );
        }
        return sse("Hello from lite");
      }),
    );
    const p = new GeminiProvider({
      apiKey: "key",
      model: "gemini-3.8-flash",
      sleep: noWait,
      timeouts: { idle: 20, total: 1000 },
    });
    expect((await ask(p)).text).toBe("Hello from lite");
  });

  it("processes a last event that has no trailing blank line", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        const event = { candidates: [{ content: { parts: [{ text: "end" }] } }] };
        return new Response(`data: ${JSON.stringify(event)}`, { status: 200 });
      }),
    );
    expect((await ask(provider())).text).toBe("end");
  });
});

describe("pickFallbackModels", () => {
  const m = (id: string) => ({ id, label: id });
  it("prefers other stable Flash models and skips Pro/experimental", () => {
    const models = [
      "gemini-3.8-flash",
      "gemini-3-flash-preview",
      "gemini-3.5-flash-lite",
      "gemini-4-hydrogen",
      "gemini-3.6-flash",
      "gemini-2.0-flash-exp",
    ].map(m);
    expect(pickFallbackModels(models, "gemini-3.8-flash").map((x) => x.id)).toEqual([
      "gemini-3.5-flash-lite",
      "gemini-3.6-flash",
    ]); // input order is kept: listGeminiModels already sorts newest first
  });
});
