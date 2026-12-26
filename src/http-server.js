import http from 'node:http';
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  INTERVENTION_LIST,
  INTERVENTIONS,
  MAX_DAYS,
  MAX_SIGNAL_LENGTH,
  MIN_DAYS,
  VERSION,
  simulate
} from './engine.js';
import { scenarioSummaries } from './scenarios.js';
import { enrichRun, getLLMConfig, publicLLMStatus } from './llm.js';

const DEFAULT_ROOT = path.resolve(fileURLToPath(new URL('..', import.meta.url)));
const MAX_BODY_BYTES = 128 * 1024;

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8'
};

const PUBLIC_FILES = new Set([
  'index.html',
  'app.js',
  'styles.css',
  'favicon.svg',
  'manifest.webmanifest'
]);
const PUBLIC_DIRS = ['src', 'assets'];

function sendJSON(res, status, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'content-length': Buffer.byteLength(body),
    'cache-control': 'no-store',
    'x-content-type-options': 'nosniff'
  });
  res.end(body);
}

function sendError(res, status, code, message) {
  sendJSON(res, status, { ok: false, error: { code, message } });
}

async function readJSONBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        const error = new Error('请求体过大');
        error.code = 'BODY_TOO_LARGE';
        reject(error);
        req.removeAllListeners('data');
        req.resume();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (!chunks.length) {
        resolve({});
        return;
      }
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')));
      } catch {
        const error = new Error('请求体不是合法 JSON');
        error.code = 'BAD_JSON';
        reject(error);
      }
    });
    req.on('error', reject);
  });
}

function validateSimulateRequest(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { error: '请求体必须是一个 JSON 对象。' };
  }
  if (body.signal != null && typeof body.signal !== 'string') {
    return { error: 'signal 必须是字符串。' };
  }
  const signal = typeof body.signal === 'string' ? body.signal.trim() : '';
  if (signal.length > MAX_SIGNAL_LENGTH) {
    return { error: `一句话请控制在 ${MAX_SIGNAL_LENGTH} 个字符以内。` };
  }
  const scenario = body.scenario == null ? 'auto' : String(body.scenario);
  const scenarioIds = ['auto', ...scenarioSummaries().map((item) => item.id), 'generic'];
  if (!scenarioIds.includes(scenario)) {
    return { error: `未知场景：${scenario}` };
  }
  let days = body.days == null ? 7 : Number(body.days);
  if (!Number.isFinite(days)) return { error: 'days 必须是数字。' };
  days = Math.round(days);
  if (days < MIN_DAYS || days > MAX_DAYS) {
    return { error: `days 需在 ${MIN_DAYS} 到 ${MAX_DAYS} 之间。` };
  }
  let seed = body.seed == null || body.seed === '' ? 42 : Number(body.seed);
  if (!Number.isFinite(seed)) return { error: 'seed 必须是整数。' };
  seed = Math.abs(Math.trunc(seed)) % 2147483647;
  const intervention = body.intervention == null ? 'none' : String(body.intervention);
  if (!INTERVENTIONS[intervention]) return { error: `未知干预：${intervention}` };
  const useLLM = Boolean(body.llm);
  return { value: { signal, scenario, days, seed, intervention, llm: useLLM } };
}

function isPublicPath(relativePath) {
  const normalized = relativePath.split(path.sep).join('/');
  if (!normalized || normalized.includes('\0')) return false;
  if (normalized.startsWith('/') || normalized.split('/').some((part) => part === '..' || part.startsWith('.'))) {
    return false;
  }
  const first = normalized.split('/')[0];
  if (PUBLIC_FILES.has(normalized)) return true;
  return PUBLIC_DIRS.includes(first) && normalized.toLowerCase().endsWith('.js');
}

function isPublicAsset(relativePath) {
  const normalized = relativePath.split(path.sep).join('/');
  if (!normalized || normalized.includes('\0') || normalized.startsWith('/')) return false;
  if (normalized.split('/').some((part) => part === '..' || part.startsWith('.'))) return false;
  if (!normalized.startsWith('assets/')) return false;
  return /\.(png|jpe?g|webp|svg|ico|woff2?)$/i.test(normalized);
}

async function serveStatic(req, res, root, pathname) {
  let decoded;
  try {
    decoded = decodeURIComponent(pathname);
  } catch {
    sendError(res, 400, 'BAD_PATH', '路径编码不合法。');
    return;
  }
  if (decoded === '/' || decoded === '') decoded = '/index.html';
  const relative = decoded.replace(/^\/+/, '');
  if (!isPublicPath(relative) && !isPublicAsset(relative)) {
    sendError(res, 404, 'NOT_FOUND', '这里没有你要找的文件。');
    return;
  }
  const absolute = path.resolve(root, relative);
  if (absolute !== root && !absolute.startsWith(root + path.sep)) {
    sendError(res, 404, 'NOT_FOUND', '这里没有你要找的文件。');
    return;
  }
  let info;
  try {
    info = await stat(absolute);
  } catch {
    sendError(res, 404, 'NOT_FOUND', '这里没有你要找的文件。');
    return;
  }
  if (!info.isFile()) {
    sendError(res, 404, 'NOT_FOUND', '这里没有你要找的文件。');
    return;
  }
  const ext = path.extname(absolute).toLowerCase();
  const headers = {
    'content-type': MIME[ext] || 'application/octet-stream',
    'content-length': info.size,
    'x-content-type-options': 'nosniff',
    'referrer-policy': 'no-referrer',
    'cache-control': ext === '.js' || ext === '.css' || ext === '.html' ? 'no-cache' : 'public, max-age=3600',
    'content-security-policy': "default-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; script-src 'self'; connect-src 'self'; font-src 'self' data:; base-uri 'none'; form-action 'self'"
  };
  res.writeHead(200, headers);
  if (req.method === 'HEAD') {
    res.end();
    return;
  }
  createReadStream(absolute).pipe(res);
}

/**
 * Build the MurmurBay HTTP server. Kept separate from server.js so tests can
 * listen on an ephemeral port without spawning another process.
 */
export function createMurmurServer({ root = DEFAULT_ROOT, env = process.env, logger = console } = {}) {
  const resolvedRoot = path.resolve(root);
  const llmConfig = getLLMConfig(env);

  const server = http.createServer(async (req, res) => {
    try {
      const requestURL = new URL(req.url || '/', 'http://localhost');
      const pathname = requestURL.pathname;

      if (pathname === '/api/health' && req.method === 'GET') {
        sendJSON(res, 200, {
          ok: true,
          version: VERSION,
          uptimeSeconds: Math.round(process.uptime()),
          llm: publicLLMStatus(llmConfig)
        });
        return;
      }

      if (pathname === '/api/config' && req.method === 'GET') {
        sendJSON(res, 200, {
          ok: true,
          version: VERSION,
          llm: publicLLMStatus(llmConfig),
          limits: { maxSignalLength: MAX_SIGNAL_LENGTH, minDays: MIN_DAYS, maxDays: MAX_DAYS },
          scenarios: scenarioSummaries(),
          interventions: INTERVENTION_LIST
        });
        return;
      }

      if (pathname === '/api/simulate') {
        if (req.method !== 'POST') {
          res.setHeader('allow', 'POST');
          sendError(res, 405, 'METHOD_NOT_ALLOWED', '请使用 POST。');
          return;
        }
        let body;
        try {
          body = await readJSONBody(req);
        } catch (error) {
          if (error.code === 'BODY_TOO_LARGE') sendError(res, 413, error.code, error.message);
          else sendError(res, 400, error.code || 'BAD_REQUEST', error.message || '请求不合法');
          return;
        }
        const checked = validateSimulateRequest(body);
        if (checked.error) {
          sendError(res, 400, 'INVALID_INPUT', checked.error);
          return;
        }
        const input = checked.value;
        const run = simulate(input);
        run.llm = {
          requested: input.llm,
          used: false,
          status: 'offline',
          model: null,
          enriched: 0,
          note: '本地引擎发言；未请求 LLM 配音。'
        };
        if (input.llm) {
          if (llmConfig.configured) {
            await enrichRun(run, llmConfig, { allowFallback: true });
          } else {
            run.llm = {
              requested: true,
              used: false,
              status: 'not_configured',
              model: null,
              enriched: 0,
              note: '服务端未配置 LLM，已使用本地引擎发言。'
            };
          }
        }
        sendJSON(res, 200, { ok: true, run });
        return;
      }

      if (pathname.startsWith('/api/')) {
        sendError(res, 404, 'API_NOT_FOUND', '没有这个接口。');
        return;
      }

      if (req.method !== 'GET' && req.method !== 'HEAD') {
        sendError(res, 405, 'METHOD_NOT_ALLOWED', '静态资源只支持 GET。');
        return;
      }
      await serveStatic(req, res, resolvedRoot, pathname);
    } catch (error) {
      if (logger && typeof logger.error === 'function') {
        logger.error('[murmurbay] request failed:', error?.message || error);
      }
      if (!res.headersSent) sendError(res, 500, 'INTERNAL_ERROR', '服务器开小差了，请稍后再试。');
      else res.end();
    }
  });

  server.murmur = { llmConfig, root: resolvedRoot };
  return server;
}
