import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { createMurmurServer } from '../src/http-server.js';

async function listen(server) {
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  return `http://127.0.0.1:${server.address().port}`;
}

async function close(server) {
  if (typeof server.closeAllConnections === 'function') server.closeAllConnections();
  await new Promise((resolve) => server.close(resolve));
}

async function postJSON(base, pathname, body) {
  return fetch(`${base}${pathname}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body)
  });
}

test('health, config and static routes behave as documented', async (t) => {
  const server = createMurmurServer({ env: {}, logger: { error() {} } });
  const base = await listen(server);
  t.after(() => close(server));

  const health = await fetch(`${base}/api/health`).then((r) => r.json());
  assert.equal(health.ok, true);
  assert.equal(health.version, '0.2.0');
  assert.equal(health.llm.available, false);
  assert.equal(JSON.stringify(health).includes('MURMURBAY_LLM_API_KEY'), false);

  const config = await fetch(`${base}/api/config`).then((r) => r.json());
  assert.equal(config.ok, true);
  assert.equal(config.scenarios.length, 4);
  assert.deepEqual(config.scenarios.map((item) => item.id), ['memory-shot', 'autopods', 'four-day', 'ai-maintainer']);
  assert.equal(config.interventions.length, 6);
  assert.equal(config.limits.maxSignalLength, 280);
  assert.equal(config.limits.minDays, 3);
  assert.equal(config.limits.maxDays, 10);

  const home = await fetch(`${base}/`);
  assert.equal(home.status, 200);
  assert.match(home.headers.get('content-type'), /text\/html/);
  assert.match(home.headers.get('content-security-policy'), /script-src 'self'/);
  const html = await home.text();
  assert.ok(html.includes('MurmurBay'));
  assert.ok(html.includes('/app.js'));

  const app = await fetch(`${base}/app.js`);
  assert.equal(app.status, 200);
  assert.match(app.headers.get('content-type'), /javascript/);
  const css = await fetch(`${base}/styles.css`);
  assert.equal(css.status, 200);
  assert.match(css.headers.get('content-type'), /text\/css/);
  const engine = await fetch(`${base}/src/engine.js`);
  assert.equal(engine.status, 200);
  const logo = await fetch(`${base}/assets/logo.svg`);
  assert.equal(logo.status, 200);
  assert.match(logo.headers.get('content-type'), /image\/svg\+xml/);
});

test('static server does not expose repository internals or traverse paths', async (t) => {
  const server = createMurmurServer({ env: {}, logger: { error() {} } });
  const base = await listen(server);
  t.after(() => close(server));

  for (const pathname of ['/server.js', '/package.json', '/.gitignore', '/src/llm.js/../../package.json', '/src/%2e%2e/package.json', '/.env']) {
    const response = await fetch(`${base}${pathname}`);
    assert.equal(response.status, 404, `${pathname} should be blocked`);
    const data = await response.json();
    assert.equal(data.ok, false);
  }
  const rawTraversal = await fetch(`${base}/..%2Fpackage.json`);
  assert.equal(rawTraversal.status, 404);
  const missingAsset = await fetch(`${base}/assets/nope.png`);
  assert.equal(missingAsset.status, 404);
  const unknownAPI = await fetch(`${base}/api/nope`);
  assert.equal(unknownAPI.status, 404);
  assert.equal((await unknownAPI.json()).error.code, 'API_NOT_FOUND');
});

test('POST /api/simulate runs the same engine as the CLI', async (t) => {
  const server = createMurmurServer({ env: {}, logger: { error() {} } });
  const base = await listen(server);
  t.after(() => close(server));

  const response = await postJSON(base, '/api/simulate', {
    signal: '星尘生物宣布：一针让记忆年轻十岁，三个月内上市。',
    seed: 42,
    days: 7
  });
  assert.equal(response.status, 200);
  const data = await response.json();
  assert.equal(data.ok, true);
  assert.equal(data.run.verdict.id, 'rashomon');
  assert.equal(data.run.verdict.title, '罗生门');
  assert.equal(data.run.days.length, 7);
  assert.equal(data.run.posts.length, 66);
  assert.equal(data.run.llm.status, 'offline');
  assert.equal(data.run.llm.requested, false);
  assert.equal(data.run.id, 'mb-18c270dc');

  const withStone = await postJSON(base, '/api/simulate', {
    seed: 7,
    days: 7,
    intervention: 'official_backing'
  }).then((r) => r.json());
  assert.equal(withStone.run.scenario.id, 'memory-shot');
  assert.equal(withStone.run.intervention.id, 'official_backing');
  assert.equal(withStone.run.verdict.id, 'grey');

  const llmOffline = await postJSON(base, '/api/simulate', {
    scenario: 'four-day',
    seed: 3,
    days: 5,
    llm: true
  }).then((r) => r.json());
  assert.equal(llmOffline.ok, true);
  assert.equal(llmOffline.run.scenario.id, 'four-day');
  assert.equal(llmOffline.run.llm.requested, true);
  assert.equal(llmOffline.run.llm.used, false);
  assert.equal(llmOffline.run.llm.status, 'not_configured');
});

test('POST /api/simulate rejects malformed or out-of-range input with JSON errors', async (t) => {
  const server = createMurmurServer({ env: {}, logger: { error() {} } });
  const base = await listen(server);
  t.after(() => close(server));

  const cases = [
    [{ days: 2 }, 400, 'INVALID_INPUT'],
    [{ days: 11 }, 400, 'INVALID_INPUT'],
    [{ days: 'many' }, 400, 'INVALID_INPUT'],
    [{ seed: 'abc' }, 400, 'INVALID_INPUT'],
    [{ scenario: 'nope' }, 400, 'INVALID_INPUT'],
    [{ intervention: 'nope' }, 400, 'INVALID_INPUT'],
    [{ signal: '啊'.repeat(281) }, 400, 'INVALID_INPUT'],
    [{ signal: 123 }, 400, 'INVALID_INPUT'],
    [[], 400, 'INVALID_INPUT']
  ];
  for (const [body, status, code] of cases) {
    const response = await postJSON(base, '/api/simulate', body);
    assert.equal(response.status, status, JSON.stringify(body).slice(0, 60));
    const data = await response.json();
    assert.equal(data.ok, false);
    assert.equal(data.error.code, code);
    assert.ok(data.error.message.length > 3);
  }

  const malformed = await fetch(`${base}/api/simulate`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: '{not-json'
  });
  assert.equal(malformed.status, 400);
  assert.equal((await malformed.json()).error.code, 'BAD_JSON');

  const tooBig = await fetch(`${base}/api/simulate`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ signal: 'x', padding: 'y'.repeat(140 * 1024) })
  });
  assert.equal(tooBig.status, 413);
  assert.equal((await tooBig.json()).error.code, 'BODY_TOO_LARGE');

  const wrongMethod = await fetch(`${base}/api/simulate`);
  assert.equal(wrongMethod.status, 405);
  assert.equal(wrongMethod.headers.get('allow'), 'POST');
  assert.equal((await wrongMethod.json()).error.code, 'METHOD_NOT_ALLOWED');
});

test('LLM-backed POST /api/simulate enriches voices and never changes the verdict', async (t) => {
  const mock = http.createServer(async (req, res) => {
    let raw = '';
    for await (const chunk of req) raw += chunk;
    const payload = JSON.parse(raw);
    const user = payload.messages.find((message) => message.role === 'user').content;
    const parsed = JSON.parse(user.slice(user.indexOf('\n') + 1));
    const rows = parsed.posts.map((post) => ({
      id: post.id,
      text: `服务端配音：${post.speaker} 保留了原帖里的数字与证据，只换了一种更像真人的说法。`
    }));
    res.writeHead(200, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ choices: [{ message: { content: JSON.stringify(rows) } }] }));
  });
  const mockBase = await listen(mock);
  t.after(() => close(mock));

  const server = createMurmurServer({
    env: {
      MURMURBAY_LLM_BASE_URL: `${mockBase}/v1`,
      MURMURBAY_LLM_API_KEY: 'test-key',
      MURMURBAY_LLM_MODEL: 'mock-voice'
    },
    logger: { error() {} }
  });
  const base = await listen(server);
  t.after(() => close(server));

  const config = await fetch(`${base}/api/config`).then((r) => r.json());
  assert.equal(config.llm.available, true);
  assert.equal(config.llm.model, 'mock-voice');
  assert.equal(JSON.stringify(config).includes('test-key'), false);

  const offline = await postJSON(base, '/api/simulate', { seed: 42, days: 7 }).then((r) => r.json());
  const online = await postJSON(base, '/api/simulate', { seed: 42, days: 7, llm: true }).then((r) => r.json());
  assert.equal(online.ok, true);
  assert.equal(online.run.llm.requested, true);
  assert.equal(online.run.llm.used, true);
  assert.equal(online.run.llm.status, 'enriched');
  assert.equal(online.run.llm.model, 'mock-voice');
  assert.ok(online.run.llm.enriched >= 5);
  assert.ok(online.run.posts.some((post) => post.llm && post.text.startsWith('服务端配音：')));
  assert.equal(online.run.verdict.id, offline.run.verdict.id);
  assert.equal(online.run.verdict.stats.storm, offline.run.verdict.stats.storm);
  assert.deepEqual(online.run.agents.map((agent) => agent.belief), offline.run.agents.map((agent) => agent.belief));
  assert.ok(online.run.report.markdown.includes('LLM 配音'));
});

test('server falls back to local voices when the configured provider fails', async (t) => {
  const mock = http.createServer(async (req, res) => {
    for await (const chunk of req) { /* drain */ }
    res.writeHead(503, { 'content-type': 'application/json' });
    res.end('{"error":"down"}');
  });
  const mockBase = await listen(mock);
  t.after(() => close(mock));

  const server = createMurmurServer({
    env: { MURMURBAY_LLM_BASE_URL: `${mockBase}/v1`, MURMURBAY_LLM_API_KEY: 'k', MURMURBAY_LLM_MODEL: 'mock-voice' },
    logger: { error() {} }
  });
  const base = await listen(server);
  t.after(() => close(server));

  const response = await postJSON(base, '/api/simulate', { seed: 42, days: 7, llm: true });
  assert.equal(response.status, 200);
  const data = await response.json();
  assert.equal(data.ok, true);
  assert.equal(data.run.llm.status, 'fallback');
  assert.equal(data.run.llm.used, false);
  assert.match(data.run.llm.note, /HTTP 503/);
  assert.equal(data.run.posts.some((post) => post.llm), false);
  assert.equal(data.run.posts.length, 66);
});
