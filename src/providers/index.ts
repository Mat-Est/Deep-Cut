/** Build the right adapter for a saved connection. */
import type { Connection } from "../auth/connection";
import { AnthropicProvider } from "./anthropic";
import { GeminiProvider } from "./gemini";
import type { LLMProvider } from "./types";

export function createProvider(connection: Connection): LLMProvider {
  switch (connection.provider) {
    case "gemini":
      return new GeminiProvider(
        connection.apiKey,
        connection.model,
        undefined,
        connection.modelLabel,
      );
    case "anthropic":
      return new AnthropicProvider({ apiKey: connection.apiKey, model: connection.model });
  }
}
