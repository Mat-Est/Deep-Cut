/**
 * Plumbing shared by the fetch-based adapters (Gemini, OpenAI-compatible):
 * streaming over Server-Sent Events with timeouts, model fallbacks, and
 * "adaptive options" (send the fastest setting a model accepts).
 */
import { trace } from "../log";
import { type ChatRequest, type ChatResult, ProviderError, type ProviderErrorCode } from "./types";

/**
 * Give up on a request if nothing arrives for `idle` ms (no headers, no chunk)
 * or if the whole answer takes longer than `total` ms. Without these, a stalled
 * connection would leave "Deep Cut is thinking..." forever.
 */
export interface Timeouts {
  idle: number;
  total: number;
}
export const DEFAULT_TIMEOUTS: Timeouts = { idle: 15_000, total: 90_000 };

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

export function asProviderError(error: unknown): ProviderError {
  if (error instanceof ProviderError) return error;
  if (error instanceof DOMException && error.name === "AbortError") {
    return new ProviderError("aborted", "");
  }
  // fetch() rejects with a TypeError when offline or blocked (CORS, firewall).
  if (error instanceof TypeError) return new ProviderError("network", error.message);
  return new ProviderError("unknown", error instanceof Error ? error.message : String(error));
}

export interface StreamOptions {
  url: string;
  init: Omit<RequestInit, "signal">;
  signal?: AbortSignal | undefined;
  timeouts: Timeouts;
  /** Turn an HTTP error (status + parsed JSON body, or null) into a ProviderError. */
  toError: (status: number, body: unknown) => ProviderError;
  /** Called with each `data:` payload, in order. May throw to stop the stream. */
  onData: (data: string) => void;
}

/** POST/GET with SSE streaming, user abort and idle/total timeouts. */
export async function streamSse({ url, init, signal, timeouts, toError, onData }: StreamOptions) {
  const controller = new AbortController();
  let timedOut = false;
  const onUserAbort = () => controller.abort();
  if (signal?.aborted) controller.abort();
  signal?.addEventListener("abort", onUserAbort, { once: true });
  const expire = () => {
    timedOut = true;
    controller.abort();
  };
  const totalTimer = setTimeout(expire, timeouts.total);
  let idleTimer = setTimeout(expire, timeouts.idle);
  const stillAlive = () => {
    clearTimeout(idleTimer);
    idleTimer = setTimeout(expire, timeouts.idle);
  };

  try {
    const response = await fetch(url, { ...init, signal: controller.signal });
    if (!response.ok) {
      const body: unknown = await response.json().catch(() => null);
      throw toError(response.status, body);
    }
    if (!response.body) throw new ProviderError("network", "empty response");
    stillAlive();

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      stillAlive();
      buffer += decoder.decode(value, { stream: true });
      const { events, rest } = parseSse(buffer);
      buffer = rest;
      events.forEach(onData);
    }
    // The last event may not end with a blank line: process it too.
    parseSse(buffer + decoder.decode() + "\n\n").events.forEach(onData);
  } catch (error) {
    if (timedOut) throw new ProviderError("timeout", "");
    throw asProviderError(error);
  } finally {
    clearTimeout(totalTimer);
    clearTimeout(idleTimer);
    signal?.removeEventListener("abort", onUserAbort);
  }
}

export type Sleep = (ms: number, signal?: AbortSignal) => Promise<void>;

export const defaultSleep: Sleep = (ms, signal) =>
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

/** Errors where another model (or provider) may well succeed right away. */
const RECOVERABLE: ReadonlySet<ProviderErrorCode> = new Set([
  "overloaded",
  "rate_limit",
  "timeout",
]);
export const isRecoverable = (e: unknown, extra: ProviderErrorCode[] = []) =>
  e instanceof ProviderError && (RECOVERABLE.has(e.code) || extra.includes(e.code));

/** Shared by every attempt of one question: once text is shown, never ask again. */
export interface Progress {
  streamed: boolean;
}

export interface ModelRef {
  id: string;
  label: string;
}

/**
 * Ask `primary`; if it is overloaded, rate-limited or silent, switch at once
 * to the next model (each has its own capacity and free quota). If every
 * model was merely overloaded, wait a moment and try `primary` one last time.
 */
export async function withModelFallbacks(opts: {
  primary: ModelRef;
  fallbacks: () => Promise<ModelRef[]>;
  attempt: (model: ModelRef, progress: Progress) => Promise<ChatResult>;
  request: ChatRequest;
  sleep: Sleep;
  /** Last chance on the primary model after a short wait (off when a backup AI exists). */
  finalRetry?: boolean;
}): Promise<ChatResult> {
  const { primary, request, sleep } = opts;
  const progress: Progress = { streamed: false };
  const canGoOn = (e: unknown) =>
    isRecoverable(e) && !progress.streamed && !request.signal?.aborted;

  let lastError: unknown;
  try {
    return await opts.attempt(primary, progress);
  } catch (error) {
    if (!canGoOn(error)) throw error;
    lastError = error;
  }

  let previous = primary.label;
  for (const model of await opts.fallbacks()) {
    trace(`switching from ${previous} to ${model.label}`);
    request.onStatus?.({ type: "switching", from: previous, to: model.label });
    previous = model.label;
    try {
      return { ...(await opts.attempt(model, progress)), fallbackModel: model.label };
    } catch (error) {
      if (!canGoOn(error)) throw error;
      lastError = error;
    }
  }

  if (
    opts.finalRetry !== false &&
    lastError instanceof ProviderError &&
    lastError.code === "overloaded"
  ) {
    request.onStatus?.({ type: "retrying", model: primary.label });
    await sleep(1500, request.signal);
    return opts.attempt(primary, progress);
  }
  throw lastError;
}

/**
 * Some request options (e.g. "think as little as possible") speed answers up
 * but aren't accepted by every model. Try them in order, fastest first; when
 * the API rejects one with 400, remember it and fall back to the next.
 * The last option should be `null` (= send nothing).
 */
const optionChoice = new Map<string, number>();

export async function withAdaptiveOption<T, R>(
  key: string,
  options: readonly (T | null)[],
  progress: Progress,
  run: (option: T | null) => Promise<R>,
): Promise<R> {
  for (let i = optionChoice.get(key) ?? 0; ; i++) {
    const option = options[i] ?? null;
    try {
      const result = await run(option);
      optionChoice.set(key, i);
      return result;
    } catch (error) {
      const rejected = error instanceof ProviderError && error.code === "bad_request";
      if (!rejected || option === null || progress.streamed || i >= options.length - 1) throw error;
      trace(`${key}: option ${JSON.stringify(option)} refused, trying the next one`);
    }
  }
}

/** For tests: forget which options each model accepted. */
export function resetAdaptiveOptions(): void {
  optionChoice.clear();
}
