/**
 * The chat: message list, streamed answer, input box, Stop button.
 * The conversation lives in memory only (it is not saved).
 */
import React, { useEffect, useMemo, useRef, useState } from "react";
import { ask } from "../agent/chat";
import { type ChartId, parseCharts, stripCharts } from "../agent/chartBlock";
import { gatherProfileText } from "../agent/gatherProfile";
import { getSystemPrompt } from "../agent/systemPrompt";
import {
  type TrackSuggestion,
  isWritingTrackBlock,
  parsePlaylistName,
  parseTrackBlock,
  stripTrackBlock,
} from "../agent/trackBlock";
import type { Connection } from "../auth/connection";
import { getLanguage, t } from "../i18n";
import { createChain } from "../providers";
import { type ChatMessage, ProviderError } from "../providers/types";
import { describeError } from "./errors";
import { FormattedText } from "./FormattedText";
import { TrackList } from "./TrackList";
import { ChartView } from "./Charts";
import { chatRequests } from "./chatRequests";

interface DisplayedMessage extends ChatMessage {
  note?: string; // "(stopped)", "(answer cut)"...
  /** Tracks the AI suggested, to look up in Spotify. `text` keeps the raw block for context. */
  tracks?: TrackSuggestion[];
  /** Playlist name: suggested by the AI, else built from the question. */
  playlistName?: string;
  /** Charts the AI asked for (drawn by code from real data). */
  charts?: ChartId[];
}

const SUGGESTIONS = ["chat.suggestion1", "chat.suggestion2", "chat.suggestion3"] as const;

/**
 * "New conversation" remounts this component (App changes its `key`), which
 * resets all state and aborts any running request through the cleanup below.
 */
export function Chat({ connections }: { connections: readonly Connection[] }) {
  const provider = useMemo(() => createChain(connections), [connections]);

  const [messages, setMessages] = useState<DisplayedMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [streaming, setStreaming] = useState<string | null>(null); // null = idle
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null); // "retrying…", "switching…"
  const abortRef = useRef<AbortController | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);

  // Stop any request still running when the chat disappears
  // (new conversation, disconnect).
  useEffect(() => () => abortRef.current?.abort(), []);

  // Keep the latest message in view.
  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end" });
  }, [messages, streaming]);

  const busy = streaming !== null;
  const busyRef = useRef(false);

  const send = async (question: string) => {
    const text = question.trim();
    if (!text || busyRef.current) return;
    busyRef.current = true;

    const history = messages.map(({ role, text: body }) => ({ role, text: body }));
    setMessages((prev) => [...prev, { role: "user", text }]);
    setDraft("");
    setError(null);
    setStatus(null);
    setStreaming("");

    const controller = new AbortController();
    abortRef.current = controller;
    let partial = "";

    try {
      // Listening profile computed by code (journal, library, Spotify tops).
      const profile = await gatherProfileText(getLanguage());
      const reply = await ask(provider, history, text, {
        system: getSystemPrompt(getLanguage(), profile),
        signal: controller.signal,
        onText: (delta) => {
          partial += delta;
          setStreaming(partial);
        },
        onStatus: (event) =>
          setStatus(
            event.type === "retrying"
              ? t("chat.status.retrying", { model: event.model })
              : t("chat.status.switching", { from: event.from, to: event.to }),
          ),
      });
      const notes = [
        reply.fallbackModel ? t("chat.fallback", { model: reply.fallbackModel }) : "",
        reply.truncated ? t("chat.truncated") : "",
      ].filter(Boolean);
      const tracks = parseTrackBlock(reply.text);
      const charts = parseCharts(reply.text);
      const playlistName = parsePlaylistName(reply.text) ?? defaultPlaylistName(text);
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          text: reply.text,
          ...(notes.length ? { note: notes.join(" ") } : {}),
          ...(tracks.length ? { tracks, playlistName } : {}),
          ...(charts.length ? { charts } : {}),
        },
      ]);
    } catch (e) {
      if (e instanceof ProviderError && e.code === "aborted") {
        if (partial)
          setMessages((prev) => [
            ...prev,
            { role: "assistant", text: partial, note: t("chat.stopped") },
          ]);
      } else {
        setError(describeError(e));
      }
    } finally {
      if (abortRef.current === controller) abortRef.current = null;
      busyRef.current = false;
      setStreaming(null);
      setStatus(null);
      // A right-click question may have arrived meanwhile.
      window.setTimeout(sendPending, 0);
    }
  };

  // Questions from the right-click menu ("More like this"): send them as soon
  // as the chat is free. The ref always points to the latest `send`.
  const sendRef = useRef(send);
  useEffect(() => {
    sendRef.current = send;
  });
  function sendPending() {
    if (busyRef.current) return;
    const question = chatRequests.take();
    if (question) void sendRef.current(question);
  }
  useEffect(() => {
    sendPending();
    return chatRequests.subscribe(sendPending);
  }, []);

  const onKeyDown = (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
    // Enter sends; Shift+Enter inserts a new line.
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      void send(draft);
    }
  };

  return (
    <div className="dc-chat">
      <div className="dc-chat__messages" aria-live="polite">
        {messages.length === 0 && !busy && (
          <div className="dc-chat__empty">
            <p className="dc-muted">{t("chat.empty")}</p>
            {SUGGESTIONS.map((key) => (
              <button key={key} type="button" className="dc-chip" onClick={() => void send(t(key))}>
                {t(key)}
              </button>
            ))}
          </div>
        )}

        {messages.map((m, i) => (
          <div key={i} className={`dc-msg dc-msg--${m.role}`}>
            <FormattedText
              text={m.role === "assistant" ? stripCharts(stripTrackBlock(m.text)) : m.text}
            />
            {m.charts?.map((id) => (
              <ChartView key={id} id={id} />
            ))}
            {m.tracks && (
              <TrackList suggestions={m.tracks} playlistName={m.playlistName ?? "Deep Cut"} />
            )}
            {m.note && <p className="dc-muted dc-small">{m.note}</p>}
          </div>
        ))}

        {busy && (
          <div className="dc-msg dc-msg--assistant">
            {streaming ? (
              <>
                <FormattedText text={stripCharts(stripTrackBlock(streaming))} />
                {isWritingTrackBlock(streaming) && (
                  <p className="dc-muted dc-small dc-pulse">{t("tracks.preparing")}</p>
                )}
              </>
            ) : (
              <Waiting status={status} />
            )}
          </div>
        )}

        {error && (
          <p className="dc-error" role="alert">
            ❌ {error}
          </p>
        )}
        <div ref={endRef} />
      </div>

      <form
        className="dc-chat__input"
        onSubmit={(e) => {
          e.preventDefault();
          void send(draft);
        }}
      >
        <textarea
          className="dc-input dc-textarea"
          rows={2}
          placeholder={t("chat.placeholder")}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={onKeyDown}
        />
        {busy ? (
          <button type="button" className="dc-button" onClick={() => abortRef.current?.abort()}>
            {t("chat.stop")}
          </button>
        ) : (
          <button type="submit" className="dc-button dc-button--primary" disabled={!draft.trim()}>
            {t("chat.send")}
          </button>
        )}
      </form>
    </div>
  );
}

/** "Deep Cut is thinking… 12 s", with the current step and a hint when slow. */
function Waiting({ status }: { status: string | null }) {
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    const timer = window.setInterval(() => setSeconds((n) => n + 1), 1000);
    return () => window.clearInterval(timer);
  }, []);
  return (
    <div>
      <p className="dc-muted dc-pulse">
        {t("chat.thinking")} <span className="dc-small">{t("chat.elapsed", { seconds })}</span>
      </p>
      {status && <p className="dc-muted dc-small">{status}</p>}
      {seconds >= 20 && <p className="dc-muted dc-small">{t("chat.slow")}</p>}
    </div>
  );
}

/** "Deep Cut · <question>" when the AI didn't suggest a name. */
function defaultPlaylistName(question: string): string {
  const short = question.replace(/\s+/g, " ").trim();
  return `Deep Cut · ${short.length > 50 ? `${short.slice(0, 47)}…` : short}`;
}
