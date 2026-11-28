/**
 * Preview before creating a playlist (nothing is created without a click):
 * editable name, tracks with checkboxes, Create / Cancel. Then a link to it.
 */
import React, { useState } from "react";
import { t } from "../i18n";
import type { FoundTrack } from "../spotify/catalog";
import { createPlaylist, openPlaylist } from "../spotify/playlists";

type Status =
  | { state: "editing" }
  | { state: "creating" }
  | { state: "done"; uri: string }
  | { state: "error" };

export function PlaylistPreview(props: {
  tracks: readonly FoundTrack[];
  suggestedName: string;
  onClose: () => void;
}) {
  const [name, setName] = useState(props.suggestedName);
  const [selected, setSelected] = useState<Set<string>>(
    () => new Set(props.tracks.map((tr) => tr.uri)),
  );
  const [status, setStatus] = useState<Status>({ state: "editing" });

  const chosen = props.tracks.filter((tr) => selected.has(tr.uri));
  const toggle = (uri: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(uri)) next.delete(uri);
      else next.add(uri);
      return next;
    });

  const create = async () => {
    setStatus({ state: "creating" });
    try {
      const uri = await createPlaylist(
        name.trim() || props.suggestedName,
        chosen.map((tr) => tr.uri),
      );
      setStatus({ state: "done", uri });
    } catch {
      setStatus({ state: "error" });
    }
  };

  if (status.state === "done") {
    return (
      <div className="dc-card dc-playlist">
        <p className="dc-small">
          ✅{" "}
          {t("playlist.created", {
            name: name.trim() || props.suggestedName,
            count: chosen.length,
          })}
        </p>
        <div className="dc-row">
          <button
            type="button"
            className="dc-button dc-button--primary dc-small"
            onClick={() => openPlaylist(status.uri)}
          >
            {t("playlist.open")}
          </button>
          <button
            type="button"
            className="dc-button dc-button--ghost dc-small"
            onClick={props.onClose}
          >
            {t("playlist.close")}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="dc-card dc-playlist">
      <label className="dc-step dc-small" htmlFor="dc-playlist-name">
        {t("playlist.name")}
      </label>
      <input
        id="dc-playlist-name"
        className="dc-input"
        value={name}
        maxLength={100}
        onChange={(e) => setName(e.target.value)}
      />
      <ul className="dc-playlist__list">
        {props.tracks.map((tr) => (
          <li key={tr.uri}>
            <label className="dc-small">
              <input
                type="checkbox"
                checked={selected.has(tr.uri)}
                onChange={() => toggle(tr.uri)}
              />{" "}
              {tr.title} <span className="dc-muted">· {tr.artists}</span>
            </label>
          </li>
        ))}
      </ul>
      {status.state === "error" && <p className="dc-error">❌ {t("playlist.error")}</p>}
      <div className="dc-row">
        <button
          type="button"
          className="dc-button dc-button--primary dc-small"
          disabled={chosen.length === 0 || status.state === "creating"}
          onClick={() => void create()}
        >
          {status.state === "creating"
            ? t("playlist.creating")
            : t("playlist.create", { count: chosen.length })}
        </button>
        <button
          type="button"
          className="dc-button dc-button--ghost dc-small"
          onClick={props.onClose}
        >
          {t("playlist.cancel")}
        </button>
      </div>
    </div>
  );
}
