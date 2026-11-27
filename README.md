# Deep Cut

> **An AI music-discovery agent that lives inside your Spotify desktop app.**
> Ask about your listening habits, get charts, and let it build playlists of deep cuts you
> have never heard, all from a small orb in the top bar.

[![CI](https://github.com/Mat-Est/Deep-Cut/actions/workflows/ci.yml/badge.svg)](https://github.com/Mat-Est/Deep-Cut/actions/workflows/ci.yml)
![Status](https://img.shields.io/badge/status-early%20development-orange)
![License](https://img.shields.io/badge/license-MIT-blue)

<!-- TODO (M6): screenshot / GIF of the drawer → docs/preview.png -->

> 🚧 **Work in progress.** Deep Cut is being built milestone by milestone; see the
> [roadmap](ROADMAP.md). Right now (M0), the orb opens an empty drawer.

_A **deep cut** is a lesser-known track by an artist. Deep Cut is about personal music discovery._

## What it will do

- **Analyse what you listen to**: top artists and tracks, genres, decades, how your taste evolves.
- **Answer questions** about your listening stats in plain language, with small charts.
- **Create playlists** from criteria: genre, mood, era, "artists I don't know yet", rising energy…
- **Fill your queue** on request: "the next 30 minutes, chill then more and more energetic".

## Installation (target experience)

Requires the Spotify desktop app with [Spicetify](https://spicetify.app) installed.

1. Install **Deep Cut** from the Spicetify Marketplace (one click).
2. Click the ✨ orb in Spotify's top bar and connect an AI: a free Gemini key from Google AI
   Studio (default), or your own Claude API key (advanced).

_(Marketplace listing comes with milestone M6.)_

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
        OAI["openaiCompatible<br/>OpenRouter · Ollama · OpenAI · Mistral"]
        Ant["anthropic"]
        Gem["gemini"]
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
    Loop <--> OAI & Ant & Gem
    Loop --> T1 & T2 & T3
    T1 --> Stats --> Spotify
    T2 & T3 --> Spotify
    Spotify <--> Cache
```

### Key design choices

- **"Code computes, AI interprets."** Language models are bad at counting. Every statistic is
  computed in TypeScript (`src/stats/`, unit-tested) and handed to the model already
  aggregated; the model only interprets, compares and recommends.
- **No Spotify developer app.** Recent restrictions on Spotify's Web API (recommendations, audio
  features, related artists removed for new apps) make it a poor fit. Deep Cut uses the
  session the desktop app already has, through Spicetify.
- **Suggestions are verified, never invented.** The AI proposes artists and tracks; the code
  checks each one against Spotify search and drops anything it can't find.
- **Adapter pattern for AI providers.** The agent speaks one internal format; each provider
  adapter translates. Adding a provider means adding one file.
- **One layer to repair.** Spotify's internal APIs change without notice, so all access is
  isolated in `src/spotify/` (enforced by an ESLint rule).

More detail, including why Deep Cut is an _extension_ rather than a _custom app_, in
[docs/decisions.md](docs/decisions.md).

## Development

Requirements: Node.js ≥ 22.12, npm, and (to try it in Spotify) Spicetify.

```bash
npm install
npm run check        # typecheck + lint + format check + tests + build
```

Try it in Spotify:

```bash
npm run install-local                 # build and copy deep-cut.js into Spicetify's Extensions folder
spicetify config extensions deep-cut.js
spicetify apply
```

Live development (rebuilds on save, Spotify reloads automatically):

```bash
npm run dev            # terminal 1
spicetify watch -le    # terminal 2
```

| Script                    | Purpose                                   |
| ------------------------- | ----------------------------------------- |
| `npm run build`           | Minified build → `dist/deep-cut.js`       |
| `npm run build:dev`       | Readable build                            |
| `npm run dev`             | Watch + copy to Spicetify on every change |
| `npm test`                | Vitest unit tests                         |
| `npm run lint` / `format` | ESLint / Prettier                         |

## Privacy

Your listening data is only sent to the AI provider **you** choose, at the moment you ask a
question. API keys are stored locally in Spotify's storage, never logged, never sent anywhere
else than the provider. "Disconnect my AI" erases the key. Gemini's free tier needs no
credit card, but Google may use free-tier prompts to improve its products. Claude requires an
Anthropic API key (pay-as-you-go); Claude Pro/Max or Google AI Pro subscriptions don't cover
third-party apps.

## Known limitations

- Unofficial: built on Spotify's internal client APIs, so a Spotify update can break it.
- Desktop only (Spicetify does not run on mobile or web).
- Free AI models have daily request limits.

## Disclaimer

Deep Cut is **not affiliated with, endorsed or sponsored by Spotify**. Modifying the Spotify client
with Spicetify is not officially supported by Spotify; use at your own risk.

## Credits

- [Spicetify](https://spicetify.app): the platform that makes this possible.
- [harbassan/spicetify-apps](https://github.com/harbassan/spicetify-apps) (MIT): reference for
  reading listening data through Spicetify.
- [OpenRouter](https://openrouter.ai): one account, many models.

## License

[MIT](LICENSE)

---

## 🇫🇷 En français

**Deep Cut** est un agent IA de découverte musicale intégré à l'application Spotify pour
ordinateur (via Spicetify). Un clic sur l'orbe ✨ ouvre un panneau où tu peux :

- poser des questions sur tes statistiques d'écoute (artistes, genres, décennies, évolution) ;
- obtenir des petits graphiques ;
- créer des playlists sur mesure, surtout avec des artistes que tu ne connais pas encore ;
- remplir ta file d'attente selon une ambiance.

**Installation visée** : installer Deep Cut depuis le Marketplace Spicetify, puis cliquer sur
l'orbe et connecter une IA : une clé Gemini gratuite (Google AI Studio, sans carte bancaire) par
défaut, ou ta propre clé API Claude dans les options avancées.

**Principes** : le code calcule les statistiques, l'IA les interprète ; aucune suggestion
n'est inventée (chaque titre est vérifié dans le catalogue) ; tes données d'écoute ne partent
que vers l'IA que tu as choisie, au moment où tu poses une question.

Projet non affilié à Spotify. En cours de développement : voir la [feuille de route](ROADMAP.md).
