/**
 * Build the AI used by the chat from the saved connections.
 *
 * With one connection: that provider (which already falls back between its
 * own models). With several: a FailoverProvider that asks the first one and,
 * if it is saturated, out of quota, silent or unreachable, immediately asks
 * the next one. That's how two free services together feel fast and reliable.
 */
import { type Connection, PROVIDER_NAMES } from "../auth/connection";
import { trace } from "../log";
import { AnthropicProvider } from "./anthropic";
import { GeminiProvider } from "./gemini";
import { GROQ, OpenAICompatibleProvider } from "./openaiCompatible";
import { isRecoverable } from "./stream";
import type { ChatRequest, ChatResult, LLMProvider } from "./types";

/** `quick`: when a backup exists, try fewer models of the same provider first. */
export function createProvider(connection: Connection, quick = false): LLMProvider {
  const { apiKey, model, modelLabel } = connection;
  switch (connection.provider) {
    case "gemini":
      return new GeminiProvider({
        apiKey,
        model,
        modelLabel,
        maxFallbacks: quick ? 1 : 2,
        finalRetry: !quick,
      });
    case "groq":
      return new OpenAICompatibleProvider({
        preset: GROQ,
        apiKey,
        model,
        modelLabel,
        finalRetry: !quick,
      });
    case "anthropic":
      return new AnthropicProvider({ apiKey, model });
  }
}

export const connectionLabel = (c: Connection) => `${c.modelLabel} (${PROVIDER_NAMES[c.provider]})`;

export class FailoverProvider implements LLMProvider {
  readonly id = "failover";

  constructor(private readonly chain: readonly { provider: LLMProvider; label: string }[]) {}

  verify(signal?: AbortSignal): Promise<void> {
    return this.chain[0]?.provider.verify(signal) ?? Promise.resolve();
  }

  async chat(request: ChatRequest): Promise<ChatResult> {
    let streamed = false;
    const onText = (delta: string) => {
      streamed = true;
      request.onText?.(delta);
    };
    let lastError: unknown;
    for (const [index, { provider, label }] of this.chain.entries()) {
      if (index > 0) {
        const from = this.chain[index - 1]?.label ?? "";
        trace(`switching provider from ${from} to ${label}`);
        request.onStatus?.({ type: "switching", from, to: label });
      }
      try {
        const result = await provider.chat({ ...request, onText });
        return index === 0 ? result : { ...result, fallbackModel: result.fallbackModel ?? label };
      } catch (error) {
        lastError = error;
        const last = index === this.chain.length - 1;
        if (last || streamed || request.signal?.aborted || !isRecoverable(error, ["network"])) {
          throw error;
        }
      }
    }
    throw lastError;
  }
}

export function createChain(connections: readonly Connection[]): LLMProvider {
  const quick = connections.length > 1;
  const chain = connections.map((c) => ({
    provider: createProvider(c, quick),
    label: connectionLabel(c),
  }));
  if (chain.length === 1 && chain[0]) return chain[0].provider;
  return new FailoverProvider(chain);
}
