/** What this Spotify/Spicetify exposes, for diagnostics (read-only). */
const KNOWN_SEARCHES = ["searchModalResults", "searchSuggestions", "searchTracks", "searchDesktop"];

export function spotifyEnvironment() {
  const platform = (Spicetify.Platform ?? {}) as Record<string, unknown>;
  const defs = Spicetify.GraphQL?.Definitions ?? {};
  return {
    spotify: platform["version"] ?? "?",
    graphqlRequest: typeof Spicetify.GraphQL?.Request,
    cosmosAsync: typeof Spicetify.CosmosAsync?.get,
    searchQueriesAvailable: KNOWN_SEARCHES.filter((name) => name in defs),
    playlistApis: ["RootlistAPI", "PlaylistAPI", "LibraryAPI"].filter((k) => k in platform),
  };
}
