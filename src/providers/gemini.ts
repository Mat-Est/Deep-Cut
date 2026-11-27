/**
 * Adapter for Google's Gemini API (REST, v1beta), free with a Google AI Studio key.
 *
 * Why plain `fetch` instead of Google's SDK (@google/genai)? Its browser build
 * is ~1.3 MB, while we only need two calls:
 *   GET  /v1beta/models                                       -> list models (free; checks the key)
 *   POST /v1beta/models/{model}:streamGenerateContent?alt=sse -> streamed answer
 * Endpoints, the `x-goog-api-key` header and `?alt=sse` were checked against
 * the official SDK's source (@google/genai 3.6); CORS for Spotify's origin
 * (https://xpui.app.spotify.com) was checked against the live API.
 *
 * Speed: Gemini Flash models "think" before answering by default (medium
 * level), which adds seconds. We ask for the lowest thinking level the model
 * accepts (docs: aistudio.google.com/docs/thinking), see THINKING_OPTIONS.
 */
import { trace } from "../log";
import {
  DEFAULT_TIMEOUTS,
  type ModelRef,
  type Progress,
  type Sleep,
  type Timeouts,
  defaultSleep,
  streamSse,
  withAdaptiveOption,
  withModelFallbacks,
} from "./stream";
import { type ChatRequest, type ChatResult, type LLMProvider, ProviderError } from "./types";

export { parseSse } from "./stream";

const BASE_URL = "https://generativelanguage.googleapis.com/v1beta";

export type GeminiModel = ModelRef;

interface RawModel {
  name?: string;
  displayName?: string;
  supportedGenerationMethods?: string[];
}

/** Models that aren't chat models (speech, images, embeddings, live audio...). */
const NOT_CHAT =
  /(tts|image|imagen|embedding|live|audio|aqa|robotics|computer-use|veo|lyria|transcribe|translate|omni|genie|decision)/;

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

const isStableFlash = (m: GeminiModel) => /^gemini-\d+(\.\d+)?-flash$/.test(m.id);
const isStableFlashLite = (m: GeminiModel) => /^gemini-\d+(\.\d+)?-flash-lite$/.test(m.id);

/**
 * Default model: the newest stable "Flash" (fast, free tier, good music
 * knowledge). Stable = no "preview"/"exp"/"lite" suffix.
 */
export function pickDefaultModel(models: readonly GeminiModel[]): GeminiModel | undefined {
  const anyFlash = models.find((m) => m.id.includes("flash") && !/(lite|exp)/.test(m.id));
  return models.find(isStableFlash) ?? anyFlash ?? models[0];
}

/**
 * Fallback candidates when the chosen model is overloaded, out of quota or
 * silent: other Flash models (each has its own free quota), stable ones first.
 */
export function pickFallbackModels(
  models: readonly GeminiModel[],
  current: string,
  max = 2,
): GeminiModel[] {
  const flash = models.filter(
    (m) => m.id !== current && m.id.includes("flash") && !m.id.includes("exp"),
  );
  const stable = flash.filter((m) => isStableFlash(m) || isStableFlashLite(m));
  return [...stable, ...flash.filter((m) => !stable.includes(m))].slice(0, max);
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
  if (status === 400) return new ProviderError("bad_request", message);
  return new ProviderError("unknown", message || `HTTP ${status}`);
}

interface GoogleError {
  code?: number;
  message?: string;
  status?: string;
  details?: { reason?: string }[];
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

/**
 * Thinking settings, fastest first. Not every model accepts every level
 * ("minimal" exists on some Flash models only); a refused one is skipped and
 * remembered per model (withAdaptiveOption).
 */
const THINKING_OPTIONS = [{ thinkingLevel: "MINIMAL" }, { thinkingLevel: "LOW" }, null] as const;

async function getJson(url: string, apiKey: string, signal?: AbortSignal): Promise<unknown> {
  let response: Response;
  try {
    response = await fetch(url, {
      headers: { "x-goog-api-key": apiKey }, // never in the URL
      ...(signal ? { signal } : {}),
    });
  } catch (error) {
    throw error instanceof TypeError ? new ProviderError("network", error.message) : error;
  }
  const body: unknown = await response.json().catch(() => null);
  if (!response.ok) throw toGeminiError(response.status, body);
  return body;
}

/** Fetch the list of chat models for this key (also proves the key works). */
export async function listGeminiModels(
  apiKey: string,
  signal?: AbortSignal,
): Promise<GeminiModel[]> {
  const data = (await getJson(`${BASE_URL}/models?pageSize=1000`, apiKey, signal)) as {
    models?: RawModel[];
  };
  return filterChatModels(data?.models ?? []);
}

export interface GeminiOptions {
  apiKey: string;
  model: string;
  modelLabel?: string;
  /** How many other Flash models to try when the chosen one fails. */
  maxFallbacks?: number;
  sleep?: Sleep;
  timeouts?: Timeouts;
  /** false when a backup AI exists: hand over at once instead of waiting. */
  finalRetry?: boolean;
}

export class GeminiProvider implements LLMProvider {
  readonly id = "gemini";
  private readonly primary: ModelRef;
  private modelList: Promise<GeminiModel[]> | null = null;

  constructor(private readonly options: GeminiOptions) {
    this.primary = { id: options.model, label: options.modelLabel ?? options.model };
  }

  async verify(signal?: AbortSignal): Promise<void> {
    await listGeminiModels(this.options.apiKey, signal);
  }

  chat(request: ChatRequest): Promise<ChatResult> {
    // Start loading the model list now (free call) so fallbacks are instant.
    this.modelList ??= listGeminiModels(this.options.apiKey).catch(() => []);
    const modelList = this.modelList;
    return withModelFallbacks({
      primary: this.primary,
      fallbacks: async () =>
        pickFallbackModels(await modelList, this.primary.id, this.options.maxFallbacks ?? 2),
      attempt: (model, progress) => this.ask(model, request, progress),
      request,
      sleep: this.options.sleep ?? defaultSleep,
      finalRetry: this.options.finalRetry ?? true,
    });
  }

  private ask(model: ModelRef, request: ChatRequest, progress: Progress): Promise<ChatResult> {
    return withAdaptiveOption(`gemini:${model.id}`, THINKING_OPTIONS, progress, (thinking) =>
      this.streamOnce(model.id, request, progress, thinking),
    );
  }

  private async streamOnce(
    model: string,
    { system, messages, onText, signal }: ChatRequest,
    progress: Progress,
    thinking: (typeof THINKING_OPTIONS)[number],
  ): Promise<ChatResult> {
    const body = {
      systemInstruction: { parts: [{ text: system }] },
      // Gemini calls the assistant role "model".
      contents: messages.map((m) => ({
        role: m.role === "assistant" ? "model" : "user",
        parts: [{ text: m.text }],
      })),
      generationConfig: {
        maxOutputTokens: 8192,
        ...(thinking ? { thinkingConfig: thinking } : {}),
      },
    };

    const started = Date.now();
    let firstTextAt: number | null = null;
    let text = "";
    let finishReason: string | undefined;
    let servedBy = model;
    trace(`asking ${model}${thinking ? ` (thinking ${thinking.thinkingLevel})` : ""}`);

    await streamSse({
      url: `${BASE_URL}/models/${encodeURIComponent(model)}:streamGenerateContent?alt=sse`,
      init: {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": this.options.apiKey },
        body: JSON.stringify(body),
      },
      signal,
      timeouts: this.options.timeouts ?? DEFAULT_TIMEOUTS,
      toError: toGeminiError,
      onData: (data) => {
        const chunk = JSON.parse(data) as StreamChunk;
        if (chunk.error) throw toGeminiError(chunk.error.code ?? 500, chunk);
        if (chunk.promptFeedback?.blockReason) throw new ProviderError("refusal", "");
        if (chunk.modelVersion) servedBy = chunk.modelVersion;
        const candidate = chunk.candidates?.[0];
        for (const part of candidate?.content?.parts ?? []) {
          // Skip the model's internal "thoughts" if any are returned.
          if (part.text && !part.thought) {
            firstTextAt ??= Date.now();
            text += part.text;
            progress.streamed = true;
            onText?.(part.text);
          }
        }
        if (candidate?.finishReason) finishReason = candidate.finishReason;
      },
    });

    trace(
      `${servedBy} answered: first text after ${firstTextAt ? firstTextAt - started : "?"} ms, ` +
        `${text.length} chars in ${Date.now() - started} ms, finish=${finishReason ?? "?"}`,
    );
    if (finishReason && BLOCKED.has(finishReason) && !text) {
      throw new ProviderError("refusal", "");
    }
    return { text, truncated: finishReason === "MAX_TOKENS", model: servedBy };
  }
}
