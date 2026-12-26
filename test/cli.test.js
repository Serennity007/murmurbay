import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, existsSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(fileURLToPath(new URL('..', import.meta.url)));
const CLI = path.join(ROOT, 'bin', 'murmurbay.js');

function runCLI(args, options = {}) {
  const env = { ...process.env, NO_COLOR: '1', ...options.env };
  if (options.withoutLLMEnv) {
    for (const key of Object.keys(env)) {
      if (key.startsWith('MURMURBAY_LLM_') || key === 'OPENAI_API_KEY' || key === 'OPENAI_BASE_URL' || key === 'OPENAI_MODEL') {
        delete env[key];
      }
    }
  }
  return spawnSync(process.execPath, [CLI, ...args], {
    cwd: ROOT,
    encoding: 'utf8',
    env,
    timeout: 20000,
    windowsHide: true
  });
}

function tempDir() {
  return mkdtempSync(path.join(os.tmpdir(), 'murmurbay-test-'));
}

test('--version and --help work', () => {
  const version = runCLI(['--version']);
  assert.equal(version.status, 0);
  assert.equal(version.stdout.trim(), '0.2.0');

  const help = runCLI(['--help']);
  assert.equal(help.status, 0);
  assert.match(help.stdout, /MurmurBay/);
  assert.match(help.stdout, /--intervention/);
  assert.match(help.stdout, /MURMURBAY_LLM_API_KEY/);
  assert.doesNotMatch(help.stdout, /scenario four-day --scenario four-day/);

  const bare = runCLI([]);
  assert.equal(bare.status, 0);
  assert.match(bare.stdout, /用法/);
});

test('CLI prints a readable terminal summary and exports HTML + JSON', () => {
  const dir = tempDir();
  try {
    const htmlPath = path.join(dir, 'nested', 'report.html');
    const jsonPath = path.join(dir, 'run.json');
    const result = runCLI(['--seed', '7', '--days', '6', '--out', htmlPath, '--json', jsonPath, '--quiet']);
    assert.equal(result.status, 0, result.stderr);
    assert.equal(result.stdout.trim(), '', 'quiet mode prints no summary');
    assert.ok(existsSync(htmlPath));
    assert.ok(existsSync(jsonPath));
    const run = JSON.parse(readFileSync(jsonPath, 'utf8'));
    assert.equal(run.seed, 7);
    assert.equal(run.days.length, 6);
    assert.equal(run.scenario.id, 'memory-shot');
    assert.equal(run.agents.length, 12);
    const html = readFileSync(htmlPath, 'utf8');
    assert.ok(html.startsWith('<!doctype html>'));
    assert.ok(html.includes(run.verdict.title));
    assert.ok(html.includes('MurmurBay'));
    assert.ok(html.includes(run.id));

    const loudPath = path.join(dir, 'loud.json');
    const loud = runCLI(['--seed', '42', '--json', loudPath]);
    assert.equal(loud.status, 0, loud.stderr);
    assert.match(loud.stdout, /MURMURBAY/);
    assert.match(loud.stdout, /罗生门/);
    assert.match(loud.stdout, /最响的三声/);
    assert.match(loud.stdout, /报告已写入|数据已写入/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('CLI accepts a custom signal and honors intervention + seed', () => {
  const dir = tempDir();
  try {
    const jsonPath = path.join(dir, 'custom.json');
    const signal = '我们小区决定把地下车库改成深夜自习室，业主群已经吵翻了。';
    const result = runCLI([signal, '--scenario', 'generic', '--seed', '5', '--days', '4', '--intervention', 'leak', '--json', jsonPath, '--quiet']);
    assert.equal(result.status, 0, result.stderr);
    const run = JSON.parse(readFileSync(jsonPath, 'utf8'));
    assert.equal(run.signal, signal);
    assert.equal(run.scenario.id, 'generic');
    assert.equal(run.seed, 5);
    assert.equal(run.days.length, 4);
    assert.equal(run.intervention.id, 'leak');
    assert.equal(run.flags.leakDay, 2);
    assert.ok(run.posts.every((post) => !/[{}]/.test(post.text)));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('--llm without env exits successfully, warns, and records the fallback', () => {
  const dir = tempDir();
  try {
    const jsonPath = path.join(dir, 'llm.json');
    const result = runCLI(['--scenario', 'four-day', '--seed', '4', '--days', '5', '--llm', '--json', jsonPath, '--quiet'], { withoutLLMEnv: true });
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stderr, /未配置|本地引擎/);
    const run = JSON.parse(readFileSync(jsonPath, 'utf8'));
    assert.equal(run.scenario.id, 'four-day');
    assert.equal(run.llm.requested, true);
    assert.equal(run.llm.used, false);
    assert.equal(run.llm.status, 'not_configured');
    assert.equal(run.days.length, 5);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('bad arguments fail with a readable message and non-zero exit', () => {
  const cases = [
    ['--days', '99', '一句话'],
    ['--days', 'nope', '一句话'],
    ['--seed', 'abc', '一句话'],
    ['--intervention', 'fireworks', '一句话'],
    ['--scenario', 'unknown', '一句话'],
    ['--open', '一句话']
  ];
  for (const args of cases) {
    const result = runCLI(args);
    assert.equal(result.status, 1, `args: ${args.join(' ')}`);
    assert.match(result.stderr, /错误：/);
  }
});

test('--scan prints a parallel-universe verdict distribution around the current seed', () => {
  const result = runCLI(['--seed', '42', '--scan', '24']);
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /平行湾宇宙 · seed 31–54 · 24 条时间线/);
  assert.match(result.stdout, /回旋镖/);
  assert.match(result.stdout, /罗生门/);
  assert.match(result.stdout, /退潮/);
  assert.match(result.stdout, /\*#42/);
  assert.match(result.stdout, /平均潮位/);

  const small = runCLI(['--seed', '7', '--scan', '4', '--quiet']);
  assert.equal(small.status, 0, small.stderr);
  assert.equal(small.stdout.trim(), '', 'quiet suppresses scan output too');

  for (const bad of ['3', '101', 'nope']) {
    const invalid = runCLI(['--scan', bad, '--quiet']);
    assert.equal(invalid.status, 1);
    assert.match(invalid.stderr, /--scan/);
  }
});
