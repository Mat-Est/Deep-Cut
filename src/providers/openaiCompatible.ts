/**
 * Adapter for every "OpenAI-compatible" chat API: POST {baseUrl}/chat/completions
 * with `stream: true`, answers streamed as SSE `choices[0].delta.content`,
 * ending with `data: [DONE]`.
 *
 * Used today for Groq (free key, no credit card, very fast inference). The same
 * adapter will cover OpenRouter, Cerebras, Mistral or Ollama later: only the
 * preset (base URL, default model, model filters) changes.
 *
 * Checked against the live APIs: CORS allows any origin (Spotify included) on
 * api.groq.com, openrouter.ai and api.cerebras.ai. Groq docs (console.groq.com):
 * free plan 30 requests/min and 1,000/day per model, 8K tokens/min;
 * `reasoning_effort` = low|medium|high on GPT-OSS, none|default|low|... on Qwen.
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

export interface OpenAICompatiblePreset {
  id: string;
  baseUrl: string;
  /** Preferred models, best first; the first one the key can use is the default. */
  preferredModels: readonly string[];
  /** Model ids that aren't chat models (speech, moderation...). */
  notChat: RegExp;
  /** Fastest "reasoning" setting per model family, if any. */
  reasoningEffort: (model: string) => string | null;
  /** Answer length cap: small, because free plans count tokens per minute. */
  maxTokens: number;
}

export const GROQ: OpenAICompatiblePreset = {
  id: "groq",
  baseUrl: "https://api.groq.com/openai/v1",
  preferredModels: ["openai/gpt-oss-120b", "qwen/qwen3.8-27b", "openai/gpt-oss-20b"],
  notChat: /(whisper|guard|orpheus|tts|playai|distil|safeguard|compound)/,
  reasoningEffort: (model) =>
    model.includes("gpt-oss") ? "low" : model.includes("qwen") ? "none" : null,
  maxTokens: 2048,
};

/** "openai/gpt-oss-120b" -> "GPT-OSS 120B", "qwen/qwen3.8-27b" -> "Qwen3.8 27B". */
export function prettyModelName(id: string): string {
  const name = id.split("/").pop() ?? id;
  return name
    .split("-")
    .map((part) =>
      /^\d+b$/i.test(part)
        ? part.toUpperCase()
        : /^(gpt|oss)$/i.test(part)
          ? part.toUpperCase()
          : part.charAt(0).toUpperCase() + part.slice(1),
    )
    .join(" ")
    .replace("GPT OSS", "GPT-OSS");
}

export function toOpenAIError(status: number, body: unknown): ProviderError {
  const message = (body as { error?: { message?: string } } | null)?.error?.message ?? "";
  if (status === 401) return new ProviderError("auth", "");
  if (status === 403) return new ProviderError("permission", message);
  if (status === 404) return new ProviderError("not_found", "");
  // 413 on Groq = too many tokens for the per-minute quota: same as a rate limit.
  if (status === 429 || status === 413) return new ProviderError("rate_limit", message);
  if (status >= 500 || status === 498) return new ProviderError("overloaded", message);
  if (status === 400 || status === 422) return new ProviderError("bad_request", message);
  return new ProviderError("unknown", message || `HTTP ${status}`);
}

/** Chat models this key can use, preferred ones first. */
export async function listOpenAIModels(
  preset: OpenAICompatiblePreset,
  apiKey: string,
  signal?: AbortSignal,
): Promise<ModelRef[]> {
  let response: Response;
  try {
    response = await fetch(`${preset.baseUrl}/models`, {
      headers: { Authorization: `Bearer ${apiKey}` },
      ...(signal ? { signal } : {}),
    });
  } catch (error) {
    throw error instanceof TypeError ? new ProviderError("network", error.message) : error;
  }
  const body = (await response.json().catch(() => null)) as {
    data?: { id?: string; active?: boolean }[];
  } | null;
  if (!response.ok) throw toOpenAIError(response.status, body);

  const ids = (body?.data ?? [])
    .filter((m) => typeof m.id === "string" && m.active !== false && !preset.notChat.test(m.id))
    .map((m) => m.id as string);
  const rank = (id: string) => {
    const i = preset.preferredModels.indexOf(id);
    return i === -1 ? preset.preferredModels.length : i;
  };
  return ids
    .sort((a, b) => rank(a) - rank(b) || a.localeCompare(b))
    .map((id) => ({ id, label: prettyModelName(id) }));
}

interface ChatChunk {
  choices?: { delta?: { content?: string | null }; finish_reason?: string | null }[];
  model?: string;
  error?: { message?: string; code?: string | number };
}

export interface OpenAICompatibleOptions {
  preset: OpenAICompatiblePreset;
  apiKey: string;
  model: string;
  modelLabel?: string;
  maxFallbacks?: number;
  sleep?: Sleep;
  timeouts?: Timeouts;
  /** false when a backup AI exists: hand over at once instead of waiting. */
  finalRetry?: boolean;
}

export class OpenAICompatibleProvider implements LLMProvider {
  readonly id: string;
  private readonly primary: ModelRef;
  private modelList: Promise<ModelRef[]> | null = null;

  constructor(private readonly options: OpenAICompatibleOptions) {
    this.id = options.preset.id;
    this.primary = { id: options.model, label: options.modelLabel ?? options.model };
  }

  async verify(signal?: AbortSignal): Promise<void> {
    await listOpenAIModels(this.options.preset, this.options.apiKey, signal);
  }

  chat(request: ChatRequest): Promise<ChatResult> {
    const { preset, apiKey } = this.options;
    this.modelList ??= listOpenAIModels(preset, apiKey).catch(() => []);
    const modelList = this.modelList;
    return withModelFallbacks({
      primary: this.primary,
      fallbacks: async () =>
        (await modelList)
          .filter((m) => m.id !== this.primary.id)
          .slice(0, this.options.maxFallbacks ?? 1),
      attempt: (model, progress) => this.ask(model, request, progress),
      request,
      sleep: this.options.sleep ?? defaultSleep,
      finalRetry: this.options.finalRetry ?? true,
    });
  }

  private ask(model: ModelRef, request: ChatRequest, progress: Progress): Promise<ChatResult> {
    const effort = this.options.preset.reasoningEffort(model.id);
    return withAdaptiveOption(
      `${this.id}:${model.id}`,
      effort ? [effort, null] : [null],
      progress,
      (reasoning) => this.streamOnce(model.id, request, progress, reasoning),
    );
  }

  private async streamOnce(
    model: string,
    { system, messages, onText, signal }: ChatRequest,
    progress: Progress,
    reasoningEffort: string | null,
  ): Promise<ChatResult> {
    const { preset, apiKey } = this.options;
    const body = {
      model,
      stream: true,
      max_completion_tokens: preset.maxTokens,
      ...(reasoningEffort ? { reasoning_effort: reasoningEffort } : {}),
      messages: [
        { role: "system", content: system },
        ...messages.map((m) => ({ role: m.role, content: m.text })),
      ],
    };

    const started = Date.now();
    let firstTextAt: number | null = null;
    let text = "";
    let finishReason: string | undefined;
    let servedBy = model;
    trace(
      `asking ${preset.id} ${model}${reasoningEffort ? ` (reasoning ${reasoningEffort})` : ""}`,
    );

    await streamSse({
      url: `${preset.baseUrl}/chat/completions`,
      init: {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
        body: JSON.stringify(body),
      },
      signal,
      timeouts: this.options.timeouts ?? DEFAULT_TIMEOUTS,
      toError: toOpenAIError,
      onData: (data) => {
        if (data === "[DONE]") return;
        const chunk = JSON.parse(data) as ChatChunk;
        if (chunk.error) throw new ProviderError("overloaded", chunk.error.message ?? "");
        if (chunk.model) servedBy = chunk.model;
        const choice = chunk.choices?.[0];
        // Reasoning tokens arrive in a separate field: only `content` is shown.
        const delta = choice?.delta?.content;
        if (delta) {
          firstTextAt ??= Date.now();
          text += delta;
          progress.streamed = true;
          onText?.(delta);
        }
        if (choice?.finish_reason) finishReason = choice.finish_reason;
      },
    });

    trace(
      `${preset.id} ${servedBy} answered: first text after ${firstTextAt ? firstTextAt - started : "?"} ms, ` +
        `${text.length} chars in ${Date.now() - started} ms, finish=${finishReason ?? "?"}`,
    );
    if (finishReason === "content_filter" && !text) throw new ProviderError("refusal", "");
    return { text, truncated: finishReason === "length", model: servedBy };
  }
}
