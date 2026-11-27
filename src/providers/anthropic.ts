/**
 * Adapter for Anthropic's Claude API, using the official SDK (@anthropic-ai/sdk).
 *
 * Runs directly inside Spotify (a Chromium browser). Anthropic allows calls from
 * a browser only when the client opts in with `dangerouslyAllowBrowser: true`
 * (the SDK then sends the `anthropic-dangerous-direct-browser-access` header).
 * The "danger" is that the key lives in the page: acceptable here because it is
 * the user's own key, stored on their own computer, sent only to Anthropic.
 */
import Anthropic from "@anthropic-ai/sdk";
import { supportsServerFallback } from "./models";
import { type ChatRequest, type ChatResult, type LLMProvider, ProviderError } from "./types";

/** Beta flag that enables `fallbacks` (re-run on another model after a safety decline). */
const FALLBACK_BETA = "server-side-fallback-2026-07-01";

export interface AnthropicProviderOptions {
  apiKey: string;
  model: string;
}

export class AnthropicProvider implements LLMProvider {
  readonly id = "anthropic";
  private readonly client: Anthropic;
  private readonly model: string;

  constructor({ apiKey, model }: AnthropicProviderOptions) {
    this.client = new Anthropic({
      apiKey,
      dangerouslyAllowBrowser: true,
      maxRetries: 2,
      timeout: 120_000, // ms: never leave the user waiting forever
    });
    this.model = model;
  }

  async verify(signal?: AbortSignal): Promise<void> {
    try {
      // Reading a model's metadata checks the key and model access, for free.
      await this.client.models.retrieve(this.model, {}, signal ? { signal } : undefined);
    } catch (error) {
      throw toProviderError(error);
    }
  }

  async chat({ system, messages, onText, signal }: ChatRequest): Promise<ChatResult> {
    const fallback = supportsServerFallback(this.model);
    try {
      const stream = this.client.beta.messages.stream(
        {
          model: this.model,
          max_tokens: 64000,
          system,
          messages: messages.map((m) => ({ role: m.role, content: m.text })),
          // Chat answers don't need deep reasoning: low effort = faster and cheaper.
          output_config: { effort: "low" },
          // If Claude declines for safety reasons, let the API retry on a
          // suitable model instead of failing (only on models that support it).
          ...(fallback ? { betas: [FALLBACK_BETA], fallbacks: "default" as const } : {}),
        },
        signal ? { signal } : undefined,
      );

      if (onText) stream.on("text", (delta) => onText(delta));
      const message = await stream.finalMessage();

      if (message.stop_reason === "refusal") {
        throw new ProviderError("refusal", message.stop_details?.explanation ?? "");
      }

      const text = message.content
        .filter((block) => block.type === "text")
        .map((block) => block.text)
        .join("");

      return { text, truncated: message.stop_reason === "max_tokens", model: message.model };
    } catch (error) {
      throw toProviderError(error);
    }
  }
}

/**
 * Translate SDK errors into our categories. Checked from most specific to
 * least specific, using the SDK's typed classes (no string matching).
 */
export function toProviderError(error: unknown): ProviderError {
  if (error instanceof ProviderError) return error;
  if (error instanceof Anthropic.APIUserAbortError) return new ProviderError("aborted", "");
  if (error instanceof Anthropic.APIConnectionTimeoutError) return new ProviderError("timeout", "");
  if (error instanceof Anthropic.APIConnectionError) {
    return new ProviderError("network", error.message);
  }
  if (error instanceof Anthropic.AuthenticationError) return new ProviderError("auth", "");
  if (error instanceof Anthropic.PaymentRequiredError) return new ProviderError("credits", "");
  if (error instanceof Anthropic.PermissionDeniedError) {
    return new ProviderError("permission", error.apiMessage ?? error.message);
  }
  if (error instanceof Anthropic.NotFoundError) return new ProviderError("not_found", "");
  if (error instanceof Anthropic.RateLimitError) return new ProviderError("rate_limit", "");
  if (error instanceof Anthropic.InternalServerError) {
    return new ProviderError("overloaded", error.apiMessage ?? error.message);
  }
  if (error instanceof Anthropic.APIError) {
    // e.g. 400 "credit balance too low": the API's own message is the clearest.
    return new ProviderError("unknown", error.apiMessage ?? error.message);
  }
  if (error instanceof Error && error.name === "AbortError") {
    return new ProviderError("aborted", "");
  }
  return new ProviderError("unknown", error instanceof Error ? error.message : String(error));
}
