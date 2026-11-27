/**
 * The provider-neutral format used by the rest of Deep Cut.
 *
 * Adapter pattern: each AI provider (Claude, OpenRouter, Ollama...) gets one
 * adapter in this folder that translates between this format and the
 * provider's own API. Nothing outside src/providers/ knows provider details.
 */

export interface ChatMessage {
  role: "user" | "assistant";
  text: string;
}

/** Progress events shown to the user while waiting ("retrying", "switching model"). */
export type ProviderStatus =
  { type: "retrying"; model: string } | { type: "switching"; from: string; to: string };

export interface ChatRequest {
  system: string;
  messages: ChatMessage[];
  /** Called with each new piece of text as it streams in. */
  onText?: (delta: string) => void;
  /** Called when the provider retries or switches model (labels, not ids). */
  onStatus?: (status: ProviderStatus) => void;
  signal?: AbortSignal;
}

export interface ChatResult {
  text: string;
  /** True when the answer was cut because it hit the length limit. */
  truncated: boolean;
  /** Model that actually answered (can differ after a safety fallback). */
  model: string;
  /**
   * Set when the chosen model was unavailable (overloaded, out of quota) and
   * another one answered instead: its human-readable name.
   */
  fallbackModel?: string;
}

export interface LLMProvider {
  readonly id: string;
  /** Cheap call that checks the credentials and model (no tokens spent). */
  verify(signal?: AbortSignal): Promise<void>;
  chat(request: ChatRequest): Promise<ChatResult>;
}

/** Error categories the UI knows how to explain to a non-technical user. */
export type ProviderErrorCode =
  | "auth" // invalid or revoked key
  | "permission" // key valid but not allowed (model, region...)
  | "credits" // no credit / billing problem
  | "rate_limit" // too many requests
  | "overloaded" // provider busy (5xx)
  | "network" // offline, blocked, CORS...
  | "timeout" // no answer in time
  | "refusal" // the model declined to answer
  | "not_found" // unknown model
  | "bad_request" // the API rejected the request's content or options (HTTP 400)
  | "aborted" // user pressed Stop
  | "unknown";

export class ProviderError extends Error {
  constructor(
    readonly code: ProviderErrorCode,
    message: string,
  ) {
    super(message);
    this.name = "ProviderError";
  }
}
