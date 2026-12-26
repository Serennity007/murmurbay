# Contributing to MurmurBay

Thanks for wanting to make the bay noisier. Bug fixes, new scenario packs, better dialogue, translations, accessibility work and tests are all welcome.

## Ground rules

- Node.js 20+; **no runtime dependencies** in the core engine, CLI, server or web UI. Please keep it that way unless there is a very strong reason and the PR discusses it first.
- The offline engine must stay deterministic: no `Math.random()` or `Date.now()` in `src/engine.js`, `src/voices.js`, `src/narratives.js`, `src/layout.js` or `src/scenarios.js`.
- Every engine change should keep existing tests green or explicitly update the affected golden values with an explanation.
- All people, companies, cities and data in curated scenario packs are fictional. Don't add real-person allegations, private information or real clinical/legal claims.
- Be decent in issues and PRs. No harassment, discrimination or doxxing.

## Local workflow

```bash
git clone https://github.com/Serennity007/murmurbay.git
cd murmurbay
npm test
npm run smoke
npm start          # http://127.0.0.1:3789
```

No install step is needed. `npm run check` also syntax-checks the server, browser entry and CLI before running tests.

## Adding a scenario pack

The core pack lives in [`src/scenarios.js`](src/scenarios.js). A complete pack needs:

1. A unique `id`, `label`, `en`, `badge`, `storyTitle`, `subtitle`, `defaultSignal`.
2. A `detect` regular expression that catches the prompt. Keep it specific; generic prompts should fall through to `generic`.
3. Seven frames in `frames`: `hope`, `cost`, `safety`, `game`, `values`, `order`, `meme`. Each needs `label`, `short`, `desc`, `color`.
4. A `lex` object with the anchors used by shared templates: `subject`, `claim`, `promise`, `beneficiary`, `cost`, `risk`, `evidence`, `evidenceShort`, `questionLine`, `orderLine`, `demoLine`, `memeLine`, `authority`, `tag`.
5. Exactly 12 residents, one for each archetype in `ARCHETYPES`:

   `insider`, `journalist`, `expert`, `hype`, `fan`, `community`, `regulator`, `whistleblower`, `contrarian`, `ethical`, `wildcard`, `worried`.

   Each resident needs `id`, `name`, `handle`, `role`, `bio`, `belief` (0–1, where 1 means fully believes the claim is real/good), and optional `lines`. Handwritten lines make the biggest quality difference: write two or three in-character posts for each main action (`amplify`, `defend`, `demo`, `question`, `probe`, `debunk`, `attack`, `leak`, `rule`, `notice`, `endorse`, `mock`, `advice`).

6. Register the pack in `SCENARIOS`, add its id to the auto-detection loop and `scenarioSummaries()`, and make sure `tests/engine.test.js` covers its detection and includes it in the all-scenarios matrix. Featured packs also get an `.example-chip` in `index.html`.
7. Run `npm test` and try at least three seeds in the UI or CLI to check that the verdicts aren't all identical. If every seed gives the same ending, adjust initial beliefs, trust or intervention weights in the pack before touching global mechanics.

Shared fallback templates live in [`src/voices.js`](src/voices.js). If you want a new action, update `ACTION_META`, add templates, handle it in `decideAction` and in `src/engine.js` post-effect logic, and cover it with a test.

## Changing the mechanics

- Keep the daily loop order stable: heat decay → neighbour update → Day-2 stone → actions in influence order → post effects → metrics/summary.
- New sources of randomness must use the per-run `rng` passed from `mulberry32`; never call `Math.random()`.
- Keep all belief and heat clamps in place.
- Update `README.md` and `README.en.md` if thresholds, verdict rules or CLI flags change.
- Add regression tests that pin the behavior, not just the existence of a field.

## UI changes

- The UI is plain HTML, CSS and ES modules. No build step. `index.html` is served from the repository root and works on GitHub Pages.
- Preserve keyboard access: buttons should be real buttons, SVG nodes need labels and Enter/Space handling, focus styles should stay visible.
- All text interpolated into `innerHTML` must pass through `escapeHtml` / `esc`. User signal text and LLM output are untrusted.
- Check both 1440px desktop and ~390px mobile widths. The layout should never scroll horizontally.
- Respect `prefers-reduced-motion`.
- Screenshots in `assets/` are real captures from `http://127.0.0.1:3789` or the standalone report, not mockups.

## Reports and LLM layer

- `src/report.js` must stay self-contained: inline CSS and SVG only, no scripts, no external assets. Keep the XSS tests passing.
- The LLM layer may only rewrite text of selected posts. It must never influence gameplay state or metrics. Preserve fallback behaviour on HTTP errors, timeouts and unparsable output.
- Never commit API keys or `.env` files. Tests should use local mock servers.

## Pull requests

- One logical change per PR; include a short "what / why / how verified" section.
- Paste the test commands you ran and their result. If you changed UI, include a before/after screenshot.
- Link any related issue. For visual or balance changes, mention which seeds you checked.

## Reporting bugs

Open an issue with the input sentence, scenario, days, seed, intervention and, if possible, the run id (`mb-xxxxxxxx`) or exported JSON. That is usually enough to reproduce a run exactly.
