import test from 'node:test';
import assert from 'node:assert/strict';
import { simulate } from '../src/engine.js';
import { beliefColor, escapeHtml, renderReportHTML } from '../src/report.js';

test('escapeHtml covers the five classic injection characters', () => {
  assert.equal(escapeHtml(`<a href="x" title='y'>&`), '&lt;a href=&quot;x&quot; title=&#39;y&#39;&gt;&amp;');
  assert.equal(escapeHtml(null), '');
  assert.equal(escapeHtml(12), '12');
});

test('standalone report is self-contained and complete', () => {
  const run = simulate({ seed: 42, days: 7 });
  const html = renderReportHTML(run);
  assert.ok(html.startsWith('<!doctype html>'));
  assert.ok(html.includes('<html lang="zh-CN">'));
  assert.ok(html.includes('<title>罗生门 · 一针年轻十岁｜MurmurBay 田野报告</title>'));
  assert.ok(html.includes('VERDICT · RASHOMON'));
  assert.ok(html.includes(run.id));
  assert.ok(html.includes('完整时间线'));
  assert.ok(html.includes('复现这次潮汐'));
  assert.ok(html.includes(run.posts[0].text.replace(/'/g, '&#39;').slice(0, 16)));
  assert.ok(html.includes('class="bay-map"'));
  assert.ok(html.includes('class="trend-chart"'));
  assert.ok(html.includes('--seed 42'));
  assert.equal((html.match(/<details class="rp-day" open>/g) || []).length, 7);
  assert.ok(!html.includes('<script'), 'no script tag in report');
  assert.ok(!html.includes('http://registry'), 'no debug registry URL');
  assert.ok(html.indexOf('</style>') < 80000, 'CSS is embedded');
});

test('report HTML escapes user input in every context', () => {
  const payload = '<script>alert("xss")</script> & <img src=x onerror=alert(1)>';
  const run = simulate({ signal: payload, scenario: 'generic', seed: 5, days: 4 });
  const html = renderReportHTML(run);
  assert.ok(!html.includes(payload));
  assert.ok(!html.includes('<script>'));
  assert.ok(!html.includes('<img src=x'));
  assert.ok(html.includes('&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt;'));
  assert.ok(html.includes('&lt;img src=x onerror=alert(1)&gt;'));
  assert.ok(html.includes('&amp;'));
});

test('counterfactual intervention is recorded in the standalone report', () => {
  const run = simulate({ seed: 7, days: 7, intervention: 'official_backing' });
  const html = renderReportHTML(run);
  assert.ok(html.includes('官方背书'));
  assert.ok(html.includes('--intervention official_backing'));
  assert.ok(html.includes('灰度收场'));
});

test('beliefColor maps disbelief to coral, neutrality to sand and belief to lime', () => {
  assert.equal(beliefColor(0), 'rgb(255, 118, 107)');
  assert.equal(beliefColor(0.5), 'rgb(232, 207, 122)');
  assert.equal(beliefColor(1), 'rgb(184, 224, 106)');
  assert.equal(beliefColor(-4), beliefColor(0));
  assert.equal(beliefColor(9), beliefColor(1));
});

test('markdown report is reproducible and contains the evidence trail', () => {
  const run = simulate({ seed: 7, days: 7, intervention: 'throttle' });
  const md = run.report.markdown;
  assert.ok(md.includes('**判词：'));
  assert.ok(md.includes('| 随机种子 | 7 |'));
  assert.ok(md.includes('| 干预 | 平台限流 |'));
  assert.ok(md.includes('## 关键转折'));
  assert.ok(md.includes('## 叙事变种'));
  assert.ok(md.includes('## 最响的人'));
  assert.ok(md.includes('--intervention throttle'));
  assert.ok(md.includes('手写角色台词'));
  assert.ok(!md.includes('{'));
  assert.ok(!md.includes('undefined'));
});
