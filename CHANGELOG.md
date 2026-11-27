# Changelog

All notable changes to this project are documented here.
The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses
[Semantic Versioning](https://semver.org/).

## [Unreleased]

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
