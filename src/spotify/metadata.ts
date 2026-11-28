/**
 * Turn a right-clicked URI into names the AI understands.
 *  - artist: GraphQL "queryArtistOverview" (as Spicetify's official bookmark extension);
 *  - track: the player, then Deep Cut's journal, then GraphQL "getTrack",
 *    then the Web API (often 429 for extensions) as a last resort.
 */
import { getPlays } from "../journal";
import { trace } from "../log";
import { extractTracks } from "./extract";
import { getPlayerSnapshot } from "./nowPlaying";

export type Described =
  { type: "track"; title: string; artist: string } | { type: "artist"; artist: string };

type Json = Record<string, unknown>;
const isObject = (v: unknown): v is Json => typeof v === "object" && v !== null;

async function graphql(operation: string, variables: Record<string, unknown>): Promise<unknown> {
  const definition = Spicetify.GraphQL?.Definitions?.[operation];
  const request = Spicetify.GraphQL?.Request;
  if (!definition || typeof request !== "function") throw new Error(`${operation} unavailable`);
  return (await request(definition, variables))?.data;
}

async function describeArtist(uri: string): Promise<Described | null> {
  const data = (await graphql("queryArtistOverview", {
    uri,
    locale: Spicetify.Locale?.getLocale?.() ?? "en",
    includePrerelease: false,
  })) as Json | undefined;
  const union = isObject(data?.["artistUnion"]) ? (data["artistUnion"] as Json) : undefined;
  const profile = isObject(union?.["profile"]) ? (union["profile"] as Json) : undefined;
  return typeof profile?.["name"] === "string" ? { type: "artist", artist: profile["name"] } : null;
}

async function describeTrack(uri: string): Promise<Described | null> {
  const now = getPlayerSnapshot().track;
  if (now?.uri === uri) return { type: "track", title: now.title, artist: now.artists[0] ?? "" };

  const played = (await getPlays()).find((p) => p.uri === uri);
  if (played) return { type: "track", title: played.title, artist: played.artists[0] ?? "" };

  const sources: [string, () => Promise<unknown>][] = [
    ["graphql:getTrack", () => graphql("getTrack", { uri })],
    [
      "webapi",
      () => Spicetify.CosmosAsync.get(`https://api.spotify.com/v1/tracks/${uri.split(":").pop()}`),
    ],
  ];
  for (const [name, load] of sources) {
    try {
      const track = extractTracks(await load()).find((t) => t.uri === uri);
      const artist = track?.artists?.[0]?.name;
      if (track && artist) return { type: "track", title: track.name, artist };
    } catch (error) {
      trace(`track name via ${name} failed:`, error instanceof Error ? error.message : error);
    }
  }
  return null;
}

/** Names for a right-clicked track or artist, or null if Spotify won't tell. */
export async function describeUri(uri: string): Promise<Described | null> {
  try {
    if (uri.startsWith("spotify:artist:")) return await describeArtist(uri);
    if (uri.startsWith("spotify:track:")) return await describeTrack(uri);
  } catch (error) {
    trace("describe failed:", error instanceof Error ? error.message : error);
  }
  return null;
}

/** Right-click menu entry on a single track or artist. */
export function addContextMenuItem(label: string, onSelect: (uri: string) => void, icon?: string) {
  if (typeof Spicetify.ContextMenu?.Item !== "function") return;
  const isSupported = (uris: string[]) =>
    uris.length === 1 && /^spotify:(track|artist):/.test(uris[0] ?? "");
  new Spicetify.ContextMenu.Item(
    label,
    (uris) => {
      const uri = uris[0];
      if (uri) onSelect(uri);
    },
    isSupported,
    icon,
  ).register();
}
