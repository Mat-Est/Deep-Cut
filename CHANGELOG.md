# Changelog

All notable changes to this project are documented here.
The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses
[Semantic Versioning](https://semver.org/).

## [Unreleased]

## [0.10.0] - 2026-12-11

### Added — M5, charts

- **Charts in answers**: the AI only _names_ a chart (` ```chart top-artists-30 ` …) and
  Deep Cut draws it from real data — the model never supplies a chart's numbers. Available:
  top artists (30 days / all time), top tracks (30 days), listening minutes per day (14 days),
  plays per hour of the day (30 days).
- Hand-made SVG/HTML charts (no chart library), themed, with text alternatives.
- **📊 screen** now shows bar and column charts.
- New pure, tested stats: `dailyMinutes`, `playsByHour`.

### Fixed

- Failed Spotify lookups are retried next time instead of being cached.

## [0.9.0] - 2026-11-28

### Added — M4, playlists

- **Create a playlist** from any track list: 💾 button → preview with an editable name (the AI
  suggests one with a `playlist:` line in its tracks block), checkboxes to drop tracks,
  Create / Cancel; then "Open the playlist". Uses Spotify's internal `RootlistAPI.createPlaylist`
  - `PlaylistAPI.add`, as harbassan's Statistics app — no Web API. Nothing is created without
    a click.
- **Right-click → "Deep Cut: more like this"** on a track or an artist opens the drawer and asks
  for similar tracks (or similar artists) the user doesn't know yet. Names come from the player,
  the journal, GraphQL `queryArtistOverview` / `getTrack`, then the Web API as a last resort.
- The AI now varies artists (2 tracks per artist max unless asked) and can list up to 30 tracks.

## [0.8.0] - 2026-11-27

### Added

- **🎨 Customize the orb**: icon (orb, 8-bit cat, 8-bit note, 8-bit heart, vinyl), color
  (Spotify theme, presets or any color) and animation (still, always animated, or **reacts to
  music**: moves only while something plays — pixel art bounces in two steps, the vinyl
  spins). Live preview, applied instantly, saved locally, "back to the original orb" button.
- Pixel-art icons are drawn as 16×16 grids converted to SVG (`pixelsToSvg`, tested).

## [0.7.0] - 2026-11-27

### Added — M1, data layer

- **Listening journal**: every track played for 30 s or more (pauses excluded; half the length
  for very short tracks) is recorded from Spotify's player events, locally (IndexedDB, else
  localStorage, else memory).
- **Statistics computed by code** (`src/stats/`, pure and tested): top artists and tracks for
  30 days and since the journal started, listening minutes, diversity (normalized Shannon
  entropy), share of artists discovered in the period, already-known artists.
- **Library**: followed artists and saved albums' artists (`LibraryAPI.getContents`), so
  "discover artists I don't know" really excludes them.
- **Spotify's own tops** are tried once per session through the Web API (as harbassan's
  Statistics does) and skipped silently when Spotify answers 429.
- The AI receives a short, pre-computed listening profile with each question (now playing,
  tops, known artists) and is told not to recount or invent numbers.
- **📊 My listening** screen in the drawer: what Deep Cut knows, where it comes from, and a
  "Clear my journal" button.

## [0.6.1] - 2026-11-27

### Fixed

- Track search on Spotify 1.3.11: its internal search queries were renamed. Deep Cut now tries
  `searchModalResults` and `searchSuggestions` first (checked on a real Spotify 1.3.11), then
  the older names. The Web API (429 for extensions) is paused for 10 minutes after a 429.

## [0.6.0] - 2026-11-27

### Fixed

- **"Can't search Spotify right now"**: track lookups now use Spotify's own internal search
  (GraphQL `searchTracks` / `searchDesktop`, the queries behind its search bar, read from the
  installed Spotify by Spicetify) instead of the heavily rate-limited Web API, which stays as a
  last resort. The route that works is remembered. Responses are read by a tolerant extractor
  that understands both formats.
- Play / queue use Spotify's own PlayerAPI when available (Spicetify's helpers as fallback).

### Added

- **Groq**, a second free AI (free key, no credit card, very fast), through a new
  OpenAI-compatible adapter (reusable for OpenRouter, Cerebras, Mistral, Ollama).
- **Backup AI**: connect Gemini _and_ Groq; if the main one is saturated, out of quota, silent
  or unreachable, Deep Cut switches to the other immediately ("Swap" and "Remove" in the
  footer).

### Changed

- **Faster Gemini answers**: requests ask for the lowest "thinking" level the model accepts
  (MINIMAL, else LOW; remembered per model). An overloaded model is skipped at once for another
  Flash model instead of being retried first; 15 s without data / 90 s in total per attempt.

## [0.5.0] - 2026-11-27

### Added

- **Recommendations are now connected to Spotify.** The AI writes the tracks it recommends in a
  small ` ```tracks ` block; Deep Cut searches each one in Spotify's catalogue with the
  user's own session, shows the ones it finds (cover, album, duration) with ▶ Play and
  - Queue buttons, plus "Play all" and "Add all to queue", and lists the ones it can't find
    as "left out". A suggestion is never replaced by a different track.
- `src/spotify/catalog.ts` (search through `Spicetify.CosmosAsync`, polite limiter: 2 requests
  at a time, 150 ms apart, one back-off on 429), `src/spotify/matching.ts` (pure, tested
  artist/title matching), `src/spotify/player.ts` (`Player.playUri`, `addToQueue`).

## [0.4.1] - 2026-11-27

### Fixed

- Deep Cut could stay on "thinking…" forever when Google kept the connection open without
  answering. Requests now time out (30 s without any data, 2 min in total) and Deep Cut switches
  to another Flash model; Claude requests time out after 2 min.
- The last streamed chunk was ignored when it didn't end with a blank line.

### Added

- While waiting: elapsed seconds, the current step ("retrying", "trying another model") and a
  hint to press Stop after 20 s.
- Diagnostic traces in the DevTools console (`[Deep Cut] ...`: model, timings, sizes; never keys
  or message contents).

## [0.4.0] - 2026-11-27

### Added

- Automatic recovery when Gemini is saturated: the same model is retried twice (1 s, then 3 s,
  with jitter), then up to two other Flash models are tried, each with its own free quota. A
  small note says which model answered. Nothing is retried once text has been shown, so
  answers are never duplicated.
- "Model" drop-down in the drawer footer (lists the models your key can use; e.g. try a Pro
  model). Switching keeps the conversation.

### Changed

- Clearer "servers saturated" message, pointing to the model drop-down.

## [0.3.1] - 2026-11-27

### Fixed

- The connect panel no longer says Gemini keys start with "AIza": newer keys start with "AQ.".

### Documentation

- README rewritten around what works today, what's next, and whether it's free.
- New French user guide (`docs/guide-fr.md`): install, free Gemini connection, example
  questions, troubleshooting, update and uninstall.

## [0.3.0] - 2026-11-27

### Added

- **Gemini is now the default AI, for free**: paste a free Google AI Studio key (no credit card);
  Deep Cut lists the models available to that key and picks the newest stable Flash model.
- Gemini adapter written with plain `fetch` (streaming over SSE), with unit tests.

### Changed

- Claude (paid Anthropic API key) moved under "Advanced options" in the connect panel.
- Error messages no longer name a specific provider.

## [0.2.0] - 2026-11-27

### Added

- Connect Claude with your own Anthropic API key: guided panel, model choice (Opus 5.5 by
  default, Sonnet 5.5, Haiku 5.5), free key check before saving, "Disconnect my AI".
- Chat with streamed answers, Stop button, suggestions, "New conversation", friendly error
  messages (invalid key, no credits, rate limit, network...).
- Provider-neutral `LLMProvider` interface with a first adapter (`anthropic`).

### Fixed

- The drawer no longer covers Spotify's top bar: its close button sat on top of the window's
  close button. It now floats between the top bar and the player bar.

## [0.1.0] - 2026-11-27

### Added

- M0 foundations: Spicetify extension scaffold (TypeScript + React), esbuild build script,
  top-bar orb that opens a side drawer, FR/EN i18n helper, ESLint, Prettier, Vitest, GitHub Actions CI.
