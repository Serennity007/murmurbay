import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { simulate } from '../src/engine.js';
import { enrichRun, getLLMConfig, parseEnriched, publicLLMStatus } from '../src/llm.js';

async function withMock(handler, fn) {
  const server = http.createServer(handler);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${server.address().port}/v1`;
  try {
    return await fn(base);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.setEncoding('utf8');
    req.on('data', (chunk) => { raw += chunk; });
    req.on('end', () => resolve(raw));
    req.on('error', reject);
  });
}

test('LLM config is read from env without leaking secrets', () => {
  const empty = getLLMConfig({});
  assert.equal(empty.configured, false);
  assert.equal(publicLLMStatus(empty).available, false);

  const configured = getLLMConfig({
    MURMURBAY_LLM_BASE_URL: 'http://127.0.0.1:11434/v1///',
    MURMURBAY_LLM_API_KEY: 'secret-key',
    MURMURBAY_LLM_MODEL: 'qwen2.5:7b'
  });
  assert.equal(configured.configured, true);
  assert.equal(configured.baseUrl, 'http://127.0.0.1:11434/v1');
  assert.equal(configured.model, 'qwen2.5:7b');
  const status = publicLLMStatus(configured);
  assert.equal(status.available, true);
  assert.equal(status.model, 'qwen2.5:7b');
  assert.equal(JSON.stringify(status).includes('secret-key'), false);
  assert.equal(JSON.stringify(status).includes('11434'), false);
});

test('parseEnriched accepts bare, fenced and wrapped arrays and drops junk', () => {
  const bare = parseEnriched('[{"id":"p001","text":"这是一条足够长的改写发言。"}]');
  assert.deepEqual(bare, [{ id: 'p001', text: '这是一条足够长的改写发言。' }]);

  const fenced = parseEnriched('```json\n{"posts":[{"id":"p002","text":"另一条足够长的改写发言，带标点。"},{"id":"p003","text":"短"}]}\n```');
  assert.equal(fenced.length, 1);
  assert.equal(fenced[0].id, 'p002');

  const wrapped = parseEnriched('好的，结果如下：\n[{"id":"p004","text":"从一段解释文字里提取出来的改写台词。"}]\n希望有帮助。');
  assert.equal(wrapped[0].id, 'p004');
  assert.deepEqual(parseEnriched('not json at all'), []);
  assert.deepEqual(parseEnriched('{"foo":"bar"}'), []);
});

test('enrichRun voices key posts over an OpenAI-compatible endpoint without changing outcomes', async () => {
  const run = simulate({ seed: 42, days: 7 });
  const before = {
    verdictId: run.verdict.id,
    stats: structuredClone(run.verdict.stats),
    metrics: structuredClone(run.days.map((day) => day.metrics)),
    beliefs: run.agents.map((agent) => agent.belief),
    postCount: run.posts.length
  };

  let captured = null;
  await withMock(async (req, res) => {
    const raw = await readBody(req);
    const payload = JSON.parse(raw);
    captured = { url: req.url, auth: req.headers.authorization, payload };
    const user = payload.messages.find((message) => message.role === 'user').content;
    const parsed = JSON.parse(user.slice(user.indexOf('\n') + 1));
    const rows = parsed.posts.map((post) => ({
      id: post.id,
      text: `配音改写：${post.speaker} 说，${post.original.slice(0, 46)}。这句话保留了原来的证据和立场。`
    }));
    res.writeHead(200, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ choices: [{ message: { content: JSON.stringify(rows) } }] }));
  }, async (base) => {
    const config = { configured: true, baseUrl: base, apiKey: 'test-key', model: 'mock-voice' };
    const result = await enrichRun(run, config, { fetchImpl: fetch, timeoutMs: 5000 });
    assert.equal(result, run);
  });

  assert.equal(captured.url, '/v1/chat/completions');
  assert.equal(captured.auth, 'Bearer test-key');
  assert.equal(captured.payload.model, 'mock-voice');
  assert.ok(captured.payload.messages.some((message) => message.role === 'system' && message.content.includes('不改变事实')));
  assert.ok(captured.payload.max_tokens >= 1200);
  assert.ok(captured.payload.messages[1].content.includes('星尘生物'));

  assert.equal(run.llm.used, true);
  assert.equal(run.llm.status, 'enriched');
  assert.equal(run.llm.model, 'mock-voice');
  assert.ok(run.llm.enriched >= 5 && run.llm.enriched <= 10);
  const llmPosts = run.posts.filter((post) => post.llm);
  assert.equal(llmPosts.length, run.llm.enriched);
  for (const post of llmPosts) {
    assert.ok(post.text.startsWith('配音改写：'));
    assert.ok(post.originalText && post.originalText.length > 5);
    assert.ok(post.text.length <= 320);
  }

  assert.equal(run.verdict.id, before.verdictId);
  assert.deepEqual(run.verdict.stats, before.stats);
  assert.deepEqual(run.days.map((day) => day.metrics), before.metrics);
  assert.deepEqual(run.agents.map((agent) => agent.belief), before.beliefs);
  assert.equal(run.posts.length, before.postCount);
  assert.ok(run.turningPoints.some((point) => point.text.startsWith('配音改写：')));
  assert.ok(run.report.markdown.includes('LLM 配音'));
  assert.ok(run.report.markdown.includes('配音改写：'));
});

test('enrichRun falls back cleanly when the provider errors', async () => {
  await withMock(async (req, res) => {
    await readBody(req);
    res.writeHead(500, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ error: { message: 'upstream exploded' } }));
  }, async (base) => {
    const config = { configured: true, baseUrl: base, apiKey: 'test-key', model: 'mock-voice' };
    const run = simulate({ seed: 1, days: 5 });
    const snapshot = structuredClone(run.posts.map((post) => post.text));
    const result = await enrichRun(run, config, { fetchImpl: fetch, allowFallback: true, timeoutMs: 5000 });
    assert.equal(result.llm.status, 'fallback');
    assert.equal(result.llm.used, false);
    assert.equal(result.llm.enriched, 0);
    assert.match(result.llm.note, /HTTP 500/);
    assert.equal(result.verdict.id !== undefined, true);
    assert.deepEqual(result.posts.map((post) => post.text), snapshot);

    const strictRun = simulate({ seed: 1, days: 5 });
    await assert.rejects(
      () => enrichRun(strictRun, config, { fetchImpl: fetch, timeoutMs: 5000 }),
      /HTTP 500/
    );
  });
});

test('enrichRun rejects when no provider is configured or the answer is unusable', async () => {
  const run = simulate({ seed: 2, days: 4 });
  await assert.rejects(
    () => enrichRun(run, { configured: false }),
    /尚未配置/
  );

  await withMock(async (req, res) => {
    await readBody(req);
    res.writeHead(200, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ choices: [{ message: { content: '我不会输出 JSON。' } }] }));
  }, async (base) => {
    const config = { configured: true, baseUrl: base, apiKey: 'test-key', model: 'mock-voice' };
    const result = await enrichRun(run, config, { fetchImpl: fetch, allowFallback: true, timeoutMs: 5000 });
    assert.equal(result.llm.status, 'fallback');
    assert.match(result.llm.note, /无法解析/);
  });
});
