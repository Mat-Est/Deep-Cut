# Changelog

All notable changes to this project are documented here.
The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses
[Semantic Versioning](https://semver.org/).

## [Unreleased]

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
