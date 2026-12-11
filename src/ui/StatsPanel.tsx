/**
 * "My listening" screen: what Deep Cut knows and will tell the AI.
 * Also the M1 "debug view" of the data layer.
 */
import React, { useEffect, useState } from "react";
import { gatherProfile } from "../agent/gatherProfile";
import type { ProfileData } from "../agent/profile";
import { getLanguage, t } from "../i18n";
import { clearJournal, onJournalChange } from "../journal";
import { ChartFromData } from "./Charts";

export function StatsPanel({ onBack }: { onBack: () => void }) {
  const [data, setData] = useState<ProfileData | null>(null);
  const [version, setVersion] = useState(0);
  const [confirming, setConfirming] = useState(false);

  useEffect(() => onJournalChange(() => setVersion((v) => v + 1)), []);
  useEffect(() => {
    let alive = true;
    void gatherProfile().then((d) => {
      if (alive) setData(d);
    });
    return () => {
      alive = false;
    };
  }, [version]);

  if (!data) return <p className="dc-muted dc-pulse">{t("stats.loading")}</p>;

  const date = (ms: number) =>
    new Date(ms).toLocaleDateString(getLanguage() === "fr" ? "fr-FR" : "en-GB", {
      day: "numeric",
      month: "long",
    });
  const { month, allTime } = data;

  return (
    <div className="dc-stats">
      <button type="button" className="dc-link-button" onClick={onBack}>
        {t("connect.cancel")}
      </button>
      <h3 className="dc-connect__title">{t("stats.title")}</h3>

      {data.nowPlaying && (
        <p className="dc-small">
          🎧 {data.nowPlaying.artists.join(", ")} — {data.nowPlaying.title}
        </p>
      )}

      <section className="dc-card">
        <p className="dc-card__title">{t("stats.journal")}</p>
        {data.journalSince === null ? (
          <p className="dc-muted dc-small">{t("stats.journalEmpty")}</p>
        ) : (
          <>
            <p className="dc-small">
              {t("stats.journalSummary", {
                since: date(data.journalSince),
                plays: allTime.plays,
                minutes: allTime.minutes,
                artists: allTime.uniqueArtists,
              })}
            </p>
            <p className="dc-muted dc-small">
              {t("stats.diversity", {
                diversity: Math.round(allTime.diversity * 100),
                discovered: Math.round(month.newArtistsShare * 100),
              })}
            </p>
            <ChartFromData id="top-artists-30" data={data} />
            <ChartFromData id="listening-14d" data={data} />
            <ChartFromData id="hours-30" data={data} />
            <Ranking
              title={t("stats.topTracks30")}
              rows={month.topTracks.map((tr) => [`${tr.artist} — ${tr.title}`, tr.plays])}
            />
          </>
        )}
      </section>

      <section className="dc-card">
        <p className="dc-card__title">{t("stats.spotify")}</p>
        {data.spotifyTops ? (
          <Ranking
            title={t("stats.spotifyTop")}
            rows={data.spotifyTops.artists.slice(0, 10).map((a) => [a, null])}
          />
        ) : (
          <p className="dc-muted dc-small">{t("stats.spotifyBlocked")}</p>
        )}
        <p className="dc-muted dc-small">{t("stats.known", { count: data.knownArtists.length })}</p>
      </section>

      <p className="dc-muted dc-small">{t("stats.privacy")}</p>
      <button
        type="button"
        className={`dc-button dc-button--ghost dc-small${confirming ? " dc-button--danger" : ""}`}
        onClick={() => {
          if (!confirming) return setConfirming(true);
          void clearJournal().then(() => {
            setConfirming(false);
            setVersion((v) => v + 1);
          });
        }}
      >
        {confirming ? t("stats.clearConfirm") : t("stats.clear")}
      </button>
    </div>
  );
}

function Ranking({ title, rows }: { title: string; rows: [string, number | null][] }) {
  if (rows.length === 0) return null;
  return (
    <div className="dc-ranking">
      <p className="dc-step dc-small">{title}</p>
      <ol>
        {rows.map(([label, count]) => (
          <li key={label} className="dc-small">
            {label}
            {count !== null && <span className="dc-muted"> · {count}</span>}
          </li>
        ))}
      </ol>
    </div>
  );
}
