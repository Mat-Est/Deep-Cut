# Deep Cut

> **An AI music-discovery assistant that lives inside your Spotify desktop app.**
> Click the ✨ orb in the top bar, ask for deep cuts, artists you don't know yet or the story of
> a genre, and get the answer right next to your music.

[![CI](https://github.com/Mat-Est/Deep-Cut/actions/workflows/ci.yml/badge.svg)](https://github.com/Mat-Est/Deep-Cut/actions/workflows/ci.yml)
![Version](https://img.shields.io/badge/version-0.10-blue)
![Status](https://img.shields.io/badge/status-early%20development-orange)
![License](https://img.shields.io/badge/license-MIT-blue)

<!-- TODO (M6): screenshot / GIF of the drawer → docs/preview.png -->

_A **deep cut** is a lesser-known track by an artist. Deep Cut is about personal music discovery._

🇫🇷 **Guide utilisateur en français : [docs/guide-fr.md](docs/guide-fr.md)**

## What works today (v0.10)

- ✨ **An orb in Spotify's top bar** that opens a side panel, placed between the top bar and the
  player bar.
- 🤖 **Connect an AI for free**: paste a free [Google AI Studio](https://aistudio.google.com)
  key (no credit card). Deep Cut lists the Gemini models your key can use, picks the newest
  stable Flash model and asks it to think as little as possible, for fast answers.
- ⚡ **Free backup AI**: add a free [Groq](https://console.groq.com) key too; if Gemini is
  saturated, out of quota or silent, Deep Cut switches to Groq (answers in a second or two)
  automatically. A paid Claude API key is available under "Advanced options".
- 💬 **Chat about music** with streamed answers, a Stop button, suggestions, "New conversation"
  and clear error messages (invalid key, daily limit reached, offline…).
- 🎵 **Connected to Spotify**: every track the AI recommends is searched in Spotify's catalogue
  (through Spotify's own internal search);
  the ones found appear with their cover and ▶ Play / + Queue buttons (plus "Play all" and "Add
  all to queue"), the others are left out, never swapped for another song.
- 🔁 **Resilient on free tiers**: a saturated or silent model is skipped at once for another
  one (or for the backup AI), with a note saying who answered. A **Model** drop-down lets you
  switch model yourself.
- 📈 **Charts**: ask "show me my top artists of the month as a chart" — the AI picks the chart,
  the code draws it from your real data (top artists/tracks, minutes per day, hours).
- 💾 **Playlists in one click**: any list can become a playlist after a preview (editable name
  suggested by the AI, tracks you can untick). Right-click a track or an artist →
  **"Deep Cut: more like this"**.
- 📊 **It learns your taste**: a local listening journal records every track you play for 30 s
  or more; Deep Cut computes your top artists and tracks, listening time, diversity and
  discoveries (code, not AI), reads your library to know which artists you already know, and
  gives the AI a short pre-computed profile. A **📊 My listening** screen shows it all.
- 🎨 **Make the orb yours**: 8-bit cat, note, heart, vinyl or the classic orb, any color, and
  an animation that can react to the music.
- 🌍 French interface by default, English included.

### Things you can ask

- "I love Radiohead and Massive Attack, show me 10 lesser-known artists"
- "What are Fleetwood Mac's best deep cuts?"
- "Explain shoegaze in 3 sentences, with 3 albums to start with"
- "15 chill tracks to work to, no rap, mostly 90s"
- "Help me discover 10 artists I don't know yet" (artists from your library and journal are
  excluded)
- "What am I listening to the most right now?", "More like what I'm playing"
- Follow-ups: "5 more like the second one", "less famous please" (the last 20 messages are
  remembered).

### Not yet (see the [roadmap](ROADMAP.md))

| Coming                                                 | Milestone |
| ------------------------------------------------------ | --------- |
| Genres and decades in the stats, charts                | M1/M5     |
| Creating playlists (with a preview and a confirmation) | M4        |
| Charts, OpenRouter and local Ollama                    | M2–M5     |
| One-click install from the Spicetify Marketplace       | M6        |

## Installation

Requires the **Spotify desktop app**, [Spicetify](https://spicetify.app) and, for now,
[Node.js](https://nodejs.org) ≥ 22.12 (the Marketplace listing will remove that step in M6).

```bash
git clone https://github.com/Mat-Est/Deep-Cut.git   # or "Code → Download ZIP" on GitHub
cd Deep-Cut
npm install
npm run install-local                               # build + copy into Spicetify's Extensions folder
spicetify config extensions deep-cut.js
spicetify apply
```

Then click the ✨ orb (top-left, next to the back/forward arrows) and connect an AI.

> After a Spotify update, Spicetify may disappear: close Spotify and run `spicetify backup apply`.

Step-by-step guide for non-developers (in French): [docs/guide-fr.md](docs/guide-fr.md).

## Is it free?

Yes. Both default options are free and need no credit card:

- **Gemini**: a key created in Google AI Studio uses the free tier of the Gemini API. When a
  limit is reached, requests are refused, never billed, as long as you don't enable billing on
  your Google project. On the free tier, Google may use prompts to improve its products.
- **Groq**: free plan, about 30 requests/minute and 1,000/day per model (Groq docs, 2026-11).

Any Google account works; consumer subscriptions (Google AI Pro, Claude Pro/Max, ChatGPT Plus)
don't apply to third-party apps. The comparison of free options (Gemini, Groq, OpenRouter,
Cerebras, Ollama) is in [decision D12](docs/decisions.md).

Claude (advanced option) needs an Anthropic API key, billed per use. A ChatGPT subscription
can't be used either: OpenAI's API is paid ("Sign in with ChatGPT" is on the roadmap, to be
checked against OpenAI's terms).

## Architecture

```mermaid
flowchart TB
    subgraph UI["1 · UI"]
        Orb["Top-bar orb"] --> Drawer["Drawer: connect · chat · charts · playlist preview"]
    end
    subgraph Agent["2 · Agent"]
        Loop["Tool-calling loop<br/>(max turns, timeout, stop, request budget)"]
    end
    subgraph Providers["LLM adapters"]
        Gem["gemini ✅<br/>free tier, fetch + SSE"]
        OAI["openaiCompatible ✅<br/>Groq (free backup) · later OpenRouter, Ollama…"]
        Ant["anthropic ✅<br/>official SDK"]
    end
    subgraph Tools["3 · Tools"]
        T1["get_listening_summary · get_top · compare_periods"]
        T2["search_tracks · check_known_artists"]
        T3["create_playlist · add_to_queue · render_chart"]
    end
    subgraph Data["4 · Data"]
        Spotify["src/spotify/<br/>only layer touching Spicetify"]
        Stats["src/stats/<br/>pure, tested functions"]
        Cache["Cache"]
    end
    Drawer --> Loop
    Loop <--> Gem & Ant & OAI
    Loop --> T1 & T2 & T3
    T1 --> Stats --> Spotify
    T2 & T3 --> Spotify
    Spotify <--> Cache
```

✅ = implemented. Today the agent is a simple question → streamed answer loop
(`src/agent/chat.ts`); tools and the data layer come with M1–M4.

### Key design choices

- **"Code computes, AI interprets."** Language models are bad at counting. Every statistic will
  be computed in TypeScript (`src/stats/`, unit-tested) and handed to the model already
  aggregated; the model only interprets, compares and recommends.
- **No Spotify developer app.** Recent restrictions on Spotify's Web API (recommendations, audio
  features, related artists removed for new apps) make it a poor fit. Deep Cut uses the
  session the desktop app already has, through Spicetify.
- **Suggestions verified, never invented.** The AI proposes tracks in a small structured block;
  the code checks each one against Spotify search (strict artist + title match) and drops
  anything it can't find ([D11](docs/decisions.md)).
- **Adapter pattern for AI providers.** The rest of the code speaks one internal format
  (`src/providers/types.ts`); each provider adapter translates. Adding a provider means adding
  one file.
- **Free by default, fast by design.** Gemini's free tier is the default provider (models are
  discovered with the user's key, thinking kept to the minimum each model accepts) and Groq
  can be added as a free backup behind a failover chain ([D12](docs/decisions.md)).
- **Spotify's own search.** Tracks are looked up with the GraphQL queries Spotify's search bar
  uses, not the rate-limited Web API ([D13](docs/decisions.md)).
- **One layer to repair.** Spotify's internal APIs change without notice, so all access is
  isolated in `src/spotify/` (enforced by an ESLint rule).

Every choice and its trade-offs (extension vs custom app, own build script, bundle size,
drawer placement, Gemini as default…) is logged in [docs/decisions.md](docs/decisions.md).

## Development

Requirements: Node.js ≥ 22.12, npm, and (to try it in Spotify) Spicetify.

```bash
npm install
npm run check        # typecheck + lint + format check + tests + build
```

Live development (rebuilds on save, Spotify reloads automatically):

```bash
npm run dev            # terminal 1
spicetify watch -le    # terminal 2
```

| Script                    | Purpose                                         |
| ------------------------- | ----------------------------------------------- |
| `npm run build`           | Minified build → `dist/deep-cut.js`             |
| `npm run build:dev`       | Readable build                                  |
| `npm run install-local`   | Build + copy into Spicetify's Extensions folder |
| `npm run dev`             | Watch + copy to Spicetify on every change       |
| `npm test`                | Vitest unit tests                               |
| `npm run lint` / `format` | ESLint / Prettier                               |

Project layout:

```
src/
├─ extension.tsx   entry point: orb + drawer
├─ ui/             drawer, connect panel, chat
├─ agent/          conversation loop, system prompt
├─ providers/      LLMProvider interface + adapters (gemini, anthropic)
├─ auth/           saved connection (provider, model, key)
├─ spotify/        the ONLY layer touching Spicetify / Spotify internals
└─ i18n/           fr.json, en.json
tests/             Vitest unit tests
scripts/build.mjs  esbuild build script (replaces spicetify-creator)
```

## Privacy

Your messages (and, from M1, your listening data) are only sent to the AI provider **you**
choose, at the moment you ask a question. API keys are stored locally in Spotify's storage,
never logged, sent only to that provider, in a header (never in a URL). "Disconnect my AI"
erases the keys. On Gemini's free tier, Google may use prompts to improve its products.

## Known limitations

- Unofficial: built on Spotify's internal client APIs, so a Spotify update can break it.
- Desktop only (Spicetify does not run on mobile or web).
- Free AI models have daily request limits.
- No access to listening data yet (M1).
- Conversations are not saved when Spotify restarts.

## Disclaimer

Deep Cut is **not affiliated with, endorsed or sponsored by Spotify**. Modifying the Spotify client
with Spicetify is not officially supported by Spotify; use at your own risk.

## Credits

- [Spicetify](https://spicetify.app): the platform that makes this possible.
- [Google Gemini API](https://aistudio.google.com), [Groq](https://groq.com) and
  [Anthropic Claude API](https://platform.claude.com).
- [harbassan/spicetify-apps](https://github.com/harbassan/spicetify-apps) (MIT): reference for
  reading listening data through Spicetify (M1).

## License

[MIT](LICENSE)

---

## 🇫🇷 En français

**Deep Cut** est un assistant IA de découverte musicale intégré à l'application Spotify pour
ordinateur (via Spicetify). Un clic sur l'orbe ✨ ouvre un panneau où tu discutes musique avec
une IA.

**Aujourd'hui (v0.10)** : connexion gratuite à Gemini (clé Google AI Studio, sans carte
bancaire), avec Groq en secours gratuit et ultra-rapide, ou à Claude (clé payante, options
avancées). Deep Cut tient un journal de tes écoutes, calcule tes stats, connaît ta bibliothèque
et s'en sert pour te faire découvrir des artistes que tu ne connais pas encore. Les titres
recommandés sont vérifiés dans Spotify, se lancent, s'ajoutent à la file ou deviennent une
playlist d'un clic ; clic droit sur un titre ou un artiste → « Deep Cut : plus comme ça ».

**Bientôt** : genres et graphiques (M5), installation en un clic depuis le Marketplace (M6).

👉 **Installation pas à pas, exemples de questions et dépannage : [docs/guide-fr.md](docs/guide-fr.md)**

Projet non affilié à Spotify. Voir la [feuille de route](ROADMAP.md).
