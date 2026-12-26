# Changelog

All notable changes to MurmurBay are documented here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and this project adheres to [Semantic Versioning](https://semver.org/).

## [0.1.0] — 2026-12-26

### Added

- Deterministic, zero-dependency multi-agent simulation engine: 12 resident archetypes, directed trust network, daily heat decay, opinion inertia, evidence-weighted posts and state-triggered events (leak, live demo, investigation, endorsement, streamer flip, platform throttle).
- Three curated fictional scenario packs — Memory Shot (biotech claim), Autopods (delivery automation), Four-Day City (policy pilot) — plus a generic "message in a bottle" pack for arbitrary sentences.
- Six seeded verdicts: Rashomon, Boomerang, Ebb Tide, High Tide, Grey Harbour and Fizzle.
- Interactive web workbench: paper-style prompt console, animated day playback, trust-map SVG, filterable dispatch feed, tide chart, narrative-frame bars, turning points and counterfactual stone comparison.
- Counterfactual interventions on Day 2: leak, regulatory probe, official backing, live demo, throttle, and baseline.
- Export paths: copy Markdown field report, download Markdown, download self-contained HTML report (inline CSS and SVG, no scripts), JSON via CLI/server.
- CLI (`bin/murmurbay.js`) with terminal summary, reproducible seeds, HTML/JSON export and optional LLM voicing.
- Optional OpenAI-compatible LLM voicing for up to 10 key posts. State, metrics and verdict never depend on the LLM; errors fall back to local voices.
- Local HTTP server (`npm start`) with static UI, `/api/config`, `/api/simulate`, payload validation and a strict static allow-list.
- 32 Node tests covering determinism, invariants, 24 scenario/intervention combinations, report escaping, API validation, mock LLM enrichment/fallback and CLI exports.
- GitHub Actions CI for Node 20, 22 and 24, plus a static-ready root site for GitHub Pages.

[0.1.0]: https://github.com/Serennity007/murmurbay/releases/tag/v0.1.0
