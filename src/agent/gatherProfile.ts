/** Collect everything the profile needs (journal, library, Spotify tops, player). */
import { getPlays } from "../journal";
import type { Language } from "../i18n";
import { dailyMinutes, knownArtists, playsByHour, summarize } from "../stats/summary";
import { getLibraryArtists } from "../spotify/library";
import { getPlayerSnapshot } from "../spotify/nowPlaying";
import { getSpotifyTops } from "../spotify/webTop";
import { type ProfileData, buildProfileText } from "./profile";

export async function gatherProfile(now = Date.now()): Promise<ProfileData> {
  const [plays, library, spotifyTops] = await Promise.all([
    getPlays(),
    getLibraryArtists(),
    getSpotifyTops("short_term"),
  ]);
  return {
    journalSince: plays[0]?.playedAt ?? null,
    month: summarize(plays, { days: 30, now }),
    allTime: summarize(plays, { days: null, now }),
    spotifyTops,
    nowPlaying: getPlayerSnapshot().track,
    knownArtists: knownArtists(plays, [...(spotifyTops?.artists ?? []), ...library]),
    daily: dailyMinutes(plays, now, 14),
    hours: playsByHour(plays, now, 30),
  };
}

export async function gatherProfileText(lang: Language): Promise<string> {
  try {
    return buildProfileText(await gatherProfile(), lang);
  } catch {
    return ""; // never block a question because of stats
  }
}
