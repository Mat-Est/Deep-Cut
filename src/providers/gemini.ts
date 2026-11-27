/**
 * Adapter for Google's Gemini API (REST, v1beta), the free default of Deep Cut.
 *
 * Why plain `fetch` instead of Google's SDK (@google/genai)? Its browser build
 * is ~1.3 MB, while we only need two calls:
 *   GET  /v1beta/models                                  -> list models (free; checks the key)
 *   POST /v1beta/models/{model}:streamGenerateContent?alt=sse -> streamed answer
 * Endpoints, the `x-goog-api-key` header and the `?alt=sse` streaming mode were
 * checked against the official SDK's source (@google/genai 3.6).
 *
 * A key from Google AI Studio works without a credit card, within the free
 * tier's daily limits.
 */
import { trace } from "./log";
import { type ChatRequest, type ChatResult, type LLMProvider, ProviderError } from "./types";

/**
 * Give up on a model if Google sends nothing for this long (no headers, no
 * chunk), or if the whole answer takes longer than the total limit. Without
 * these, a stalled connection would leave "Deep Cut is thinking..." forever.
 */
export const IDLE_TIMEOUT_MS = 30_000;
export const TOTAL_TIMEOUT_MS = 120_000;

const BASE_URL = "https://generativelanguage.googleapis.com/v1beta";

export interface GeminiModel {
  /** e.g. "gemini-2.5-flash" (without the "models/" prefix). */
  id: string;
  label: string;
}

interface RawModel {
  name?: string;
  displayName?: string;
  supportedGenerationMethods?: string[];
}

/** Models that aren't chat models (speech, images, embeddings, live audio...). */
const NOT_CHAT = /(tts|image|imagen|embedding|live|audio|aqa|robotics|computer-use|veo|lyria)/;

/** Keep only Gemini models able to chat, sorted newest/best first. */
export function filterChatModels(raw: readonly RawModel[]): GeminiModel[] {
  return raw
    .filter((m) => m.supportedGenerationMethods?.includes("generateContent"))
    .map((m) => ({ id: (m.name ?? "").replace(/^models\//, ""), label: m.displayName ?? "" }))
    .filter((m) => m.id.startsWith("gemini-") && !NOT_CHAT.test(m.id))
    .map((m) => ({ id: m.id, label: m.label || m.id }))
    .sort((a, b) => versionOf(b.id) - versionOf(a.id) || a.id.localeCompare(b.id));
}

function versionOf(id: string): number {
  const match = /^gemini-(\d+(?:\.\d+)?)/.exec(id);
  return match?.[1] ? Number(match[1]) : 0;
}

/**
 * Default model: the newest stable "Flash" (fast, generous free tier).
 * Stable = no "preview"/"exp"/"lite" and no date-like suffix.
 */
export function pickDefaultModel(models: readonly GeminiModel[]): GeminiModel | undefined {
  const stableFlash = models.find((m) => /^gemini-\d+(\.\d+)?-flash$/.test(m.id));
  const anyFlash = models.find((m) => m.id.includes("flash") && !/(lite|exp)/.test(m.id));
  return stableFlash ?? anyFlash ?? models[0];
}

/** Map an HTTP error from Google to our categories (uses structured fields only). */
export function toGeminiError(status: number, body: unknown): ProviderError {
  const error = (body as { error?: GoogleError } | null)?.error;
  const message = error?.message ?? "";
  const reasons = (error?.details ?? []).map((d) => d.reason).filter(Boolean);

  if (reasons.includes("API_KEY_INVALID") || status === 401) return new ProviderError("auth", "");
  if (status === 403) return new ProviderError("permission", message);
  if (status === 404) return new ProviderError("not_found", "");
  if (status === 429) return new ProviderError("rate_limit", message);
  if (status >= 500) return new ProviderError("overloaded", message);
  return new ProviderError("unknown", message || `HTTP ${status}`);
}

interface GoogleError {
  code?: number;
  message?: string;
  status?: string;
  details?: { reason?: string }[];
}

/**
 * Split a Server-Sent-Events buffer into complete `data:` payloads.
 * Returns the parsed events and the unfinished remainder to keep for later.
 */
export function parseSse(buffer: string): { events: string[]; rest: string } {
  const normalized = buffer.replace(/\r\n/g, "\n");
  const blocks = normalized.split("\n\n");
  const rest = blocks.pop() ?? "";
  const events = blocks
    .map((block) =>
      block
        .split("\n")
        .filter((line) => line.startsWith("data:"))
        .map((line) => line.slice(5).trimStart())
        .join("\n"),
    )
    .filter((data) => data.length > 0);
  return { events, rest };
}

interface StreamChunk {
  candidates?: {
    content?: { parts?: { text?: string; thought?: boolean }[] };
    finishReason?: string;
  }[];
  promptFeedback?: { blockReason?: string };
  modelVersion?: string;
  error?: GoogleError;
}

/** Finish reasons that mean "the model refused / was blocked". */
const BLOCKED = new Set(["SAFETY", "RECITATION", "BLOCKLIST", "PROHIBITED_CONTENT", "SPII"]);

/** Fetch the list of chat models for this key (also proves the key works). */
export async function listGeminiModels(
  apiKey: string,
  signal?: AbortSignal,
): Promise<GeminiModel[]> {
  const response = await request(`${BASE_URL}/models?pageSize=1000`, apiKey, {
    method: "GET",
    ...(signal ? { signal } : {}),
  });
  const data = (await response.json()) as { models?: RawModel[] };
  return filterChatModels(data.models ?? []);
}

/**
 * Fallback candidates when the chosen model is overloaded or out of quota:
 * other Flash models (each has its own free quota), stable ones first.
 */
export function pickFallbackModels(
  models: readonly GeminiModel[],
  current: string,
  max = 2,
): GeminiModel[] {
  const flash = models.filter(
    (m) => m.id !== current && m.id.includes("flash") && !m.id.includes("exp"),
  );
  const isStable = (m: GeminiModel) => /^gemini-\d+(\.\d+)?-flash(-lite)?$/.test(m.id);
  return [...flash.filter(isStable), ...flash.filter((m) => !isStable(m))].slice(0, max);
}

/**
 * Waits before retrying an overloaded model (1 s, then 3 s, with a little
 * randomness so many clients don't retry at the same instant).
 */
const RETRY_DELAYS_MS = [1000, 3000];

export type Sleep = (ms: number, signal?: AbortSignal) => Promise<void>;

const defaultSleep: Sleep = (ms, signal) =>
  new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(new ProviderError("aborted", ""));
    const timer = setTimeout(resolve, ms * (0.8 + Math.random() * 0.4));
    signal?.addEventListener(
      "abort",
      () => {
        clearTimeout(timer);
        reject(new ProviderError("aborted", ""));
      },
      { once: true },
    );
  });

/** Google's servers are busy: worth retrying the same model. */
const isOverloaded = (e: unknown) => e instanceof ProviderError && e.code === "overloaded";
/** Worth trying another model (its own capacity, its own free quota). */
const tryAnotherModel = (e: unknown) =>
  e instanceof ProviderError &&
  (e.code === "overloaded" || e.code === "rate_limit" || e.code === "timeout");

export class GeminiProvider implements LLMProvider {
  readonly id = "gemini";
  private modelList: Promise<GeminiModel[]> | null = null;

  constructor(
    private readonly apiKey: string,
    private readonly model: string,
    private readonly sleep: Sleep = defaultSleep,
    /** Human-readable name of `model`, for status messages. */
    private readonly modelLabel: string = model,
    private readonly timeouts = { idle: IDLE_TIMEOUT_MS, total: TOTAL_TIMEOUT_MS },
  ) {}

  async verify(signal?: AbortSignal): Promise<void> {
    await listGeminiModels(this.apiKey, signal);
  }

  /**
   * 1. Ask the chosen model, retrying twice if Google says it is overloaded.
   * 2. Still overloaded (or out of free quota)? Ask up to 2 other Flash models.
   * Retries only happen before any text was shown, so answers never repeat.
   */
  async chat(request: ChatRequest): Promise<ChatResult> {
    // Shared by every attempt: once text has been shown, we must not ask
    // again (same or other model), or the user would see it twice.
    const progress = { streamed: false };
    const canRetryElsewhere = (error: unknown) =>
      tryAnotherModel(error) && !progress.streamed && !request.signal?.aborted;

    let lastError: unknown;
    try {
      return await this.askWithRetries(this.model, request, progress);
    } catch (error) {
      if (!canRetryElsewhere(error)) throw error;
      lastError = error;
    }

    let previous = this.modelLabel;
    for (const fallback of await this.fallbacks()) {
      trace(`switching from ${previous} to ${fallback.label}`);
      request.onStatus?.({ type: "switching", from: previous, to: fallback.label });
      previous = fallback.label;
      try {
        const result = await this.askWithRetries(fallback.id, request, progress);
        return { ...result, fallbackModel: fallback.label };
      } catch (error) {
        if (!canRetryElsewhere(error)) throw error;
        lastError = error;
      }
    }
    throw lastError;
  }

  private async fallbacks(): Promise<GeminiModel[]> {
    // The model list is fetched once (free call) and only when needed.
    this.modelList ??= listGeminiModels(this.apiKey).catch(() => []);
    return pickFallbackModels(await this.modelList, this.model);
  }

  private async askWithRetries(
    model: string,
    request: ChatRequest,
    progress: { streamed: boolean },
  ): Promise<ChatResult> {
    for (let attempt = 0; ; attempt++) {
      try {
        return await this.streamOnce(model, request, progress);
      } catch (error) {
        const delay = RETRY_DELAYS_MS[attempt];
        if (!isOverloaded(error) || progress.streamed || delay === undefined) throw error;
        trace(`${model} overloaded, retry ${attempt + 1} in ~${delay} ms`);
        request.onStatus?.({
          type: "retrying",
          model: model === this.model ? this.modelLabel : model,
        });
        await this.sleep(delay, request.signal);
      }
    }
  }

  private async streamOnce(
    model: string,
    { system, messages, onText, signal }: ChatRequest,
    progress: { streamed: boolean },
  ): Promise<ChatResult> {
    const body = {
      systemInstruction: { parts: [{ text: system }] },
      // Gemini calls the assistant role "model".
      contents: messages.map((m) => ({
        role: m.role === "assistant" ? "model" : "user",
        parts: [{ text: m.text }],
      })),
      generationConfig: { maxOutputTokens: 8192 },
    };

    // Our own controller: aborted by the user's Stop OR by a timeout.
    const controller = new AbortController();
    let timedOut: "idle" | "total" | null = null;
    const onUserAbort = () => controller.abort();
    if (signal?.aborted) controller.abort();
    signal?.addEventListener("abort", onUserAbort, { once: true });
    const expire = (kind: "idle" | "total") => () => {
      timedOut = kind;
      controller.abort();
    };
    const totalTimer = setTimeout(expire("total"), this.timeouts.total);
    let idleTimer = setTimeout(expire("idle"), this.timeouts.idle);
    const stillAlive = () => {
      clearTimeout(idleTimer);
      idleTimer = setTimeout(expire("idle"), this.timeouts.idle);
    };

    const started = Date.now();
    let firstChunkAt: number | null = null;
    let text = "";
    let finishReason: string | undefined;
    let servedBy = model;
    trace(`asking ${model}`);

    const handle = (data: string) => {
      const chunk = JSON.parse(data) as StreamChunk;
      if (chunk.error) throw toGeminiError(chunk.error.code ?? 500, chunk);
      if (chunk.promptFeedback?.blockReason) throw new ProviderError("refusal", "");
      if (chunk.modelVersion) servedBy = chunk.modelVersion;
      const candidate = chunk.candidates?.[0];
      for (const part of candidate?.content?.parts ?? []) {
        // Skip the model's internal "thoughts" if any are returned.
        if (part.text && !part.thought) {
          text += part.text;
          progress.streamed = true;
          onText?.(part.text);
        }
      }
      if (candidate?.finishReason) finishReason = candidate.finishReason;
    };

    try {
      const response = await request(
        `${BASE_URL}/models/${encodeURIComponent(model)}:streamGenerateContent?alt=sse`,
        this.apiKey,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
          signal: controller.signal,
        },
      );
      if (!response.body) throw new ProviderError("network", "empty response");
      stillAlive();

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        stillAlive();
        firstChunkAt ??= Date.now();
        buffer += decoder.decode(value, { stream: true });
        const { events, rest } = parseSse(buffer);
        buffer = rest;
        events.forEach(handle);
      }
      // The last event may not end with a blank line: process it too.
      parseSse(buffer + decoder.decode() + "\n\n").events.forEach(handle);
    } catch (error) {
      if (timedOut) {
        trace(`${model}: no answer in time (${timedOut} timeout)`);
        throw new ProviderError("timeout", model);
      }
      throw asProviderError(error);
    } finally {
      clearTimeout(totalTimer);
      clearTimeout(idleTimer);
      signal?.removeEventListener("abort", onUserAbort);
    }

    trace(
      `${servedBy} answered: first chunk after ${firstChunkAt ? firstChunkAt - started : "?"} ms, ` +
        `${text.length} chars in ${Date.now() - started} ms, finish=${finishReason ?? "?"}`,
    );
    if (finishReason && BLOCKED.has(finishReason) && !text) {
      throw new ProviderError("refusal", "");
    }
    return { text, truncated: finishReason === "MAX_TOKENS", model: servedBy };
  }
}

/** fetch() + error translation. The key goes in a header, never in the URL. */
async function request(url: string, apiKey: string, init: RequestInit): Promise<Response> {
  let response: Response;
  try {
    response = await fetch(url, {
      ...init,
      headers: { ...(init.headers as Record<string, string>), "x-goog-api-key": apiKey },
    });
  } catch (error) {
    throw asProviderError(error);
  }
  if (!response.ok) {
    const body: unknown = await response.json().catch(() => null);
    throw toGeminiError(response.status, body);
  }
  return response;
}

function asProviderError(error: unknown): ProviderError {
  if (error instanceof ProviderError) return error;
  if (error instanceof DOMException && error.name === "AbortError") {
    return new ProviderError("aborted", "");
  }
  // fetch() rejects with a TypeError when offline or blocked (CORS, firewall).
  if (error instanceof TypeError) return new ProviderError("network", error.message);
  return new ProviderError("unknown", error instanceof Error ? error.message : String(error));
}
