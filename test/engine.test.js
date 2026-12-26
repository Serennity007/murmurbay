import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_DAYS,
  INTERVENTION_LIST,
  MAX_DAYS,
  MAX_SIGNAL_LENGTH,
  MIN_DAYS,
  VERSION,
  simulate
} from '../src/engine.js';
import { SCENARIOS } from '../src/scenarios.js';

const MEMORY_SIGNAL = '星尘生物宣布：一针让记忆年轻十岁，三个月内上市。';

test('simulate is fully deterministic for a fixed seed and input', () => {
  const input = { signal: MEMORY_SIGNAL, scenario: 'auto', days: 7, seed: 42, intervention: 'none' };
  const a = simulate(input);
  const b = simulate(input);
  assert.deepEqual(a, b);
  assert.equal(a.id, b.id);
  assert.equal(a.version, VERSION);
});

test('changing the seed changes the timeline', () => {
  const a = simulate({ signal: MEMORY_SIGNAL, seed: 42, days: 7 });
  const b = simulate({ signal: MEMORY_SIGNAL, seed: 7, days: 7 });
  assert.notEqual(a.id, b.id);
  assert.notDeepEqual(a.verdict, b.verdict);
  assert.notEqual(a.days.at(-1).metrics.mean, b.days.at(-1).metrics.mean);
});

test('default memory-shot run has a complete, internally consistent shape', () => {
  const run = simulate({ seed: 42, days: DEFAULT_DAYS });
  assert.equal(run.scenario.id, 'memory-shot');
  assert.equal(run.agents.length, 12);
  assert.equal(run.days.length, 7);
  assert.equal(run.verdict.id, 'rashomon');
  assert.equal(run.verdict.title, '罗生门');
  assert.equal(run.posts.length, 66);
  assert.equal(run.turningPoints.length, 6);
  assert.equal(run.narratives.length, 7);
  assert.equal(run.flags.leaked, true);
  assert.equal(run.flags.leakDay, 3);

  for (const day of run.days) {
    const m = day.metrics;
    assert.equal(m.support + m.undecided + m.oppose, 12);
    assert.ok(m.heat >= 0 && m.heat <= 1);
    assert.ok(m.mean >= 0 && m.mean <= 1);
    assert.ok(m.polarization >= 0 && m.polarization <= 1);
    assert.ok(day.headline.length > 0);
    assert.ok(day.summary.length > 20);
    assert.ok(day.posts.length > 0);
    for (const postId of day.posts) {
      const post = run.posts.find((item) => item.id === postId);
      assert.ok(post, `post ${postId} exists`);
      assert.equal(post.day, day.day);
    }
  }

  for (const post of run.posts) {
    assert.ok(post.text.length >= 6, 'post has readable text');
    assert.ok(!/[{}]/.test(post.text), 'no unfilled template placeholders');
    assert.ok(!/undefined|null/.test(post.text), 'no leaked JS values in text');
    assert.match(post.time, /^\d{2}:\d{2}$/);
    assert.ok(post.reach > 0 && post.reach <= 1);
    assert.ok(post.likes >= 0 && post.reposts >= 0);
    assert.ok(['support', 'challenge', 'mixed'].includes(post.tone));
  }

  for (const agent of run.agents) {
    assert.equal(agent.history.length, 8);
    assert.ok(agent.belief >= 0 && agent.belief <= 1);
    assert.ok(agent.role.length > 0);
    assert.ok(agent.bio.length > 0);
    assert.ok(agent.color.startsWith('#'));
  }

  assert.equal(run.layout.length, 12);
  for (const node of run.layout) {
    assert.ok(node.x >= 0.09 && node.x <= 0.91, 'layout x within bounds');
    assert.ok(node.y >= 0.08 && node.y <= 0.92, 'layout y within bounds');
  }
  assert.ok(run.edges.length >= 20);
  assert.ok(run.spreaders.length === 5);
  assert.ok(run.spreaders[0].reachTotal >= run.spreaders[1].reachTotal);
  assert.ok(run.report.markdown.includes('# MurmurBay 田野报告'));
  assert.ok(run.report.markdown.includes('## 完整时间线'));
  assert.ok(run.report.markdown.includes('--seed 42'));
});

test('auto detection routes prompts to curated packs, and falls back to generic', () => {
  assert.equal(simulate({ signal: MEMORY_SIGNAL }).scenario.id, 'memory-shot');
  assert.equal(simulate({ signal: '速达集团宣布：三个月内用无人配送车替换 3000 名骑手，配送费降一半。' }).scenario.id, 'autopods');
  assert.equal(simulate({ signal: '临江市宣布：下月起全城试点四天工作制，工资不变、周五不上班。' }).scenario.id, 'four-day');
  assert.equal(simulate({ signal: '我们小区决定把地下车库改成深夜自习室，业主群已经吵翻了。' }).scenario.id, 'generic');
  assert.equal(simulate({ signal: '速达集团发布新骑手制服', scenario: 'memory-shot' }).scenario.id, 'memory-shot');
});

test('every scenario and intervention runs cleanly with all posts filled', () => {
  const scenarioIds = ['memory-shot', 'autopods', 'four-day', 'generic'];
  const interventionIds = INTERVENTION_LIST.map((item) => item.id);
  assert.equal(interventionIds.length, 6);
  let runs = 0;
  for (const scenario of scenarioIds) {
    for (const intervention of interventionIds) {
      const run = simulate({ scenario, days: 5, seed: 11, intervention });
      runs += 1;
      assert.equal(run.agents.length, 12, `${scenario}/${intervention}`);
      assert.equal(run.days.length, 5);
      assert.ok(run.posts.length >= 12, `${scenario}/${intervention} has posts`);
      assert.ok(run.verdict.title.length >= 2);
      assert.equal(run.intervention.id, intervention);
      for (const post of run.posts) {
        assert.ok(!/[{}]/.test(post.text), `${scenario}/${intervention}/${post.id} placeholder leak`);
        assert.ok(post.text.length >= 6);
      }
      assert.equal(run.days.at(-1).metrics.storm >= 0, true);
      assert.ok(run.report.markdown.length > 1500);
    }
  }
  assert.equal(runs, 24);
});

test('custom signal is carried into generic posts without unfilled placeholders', () => {
  const run = simulate({
    signal: '我们小区决定把地下车库改成深夜自习室，业主群已经吵翻了。',
    scenario: 'auto',
    seed: 7,
    days: 7
  });
  assert.equal(run.scenario.id, 'generic');
  assert.equal(run.signal, '我们小区决定把地下车库改成深夜自习室，业主群已经吵翻了。');
  assert.ok(run.posts.some((post) => post.text.includes('地下车库')));
  assert.ok(run.posts.every((post) => !/[{}]/.test(post.text)));
  assert.equal(run.agents[0].name, '江屿');
});

test('counterfactual stones measurably change the same seeded timeline', () => {
  const baseline = simulate({ seed: 7, days: 7 });
  const backed = simulate({ seed: 7, days: 7, intervention: 'official_backing' });
  assert.notEqual(backed.verdict.id, baseline.verdict.id);
  assert.ok(backed.days.at(-1).metrics.mean > baseline.days.at(-1).metrics.mean);
  assert.equal(baseline.intervention.id, 'none');
  assert.equal(backed.intervention.id, 'official_backing');

  const normal = simulate({ seed: 42, days: 7 });
  const leaked = simulate({ seed: 42, days: 7, intervention: 'leak' });
  assert.equal(leaked.flags.leakDay, 2);
  assert.ok(leaked.days.at(-1).metrics.mean < normal.days.at(-1).metrics.mean);
  assert.ok(leaked.turningPoints.some((point) => point.action === 'leak'));
});

test('verdicts are not hard-coded to one ending across seeds', () => {
  const ids = new Set();
  for (let seed = 1; seed <= 24; seed += 1) ids.add(simulate({ seed, days: 7 }).verdict.id);
  assert.ok(ids.size >= 2, `expected more than one ending, got ${[...ids].join(', ')}`);
  assert.ok(ids.has('rashomon'));
  assert.ok(ids.has('boomerang'));
});

test('options are normalized and clamped', () => {
  const long = simulate({ signal: '啊'.repeat(MAX_SIGNAL_LENGTH + 40), days: 999, seed: -17, intervention: 'nope', scenario: 'nope' });
  assert.equal(long.signal.length, MAX_SIGNAL_LENGTH);
  assert.equal(long.days.length, MAX_DAYS);
  assert.equal(long.seed, 17);
  assert.equal(long.intervention.id, 'none');
  assert.equal(long.scenario.id, 'generic');

  const short = simulate({ days: -5, seed: 3.9 });
  assert.equal(short.days.length, MIN_DAYS);
  assert.equal(short.seed, 3);

  const defaults = simulate({});
  assert.equal(defaults.scenario.id, 'memory-shot');
  assert.equal(defaults.days.length, DEFAULT_DAYS);
  assert.equal(defaults.seed, 42);
  assert.equal(defaults.signal, SCENARIOS['memory-shot'].defaultSignal);
});

test('intervention metadata is complete for UI and reports', () => {
  for (const item of INTERVENTION_LIST) {
    assert.ok(item.id);
    assert.ok(item.label);
    assert.ok(item.desc.length > 8);
    assert.ok(item.uiDesc.length > 4);
    assert.ok(item.mark);
  }
});
