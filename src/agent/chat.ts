/**
 * Minimal conversation loop (M2): one question → one streamed answer.
 * The full agent loop with tools (stats, search, playlists) comes in M3;
 * it will live here and keep the same shape for the UI.
 */
import type { ChatMessage, LLMProvider } from "../providers/types";

/** Keep requests small: only the most recent turns are sent. */
export const MAX_HISTORY_MESSAGES = 20;

export interface SendOptions {
  system: string;
  onText?: (delta: string) => void;
  signal?: AbortSignal;
}

/**
 * Send `question` with the previous `history` and return the assistant reply.
 * The caller owns the history (React state) and appends both messages.
 */
export async function ask(
  provider: LLMProvider,
  history: readonly ChatMessage[],
  question: string,
  { system, onText, signal }: SendOptions,
): Promise<ChatMessage & { truncated: boolean; fallbackModel?: string }> {
  const messages = [...history, { role: "user" as const, text: question }].slice(
    -MAX_HISTORY_MESSAGES,
  );
  // The API requires the conversation to start with a user message.
  while (messages.length > 0 && messages[0]?.role !== "user") messages.shift();

  const result = await provider.chat({
    system,
    messages,
    ...(onText ? { onText } : {}),
    ...(signal ? { signal } : {}),
  });
  return {
    role: "assistant",
    text: result.text,
    truncated: result.truncated,
    ...(result.fallbackModel ? { fallbackModel: result.fallbackModel } : {}),
  };
}
