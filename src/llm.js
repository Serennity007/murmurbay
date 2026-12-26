import { buildMarkdownReport } from './narratives.js';

export const LLM_ENV_HINT = {
  baseUrl: 'MURMURBAY_LLM_BASE_URL',
  apiKey: 'MURMURBAY_LLM_API_KEY',
  model: 'MURMURBAY_LLM_MODEL'
};

/**
 * Read an OpenAI-compatible chat-completions configuration from the
 * environment. Any compatible endpoint works: OpenAI, DeepSeek, Qwen, Moonshot,
 * OpenRouter, vLLM, Ollama, LM Studio...
 */
export function getLLMConfig(env = process.env) {
  const apiKey = String(env.MURMURBAY_LLM_API_KEY || env.OPENAI_API_KEY || '').trim();
  const model = String(env.MURMURBAY_LLM_MODEL || env.OPENAI_MODEL || '').trim();
  const rawBase = String(
    env.MURMURBAY_LLM_BASE_URL || env.OPENAI_BASE_URL || 'https://api.openai.com/v1'
  ).trim();
  const baseUrl = rawBase.replace(/\/+$/, '');
  return {
    configured: Boolean(apiKey && model && baseUrl),
    apiKey,
    model,
    baseUrl
  };
}

export function publicLLMStatus(config) {
  if (!config.configured) {
    return { available: false, model: null, note: '未配置 MURMURBAY_LLM_* 环境变量，本地引擎照常运行。' };
  }
  return { available: true, model: config.model, note: '已接通 OpenAI 兼容接口，可为关键发言配音。' };
}

function extractJSON(text) {
  const trimmed = String(text || '').trim();
  const unfenced = trimmed.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
  try {
    return JSON.parse(unfenced);
  } catch {
    // Some providers wrap JSON in a sentence. Fall back to the outermost array.
    const start = unfenced.indexOf('[');
    const end = unfenced.lastIndexOf(']');
    if (start !== -1 && end > start) {
      try {
        return JSON.parse(unfenced.slice(start, end + 1));
      } catch {
        return null;
      }
    }
    return null;
  }
}

/**
 * Parse the model's answer into [{id, text}]. Accepts a bare array or an
 * object with a `posts` array. Invalid entries are dropped, not trusted.
 */
export function parseEnriched(text) {
  const data = extractJSON(text);
  const rows = Array.isArray(data) ? data : (data && Array.isArray(data.posts) ? data.posts : []);
  return rows
    .filter((row) => row && typeof row.id === 'string' && typeof row.text === 'string')
    .map((row) => ({ id: row.id.trim(), text: row.text.replace(/\s+/g, ' ').trim() }))
    .filter((row) => row.id && row.text.length >= 8 && row.text.length <= 320);
}

export async function chatCompletion(config, messages, options = {}) {
  const fetchImpl = options.fetchImpl || globalThis.fetch;
  if (typeof fetchImpl !== 'function') throw new Error('当前 Node 环境没有 fetch，无法调用 LLM。');
  const timeoutMs = options.timeoutMs ?? 45000;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  let response;
  try {
    response = await fetchImpl(`${config.baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${config.apiKey}`
      },
      body: JSON.stringify({
        model: config.model,
        messages,
        temperature: options.temperature ?? 0.72,
        max_tokens: options.maxTokens ?? 1800
      }),
      signal: controller.signal
    });
  } catch (error) {
    if (error && error.name === 'AbortError') {
      throw new Error(`LLM 请求超过 ${Math.round(timeoutMs / 1000)} 秒未返回，已回退到本地引擎。`);
    }
    throw new Error(`LLM 请求失败：${error?.message || String(error)}`);
  } finally {
    clearTimeout(timer);
  }

  if (!response.ok) {
    let detail = '';
    try {
      detail = (await response.text()).replace(/\s+/g, ' ').slice(0, 220);
    } catch {
      detail = '';
    }
    throw new Error(`LLM 接口返回 HTTP ${response.status}${detail ? `：${detail}` : ''}`);
  }
  let payload;
  try {
    payload = await response.json();
  } catch {
    throw new Error('LLM 接口返回的不是合法 JSON。');
  }
  const content = payload?.choices?.[0]?.message?.content;
  if (typeof content !== 'string' || !content.trim()) {
    throw new Error('LLM 返回了空内容。');
  }
  return content.trim();
}

function pickVoiceCandidates(run) {
  const byId = new Map(run.posts.map((post) => [post.id, post]));
  const ids = [];
  for (const point of run.turningPoints) ids.push(point.postId);
  for (const post of run.posts) {
    if (post.evidence && ids.length < 10) ids.push(post.id);
  }
  const unique = [...new Set(ids)].map((id) => byId.get(id)).filter(Boolean);
  return unique.slice(0, 10);
}

function buildMessages(run, candidates) {
  const system = [
    '你是多智能体舆论沙盘 MurmurBay 的居民配音导演。',
    '任务：把引擎已经确定的帖子改写成更像真人在社交媒体上发出的短帖。',
    '铁律：',
    '1. 只改台词，不改变事实、立场、动作、人物关系或结局。',
    '2. 保留原帖中的所有具体数字、专有名词、证据细节；不得新增事实、数据、人物或承诺。',
    '3. 保持每个角色的身份、利益、语气和说话习惯；可以更有性格，但不能变成另一个人。',
    '4. 简体中文；每条 35–110 字；像真实社交媒体帖子；不要加引号、序号、Markdown、标题或表情堆砌。',
    '5. 只输出严格 JSON 数组，格式：[{"id":"p001","text":"改写后的帖子"}]。不要解释，不要加代码围栏。'
  ].join('\n');

  const characters = {};
  for (const post of candidates) {
    if (characters[post.agentId]) continue;
    const agent = run.agents.find((item) => item.id === post.agentId);
    characters[post.agentId] = {
      name: post.name,
      handle: post.handle,
      role: agent?.role || '',
      bio: agent?.bio || '',
      voice: agent?.archetypeLabel || ''
    };
  }

  const payload = {
    scenario: run.scenario.storyTitle,
    signal: run.signal,
    intervention: run.intervention.label,
    characters,
    posts: candidates.map((post) => ({
      id: post.id,
      day: post.day,
      speaker: post.handle,
      action: post.actionLabel,
      stance: post.tone === 'support' ? '支持' : post.tone === 'challenge' ? '质疑' : '围观',
      frame: post.frameLabel,
      original: post.text
    }))
  };

  return [
    { role: 'system', content: system },
    { role: 'user', content: `请为下面 ${candidates.length} 条帖子配音，只返回 JSON 数组：\n${JSON.stringify(payload, null, 2)}` }
  ];
}

/**
 * Voice the engine's key posts with an LLM. The simulation state is already
 * final: only text changes, so seed-reproducible outcomes are preserved.
 */
export async function enrichRun(run, config, options = {}) {
  if (!config || !config.configured) {
    throw new Error('LLM 尚未配置：需要 MURMURBAY_LLM_API_KEY 与 MURMURBAY_LLM_MODEL。');
  }
  const candidates = pickVoiceCandidates(run);
  if (!candidates.length) throw new Error('本次运行没有可配音的帖子。');

  const messages = buildMessages(run, candidates);
  let content;
  try {
    content = await chatCompletion(config, messages, {
      fetchImpl: options.fetchImpl,
      timeoutMs: options.timeoutMs ?? 45000,
      maxTokens: options.maxTokens ?? 1800,
      temperature: options.temperature ?? 0.72
    });
  } catch (error) {
    if (options.allowFallback) {
      run.llm = {
        requested: true,
        used: false,
        status: 'fallback',
        model: config.model,
        enriched: 0,
        note: `${error.message} 已回退到本地引擎。`
      };
      return run;
    }
    throw error;
  }

  const parsed = parseEnriched(content);
  const byId = new Map(candidates.map((post) => [post.id, post]));
  let enriched = 0;
  for (const row of parsed) {
    const post = byId.get(row.id);
    if (!post || typeof post.text !== 'string') continue;
    if (!post.originalText) post.originalText = post.text;
    post.text = row.text;
    post.llm = true;
    enriched += 1;
  }
  if (!enriched) {
    if (options.allowFallback) {
      run.llm = {
        requested: true,
        used: false,
        status: 'fallback',
        model: config.model,
        enriched: 0,
        note: 'LLM 返回内容无法解析为台词数组，已回退到本地引擎。'
      };
      return run;
    }
    throw new Error('LLM 返回内容无法解析为台词数组。');
  }

  const updatedText = new Map(run.posts.map((post) => [post.id, post.text]));
  for (const point of run.turningPoints) {
    if (updatedText.has(point.postId)) point.text = updatedText.get(point.postId);
  }
  if (run.verdict?.keyMoment && updatedText.has(run.verdict.keyMoment.postId)) {
    run.verdict.keyMoment.text = updatedText.get(run.verdict.keyMoment.postId);
  }
  run.llm = {
    requested: true,
    used: true,
    status: 'enriched',
    model: config.model,
    enriched,
    note: `${config.model} 为 ${enriched} 条关键发言配音；人物立场与数值结果仍由本地状态机决定。`
  };
  run.report = { ...(run.report || {}), markdown: buildMarkdownReport(run) };
  return run;
}
