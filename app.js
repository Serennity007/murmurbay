import {
  INTERVENTION_LIST,
  INTERVENTIONS,
  MAX_SIGNAL_LENGTH,
  scanSeeds,
  simulate
} from './src/engine.js';
import { SCENARIOS, resolveScenario, scenarioSummaries } from './src/scenarios.js';
import { beliefColor, escapeHtml as esc, renderReportHTML } from './src/report.js';

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const PAD = (value) => String(value).padStart(2, '0');
const reduceMotion = Boolean(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

const state = {
  config: null,
  serverAvailable: false,
  llmAvailable: false,
  llmModel: null,
  run: null,
  baselineRun: null,
  comparison: null,
  scan: null,
  scanKey: null,
  displayDay: 1,
  playing: false,
  playTimer: null,
  speakerFilter: null,
  speakerAllDays: false,
  toneFilter: 'all',
  busy: false,
  maxSignalLength: MAX_SIGNAL_LENGTH,
  maxDays: 10,
  minDays: 3
};

const EVENT_MARKS = {
  intervention: '◆',
  leak: '!',
  demo: '▶',
  probe: '?',
  rule: '§',
  endorse: '✓',
  flip: '↯',
  rupture: '×',
  trend: '↑'
};
const TONE_LABELS = { support: '相信', challenge: '质疑', mixed: '围观' };

/* ───────────── small helpers ───────────── */
function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}
function initial(name) {
  const cleaned = String(name || '').replace(/^[阿老小]/, '');
  return (cleaned || String(name || '?'))[0] || '?';
}
function compact(value) {
  const number = Number(value) || 0;
  if (number >= 10000) return `${(number / 10000).toFixed(1)}w`;
  if (number >= 1000) return `${(number / 1000).toFixed(1)}k`;
  return String(number);
}
function signed(value, digits = 1) {
  const threshold = digits === 0 ? 0.5 : 0.5 * 10 ** -digits;
  if (Math.abs(value) < threshold) return digits === 0 ? '0' : `±${(0).toFixed(digits)}`;
  return `${value > 0 ? '+' : '−'}${Math.abs(value).toFixed(digits)}`;
}
function signedPoints(value) {
  return signed(value * 100, 1);
}
function polarNote(value) {
  if (value < 0.3) return '共识尚在';
  if (value < 0.48) return '温和分歧';
  if (value < 0.62) return '明显分化';
  if (value < 0.76) return '高度撕裂';
  return '几乎断层';
}
function formatNumber(value) {
  const number = Number(value);
  return Number.isFinite(number) ? String(number) : '';
}
function scenarioLabel(id) {
  return SCENARIOS[id]?.label || id;
}

let toastTimer = null;
function toast(message, tone = 'info') {
  const el = $('#toast');
  if (!el) return;
  el.textContent = message;
  el.dataset.tone = tone;
  el.classList.add('is-visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('is-visible'), 3800);
}

function scrollToElement(el, offset = 78) {
  if (!el) return;
  const top = el.getBoundingClientRect().top + window.scrollY - offset;
  window.scrollTo({ top: Math.max(0, top), behavior: reduceMotion ? 'auto' : 'smooth' });
}

async function copyText(text) {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // ignore and fall through to the legacy path
  }
  try {
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0';
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand('copy');
    area.remove();
    return ok;
  } catch {
    return false;
  }
}

function downloadFile(filename, content, mime) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.style.display = 'none';
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1200);
}

/* ───────────── config, controls, URL ───────────── */
async function loadServerConfig() {
  // GitHub Pages and file:// are pure static deployments: skip the API probe
  // so the console stays clean and the local engine handles everything.
  if (window.location.protocol === 'file:' || /(^|\.)github\.io$/i.test(window.location.hostname)) return null;
  try {
    const response = await fetch('/api/config', { headers: { accept: 'application/json' } });
    const type = response.headers.get('content-type') || '';
    if (!response.ok || !type.includes('application/json')) return null;
    const data = await response.json();
    return data && data.ok ? data : null;
  } catch {
    return null;
  }
}

function applyConfig(config) {
  state.config = config;
  state.serverAvailable = Boolean(config && config.ok);
  state.llmAvailable = Boolean(config?.llm?.available);
  state.llmModel = config?.llm?.model || null;
  state.maxSignalLength = Number(config?.limits?.maxSignalLength) || MAX_SIGNAL_LENGTH;
  state.minDays = Number(config?.limits?.minDays) || 3;
  state.maxDays = Number(config?.limits?.maxDays) || 10;

  const scenarioSelect = $('#scenario-select');
  const scenarios = config?.scenarios?.length ? config.scenarios : scenarioSummaries();
  scenarioSelect.innerHTML = [
    '<option value="auto">自动识别</option>',
    ...scenarios.map((item) => `<option value="${esc(item.id)}">${esc(item.label)}</option>`),
    '<option value="generic">自定义漂流瓶</option>'
  ].join('');

  const interventionSelect = $('#intervention-select');
  interventionSelect.innerHTML = INTERVENTION_LIST.map((item) => (
    `<option value="${esc(item.id)}">${esc(item.id === 'none' ? '不扔石头' : item.label)}</option>`
  )).join('');

  const input = $('#signal-input');
  input.maxLength = state.maxSignalLength;
  const daysRange = $('#days-range');
  daysRange.min = String(state.minDays);
  daysRange.max = String(state.maxDays);

  $('#llm-field').hidden = !state.llmAvailable;
  if (state.llmAvailable) {
    $('#llm-note').textContent = state.llmModel ? `· ${state.llmModel}` : '';
    $('#engine-note-text').textContent = '本地引擎就绪 · 可切换 AI 配音（只改台词，不改结果）';
  } else {
    $('#engine-note-text').textContent = '本地引擎就绪 · 同种子可复现 · 无需 API Key';
  }
}

function updateCharCount() {
  const input = $('#signal-input');
  $('#char-count').textContent = `${input.value.length} / ${state.maxSignalLength}`;
}

function autoGrow() {
  const input = $('#signal-input');
  input.style.height = 'auto';
  const max = window.innerWidth <= 720 ? 240 : 190;
  input.style.height = `${Math.min(Math.max(input.scrollHeight + 2, 94), max)}px`;
}

function detectForInput() {
  const signal = $('#signal-input').value.trim();
  const requested = $('#scenario-select').value || 'auto';
  return resolveScenario(signal, requested);
}

function updateDetectedHint() {
  const hint = $('#detected-hint');
  const requested = $('#scenario-select').value;
  const scenario = detectForInput();
  if (requested === 'auto') {
    hint.textContent = `自动识别：${scenario.label}`;
    hint.classList.add('is-auto');
  } else {
    hint.textContent = `当前场景：${scenario.label}`;
    hint.classList.remove('is-auto');
  }
  updateExampleActive();
}

function updateExampleActive() {
  const requested = $('#scenario-select').value;
  const detected = requested === 'auto' ? detectForInput().id : requested;
  for (const chip of $$('.example-chip')) {
    chip.classList.toggle('is-active', chip.dataset.example === detected);
  }
}

function updateDaysOutput() {
  $('#days-value').textContent = `${$('#days-range').value} 天`;
}

function updateFilterTabs() {
  for (const button of $$('#filter-tabs button')) {
    const active = button.dataset.tone === state.toneFilter;
    button.classList.toggle('is-active', active);
    button.setAttribute('aria-pressed', active ? 'true' : 'false');
  }
}

function syncControlsFromRun(run) {
  const input = $('#signal-input');
  input.value = run.signal;
  $('#scenario-select').value = run.scenario.id;
  $('#days-range').value = String(run.days.length);
  updateDaysOutput();
  $('#seed-input').value = String(run.seed);
  $('#intervention-select').value = run.intervention.id;
  const llmToggle = $('#llm-toggle');
  if (llmToggle) llmToggle.checked = Boolean(run.llm?.requested && state.llmAvailable);
  updateCharCount();
  autoGrow();
  updateDetectedHint();
}

function writeURL(run) {
  try {
    const params = new URLSearchParams();
    params.set('signal', run.signal);
    params.set('scenario', run.scenario.id);
    params.set('days', String(run.days.length));
    params.set('seed', String(run.seed));
    if (run.intervention.id !== 'none') params.set('intervention', run.intervention.id);
    if (run.llm?.requested) params.set('llm', '1');
    window.history.replaceState(null, '', `${window.location.pathname}?${params.toString()}`);
  } catch {
    // file:// and embedded previews may restrict history; the run still works.
  }
}

/* ───────────── execution ───────────── */
function setBusy(busy, text) {
  state.busy = busy;
  const button = $('#run-btn');
  button.disabled = busy;
  button.classList.toggle('is-busy', busy);
  $('#run-btn-text').textContent = busy ? (text || '正在放生这句话…') : '放生这句话';
  for (const chip of $$('.example-chip')) chip.disabled = busy;
  if (state.run) renderStones();
}

async function executeRun(params, { animate = true, compareBaseline = null, updateUrl = true, initial = false } = {}) {
  if (state.busy) return false;
  setBusy(true, compareBaseline ? '正在重算另一条潮汐…' : (params.llm ? '正在让 AI 给居民配音…' : '正在放生这句话…'));

  let run = null;
  try {
    if (params.llm && state.llmAvailable && state.serverAvailable) {
      const response = await fetch('/api/simulate', {
        method: 'POST',
        headers: { 'content-type': 'application/json', accept: 'application/json' },
        body: JSON.stringify({
          signal: params.signal,
          scenario: params.scenario,
          days: params.days,
          seed: params.seed,
          intervention: params.intervention,
          llm: true
        })
      });
      let data = null;
      try { data = await response.json(); } catch { data = null; }
      if (!response.ok || !data || !data.ok) {
        throw new Error(data?.error?.message || `HTTP ${response.status}`);
      }
      run = data.run;
      if (run.llm?.status === 'fallback') toast(run.llm.note, 'warn');
    } else {
      run = simulate({
        signal: params.signal,
        scenario: params.scenario,
        days: params.days,
        seed: params.seed,
        intervention: params.intervention
      });
      if (params.llm) {
        run.llm = {
          requested: true,
          used: false,
          status: 'not_configured',
          model: null,
          enriched: 0,
          note: 'LLM 配音未接通，已使用本地引擎发言。'
        };
      }
    }
  } catch (error) {
    if (params.llm) {
      run = simulate({
        signal: params.signal,
        scenario: params.scenario,
        days: params.days,
        seed: params.seed,
        intervention: params.intervention
      });
      run.llm = {
        requested: true,
        used: false,
        status: 'fallback',
        model: state.llmModel,
        enriched: 0,
        note: `AI 配音没接通（${error.message}），已回退本地引擎。`
      };
      toast(`AI 配音没接通，已回退本地引擎：${error.message}`, 'warn');
    } else {
      setBusy(false);
      toast(`推演没跑起来：${error.message}`, 'error');
      return false;
    }
  }

  stopPlayback();
  if (compareBaseline) {
    state.comparison = compareBaseline;
    state.run = run;
  } else {
    state.baselineRun = run;
    state.comparison = null;
    state.run = run;
    state.speakerFilter = null;
    state.speakerAllDays = false;
    state.toneFilter = 'all';
    updateFilterTabs();
  }

  const total = run.days.length;
  state.displayDay = animate && !reduceMotion ? 1 : total;
  state.playing = false;
  syncControlsFromRun(run);
  if (updateUrl) writeURL(run);
  setBusy(false);
  renderAll();
  if (animate && !reduceMotion && total > 1) startPlayback();
  if (!initial) {
    const message = compareBaseline
      ? `另一条时间线已生成：${run.verdict.title} · ${run.verdict.en}`
      : `潮水已就位：${run.verdict.title} · ${run.verdict.en}`;
    toast(message, 'info');
  }
  return true;
}

async function runFromConsole({ scroll = true } = {}) {
  if (state.busy) return;
  const input = $('#signal-input');
  let signal = input.value.replace(/\s+/g, ' ').trim();
  const scenario = $('#scenario-select').value || 'auto';
  if (!signal) {
    const fallback = resolveScenario('', scenario);
    signal = fallback.defaultSignal;
    input.value = signal;
    updateCharCount();
    autoGrow();
    updateDetectedHint();
  }
  const seedRaw = $('#seed-input').value.trim();
  let seed = Number(seedRaw);
  if (seedRaw === '' || !Number.isFinite(seed)) {
    toast('随机种子需要一个整数。', 'warn');
    $('#seed-input').focus();
    return;
  }
  seed = Math.abs(Math.trunc(seed)) % 2147483647;
  $('#seed-input').value = String(seed);
  const days = clamp(Math.round(Number($('#days-range').value) || 7), state.minDays, state.maxDays);
  const intervention = $('#intervention-select').value || 'none';
  const llmToggle = $('#llm-toggle');
  const llm = Boolean(llmToggle && llmToggle.checked && state.llmAvailable && state.serverAvailable);
  const ok = await executeRun({ signal, scenario, days, seed, intervention, llm }, { animate: true, updateUrl: true });
  if (ok && scroll) setTimeout(() => scrollToElement($('#dashboard'), 78), 80);
}

async function runExample(scenarioId) {
  if (state.busy) return;
  const scenario = SCENARIOS[scenarioId];
  if (!scenario) return;
  const input = $('#signal-input');
  input.value = scenario.defaultSignal;
  $('#scenario-select').value = scenarioId;
  updateCharCount();
  autoGrow();
  updateDetectedHint();
  const seed = Number($('#seed-input').value);
  const ok = await executeRun({
    signal: scenario.defaultSignal,
    scenario: scenarioId,
    days: clamp(Math.round(Number($('#days-range').value) || 7), state.minDays, state.maxDays),
    seed: Number.isFinite(seed) ? seed : 42,
    intervention: $('#intervention-select').value || 'none',
    llm: Boolean($('#llm-toggle')?.checked && state.llmAvailable && state.serverAvailable)
  }, { animate: true, updateUrl: true });
  if (ok) setTimeout(() => scrollToElement($('#dashboard'), 78), 80);
}

/* ───────────── playback and day switching ───────────── */
function updatePlayButton() {
  const button = $('#day-play');
  const icon = $('#play-icon');
  if (!button || !icon || !state.run) return;
  const atEnd = state.displayDay >= state.run.days.length;
  button.classList.toggle('is-playing', state.playing);
  icon.textContent = state.playing ? 'Ⅱ' : (atEnd ? '↺' : '▶');
  const label = state.playing ? '暂停推演' : (atEnd ? '从头重播' : '播放推演');
  button.setAttribute('aria-label', label);
  button.title = label;
}

function stopPlayback() {
  if (state.playTimer) clearInterval(state.playTimer);
  state.playTimer = null;
  state.playing = false;
  updatePlayButton();
}

function startPlayback() {
  if (!state.run || reduceMotion) return;
  if (state.displayDay >= state.run.days.length) {
    state.displayDay = 1;
    updateDayUI();
  }
  state.playing = true;
  if (state.playTimer) clearInterval(state.playTimer);
  state.playTimer = setInterval(() => {
    if (!state.playing || !state.run) return;
    if (state.displayDay >= state.run.days.length) {
      stopPlayback();
      return;
    }
    state.displayDay += 1;
    updateDayUI();
    if (state.displayDay >= state.run.days.length) stopPlayback();
  }, 1250);
  updatePlayButton();
}

function togglePlayback() {
  if (!state.run) return;
  if (state.playing) stopPlayback();
  else startPlayback();
}

function setDisplayDay(day, { user = true } = {}) {
  if (!state.run) return;
  if (user) stopPlayback();
  const next = clamp(Math.round(day), 1, state.run.days.length);
  if (next === state.displayDay) return;
  state.displayDay = next;
  updateDayUI();
}

function selectAgent(agentId, { force = false } = {}) {
  if (!state.run) return;
  stopPlayback();
  if (state.speakerFilter === agentId && !force) {
    state.speakerFilter = null;
    state.speakerAllDays = false;
  } else {
    state.speakerFilter = agentId;
    state.speakerAllDays = false;
    state.toneFilter = 'all';
    updateFilterTabs();
  }
  renderNetwork();
  renderFeed();
}

function jumpToTurn(day, agentId) {
  if (!state.run) return;
  stopPlayback();
  state.speakerFilter = agentId;
  state.speakerAllDays = false;
  state.toneFilter = 'all';
  updateFilterTabs();
  state.displayDay = clamp(day, 1, state.run.days.length);
  updateDayUI();
  scrollToElement($('#deck-grid'), 82);
}

async function jumpToSeed(seed) {
  if (!state.run || state.busy) return;
  const current = state.run;
  if (seed === current.seed) {
    toast('你已经在这条时间线里。点其他格子换一个宇宙。', 'info');
    return;
  }
  const ok = await executeRun({
    signal: current.signal,
    scenario: current.scenario.id,
    days: current.days.length,
    seed,
    intervention: current.intervention.id,
    llm: false
  }, { animate: true, updateUrl: true });
  if (ok) setTimeout(() => scrollToElement($('#dashboard'), 78), 80);
}

/* ───────────── network ───────────── */
function beliefOnDay(agent, day) {
  const found = agent.history.find((item) => item.day === day);
  return found ? found.belief : agent.initialBelief;
}

function showNodeTip(agentId, clientX, clientY) {
  if (!state.run) return;
  const agent = state.run.agents.find((item) => item.id === agentId);
  const tip = $('#node-tip');
  const stage = $('#network-stage');
  if (!agent || !tip || !stage) return;
  const day = state.displayDay;
  const belief = beliefOnDay(agent, day);
  const previous = day > 1 ? beliefOnDay(agent, day - 1) : agent.initialBelief;
  const postsToday = state.run.posts.filter((post) => post.day === day && post.agentId === agentId);
  const latest = postsToday[0];
  tip.innerHTML = [
    `<div class="tip-head"><strong>${esc(agent.name)}</strong><span>@${esc(agent.handle)}</span></div>`,
    `<div class="tip-role">${esc(agent.role)} · ${esc(agent.archetypeLabel)}</div>`,
    `<div class="tip-stats"><span>DAY ${PAD(day)} 信度 <b>${belief.toFixed(2)}</b></span><span>较昨日 <b>${signedPoints(belief - previous)}</b></span><span>今日 <b>${postsToday.length}</b> 条</span></div>`,
    latest
      ? `<p class="tip-post">${esc(latest.text)}</p>`
      : '<p class="tip-post is-empty">今天没有开口。</p>'
  ].join('');
  tip.classList.add('is-visible');
  tip.setAttribute('aria-hidden', 'false');
  const rect = stage.getBoundingClientRect();
  const tw = tip.offsetWidth || 234;
  const th = tip.offsetHeight || 136;
  let left = clientX - rect.left + 16;
  let top = clientY - rect.top + 16;
  if (left + tw > rect.width - 6) left = clientX - rect.left - tw - 14;
  if (top + th > rect.height - 4) top = clientY - rect.top - th - 12;
  tip.style.left = `${Math.max(4, left)}px`;
  tip.style.top = `${Math.max(4, top)}px`;
}

function hideNodeTip() {
  const tip = $('#node-tip');
  if (!tip) return;
  tip.classList.remove('is-visible');
  tip.setAttribute('aria-hidden', 'true');
}

function renderNetwork() {
  const run = state.run;
  if (!run) return;
  hideNodeTip();
  const W = 720;
  const H = 474;
  const day = state.displayDay;
  const pos = new Map(run.layout.map((node) => [node.id, node]));
  const point = (id) => {
    const node = pos.get(id) || { x: 0.5, y: 0.5 };
    return { x: 58 + node.x * 604, y: 56 + node.y * 356 };
  };
  const dayPosts = run.posts.filter((post) => post.day === day);
  const postsByAgent = new Map();
  for (const post of dayPosts) {
    if (!postsByAgent.has(post.agentId)) postsByAgent.set(post.agentId, []);
    postsByAgent.get(post.agentId).push(post);
  }
  const selected = state.speakerFilter;

  const edges = run.edges.map((edge) => {
    const a = point(edge.source);
    const b = point(edge.target);
    const activeEdge = Boolean(selected && (edge.source === selected || edge.target === selected));
    const bendX = (a.x + b.x) / 2 + (a.y - b.y) * 0.085;
    const bendY = (a.y + b.y) / 2 - (a.x - b.x) * 0.085;
    const opacity = selected
      ? (activeEdge ? 0.5 + edge.weight * 0.32 : 0.04)
      : 0.08 + edge.weight * 0.26;
    const width = (0.7 + edge.weight * 1.2) * (activeEdge ? 1.3 : 1);
    return `<path class="bay-edge" d="M ${a.x.toFixed(1)} ${a.y.toFixed(1)} Q ${bendX.toFixed(1)} ${bendY.toFixed(1)} ${b.x.toFixed(1)} ${b.y.toFixed(1)}" fill="none" stroke="${activeEdge ? '#ffb268' : '#d6ebe5'}" stroke-opacity="${opacity.toFixed(3)}" stroke-width="${width.toFixed(2)}" stroke-linecap="round"/>`;
  }).join('');

  const nodes = run.agents.map((agent) => {
    const p = point(agent.id);
    const posts = postsByAgent.get(agent.id) || [];
    const isActive = posts.length > 0;
    const isSelected = selected === agent.id;
    const belief = beliefOnDay(agent, day);
    const color = beliefColor(belief);
    const r = 15 + agent.traits.influence * 8 + (isActive ? 1.5 : 0);
    const dim = Boolean(selected && !isSelected);
    const groupClass = ['bay-node', isActive ? 'is-active' : '', isSelected ? 'is-selected' : ''].filter(Boolean).join(' ');
    const parts = [];
    if (isActive) {
      parts.push(`<circle class="bay-node-pulse" cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="${(r + 8).toFixed(1)}" fill="none" stroke="${color}" stroke-width="1.5" opacity="0.55"/>`);
    }
    parts.push(`<circle class="bay-node-halo" cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="${(r + 8).toFixed(1)}" fill="${isSelected ? '#ffb268' : color}" opacity="${dim ? 0.03 : 0.12}"/>`);
    parts.push(`<circle class="bay-node-ring" cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="${r.toFixed(1)}" stroke="${color}" opacity="${dim ? 0.3 : 1}"/>`);
    parts.push(`<text class="bay-node-initial" x="${p.x.toFixed(1)}" y="${(p.y + 4.6).toFixed(1)}" text-anchor="middle" fill="${color}" opacity="${dim ? 0.3 : 1}">${esc(initial(agent.name))}</text>`);
    parts.push(`<text class="bay-node-label" x="${p.x.toFixed(1)}" y="${(p.y + r + 17).toFixed(1)}" text-anchor="middle" opacity="${dim ? 0.4 : 1}">${esc(agent.name)}</text>`);
    const aria = `${agent.name}，${agent.role}，第 ${day} 天信度 ${belief.toFixed(2)}，${isActive ? `今天发了 ${posts.length} 条` : '今天没有开口'}`;
    return `<g class="${groupClass}" data-agent-id="${esc(agent.id)}" tabindex="0" role="button" aria-label="${esc(aria)}" aria-pressed="${isSelected ? 'true' : 'false'}">${parts.join('')}</g>`;
  }).join('');

  const svg = $('#network-svg');
  svg.setAttribute('aria-label', `第 ${day} 天：十二位居民的信任网络与当日信度`);
  svg.innerHTML = `
    <defs>
      <radialGradient id="bayWaterGlow" cx="50%" cy="48%" r="58%">
        <stop offset="0%" stop-color="#1d5d66" stop-opacity="0.5"/>
        <stop offset="68%" stop-color="#0a2530" stop-opacity="0.1"/>
        <stop offset="100%" stop-color="#071922" stop-opacity="0"/>
      </radialGradient>
    </defs>
    <ellipse cx="${W / 2}" cy="${H / 2}" rx="334" ry="202" fill="url(#bayWaterGlow)"/>
    <circle class="bay-contour" cx="${W / 2}" cy="${H / 2}" r="144"/>
    <circle class="bay-contour" cx="${W / 2}" cy="${H / 2}" r="206"/>
    <circle class="bay-contour" cx="${W / 2}" cy="${H / 2}" r="264"/>
    <line class="bay-gridline" x1="34" y1="${H / 2}" x2="${W - 34}" y2="${H / 2}"/>
    <line class="bay-gridline" x1="${W / 2}" y1="26" x2="${W / 2}" y2="${H - 22}"/>
    <path d="M 24 ${H - 94} Q 180 ${H - 116} 360 ${H - 94} T 696 ${H - 94}" fill="none" stroke="#70e2d3" stroke-opacity="0.08" stroke-width="1.2"/>
    <path d="M 24 ${H - 64} Q 196 ${H - 80} 372 ${H - 62} T 696 ${H - 64}" fill="none" stroke="#ffb268" stroke-opacity="0.06" stroke-width="1.2"/>
    <text class="bay-svg-label" x="26" y="26">TRUST MAP / DAY ${PAD(day)}</text>
    <text class="bay-svg-label" x="${W - 26}" y="${H - 12}" text-anchor="end">12 RESIDENTS · 0 MODERATORS</text>
    ${edges}
    ${nodes}`;
}

/* ───────────── feed ───────────── */
function feedPostCard(post, showDayTag = false) {
  const run = state.run;
  const toneLabel = TONE_LABELS[post.tone] || '围观';
  const frameColor = run.scenario.frames[post.frame]?.color || '#e8cf7a';
  const shiftClass = post.meanShift > 0.0005 ? 'up' : post.meanShift < -0.0005 ? 'down' : 'flat';
  return `<article class="post-card tone-${esc(post.tone)}${post.highlight ? ' is-key' : ''}">
    <div class="post-top">
      <button type="button" class="post-who" data-agent-link="${esc(post.agentId)}" aria-label="只看 ${esc(post.name)} 的发言，${esc(post.role || post.archetypeLabel)}">
        <span class="post-avatar" style="--avatar:${esc(post.color)}">${esc(initial(post.name))}</span>
        <span class="post-names">
          <span class="post-name">${esc(post.name)}</span>
          <span class="post-handle">@${esc(post.handle)} · ${esc(post.archetypeLabel)}</span>
        </span>
      </button>
      <span class="post-time">${showDayTag ? `D${post.day} · ` : ''}${esc(post.time)}</span>
    </div>
    <p class="post-text">${esc(post.text)}</p>
    <div class="post-meta">
      <span class="post-chip action">${esc(post.actionLabel)} · ${esc(toneLabel)}</span>
      <span class="post-chip frame"><i style="background:${esc(frameColor)}"></i>${esc(post.frameLabel)}</span>
      ${post.llm ? '<span class="post-chip llm">AI 配音</span>' : ''}
      ${post.highlight ? '<span class="post-chip key">关键转折</span>' : ''}
      <span class="post-metrics">
        <span>♡ ${compact(post.likes)}</span>
        <span>↻ ${compact(post.reposts)}</span>
        <span>回响 ${post.reach.toFixed(2)}</span>
        <span class="${shiftClass}">信度 ${signedPoints(post.meanShift)}</span>
      </span>
    </div>
  </article>`;
}

function feedEventCard(event) {
  return `<div class="feed-event tone-${esc(event.tone || 'neutral')}">
    <span class="event-mark" aria-hidden="true">${esc(EVENT_MARKS[event.type] || '•')}</span>
    <div><strong>${esc(event.title)}</strong><p>${esc(event.text)}</p></div>
  </div>`;
}

function renderFeed() {
  const run = state.run;
  if (!run) return;
  const day = state.displayDay;
  const dayObj = run.days[day - 1];
  const list = $('#feed-list');
  const speaker = state.speakerFilter ? run.agents.find((agent) => agent.id === state.speakerFilter) : null;

  let posts = run.posts.slice();
  if (speaker) {
    posts = posts.filter((post) => post.agentId === speaker.id);
    if (!state.speakerAllDays) posts = posts.filter((post) => post.day === day);
  } else {
    posts = posts.filter((post) => post.day === day);
  }
  const eligibleCount = posts.length;
  if (state.toneFilter !== 'all') posts = posts.filter((post) => post.tone === state.toneFilter);

  const scope = $('#feed-scope');
  if (speaker) {
    scope.innerHTML = [
      `<button type="button" class="scope-chip" data-action="clear-speaker" title="清除居民筛选">只看 @${esc(speaker.handle)} <i>×</i></button>`,
      state.speakerAllDays
        ? `<button type="button" class="scope-chip is-all" data-action="speaker-current-day">回到 DAY ${PAD(day)}</button>`
        : '<button type="button" class="scope-chip is-all" data-action="speaker-all-days">看 TA 的全部发言</button>'
    ].join('');
  } else {
    scope.innerHTML = '<span class="feed-hint">点水域里的居民，或电报里的头像，只看 TA 说了什么。</span>';
  }
  $('#feed-count').textContent = state.toneFilter === 'all'
    ? `${posts.length} 条${state.speakerAllDays ? ' · 全部日期' : '发言'}`
    : `${posts.length} / ${eligibleCount} 条`;
  $('#feed-day-label').textContent = state.speakerAllDays ? 'ALL DAYS' : `DAY ${PAD(day)}`;

  const showEvents = !speaker && state.toneFilter === 'all';
  const events = showEvents ? dayObj.events : [];
  if (!posts.length && !events.length) {
    let title = '今天湾里很安静';
    let text = '没有人开口。往前或往后拨一天看看。';
    const actions = [];
    if (speaker) {
      title = state.speakerAllDays ? `@${speaker.handle} 在这些筛选下没有发言` : `@${speaker.handle} 今天没有开口`;
      text = state.speakerAllDays
        ? '换一个立场筛选，或者回到某一天看看。'
        : `第 ${PAD(day)} 天，${speaker.name} 选择了沉默。你可以把时间拨到别的日期，或者看看 TA 这次的全部发言。`;
      if (!state.speakerAllDays) actions.push('<button type="button" class="text-btn" data-action="speaker-all-days">看 TA 的全部发言</button>');
      if (state.toneFilter !== 'all') actions.push('<button type="button" class="text-btn" data-action="clear-tone">清除立场筛选</button>');
    } else if (state.toneFilter !== 'all') {
      title = '这个立场下今天没有发言';
      text = '换一个筛选，或者看看全部电报。';
      actions.push('<button type="button" class="text-btn" data-action="clear-tone">看全部</button>');
    }
    list.innerHTML = `<div class="feed-empty"><span class="feed-empty-mark" aria-hidden="true">≈</span><strong>${esc(title)}</strong><p>${esc(text)}</p>${actions.join('')}</div>`;
    list.scrollTop = 0;
    return;
  }

  const showDayTag = state.speakerAllDays;
  const body = [
    ...events.map(feedEventCard),
    ...posts.map((post) => feedPostCard(post, showDayTag))
  ].join('');
  list.innerHTML = body;
  list.scrollTop = 0;
}

/* ───────────── day rail, tide chart, frames, turns ───────────── */
function renderDayRail() {
  const run = state.run;
  if (!run) return;
  const rail = $('#day-rail');
  rail.innerHTML = run.days.map((day) => {
    const active = day.day === state.displayDay;
    const past = day.day < state.displayDay;
    const height = Math.max(8, Math.round(day.heat * 100));
    return `<button type="button" class="rail-day${active ? ' is-active' : ''}${past ? ' is-past' : ''}" data-day="${day.day}" aria-label="第 ${day.day} 天：${esc(day.headline)}，潮位 ${day.metrics.storm}" aria-pressed="${active ? 'true' : 'false'}" title="DAY ${PAD(day.day)} · ${esc(day.headline)} · 潮位 ${day.metrics.storm}">
      <span class="rail-fill" style="height:${height}%"></span>
      <span class="rail-label">${PAD(day.day)}</span>
    </button>`;
  }).join('');
}

function renderTideChart() {
  const run = state.run;
  if (!run) return;
  const W = 700;
  const H = 268;
  const L = 40;
  const R = 18;
  const T = 22;
  const B = 34;
  const plotW = W - L - R;
  const plotH = H - T - B;
  const days = run.days;
  const n = days.length;
  const xFor = (index) => L + (n === 1 ? plotW / 2 : (index / (n - 1)) * plotW);
  const yFor = (value) => T + (1 - clamp(value, 0, 1)) * plotH;
  const heatPoints = days.map((day, index) => [xFor(index), yFor(day.heat)]);
  const meanPoints = days.map((day, index) => [xFor(index), yFor(day.metrics.mean)]);
  const path = (points) => points.map(([x, y], index) => `${index ? 'L' : 'M'} ${x.toFixed(1)} ${y.toFixed(1)}`).join(' ');
  const heatLine = path(heatPoints);
  const meanLine = path(meanPoints);
  const area = `${heatLine} L ${xFor(n - 1).toFixed(1)} ${(T + plotH).toFixed(1)} L ${xFor(0).toFixed(1)} ${(T + plotH).toFixed(1)} Z`;
  const grid = [0, 0.25, 0.5, 0.75, 1].map((value) => {
    const y = yFor(value);
    return `<line class="tide-gridline" x1="${L}" y1="${y.toFixed(1)}" x2="${W - R}" y2="${y.toFixed(1)}"/><text class="tide-axis-text" x="${L - 10}" y="${(y + 3.5).toFixed(1)}" text-anchor="end">${Math.round(value * 100)}</text>`;
  }).join('');
  const currentIndex = state.displayDay - 1;
  const currentX = xFor(currentIndex);
  const currentDay = days[currentIndex];
  const labels = days.map((day, index) => {
    const active = day.day === state.displayDay;
    return `<text class="tide-axis-text" x="${xFor(index).toFixed(1)}" y="${H - 11}" text-anchor="middle" style="fill:${active ? '#f5eddd' : '#8eaaa9'};font-weight:${active ? 700 : 400}">D${day.day}</text>`;
  }).join('');
  const heatDots = heatPoints.map(([x, y], index) => {
    const active = index === currentIndex;
    return `<circle class="tide-dot-heat${active ? ' tide-current-dot' : ''}" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${active ? 5 : 3.4}"/>`;
  }).join('');
  const meanDots = meanPoints.map(([x, y], index) => {
    const active = index === currentIndex;
    return `<circle class="tide-dot-mean${active ? ' tide-current-dot' : ''}" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${active ? 5 : 3.4}"/>`;
  }).join('');

  const step = n > 1 ? plotW / (n - 1) : plotW;
  const hits = days.map((day, index) => {
    const x0 = index === 0 ? L : xFor(index) - step / 2;
    const x1 = index === n - 1 ? L + plotW : xFor(index) + step / 2;
    return `<rect class="tide-hit" x="${x0.toFixed(1)}" y="${T}" width="${Math.max(4, x1 - x0).toFixed(1)}" height="${plotH}" data-day="${day.day}"><title>DAY ${PAD(day.day)} · ${esc(day.headline)}｜潮位 ${day.metrics.storm} · 平均信度 ${day.metrics.mean.toFixed(3)}</title></rect>`;
  }).join('');

  const container = $('#tide-chart');
  container.innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="每日潮位与平均信度曲线，当前第 ${state.displayDay} 天">
    <defs>
      <linearGradient id="tideArea" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#ff8b68" stop-opacity="0.25"/>
        <stop offset="100%" stop-color="#ff8b68" stop-opacity="0"/>
      </linearGradient>
    </defs>
    <rect x="${(currentX - step / 2).toFixed(1)}" y="${T}" width="${Math.max(6, step).toFixed(1)}" height="${plotH}" fill="rgba(255,178,104,0.045)"/>
    ${grid}
    <path d="${area}" fill="url(#tideArea)"/>
    <line class="tide-current-line" x1="${currentX.toFixed(1)}" y1="${T}" x2="${currentX.toFixed(1)}" y2="${T + plotH}"/>
    <path class="tide-line-heat" d="${heatLine}"/>
    <path class="tide-line-mean" d="${meanLine}"/>
    ${heatDots}${meanDots}${labels}
    <text class="tide-current-tag" x="${clamp(currentX, L + 14, W - R - 14).toFixed(1)}" y="${T - 8}" text-anchor="middle">D${PAD(currentDay.day)} · 潮位 ${currentDay.metrics.storm}</text>
    ${hits}
  </svg>`;
  $('#tide-now-heat').textContent = currentDay.metrics.storm;
  $('#tide-now-mean').textContent = currentDay.metrics.mean.toFixed(2);
}

function renderFrames() {
  const run = state.run;
  if (!run) return;
  const frames = run.narratives.filter((frame) => frame.count > 0);
  const maxReach = Math.max(...frames.map((frame) => frame.reach), 1);
  $('#frame-bars').innerHTML = frames.map((frame) => {
    const width = Math.max(4, Math.round((frame.reach / maxReach) * 100));
    return `<div class="frame-row" title="${esc(frame.label)}：${esc(frame.desc)}">
      <div class="frame-name">
        <strong><i style="background:${esc(frame.color)}"></i>${esc(frame.label)}</strong>
        <small>${esc(frame.desc)}</small>
      </div>
      <div class="frame-track"><span style="width:${width}%;background:${esc(frame.color)}"></span></div>
      <div class="frame-num"><b>${frame.count}</b> 帖<span>${frame.reach.toFixed(1)} 回响</span></div>
    </div>`;
  }).join('');
}

function renderTurns() {
  const run = state.run;
  if (!run) return;
  $('#turns-grid').innerHTML = run.turningPoints.map((point, index) => {
    const toneClass = point.action === 'amplify' || point.action === 'defend' || point.action === 'demo' || point.action === 'endorse'
      ? 'support'
      : (point.action === 'mock' || point.action === 'advice' ? 'mixed' : 'challenge');
    const frameColor = run.scenario.frames[point.frame]?.color || '#e8cf7a';
    const shiftClass = point.meanShift > 0.0005 ? 'up' : point.meanShift < -0.0005 ? 'down' : '';
    return `<article class="turn-card" tabindex="0" role="button" data-day="${point.day}" data-agent-id="${esc(point.agentId)}" aria-label="第 ${point.day} 天，${esc(point.name)}，${esc(point.actionLabel)}，点击回到当天电报">
      <span class="turn-rank" aria-hidden="true">${PAD(index + 1)}</span>
      <div class="turn-top">
        <span class="turn-day">DAY ${PAD(point.day)} · ${esc(point.time)}</span>
        <span class="turn-tag ${toneClass}">${esc(point.actionLabel)}</span>
        <span class="turn-shift ${shiftClass}">信度 ${signedPoints(point.meanShift)}</span>
      </div>
      <p class="turn-text">${esc(point.text)}</p>
      <div class="turn-foot">
        <b>${esc(point.name)}</b><span>@${esc(point.handle)}</span>
        <span class="turn-frame"><i style="background:${esc(frameColor)}"></i>${esc(point.frameLabel)}</span>
        <span class="turn-reach">回响 ${point.reach.toFixed(2)}</span>
      </div>
    </article>`;
  }).join('');
}

/* ───────────── counterfactual stones ───────────── */
function renderStones() {
  const run = state.run;
  if (!run) return;
  const current = run.intervention.id;
  $('#baseline-verdict').textContent = state.baselineRun?.verdict?.title || run.verdict.title;
  $('#stone-options').innerHTML = INTERVENTION_LIST.map((item) => {
    const active = item.id === current;
    return `<button type="button" class="stone-btn${active ? ' is-current' : ''}" data-intervention="${esc(item.id)}" data-tone="${esc(item.tone || 'neutral')}" aria-pressed="${active ? 'true' : 'false'}" ${state.busy ? 'disabled' : ''}>
      <span class="stone-mark" aria-hidden="true">${esc(item.mark)}</span>
      <span class="stone-text"><b>${esc(item.id === 'none' ? '顺其自然' : item.label)}</b><small>${esc(item.uiDesc || item.desc)}</small></span>
    </button>`;
  }).join('');
}

function restoreBaseline() {
  if (!state.baselineRun || state.busy) return;
  stopPlayback();
  state.run = state.baselineRun;
  state.comparison = null;
  state.displayDay = state.run.days.length;
  state.speakerFilter = null;
  state.speakerAllDays = false;
  state.toneFilter = 'all';
  updateFilterTabs();
  syncControlsFromRun(state.run);
  writeURL(state.run);
  renderAll();
  toast('已回到原时间线。', 'info');
}

async function handleStone(interventionId) {
  if (state.busy || !state.baselineRun || !INTERVENTIONS[interventionId]) return;
  const base = state.baselineRun;
  if (interventionId === 'none') {
    if (state.run.intervention.id === 'none' && !state.comparison) {
      toast('这条时间线已经是“顺其自然”的结果。', 'info');
      return;
    }
    restoreBaseline();
    return;
  }
  if (state.run.intervention.id === interventionId && !state.comparison) {
    toast('这条时间线已经是这块石头的结果，换一块试试。', 'info');
    return;
  }
  const llm = Boolean($('#llm-toggle')?.checked && state.llmAvailable && state.serverAvailable);
  await executeRun({
    signal: base.signal,
    scenario: base.scenario.id,
    days: base.days.length,
    seed: base.seed,
    intervention: interventionId,
    llm
  }, { animate: false, compareBaseline: base, updateUrl: true });
}

function renderCompare() {
  const container = $('#compare-result');
  if (!container) return;
  const base = state.comparison;
  const current = state.run;
  if (!base || !current) {
    container.innerHTML = '<div class="compare-placeholder"><i aria-hidden="true">↳</i><span>先看上面这条时间线，再点一块石头。这里会出现两条时间线的逐项差值。</span></div>';
    return;
  }
  const oldLast = base.days[base.days.length - 1].metrics;
  const newLast = current.days[current.days.length - 1].metrics;
  const verdictChanged = base.verdict.id !== current.verdict.id;
  const subParts = [];
  if (verdictChanged) subParts.push(`判词从「${base.verdict.title}」变成「${current.verdict.title}」`);
  else subParts.push(`判词仍是「${base.verdict.title}」`);
  subParts.push(`最终潮位 ${signed(newLast.storm - oldLast.storm, 0)}`);
  subParts.push(`相信者 ${signed(newLast.support - oldLast.support, 0)}`);
  subParts.push(`不信者 ${signed(newLast.oppose - oldLast.oppose, 0)}`);
  subParts.push(`平均信度 ${signed(newLast.mean - oldLast.mean, 3)}`);

  const rows = [
    { label: '判词', old: base.verdict.title, next: current.verdict.title, verdict: true },
    { label: '最终潮位', old: oldLast.storm, next: newLast.storm, delta: newLast.storm - oldLast.storm, digits: 0 },
    { label: '相信者', old: oldLast.support, next: newLast.support, delta: newLast.support - oldLast.support, digits: 0, unit: ' 人' },
    { label: '观望者', old: oldLast.undecided, next: newLast.undecided, delta: newLast.undecided - oldLast.undecided, digits: 0, unit: ' 人' },
    { label: '不信者', old: oldLast.oppose, next: newLast.oppose, delta: newLast.oppose - oldLast.oppose, digits: 0, unit: ' 人' },
    { label: '平均信度', old: oldLast.mean.toFixed(3), next: newLast.mean.toFixed(3), delta: newLast.mean - oldLast.mean, digits: 3 },
    { label: '裂痕指数', old: oldLast.polarization.toFixed(2), next: newLast.polarization.toFixed(2), delta: newLast.polarization - oldLast.polarization, digits: 2 }
  ];

  const tableRows = rows.map((row) => {
    if (row.verdict) {
      return `<tr><td>判词</td><td class="old-verdict">${esc(row.old)}</td><td class="new-verdict">${esc(row.next)}</td><td>${verdictChanged ? '已改写' : '未改变'}</td></tr>`;
    }
    const threshold = row.digits === 0 ? 0.5 : 0.5 * 10 ** -row.digits;
    const className = Math.abs(row.delta) < threshold ? 'delta-flat' : (row.delta > 0 ? 'delta-up' : 'delta-down');
    const deltaText = signed(row.delta, row.digits);
    const unit = row.unit || '';
    return `<tr><td>${esc(row.label)}</td><td>${esc(row.old)}${unit}</td><td>${esc(row.next)}${unit}</td><td class="${className}">${deltaText}${unit}</td></tr>`;
  }).join('');

  const llmLabel = current.llm?.used ? `AI 配音：${current.llm.model}` : '本地引擎';
  container.innerHTML = `<div class="compare-head">
      <div>
        <h4 class="compare-title">如果第 2 天选择「${esc(current.intervention.label)}」</h4>
        <p class="compare-sub">相对原时间线：${esc(subParts.join('；'))}。 <span style="opacity:.65">${esc(llmLabel)}</span></p>
      </div>
      <button type="button" class="restore-btn" data-action="restore-baseline">← 回到原时间线</button>
    </div>
    <div class="compare-table-wrap">
      <table class="compare-table">
        <thead><tr><th>指标</th><th>原时间线</th><th>这块石头</th><th>变化</th></tr></thead>
        <tbody>${tableRows}</tbody>
      </table>
    </div>`;
}

function renderScan() {
  const run = state.run;
  if (!run) return;
  const key = [run.signal, run.scenario.id, run.days.length, run.seed, run.intervention.id].join('|');
  if (!state.scan || state.scanKey !== key) {
    const scan = scanSeeds({
      signal: run.signal,
      scenario: run.scenario.id,
      days: run.days.length,
      seed: run.seed,
      intervention: run.intervention.id
    }, { count: 24 });
    state.scan = scan;
    state.scanKey = key;
  }
  const scan = state.scan;
  const summary = $('#parallel-summary');
  const stack = $('#parallel-stack');
  const grid = $('#universe-grid');
  const note = $('#parallel-note');
  if (!summary || !stack || !grid || !note) return;

  summary.innerHTML = scan.verdicts.map((verdict) => (
    `<span class="verdict-pill" data-verdict="${esc(verdict.id)}"><i></i>${esc(verdict.title)} <b>${verdict.count}</b><small>${Math.round(verdict.share * 100)}%</small></span>`
  )).join('');
  stack.innerHTML = scan.verdicts.map((verdict) => (
    `<span class="parallel-segment" data-verdict="${esc(verdict.id)}" style="width:${(verdict.share * 100).toFixed(2)}%" title="${esc(verdict.title)} · ${verdict.count} 条时间线"></span>`
  )).join('');
  grid.innerHTML = scan.rows.map((row) => {
    const current = row.seed === run.seed;
    const aria = `种子 ${row.seed}：${row.verdict.title}，${row.metrics.support} 人相信，${row.metrics.oppose} 人不信，潮位 ${row.metrics.storm}${current ? '，当前时间线' : '，点击跳进这条时间线'}`;
    return `<button type="button" class="universe-tile${current ? ' is-current' : ''}" data-verdict="${esc(row.verdict.id)}" data-seed="${row.seed}" aria-pressed="${current ? 'true' : 'false'}" aria-label="${esc(aria)}" title="种子 ${row.seed} · ${esc(row.verdict.title)} · ${row.metrics.support} 信 / ${row.metrics.oppose} 疑 · 潮位 ${row.metrics.storm}">
      <span class="universe-top"><span class="universe-seed">SEED ${String(row.seed).padStart(2, '0')}</span></span>
      <span class="universe-verdict">${esc(row.verdict.title)}</span>
      <span class="universe-metrics"><span><b>${row.metrics.support}</b> 信</span><span><b>${row.metrics.oppose}</b> 疑</span><span class="universe-storm">潮 ${row.metrics.storm}</span></span>
    </button>`;
  }).join('');
  note.textContent = `以当前种子 #${run.seed} 为中心，扫描 #${scan.startSeed}–#${scan.endSeed} 共 ${scan.count} 个种子。保持输入、场景、天数和第 2 天石头不变，只换种子；平均潮位 ${scan.averages.storm}，平均信度 ${scan.averages.mean.toFixed(3)}，平均 ${scan.averages.support} 人相信 / ${scan.averages.oppose} 人不信。${run.llm?.used ? ' 平行宇宙只跑本地引擎，不消耗 LLM 额度。' : ''}`;
}

/* ───────────── main render ───────────── */
function renderVerdict() {
  const run = state.run;
  if (!run) return;
  const verdict = run.verdict;
  const total = run.days.length;
  document.title = `${verdict.title} · ${run.scenario.storyTitle}｜MurmurBay 呢喃湾`;
  $('#verdict-eyebrow').textContent = `VERDICT · ${verdict.en} · DAY ${PAD(total)} / ${PAD(total)}`;
  $('#verdict-title').textContent = verdict.title;
  $('#verdict-kicker').textContent = verdict.kicker;
  $('#verdict-quote').textContent = `“${verdict.quote}”`;
  $('#verdict-summary').textContent = verdict.summary;
  $('#current-signal').textContent = run.signal;
  $('#current-signal').title = run.signal;
  $('#run-id').textContent = `#${run.id}`;

  const meta = [
    `<span class="meta-chip is-accent">${esc(run.scenario.label)}</span>`,
    `<span class="meta-chip">种子 ${run.seed}</span>`,
    `<span class="meta-chip">${run.intervention.id === 'none' ? '顺其自然' : `第 2 天 · ${esc(run.intervention.label)}`}</span>`,
    run.llm?.used
      ? `<span class="meta-chip is-llm">AI 配音 · ${esc(run.llm.model || 'LLM')}</span>`
      : '<span class="meta-chip">本地引擎</span>'
  ];
  $('#signal-meta').innerHTML = meta.join('');

  $('#hero-seed').textContent = `SEED ${run.seed}`;
  $('#hero-storm').textContent = String(verdict.stats.storm);
  $('#hero-verdict').textContent = verdict.title;
  $('#hero-verdict-en').textContent = verdict.en;
  $('#hero-summary-line').textContent = `${verdict.stats.support} 信 · ${verdict.stats.oppose} 疑 · ${total} 天 · ${run.posts.length} 条发言`;
  const ring = $('#hero-ring-fill');
  if (ring) {
    const circumference = 2 * Math.PI * 94;
    ring.style.strokeDasharray = `${((verdict.stats.storm / 100) * circumference).toFixed(1)} ${circumference.toFixed(1)}`;
  }
  $('#engine-note-text').textContent = run.llm?.used
    ? `AI 配音已接通（${run.llm.model || 'LLM'}）· 仅改台词，不改结果`
    : (run.llm?.requested
      ? 'LLM 配音未接通 · 已回退本地引擎'
      : (state.llmAvailable ? '本地引擎就绪 · 可切换 AI 配音（只改台词，不改结果）' : '本地引擎就绪 · 同种子可复现 · 无需 API Key'));
  updateExampleActive();
}

function renderAll() {
  if (!state.run) return;
  renderVerdict();
  updateDayUI();
  renderFrames();
  renderTurns();
  renderStones();
  renderCompare();
  renderScan();
}

function updateDayUI() {
  const run = state.run;
  if (!run) return;
  const total = run.days.length;
  const day = clamp(state.displayDay, 1, total);
  state.displayDay = day;
  const dayObj = run.days[day - 1];
  const m = dayObj.metrics;

  $('#stat-day').textContent = PAD(day);
  $('#stat-storm').textContent = String(m.storm);
  $('#stat-support').textContent = String(m.support);
  $('#stat-undecided').textContent = String(m.undecided);
  $('#stat-oppose').textContent = String(m.oppose);
  $('#stat-mean').textContent = m.mean.toFixed(3);
  const meanDelta = (m.mean - run.days[0].metrics.mean) * 100;
  $('#stat-mean-delta').textContent = day === 1 ? '首日基准' : `较首日 ${signed(meanDelta, 1)}`;
  $('#stat-polar').textContent = m.polarization.toFixed(2);
  $('#stat-polar-note').textContent = polarNote(m.polarization);

  $('#day-pill').textContent = `DAY ${PAD(day)} / ${PAD(total)}`;
  $('#day-headline').textContent = dayObj.headline;
  $('#day-headline').title = dayObj.headline;
  $('#day-position').textContent = `${m.support} 信 · ${m.undecided} 望 · ${m.oppose} 疑`;
  $('#day-prev').disabled = day === 1;
  $('#day-next').disabled = day === total;

  renderNetwork();
  renderFeed();
  renderTideChart();
  renderDayRail();
  updatePlayButton();
}

/* ───────────── reports ───────────── */
async function copyReport(button) {
  if (!state.run) return;
  const ok = await copyText(state.run.report.markdown);
  if (ok) {
    toast('田野报告已复制到剪贴板。', 'info');
    const label = button.textContent;
    button.textContent = '已复制 ✓';
    setTimeout(() => { button.textContent = label; }, 1800);
  } else {
    toast('剪贴板不可用，请改用“下载 Markdown”。', 'warn');
  }
}

function downloadMarkdown() {
  if (!state.run) return;
  const run = state.run;
  const filename = `murmurbay-${run.scenario.id}-seed${run.seed}${run.intervention.id === 'none' ? '' : `-${run.intervention.id}`}.md`;
  downloadFile(filename, run.report.markdown, 'text/markdown;charset=utf-8');
  toast(`已开始下载 ${filename}`, 'info');
}

function downloadHTML() {
  if (!state.run) return;
  const run = state.run;
  const filename = `murmurbay-${run.scenario.id}-seed${run.seed}${run.intervention.id === 'none' ? '' : `-${run.intervention.id}`}.html`;
  downloadFile(filename, renderReportHTML(run), 'text/html;charset=utf-8');
  toast(`已开始下载单文件报告 ${filename}`, 'info');
}

/* ───────────── events & boot ───────────── */
function bindEvents() {
  const input = $('#signal-input');
  input.addEventListener('input', () => {
    updateCharCount();
    autoGrow();
    updateDetectedHint();
  });
  input.addEventListener('keydown', (event) => {
    if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
      event.preventDefault();
      runFromConsole({ scroll: true });
    }
  });

  $('#scenario-select').addEventListener('change', (event) => {
    const value = event.target.value;
    const curatedDefaults = Object.values(SCENARIOS).map((scenario) => scenario.defaultSignal);
    const current = input.value.trim();
    if (value !== 'auto' && SCENARIOS[value] && (!current || curatedDefaults.includes(current))) {
      input.value = SCENARIOS[value].defaultSignal;
      updateCharCount();
      autoGrow();
    }
    updateDetectedHint();
  });

  $('#days-range').addEventListener('input', updateDaysOutput);
  $('#dice-btn').addEventListener('click', () => {
    const seed = 1 + Math.floor(Math.random() * 999999);
    $('#seed-input').value = String(seed);
    toast(`换了一个种子：${seed}`, 'info');
  });
  $('#run-btn').addEventListener('click', () => runFromConsole({ scroll: true }));
  for (const chip of $$('.example-chip')) {
    chip.addEventListener('click', () => runExample(chip.dataset.example));
  }

  // day controls
  $('#day-prev').addEventListener('click', () => setDisplayDay(state.displayDay - 1));
  $('#day-next').addEventListener('click', () => setDisplayDay(state.displayDay + 1));
  $('#day-play').addEventListener('click', togglePlayback);
  $('#day-rail').addEventListener('click', (event) => {
    const button = event.target.closest('[data-day]');
    if (button) setDisplayDay(Number(button.dataset.day));
  });
  $('#tide-chart').addEventListener('click', (event) => {
    const target = event.target.closest('[data-day]');
    if (target) setDisplayDay(Number(target.dataset.day));
  });

  // filter tabs
  $('#filter-tabs').addEventListener('click', (event) => {
    const button = event.target.closest('button[data-tone]');
    if (!button) return;
    state.toneFilter = button.dataset.tone;
    updateFilterTabs();
    renderFeed();
  });

  // feed interactions
  $('.feed-panel').addEventListener('click', (event) => {
    const actionTarget = event.target.closest('[data-action]');
    if (actionTarget) {
      const action = actionTarget.dataset.action;
      if (action === 'clear-speaker') {
        state.speakerFilter = null;
        state.speakerAllDays = false;
        renderNetwork();
        renderFeed();
      } else if (action === 'speaker-all-days') {
        state.speakerAllDays = true;
        renderFeed();
      } else if (action === 'speaker-current-day') {
        state.speakerAllDays = false;
        renderFeed();
      } else if (action === 'clear-tone') {
        state.toneFilter = 'all';
        updateFilterTabs();
        renderFeed();
      }
      return;
    }
    const agentLink = event.target.closest('[data-agent-link]');
    if (agentLink) selectAgent(agentLink.dataset.agentLink);
  });

  // network interactions
  const network = $('#network-svg');
  network.addEventListener('pointermove', (event) => {
    if (event.pointerType === 'touch') return;
    const node = event.target.closest ? event.target.closest('.bay-node') : null;
    if (node) showNodeTip(node.dataset.agentId, event.clientX, event.clientY);
    else hideNodeTip();
  });
  network.addEventListener('pointerleave', hideNodeTip);
  network.addEventListener('click', (event) => {
    const node = event.target.closest ? event.target.closest('.bay-node') : null;
    if (node) selectAgent(node.dataset.agentId);
  });
  network.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    const node = event.target.closest ? event.target.closest('.bay-node') : null;
    if (!node) return;
    event.preventDefault();
    selectAgent(node.dataset.agentId);
  });

  // turning cards
  const turns = $('#turns-grid');
  turns.addEventListener('click', (event) => {
    const card = event.target.closest('.turn-card');
    if (card) jumpToTurn(Number(card.dataset.day), card.dataset.agentId);
  });
  turns.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    const card = event.target.closest('.turn-card');
    if (!card) return;
    event.preventDefault();
    jumpToTurn(Number(card.dataset.day), card.dataset.agentId);
  });

  // stones
  $('#stone-options').addEventListener('click', (event) => {
    const button = event.target.closest('[data-intervention]');
    if (button) handleStone(button.dataset.intervention);
  });
  $('#compare-result').addEventListener('click', (event) => {
    if (event.target.closest('[data-action="restore-baseline"]')) restoreBaseline();
  });
  $('#universe-grid').addEventListener('click', (event) => {
    const tile = event.target.closest('[data-seed]');
    if (tile) jumpToSeed(Number(tile.dataset.seed));
  });

  // reports
  $('#btn-copy-md').addEventListener('click', (event) => copyReport(event.currentTarget));
  $('#btn-download-md').addEventListener('click', downloadMarkdown);
  $('#btn-download-html').addEventListener('click', downloadHTML);

  // keyboard shortcuts outside inputs
  document.addEventListener('keydown', (event) => {
    const target = event.target;
    const tag = target && target.tagName ? target.tagName.toLowerCase() : '';
    if (tag === 'input' || tag === 'textarea' || tag === 'select' || (target && target.isContentEditable)) return;
    if (event.key === 'Escape') hideNodeTip();
    if (!state.run || event.metaKey || event.ctrlKey || event.altKey) return;
    if (event.key === 'ArrowLeft') {
      event.preventDefault();
      setDisplayDay(state.displayDay - 1);
    } else if (event.key === 'ArrowRight') {
      event.preventDefault();
      setDisplayDay(state.displayDay + 1);
    } else if (event.key === ' ' && (target === document.body || target === document.documentElement)) {
      event.preventDefault();
      togglePlayback();
    }
  });
}

function fillBootControls(boot) {
  const input = $('#signal-input');
  input.value = boot.signal;
  $('#scenario-select').value = boot.scenario;
  $('#days-range').value = String(boot.days);
  updateDaysOutput();
  $('#seed-input').value = String(boot.seed);
  $('#intervention-select').value = boot.intervention;
  updateCharCount();
  autoGrow();
  updateDetectedHint();
}

async function boot() {
  const config = await loadServerConfig();
  applyConfig(config);
  bindEvents();

  const query = new URLSearchParams(window.location.search);
  const hasQuery = ['signal', 'scenario', 'days', 'seed', 'intervention', 'llm'].some((key) => query.has(key));
  let scenario = query.get('scenario') || 'auto';
  if (!SCENARIOS[scenario] && scenario !== 'auto') scenario = 'auto';
  let signal = query.has('signal') ? query.get('signal') : '';
  if (!signal) {
    const base = resolveScenario('', scenario);
    signal = base.defaultSignal;
  }
  signal = signal.replace(/\s+/g, ' ').trim().slice(0, state.maxSignalLength);
  const daysRaw = query.get('days');
  let days = daysRaw == null || daysRaw === '' ? NaN : Number(daysRaw);
  if (!Number.isFinite(days)) days = 7;
  days = clamp(Math.round(days), state.minDays, state.maxDays);
  const seedRaw = query.get('seed');
  let seed = seedRaw == null || seedRaw === '' ? NaN : Number(seedRaw);
  if (!Number.isFinite(seed)) seed = 42;
  seed = Math.abs(Math.trunc(seed)) % 2147483647;
  const intervention = INTERVENTIONS[query.get('intervention')] ? query.get('intervention') : 'none';
  const requestedLLM = query.get('llm') === '1';
  const canLLM = requestedLLM && state.llmAvailable && state.serverAvailable;
  const bootParams = { signal, scenario, days, seed, intervention, llm: canLLM };
  fillBootControls(bootParams);

  const ok = await executeRun(bootParams, {
    animate: false,
    updateUrl: hasQuery,
    initial: true
  });
  if (!ok) {
    // Last-resort local run so the dashboard is never left half-empty.
    const fallback = simulate({ signal: SCENARIOS['memory-shot'].defaultSignal, scenario: 'memory-shot', days: 7, seed: 42 });
    state.baselineRun = fallback;
    state.run = fallback;
    state.displayDay = fallback.days.length;
    syncControlsFromRun(fallback);
    renderAll();
  }
  if (requestedLLM && !state.llmAvailable) {
    setTimeout(() => toast('LLM 配音在当前部署未接通，本次由本地引擎发言。', 'warn'), 500);
  }
}

boot().catch((error) => {
  console.error('[MurmurBay] boot failed:', error);
  toast(`页面启动失败：${error?.message || error}`, 'error');
});
