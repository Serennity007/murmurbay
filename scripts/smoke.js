#!/usr/bin/env node
import assert from 'node:assert/strict';
import { simulate } from '../src/engine.js';
import { renderReportHTML } from '../src/report.js';

const run = simulate({ seed: 42, days: 7 });
assert.equal(run.scenario.id, 'memory-shot');
assert.equal(run.agents.length, 12);
assert.equal(run.days.length, 7);
assert.equal(run.verdict.id, 'rashomon');
assert.equal(run.posts.length, 66);
assert.equal(run.days.at(-1).metrics.support + run.days.at(-1).metrics.undecided + run.days.at(-1).metrics.oppose, 12);
assert.ok(run.posts.every((post) => post.text.length > 5 && !/[{}]/.test(post.text)));
const html = renderReportHTML(run);
assert.ok(html.startsWith('<!doctype html>') && !html.includes('<script'));

console.log(`Smoke OK · ${run.id} · ${run.verdict.title} · 信 ${run.days.at(-1).metrics.support} / 疑 ${run.days.at(-1).metrics.oppose} · 潮位 ${run.days.at(-1).metrics.storm}`);
console.log(`Standalone report: ${(html.length / 1024).toFixed(1)} KB self-contained HTML`);
