import { describe, expect, it, vi } from "vitest";
import { MAX_HISTORY_MESSAGES, ask } from "../src/agent/chat";
import type { ChatMessage, ChatRequest, LLMProvider } from "../src/providers/types";

/** Fake provider: streams a canned answer in two chunks and records requests. */
function fakeProvider(answer = "Hello there") {
  const requests: ChatRequest[] = [];
  const provider: LLMProvider = {
    id: "fake",
    verify: async () => {},
    chat: async (req) => {
      requests.push(req);
      req.onText?.(answer.slice(0, 5));
      req.onText?.(answer.slice(5));
      return { text: answer, truncated: false, model: "fake-1" };
    },
  };
  return { provider, requests };
}

describe("ask", () => {
  it("sends history + question and streams the answer", async () => {
    const { provider, requests } = fakeProvider();
    const onText = vi.fn();
    const history: ChatMessage[] = [
      { role: "user", text: "Hi" },
      { role: "assistant", text: "Hey!" },
    ];
    const reply = await ask(provider, history, "Recommend me jazz", { system: "S", onText });

    expect(reply).toEqual({ role: "assistant", text: "Hello there", truncated: false });
    expect(onText.mock.calls).toEqual([["Hello"], [" there"]]);
    expect(requests[0]?.system).toBe("S");
    expect(requests[0]?.messages.at(-1)).toEqual({ role: "user", text: "Recommend me jazz" });
  });

  it("caps history and always starts with a user message", async () => {
    const { provider, requests } = fakeProvider();
    const history: ChatMessage[] = Array.from({ length: 41 }, (_, i) => ({
      role: i % 2 === 0 ? "user" : "assistant",
      text: String(i),
    }));
    await ask(provider, history, "last", { system: "S" });
    const sent = requests[0]?.messages ?? [];
    expect(sent.length).toBeLessThanOrEqual(MAX_HISTORY_MESSAGES);
    expect(sent[0]?.role).toBe("user");
    expect(sent.at(-1)?.text).toBe("last");
  });
});
