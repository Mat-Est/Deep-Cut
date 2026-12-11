/**
 * The listening profile sent to the AI with each question.
 *
 * "The code computes, the AI interprets": every number here comes from
 * src/stats/ (or from Spotify itself); the model only reads them. Kept short
 * (top 10s + known artists) so free plans' token limits aren't hit.
 */
import type { Language } from "../i18n";
import type { TrackInfo } from "../journal/types";
import type { DayMinutes, ListeningSummary } from "../stats/summary";
import type { SpotifyTops } from "../spotify/webTop";

export interface ProfileData {
  journalSince: number | null;
  month: ListeningSummary;
  allTime: ListeningSummary;
  spotifyTops: SpotifyTops | null;
  nowPlaying: TrackInfo | null;
  knownArtists: string[];
  /** Minutes per day, last 14 days (charts). */
  daily: DayMinutes[];
  /** Plays per hour of the day, last 30 days (charts). */
  hours: number[];
}

const MAX_KNOWN = 200;

const fmtDate = (t: number, lang: Language) =>
  new Date(t).toLocaleDateString(lang === "fr" ? "fr-FR" : "en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });

function list(items: string[]): string {
  return items.length ? items.join(", ") : "—";
}

/** Plain-text profile for the system prompt (empty string = nothing known yet). */
export function buildProfileText(d: ProfileData, lang: Language): string {
  const fr = lang === "fr";
  const sep = fr ? " : " : ": "; // French typography puts a space before ":"
  const lines: string[] = [];
  const artistsLine = (s: ListeningSummary) =>
    list(s.topArtists.map((a) => `${a.name} (${a.plays})`));
  const tracksLine = (s: ListeningSummary) =>
    list(s.topTracks.map((t) => `${t.artist} — ${t.title} (${t.plays})`));

  if (d.nowPlaying) {
    lines.push(
      `${fr ? "En cours d'écoute" : "Now playing"}${sep}${d.nowPlaying.artists.join(", ")} — ${d.nowPlaying.title}`,
    );
  }
  if (d.spotifyTops?.artists.length) {
    lines.push(
      `${fr ? "Top artistes selon Spotify (≈4 semaines)" : "Top artists according to Spotify (≈4 weeks)"}${sep}${list(d.spotifyTops.artists.slice(0, 15))}`,
    );
  }
  if (d.spotifyTops?.tracks.length) {
    lines.push(
      `${fr ? "Top titres selon Spotify (≈4 semaines)" : "Top tracks according to Spotify (≈4 weeks)"}${sep}${list(d.spotifyTops.tracks.slice(0, 15).map((t) => `${t.artist} — ${t.title}`))}`,
    );
  }
  if (d.journalSince !== null && d.allTime.plays > 0) {
    lines.push(
      fr
        ? `Journal d'écoute Deep Cut, depuis le ${fmtDate(d.journalSince, lang)}${sep}${d.allTime.plays} écoutes, ${d.allTime.minutes} min, ${d.allTime.uniqueArtists} artistes, diversité ${d.allTime.diversity} (0 = toujours le même artiste, 1 = que des artistes différents).`
        : `Deep Cut listening journal, since ${fmtDate(d.journalSince, lang)}: ${d.allTime.plays} plays, ${d.allTime.minutes} min, ${d.allTime.uniqueArtists} artists, diversity ${d.allTime.diversity} (0 = always the same artist, 1 = all different).`,
      `${fr ? "30 derniers jours" : "Last 30 days"}${sep}${d.month.plays} ${fr ? "écoutes" : "plays"} ; ${fr ? "top artistes (écoutes)" : "top artists (plays)"}${sep}${artistsLine(d.month)}`,
      `${fr ? "Top titres sur 30 jours" : "Top tracks, 30 days"}${sep}${tracksLine(d.month)}`,
      `${fr ? "Top artistes depuis le début du journal" : "Top artists since the journal started"}${sep}${artistsLine(d.allTime)}`,
      `${fr ? "Part d'artistes découverts ces 30 jours" : "Share of artists discovered in the last 30 days"}${sep}${Math.round(d.month.newArtistsShare * 100)} %`,
    );
  }
  if (d.knownArtists.length) {
    const shown = d.knownArtists.slice(0, MAX_KNOWN);
    lines.push(
      `${fr ? "Artistes que l'utilisateur connaît déjà (bibliothèque + écoutes)" : "Artists the user already knows (library + plays)"}${d.knownArtists.length > shown.length ? ` (${shown.length}/${d.knownArtists.length})` : ""}${sep}${list(shown)}`,
    );
  }
  return lines.join("\n");
}
