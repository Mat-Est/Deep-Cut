import { afterEach, describe, expect, it, vi } from "vitest";
import { GeminiProvider, pickFallbackModels } from "../src/providers/gemini";

/** One SSE answer from Google, as the real API streams it. */
function sse(text: string): Response {
  const event = { candidates: [{ content: { parts: [{ text }] }, finishReason: "STOP" }] };
  return new Response(`data: ${JSON.stringify(event)}\r\n\r\n`, { status: 200 });
}
const overloaded = () =>
  new Response(JSON.stringify({ error: { code: 503, message: "The model is overloaded." } }), {
    status: 503,
  });
const quota = () =>
  new Response(JSON.stringify({ error: { code: 429, message: "Quota exceeded." } }), {
    status: 429,
  });
const modelList = () =>
  new Response(
    JSON.stringify({
      models: [
        "gemini-3.0-flash",
        "gemini-3.0-flash-lite",
        "gemini-2.5-flash",
        "gemini-3.0-pro",
      ].map((id) => ({
        name: `models/${id}`,
        displayName: id.toUpperCase(),
        supportedGenerationMethods: ["generateContent"],
      })),
    }),
    { status: 200 },
  );

/** Route fake responses by URL: `answers[modelId]` is a queue of responses. */
function fakeGoogle(answers: Record<string, (() => Response)[]>) {
  const calls: string[] = [];
  const fetchMock = vi.fn(async (url: string) => {
    if (url.includes("/models?")) {
      calls.push("list");
      return modelList();
    }
    const model = /models\/([^:]+):/.exec(url)?.[1] ?? "?";
    calls.push(model);
    const next = answers[model]?.shift();
    return next ? next() : overloaded();
  });
  vi.stubGlobal("fetch", fetchMock);
  return calls;
}

const noWait = vi.fn(async () => {});
const ask = (provider: GeminiProvider) =>
  provider.chat({ system: "S", messages: [{ role: "user", text: "hi" }] });

afterEach(() => {
  vi.unstubAllGlobals();
  noWait.mockClear();
});

describe("Gemini retries and fallbacks", () => {
  it("retries an overloaded model, then answers", async () => {
    const calls = fakeGoogle({ "gemini-3.0-flash": [overloaded, () => sse("Hello")] });
    const result = await ask(new GeminiProvider("key", "gemini-3.0-flash", noWait));
    expect(result.text).toBe("Hello");
    expect(result.fallbackModel).toBeUndefined();
    expect(calls).toEqual(["gemini-3.0-flash", "gemini-3.0-flash"]);
    expect(noWait).toHaveBeenCalledTimes(1);
  });

  it("switches to another Flash model when one stays overloaded", async () => {
    const calls = fakeGoogle({
      "gemini-3.0-flash": [overloaded, overloaded, overloaded],
      "gemini-3.0-flash-lite": [() => sse("From lite")],
    });
    const result = await ask(new GeminiProvider("key", "gemini-3.0-flash", noWait));
    expect(result.text).toBe("From lite");
    expect(result.fallbackModel).toBe("GEMINI-3.0-FLASH-LITE");
    expect(calls).toEqual([
      "gemini-3.0-flash",
      "gemini-3.0-flash",
      "gemini-3.0-flash",
      "list",
      "gemini-3.0-flash-lite",
    ]);
  });

  it("switches model right away when the free quota is used up (no retry)", async () => {
    const calls = fakeGoogle({
      "gemini-3.0-flash": [quota],
      "gemini-3.0-flash-lite": [() => sse("ok")],
    });
    const result = await ask(new GeminiProvider("key", "gemini-3.0-flash", noWait));
    expect(result.text).toBe("ok");
    expect(calls).toEqual(["gemini-3.0-flash", "list", "gemini-3.0-flash-lite"]);
    expect(noWait).not.toHaveBeenCalled();
  });

  it("gives up with 'overloaded' when every model is busy", async () => {
    fakeGoogle({});
    await expect(ask(new GeminiProvider("key", "gemini-3.0-flash", noWait))).rejects.toMatchObject({
      code: "overloaded",
    });
  });

  it("never retries an invalid key", async () => {
    const invalid = () =>
      new Response(
        JSON.stringify({ error: { code: 400, details: [{ reason: "API_KEY_INVALID" }] } }),
        { status: 400 },
      );
    const calls = fakeGoogle({ "gemini-3.0-flash": [invalid] });
    await expect(ask(new GeminiProvider("bad", "gemini-3.0-flash", noWait))).rejects.toMatchObject({
      code: "auth",
    });
    expect(calls).toEqual(["gemini-3.0-flash"]);
  });

  it("does not retry once text was shown (no duplicated answers)", async () => {
    const midStreamError = () => {
      const ok = { candidates: [{ content: { parts: [{ text: "Hal" }] } }] };
      const err = { error: { code: 503, message: "overloaded" } };
      return new Response(`data: ${JSON.stringify(ok)}\n\ndata: ${JSON.stringify(err)}\n\n`, {
        status: 200,
      });
    };
    const calls = fakeGoogle({ "gemini-3.0-flash": [midStreamError] });
    const provider = new GeminiProvider("key", "gemini-3.0-flash", noWait);
    await expect(ask(provider)).rejects.toMatchObject({ code: "overloaded" });
    expect(calls).toEqual(["gemini-3.0-flash"]); // no retry, no other model
    expect(noWait).not.toHaveBeenCalled();
  });
});

describe("pickFallbackModels", () => {
  const m = (id: string) => ({ id, label: id });
  it("prefers other stable Flash models and skips Pro/experimental", () => {
    const models = [
      "gemini-3.0-flash",
      "gemini-3.0-flash-preview",
      "gemini-3.0-flash-lite",
      "gemini-3.0-pro",
      "gemini-2.5-flash",
      "gemini-2.0-flash-exp",
    ].map(m);
    expect(pickFallbackModels(models, "gemini-3.0-flash").map((x) => x.id)).toEqual([
      "gemini-3.0-flash-lite",
      "gemini-2.5-flash",
    ]);
  });
});

describe("Gemini timeouts", () => {
  it("gives up on a silent model and switches to another one", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string, init?: RequestInit) => {
        if (url.includes("/models?")) return modelList();
        if (url.includes("gemini-3.0-flash:")) {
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
    const statuses: unknown[] = [];
    const provider = new GeminiProvider("key", "gemini-3.0-flash", noWait, "Gemini 3 Flash", {
      idle: 20,
      total: 1000,
    });
    const result = await provider.chat({
      system: "S",
      messages: [{ role: "user", text: "hi" }],
      onStatus: (s) => statuses.push(s),
    });
    expect(result.text).toBe("Hello from lite");
    expect(statuses[0]).toEqual({
      type: "switching",
      from: "Gemini 3 Flash",
      to: "GEMINI-3.0-FLASH-LITE",
    });
  });

  it("processes a last event that has no trailing blank line", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        const event = { candidates: [{ content: { parts: [{ text: "end" }] } }] };
        return new Response(`data: ${JSON.stringify(event)}`, { status: 200 });
      }),
    );
    const result = await ask(new GeminiProvider("key", "gemini-3.0-flash", noWait));
    expect(result.text).toBe("end");
  });
});
