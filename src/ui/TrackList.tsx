/**
 * Tracks suggested by the AI, checked against Spotify's catalogue.
 * Found tracks get ▶ (play) and + (queue) buttons; the others are listed as
 * "not found" and left out: nothing is invented, nothing is swapped.
 */
import React, { useEffect, useState } from "react";
import type { TrackSuggestion } from "../agent/trackBlock";
import { t } from "../i18n";
import { type FoundTrack, findTrack } from "../spotify/catalog";
import { playTrack, queueTracks } from "../spotify/player";
import { notify } from "../spotify/spicetify";
import { PlaylistPreview } from "./PlaylistPreview";

type Lookup =
  | { state: "loading" }
  | { state: "error" }
  | { state: "done"; found: FoundTrack[]; missing: TrackSuggestion[] };

/** Results survive re-renders and remounts of the same message. */
const cache = new Map<string, Promise<Lookup>>();

function lookUp(suggestions: readonly TrackSuggestion[]): Promise<Lookup> {
  const key = JSON.stringify(suggestions);
  let pending = cache.get(key);
  if (!pending) {
    pending = Promise.all(
      suggestions.map((s) => findTrack(s.artist, s.title).catch(() => undefined)),
    ).then((results): Lookup => {
      // Every search failed (Spotify unreachable): say so instead of "not found".
      if (results.length > 0 && results.every((r) => r === undefined)) return { state: "error" };
      const found: FoundTrack[] = [];
      const seen = new Set<string>();
      const missing: TrackSuggestion[] = [];
      results.forEach((r, i) => {
        if (r && !seen.has(r.uri)) {
          seen.add(r.uri);
          found.push(r);
        } else if (!r) missing.push(suggestions[i] as TrackSuggestion);
      });
      return { state: "done", found, missing };
    });
    cache.set(key, pending);
    // Keep successes only: a failed lookup (Spotify unreachable) is retried next time.
    void pending.then((result) => {
      if (result.state === "error") cache.delete(key);
    });
  }
  return pending;
}

const formatDuration = (ms?: number) =>
  ms ? `${Math.floor(ms / 60000)}:${String(Math.floor((ms % 60000) / 1000)).padStart(2, "0")}` : "";

export function TrackList({
  suggestions,
  playlistName,
}: {
  suggestions: readonly TrackSuggestion[];
  /** Name suggested by the AI ("playlist: …" line), or a default. */
  playlistName: string;
}) {
  const [lookup, setLookup] = useState<Lookup>({ state: "loading" });
  const [preview, setPreview] = useState(false);

  useEffect(() => {
    let alive = true;
    void lookUp(suggestions).then((result) => {
      if (alive) setLookup(result);
    });
    return () => {
      alive = false;
    };
  }, [suggestions]);

  const safely = async (action: () => Promise<void>) => {
    try {
      await action();
    } catch {
      notify(t("tracks.actionError"), true);
    }
  };

  if (lookup.state === "loading") {
    return (
      <p className="dc-muted dc-small dc-pulse">
        {t("tracks.checking", { count: suggestions.length })}
      </p>
    );
  }
  if (lookup.state === "error") return <p className="dc-muted dc-small">{t("tracks.error")}</p>;

  const { found, missing } = lookup;
  const uris = found.map((track) => track.uri);

  return (
    <div className="dc-tracks">
      {found.length > 0 && (
        <div className="dc-tracks__header">
          <span className="dc-muted dc-small">{t("tracks.summary", { found: found.length })}</span>
          <div className="dc-row">
            <button
              type="button"
              className="dc-button dc-button--primary dc-small"
              onClick={() =>
                void safely(async () => {
                  const [first, ...rest] = uris;
                  if (!first) return;
                  await playTrack(first);
                  await queueTracks(rest, t("tracks.queued", { count: rest.length }));
                })
              }
            >
              {t("tracks.playAll")}
            </button>
            <button
              type="button"
              className="dc-button dc-button--ghost dc-small"
              onClick={() =>
                void safely(() => queueTracks(uris, t("tracks.queued", { count: uris.length })))
              }
            >
              {t("tracks.queueAll")}
            </button>
            <button
              type="button"
              className="dc-button dc-button--ghost dc-small"
              onClick={() => setPreview((v) => !v)}
            >
              💾 {t("playlist.button")}
            </button>
          </div>
        </div>
      )}

      {preview && found.length > 0 && (
        <PlaylistPreview
          tracks={found}
          suggestedName={playlistName}
          onClose={() => setPreview(false)}
        />
      )}

      <ul className="dc-tracks__list">
        {found.map((track) => (
          <li key={track.uri} className="dc-track">
            {track.imageUrl ? (
              <img className="dc-track__cover" src={track.imageUrl} alt="" loading="lazy" />
            ) : (
              <span className="dc-track__cover" />
            )}
            <span className="dc-track__text">
              <span className="dc-track__title">{track.title}</span>
              <span className="dc-muted dc-small">
                {track.artists}
                {track.album ? ` · ${track.album}` : ""}
              </span>
            </span>
            <span className="dc-muted dc-small">{formatDuration(track.durationMs)}</span>
            <button
              type="button"
              className="dc-icon-button"
              title={t("tracks.play")}
              aria-label={`${t("tracks.play")} : ${track.title}`}
              onClick={() => void safely(() => playTrack(track.uri))}
            >
              ▶
            </button>
            <button
              type="button"
              className="dc-icon-button"
              title={t("tracks.queue")}
              aria-label={`${t("tracks.queue")} : ${track.title}`}
              onClick={() =>
                void safely(() => queueTracks([track.uri], t("tracks.queued", { count: 1 })))
              }
            >
              +
            </button>
          </li>
        ))}
      </ul>

      {missing.length > 0 && (
        <p className="dc-muted dc-small">
          {t("tracks.notFound", {
            list: missing.map((m) => `${m.artist} — ${m.title}`).join(", "),
          })}
        </p>
      )}
    </div>
  );
}
