# Roadmap

Deep Cut is built milestone by milestone. Each one ends with green lint, tests and build.

| Milestone                  | Content                                                                                                                                                          | Status                                                                                                                                                           |
| -------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **M0 – Foundations**       | Extension scaffold, esbuild build, orb + drawer "Hello", i18n helper, ESLint/Prettier, Vitest, CI                                                                | ✅ Done                                                                                                                                                          |
| **M1 – Data layer**        | `src/spotify/` (top artists/tracks, genres, recent, library, now playing), cache, pure `src/stats/` with tests, debug view in the drawer                         | ✅ Done: own listening journal (Web API tops blocked by 429, see D14), library, now playing, pure stats + tests, 📊 screen. Genres/decades to add                |
| **M2 – AI connection**     | Welcome panel, OpenRouter OAuth PKCE (copy-pasted code), Ollama detection, advanced API-key options with a Test button, storage, disconnect, request counter     | 🟡 Gemini (default) + Groq (free backup, automatic failover) + Claude (advanced) done; OpenRouter OAuth, Ollama, request counter to do                           |
| **M3 – Minimal agent**     | `LLMProvider` interface + `openaiCompatible` adapter, guarded agent loop, `get_listening_summary` + `search_tracks`, basic chat, loop tests with a fake provider | 🟡 Chat + track search done (via a tracks block, D11); tool loop and `get_listening_summary` to do                                                               |
| **M4 – Playlists & queue** | `check_known_artists`, `create_playlist` (preview + confirmation), `add_to_queue`, `compare_periods`, `get_now_playing`, right-click "more like this"            | ✅ Done: play/queue, playlist preview + creation (RootlistAPI), right-click \"more like this\", now playing (M1). `compare_periods` to come with the stats tools |
| **M5 – Charts & polish**   | `render_chart` (hand-made SVG), clickable suggestions, FR/EN switch, light/dark, loading/error states, `anthropic` and `gemini` adapters                         | Planned                                                                                                                                                          |
| **M6 – Release**           | Full README with screenshots, Marketplace `manifest.json`, release workflow on `v*` tags, Marketplace checklist                                                  | Planned                                                                                                                                                          |

## Planned source layout

```
src/
├─ extension.tsx   entry point (orb + drawer)
├─ ui/             drawer, connect panel, chat, charts, playlist preview, settings
├─ agent/          agent loop, system prompt, request budget
├─ providers/      LLMProvider interface + adapters (openaiCompatible, anthropic, gemini)
├─ auth/           OpenRouter PKCE, Ollama detection, key storage
├─ tools/          tool definitions and implementations
├─ spotify/        the ONLY layer that touches Spicetify / Spotify internals
├─ stats/          pure, unit-tested computations
├─ cache/
└─ i18n/           fr.json, en.json
```

## Notes for M6 (Marketplace)

- Marketplace extensions are declared in a root `manifest.json` with a `main` field pointing at
  the built `.js` file in the repo (optionally on another `branch`). Since `dist/` is not
  committed, the release workflow will publish the build to a dedicated branch (to confirm
  against the Marketplace docs at that time).
- Add the `spicetify-extensions` topic to the GitHub repo.

## Later

- **"Continue with ChatGPT"**: use a ChatGPT Plus/Pro subscription via OpenAI's sign-in, as one
  more provider adapter. Check OpenAI's participation terms first.
- **Data-engineering track**: a small local Python service that records every play in
  DuckDB/SQLite, plus import of the Spotify data export (full history) → multi-year stats and a
  dashboard.
- **Local MCP bridge** to drive Deep Cut from an external agent.
- **Scheduled tasks** ("every Monday, a new playlist of deep cuts").
- **Optional full-page custom app** for users who accept a manual install (see
  [decision D1](docs/decisions.md)).
