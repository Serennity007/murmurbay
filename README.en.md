<div align="center">
  <img src="assets/og.png" alt="MurmurBay — drop one sentence into the bay and watch what it becomes" width="100%">
</div>

<h1 align="center">MurmurBay</h1>

<p align="center"><strong>One sentence in. A bay full of self-interested residents out.</strong></p>

<p align="center">
  <a href="https://serennity007.github.io/murmurbay/">Live demo</a> ·
  <a href="README.md">中文</a> ·
  <a href="LICENSE">MIT</a>
</p>

MurmurBay is an open-source, zero-dependency multi-agent social simulator. Drop in one claim, announcement, leak or policy. Twelve residents with different incentives, trust circles and attention spans argue about it for seven days, and the result is never quite what the original sentence promised.

It runs completely offline with a deterministic rule-based engine — no model, no API key. Connect any OpenAI-compatible endpoint and an LLM can optionally voice the key posts. The state machine still decides what happens.

```bash
git clone https://github.com/Serennity007/murmurbay.git
cd murmurbay
npm start          # → http://127.0.0.1:3789
```

Requires Node.js 20+. There is no `npm install`.

![MurmurBay dashboard](assets/screenshot-dashboard.png)

## What you get

- **One sentence in, a storm out.** Curated packs for a biotech miracle shot, autonomous delivery replacing 3,000 riders, a four-day workweek pilot, and an open-source community handing review over to an AI maintainer — plus a generic pack for any sentence.
- **12 distinct residents.** Founder, investigative reporter, clinician, streamer, regulator, ex-employee whistleblower, short-seller, community group owner, ethicist, meme editor, true believer and a patient's family member. Each has a voice, a trust network, influence, credulity, susceptibility and stakes.
- **A daily loop, not a script.** Attention decays and gets pushed back up by posts. Beliefs move toward trusted neighbors, resist change through motivated reasoning, and respond differently to rumours, evidence, demos and official decisions.
- **Six verdicts.** Rashomon, Boomerang, Ebb Tide, High Tide, Grey Harbour and Fizzle.
- **Counterfactual stones.** Keep the sentence, residents and seed fixed; drop one event on Day 2 and compare both timelines metric by metric.
- **Parallel Bays.** Scan 24 neighbouring seeds centred on the current one, see how the verdict splits, and click any tile to jump into that complete timeline.
- **Portable reports.** Copy Markdown, download a self-contained HTML field report, or run the CLI for `.html` and `.json` exports.
- **Reproducible by seed.** No `Math.random()` or `Date.now()` in the engine. Same input + seed = identical run.
- **Zero runtime dependencies.** The browser imports the same ES modules as the Node engine, so the GitHub Pages demo runs the whole simulation client-side.

## Quick start

Open [serennity007.github.io/murmurbay](https://serennity007.github.io/murmurbay/) or run `npm start` locally. Write a sentence (or click a sample), choose days (3–10), a seed and an optional Day-2 intervention, then press **Release this sentence**.

- Hover a resident in the bay map to see their current belief and today's post. Click to filter the feed to them.
- Use the day controls / tide rail (or `←` `→` outside inputs) to scrub through days; `Space` plays or pauses.
- Click a turning-point card to jump back to that day and speaker.
- In the "drop another stone" panel, change one event on Day 2 and inspect the diff against the original timeline.
- Scroll to **Parallel Bays** to see 24 nearby seeds; click a tile (for example #41) to load that timeline and recentre the scan.
- Copy the Markdown report or download Markdown / standalone HTML.

### Default case — seed 42

Signal: *"StarDust Bio announces: one shot makes memory ten years younger, launching in three months."* (All companies, people and data in the curated packs are fictional.)

| Day | What happened | Tide | Believe / Unsure / Doubt |
| --- | --- | ---: | --- |
| D1 | Founder and streamer amplify; reporter, doctor and short-seller ask for evidence | 36 | 6 / 0 / 6 |
| D2 | Camps harden; the whistleblower stays quiet | 50 | 5 / 1 / 6 |
| D3 | Ex-employee leaks internal Phase III data: 9 cases of irreversible speech decline | 58 | 4 / 2 / 6 |
| D4 | Founder's live demo (+4.1 mean belief), reporter's follow-up (−3.1), regulator's probe (−2.5) | 67 | 4 / 1 / 7 |
| D7 | No one is fully converted; 4 believe, 8 doubt; mean belief 0.399, fracture 0.76 | 70 | 4 / 0 / 8 |

Verdict: **Rashomon**. The same prompt with seed 7 becomes a **Boomerang**; with seed 2026 it becomes **Ebb Tide**.

### Same sentence, one stone on Day 2

| Seed | Original timeline | Stone | New timeline | Mean belief change |
| --- | --- | --- | --- | ---: |
| 7 | Boomerang · 2 / 2 / 8 · 0.289 | Official backing | Grey Harbour · 5 / 1 / 6 · 0.492 | +0.203 |
| 10 | Boomerang · 3 / 1 / 8 · 0.306 | Official backing | High Tide · 7 / 2 / 3 · 0.672 | +0.366 |
| 42 | Rashomon · 4 / 0 / 8 · 0.399 | Regulatory probe | Ebb Tide · 1 / 2 / 9 · 0.195 | −0.204 |

On seed 10 with official backing, the whistleblower never leaks: early authority changes whether the evidence appears at all. That is one branch the mechanics allow, not a hard-coded plot.

![Counterfactual comparison](assets/screenshot-counterfactual.png)

### Parallel Bays: 24 lives for one sentence

With seed #42 active, the UI scans seeds #31–#54 while holding the prompt, scenario, days and Day-2 stone fixed. For the default Memory Shot prompt:

| Verdict | Timelines | Share |
| --- | ---: | ---: |
| Boomerang | 9 | 37.5% |
| Rashomon | 8 | 33.3% |
| Ebb Tide | 7 | 29.2% |

Across those 24 timelines, average storm is 70.9 and average belief is 0.309. Click any tile to jump into that timeline; the scan then recentres around it. The CLI prints the same distribution with `--scan 24`.

![Parallel Bays](assets/screenshot-parallel.png)

### The fourth pack: The AI Maintainer

*"StarChart Open Source Community announces: starting next release, an AI maintainer takes over all PRs and issues; five core maintainers step back from daily review."*

Whistleblower 阿澈 leaks an internal replay showing 37% of cross-module patches were misclassified; founder 陆原 answers with a live demo of 200 historical PRs processed in 11 seconds; the foundation only opens a governance review days later. Seed 42 ends in **Ebb Tide** (1 believe / 1 unsure / 10 doubt, storm 69, mean belief 0.241). Seed 7 becomes **Rashomon**. Every company, project, person and metric is fictional.

![The AI Maintainer pack](assets/screenshot-ai-maintainer.png)

## CLI

```bash
# Default "memory shot" scenario, self-contained printable HTML report
node bin/murmurbay.js "StarDust Bio announces: one shot makes memory ten years younger, launching in three months." \
  --seed 42 --out report.html

# Curated pack by ID + a counterfactual stone + JSON data
node bin/murmurbay.js --scenario four-day --seed 10 --intervention official_backing \
  --out report.html --json run.json

# Scan 24 neighbouring seeds and print the verdict distribution
node bin/murmurbay.js --seed 42 --scan 24

# Optional LLM voicing (configure env first, see below)
node bin/murmurbay.js --llm --out report.html

# Optional global command
npm link
murmurbay --help
```

Options: `--scenario auto|memory-shot|autopods|four-day|ai-maintainer|generic`, `--days 3..10`, `--seed <int>`, `--intervention none|leak|regulator_probe|official_backing|live_demo|throttle`, `--scan 4..100`, `--llm`, `--out <file.html>`, `--json <file.json>`, `--open`, `--quiet`, `--no-color`.

The CLI prints a terminal verdict with final tide, camp counts, daily headlines, a sparkline and the three loudest moments.

## Optional LLM voices

The built-in engine is a **deterministic rule-based multi-agent model**, not an LLM. Add any OpenAI-compatible Chat Completions endpoint to have the key posts voiced more naturally:

```bash
export MURMURBAY_LLM_BASE_URL="https://api.openai.com/v1"
export MURMURBAY_LLM_API_KEY="sk-..."
export MURMURBAY_LLM_MODEL="gpt-4o-mini"
npm start
```

Ollama example:

```bash
export MURMURBAY_LLM_BASE_URL="http://127.0.0.1:11434/v1"
export MURMURBAY_LLM_API_KEY="ollama"
export MURMURBAY_LLM_MODEL="qwen2.5:7b"
npm start
```

- Up to 10 key posts are rewritten; facts, figures, stance, characters, trust updates, heat, metrics and verdict are untouched.
- The API key stays server-side. The browser only receives availability and model name.
- Provider errors, timeouts or unparsable answers fall back to local voices and are recorded in `run.llm`.
- Covered by unit tests against a local mock endpoint, not a live provider.

## How it works

```mermaid
flowchart LR
  S[One sentence] --> R[12 residents + trust network]
  R --> D[Day 1..N]
  D --> O[Heat decay + trusted-neighbour update]
  O --> A[Role-specific action choice]
  A --> P[Amplify / question / leak / demo / probe / flip]
  P --> E[Evidence-weighted belief and heat updates]
  E --> D
  E --> V[Verdict + field report]
  V --> C[Counterfactual stones]
  C --> D
```

Each day:

1. Heat decays: `heat ← 0.68 × heat + 0.036 + noise`.
2. Beliefs move toward the trust-weighted neighbour mean: `b ← b + susceptibility × 0.19 × (neighbourMean − b) + noise`.
3. An optional Day-2 stone applies (leak, regulatory probe, official backing, live demo, platform throttle).
4. Residents act in descending order of influence, choosing among amplify, defend, demo, endorse, question, debunk, attack, probe, leak, rule, notice, mock, advice or silence.
5. Each post changes others' beliefs with trust- and evidence-weighted effects, and pushes heat by `reach × power × 0.052` (evidence posts ×1.08).
6. End-of-day metrics: believe ≥ 0.60, doubt ≤ 0.40, otherwise unsure; fracture = `min(1, 2.25 × std(belief))`.

Key events are state-triggered: leaks create a direct evidence shock and cut trust in the insider to 45%; a demo can only happen once; a regulatory probe or endorsement changes the trust landscape; a streamer may flip after a leak; an endorsement followed by a leak triggers a "rupture" event.

Read the Chinese README or [`src/engine.js`](src/engine.js) / [`src/narratives.js`](src/narratives.js) for thresholds and exact equations.

## Tests

```bash
npm test        # 35 tests: engine / report / LLM / HTTP / CLI
npm run check   # syntax + tests
npm run smoke   # default run + self-contained report assertion
```

Coverage includes determinism, invariants, the 5×6 scenario/intervention matrix, the AI Maintainer pack's seeded arc, verdict variety across seeds, seed-scan centring and aggregation, XSS escaping in reports, path-traversal and payload limits on the HTTP server, mock LLM enrichment/fallback, and CLI exports. The interactive UI was separately exercised in real Chrome at 1440×1100 and 390×844, including the Parallel Bays grid on desktop and mobile.

## Scope and honesty

- This is a **narrative sandbox**, not a forecast, polling tool or舆情 monitoring system.
- Offline residents are **rule-based agents** with handwritten character lines and scenario templates — not a research-grade generative-agent society.
- LLM mode is a voicing layer only; it does not choose actions.
- All companies, cities, people, clinical data and policy details in the curated packs are fictional.
- Real public opinion involves platform algorithms, offline action and legal processes far beyond this model.

## Contributing

Scenario packs, bug fixes, tests, translations and accessibility improvements are welcome. See [`CONTRIBUTING.md`](CONTRIBUTING.md). The shortest path is adding a 12-resident scenario pack in [`src/scenarios.js`](src/scenarios.js) with a `detect` regex and a run of `npm test`.

## License

[MIT](LICENSE) © 2026 Serennity007 and MurmurBay contributors
