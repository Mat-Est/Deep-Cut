# Technical decisions

A short log of the choices that shaped Deep Cut, and why. Newest first.

## D11 — Tracks in a text block, checked by code (no tool calls yet) (2026-11-27)

To make recommendations playable, the model ends its answer with a ` ```tracks ` block
("Artist — Title" per line) instead of calling a `search_tracks` tool. The code parses it,
searches each line in Spotify (`Spicetify.CosmosAsync` + Web API search, as
harbassan/spicetify-apps does) and only keeps strict artist + title matches. Why not tool
calling now: it costs no extra AI request per answer (important on free daily quotas), works
the same with every provider, and keeps "the code checks, the AI suggests" literal. Tool
calling will come with the listening-data tools (M3), when the model needs to _read_ data.

## D10 — Retry, then fall back to another model (2026-11-27)

Gemini's free tier regularly answers `503 The model is overloaded`. Rather than failing at once,
the Gemini adapter retries the same model twice with backoff and jitter, then tries up to two
other Flash models (each has its own capacity and free quota; a `429` skips the retries and goes
straight to another model). Retrying stops as soon as any text has been streamed, so the user
never sees an answer twice. Paid alternatives (OpenAI API, Gemini paid tier) were rejected:
the project must stay free for its users. Covered by `tests/geminiRetry.test.ts`.

## D9 — Gemini's free tier as the default AI (2026-11-27)

Consumer subscriptions (Claude Pro/Max, Google AI Pro) don't cover third-party apps, and the
Claude API is pay-as-you-go. The Gemini API has a free tier with a key from Google AI Studio
(no credit card), so it is the default; Claude stays available under "Advanced options".
The Gemini adapter uses plain `fetch` (two REST calls) rather than Google's SDK, whose browser
build is ~1.3 MB. Models are discovered with the key (`GET /v1beta/models`) instead of being
hard-coded, so new Gemini versions are picked up automatically. Trade-off to keep visible: on
the free tier, Google may use prompts to improve its products (stated in the connect panel).

## D8 — Drawer placed between the top bar and the player bar (2026-11-27)

A full-height drawer put its close button right on top of the window's own close button
(top-right on Windows). The drawer is now a floating card whose top/bottom come from the orb's
position and Spicetify's stable class names (`Root__top-bar`, `Root__now-playing-bar`), with
defaults if they disappear (`src/spotify/layout.ts`, unit-tested).

## D7 — Official Anthropic SDK for Claude, despite its size (2026-11-27)

Claude is called through `@anthropic-ai/sdk` (browser mode, `dangerouslyAllowBrowser`). It brings
typed errors, retries, streaming helpers and the safety-fallback parameters, but it grows the
bundle from ~8 KB to ~430 KB because its client imports every API resource. Trade-off accepted:
the file is read once from disk when Spotify starts, and a hand-written `fetch` client would be
more code to maintain and test. The key is the user's own, stored locally, sent only to Anthropic.

## D6 — Only `src/spotify/` may touch `Spicetify` (2026-11-27)

Spotify's internal APIs are undocumented and change with client updates. All access to the
global `Spicetify` object lives in `src/spotify/`, and an ESLint rule (`no-restricted-globals`)
fails the build if any other file uses it. When Spotify breaks something, there is one folder
to fix.

## D5 — TypeScript 6.0, not 7.0 (2026-11-27)

TypeScript 7 (the native Go port) is out, but `typescript-eslint` 8 supports `<6.1`. We stay on
6.0 until the linter catches up.

## D4 — Our own minimal Spicetify typings (2026-11-27)

Spicetify's `globals.d.ts` is LGPL-2.1; Deep Cut is MIT. Instead of vendoring it, we declare
only the APIs we use in `src/spotify/globals.d.ts`, each checked against the Spicetify docs and
the `spicetify/cli` source. Side benefit: the file is an explicit inventory of our dependencies
on Spotify internals.

## D3 — Our own esbuild script instead of spicetify-creator (2026-11-27)

The Spicetify docs still point to `spicetify-creator`, but its last release is from 2023 and it
bundles esbuild 0.14 (2022). `scripts/build.mjs` reproduces what it does for extensions
(bundle to one file, map `react`/`react-dom` to `Spicetify.React`/`Spicetify.ReactDOM`, wait
for Spicetify before running) in about 150 commented lines with a current esbuild.

## D2 — Our own drawer instead of `Spicetify.Panel` (2026-11-27)

The docs describe `Spicetify.Panel.registerPanel` (Spotify's right sidebar), but it is no longer
in the Spicetify source (checked in `v2.46.7` and `v3.0.0-rc.3`). The Deep Cut drawer is a
plain React component mounted in its own `<div>`: it needs nothing from Spotify except React.

## D1 — An extension, not a custom app (2026-11-27)

The original plan was a Spicetify _custom app_ (a full page). Reading the Marketplace source
(`src/logic/FetchRemotes.ts`) shows custom apps are only **listed** ("Custom Apps don't have an
entry point; they're just listed so they can link out from the card"): installing one needs a
terminal. Extensions install in one click. Since "no terminal" is a core principle, Deep Cut is
an **extension**: the top-bar orb opens a side drawer that holds the whole UI.
