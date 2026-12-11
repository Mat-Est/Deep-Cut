/**
 * Hand-made charts (plain SVG/HTML, no library: a few hundred bytes instead of
 * a 100+ KB chart package). Colors follow the Spotify theme (--dc-accent).
 * Every chart has a text alternative for screen readers.
 */
import React, { useEffect, useState } from "react";
import type { ChartId } from "../agent/chartBlock";
import { gatherProfile } from "../agent/gatherProfile";
import type { ProfileData } from "../agent/profile";
import { getLanguage, t } from "../i18n";

/** Horizontal bars: label, bar, value. Good for rankings. */
export function BarList({
  title,
  rows,
}: {
  title: string;
  rows: { label: string; value: number }[];
}) {
  if (rows.length === 0) return null;
  const max = Math.max(...rows.map((r) => r.value), 1);
  return (
    <figure
      className="dc-chart"
      aria-label={`${title}: ${rows.map((r) => `${r.label} ${r.value}`).join(", ")}`}
    >
      <figcaption className="dc-step dc-small">{title}</figcaption>
      {rows.map((r) => (
        <div key={r.label} className="dc-bar">
          <span className="dc-bar__label dc-small">{r.label}</span>
          <span className="dc-bar__track">
            <span className="dc-bar__fill" style={{ width: `${(r.value / max) * 100}%` }} />
          </span>
          <span className="dc-muted dc-small">{r.value}</span>
        </div>
      ))}
    </figure>
  );
}

/** Vertical columns in an SVG: good for time series (days, hours). */
export function Columns(props: {
  title: string;
  values: number[];
  labels: string[];
  unit: string;
}) {
  const { values, labels } = props;
  if (values.every((v) => v === 0)) return null;
  const max = Math.max(...values, 1);
  const w = 280;
  const h = 70;
  const step = w / values.length;
  return (
    <figure
      className="dc-chart"
      aria-label={`${props.title}: ${values.map((v, i) => `${labels[i]} ${v} ${props.unit}`).join(", ")}`}
    >
      <figcaption className="dc-step dc-small">{props.title}</figcaption>
      <svg viewBox={`0 0 ${w} ${h + 12}`} width="100%" role="img" aria-hidden="true">
        {values.map((v, i) => {
          const bh = Math.max((v / max) * h, v > 0 ? 2 : 0);
          return (
            <rect
              key={i}
              x={i * step + 1}
              y={h - bh}
              width={Math.max(step - 2, 1)}
              height={bh}
              rx="1.5"
              className="dc-col"
            >
              <title>{`${labels[i]} : ${v} ${props.unit}`}</title>
            </rect>
          );
        })}
        {[0, Math.floor(values.length / 2), values.length - 1].map((i) => (
          <text
            key={i}
            x={i * step + step / 2}
            y={h + 10}
            textAnchor="middle"
            className="dc-col__label"
          >
            {labels[i]}
          </text>
        ))}
      </svg>
    </figure>
  );
}

const shortDay = (iso: string) => {
  const [, m, d] = iso.split("-");
  return getLanguage() === "fr" ? `${d}/${m}` : `${m}/${d}`;
};

/** One chart, drawn from real data, by id. */
export function ChartFromData({ id, data }: { id: ChartId; data: ProfileData }) {
  switch (id) {
    case "top-artists-30":
      return (
        <BarList
          title={t("chart.topArtists30")}
          rows={data.month.topArtists.map((a) => ({ label: a.name, value: a.plays }))}
        />
      );
    case "top-artists-all":
      return (
        <BarList
          title={t("chart.topArtistsAll")}
          rows={data.allTime.topArtists.map((a) => ({ label: a.name, value: a.plays }))}
        />
      );
    case "top-tracks-30":
      return (
        <BarList
          title={t("chart.topTracks30")}
          rows={data.month.topTracks.map((tr) => ({ label: tr.title, value: tr.plays }))}
        />
      );
    case "listening-14d":
      return (
        <Columns
          title={t("chart.listening14d")}
          values={data.daily.map((d) => d.minutes)}
          labels={data.daily.map((d) => shortDay(d.day))}
          unit="min"
        />
      );
    case "hours-30":
      return (
        <Columns
          title={t("chart.hours30")}
          values={data.hours}
          labels={data.hours.map((_, h) => `${h}h`)}
          unit={t("chart.plays")}
        />
      );
  }
}

/** A chart requested by the AI in an answer: loads the data itself. */
export function ChartView({ id }: { id: ChartId }) {
  const [data, setData] = useState<ProfileData | null>(null);
  useEffect(() => {
    let alive = true;
    void gatherProfile().then((d) => alive && setData(d));
    return () => {
      alive = false;
    };
  }, []);
  return data ? <ChartFromData id={id} data={data} /> : null;
}
