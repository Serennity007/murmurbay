import {
  ARCHETYPES,
  FRAME_KEYS,
  SCENARIOS,
  TIES,
  buildGenericLex,
  resolveScenario
} from './scenarios.js';
import { ACTION_META, composePost } from './voices.js';
import { clamp, computeLayout, hashString, mulberry32, round } from './layout.js';
import { buildMarkdownReport, buildVerdict, describeDay } from './narratives.js';

export const VERSION = '0.2.0';
export const DEFAULT_DAYS = 7;
export const MIN_DAYS = 3;
export const MAX_DAYS = 10;
export const DEFAULT_SEED = 42;
export const MAX_SIGNAL_LENGTH = 280;
const BELIEF_MIN = 0.04;
const BELIEF_MAX = 0.96;

export const INTERVENTIONS = {
  none: {
    id: 'none',
    label: '不扔石头',
    short: '顺其自然',
    mark: '○',
    tone: 'neutral',
    desc: '只把原话丢进湾里，看它自己长成什么样。',
    uiDesc: '不加干预，作为对照基线。'
  },
  leak: {
    id: 'leak',
    label: '匿名实锤',
    short: '提前放料',
    mark: '!',
    tone: 'warn',
    desc: '第 2 天，一份没出现在公开材料里的原始记录提前流出。',
    uiDesc: '一份原始记录提前流出。'
  },
  regulator_probe: {
    id: 'regulator_probe',
    label: '监管立案',
    short: '监管介入',
    mark: '§',
    tone: 'cool',
    desc: '第 2 天，主管部门宣布启动专项核查，悬念从事实转向程序。',
    uiDesc: '主管部门宣布启动核查。'
  },
  official_backing: {
    id: 'official_backing',
    label: '官方背书',
    short: '权威定调',
    mark: '▲',
    tone: 'good',
    desc: '第 2 天，主管部门按程序给出肯定结论，为事件暂时定调。',
    uiDesc: '官方按程序给出肯定结论。'
  },
  live_demo: {
    id: 'live_demo',
    label: '现场演示',
    short: '当场验货',
    mark: '◎',
    tone: 'good',
    desc: '第 2 天，当事方加开一场不加剪辑的现场演示，把承诺搬上台面。',
    uiDesc: '当事方加开无剪辑演示。'
  },
  throttle: {
    id: 'throttle',
    label: '平台限流',
    short: '降权处理',
    mark: '≈',
    tone: 'cool',
    desc: '第 2 天，平台给话题降权，热搜位换成了别的明星。',
    uiDesc: '话题被限流，热搜被撤下。'
  }
};

export const INTERVENTION_LIST = Object.values(INTERVENTIONS);

function normalizeOptions(input) {
  const raw = typeof input === 'string' ? { signal: input } : (input || {});
  const requestedScenario = raw.scenario == null || raw.scenario === '' ? 'auto' : String(raw.scenario);
  const scenarioKey = requestedScenario === 'auto' || SCENARIOS[requestedScenario] ? requestedScenario : 'auto';
  let signal = typeof raw.signal === 'string' ? raw.signal.replace(/\s+/g, ' ').trim() : '';
  if (!signal) {
    const fallback = resolveScenario('', scenarioKey);
    signal = fallback.defaultSignal;
  }
  if (signal.length > MAX_SIGNAL_LENGTH) signal = signal.slice(0, MAX_SIGNAL_LENGTH);

  const daysNumber = Number(raw.days);
  const days = clamp(Number.isFinite(daysNumber) ? Math.round(daysNumber) : DEFAULT_DAYS, MIN_DAYS, MAX_DAYS);

  const seedNumber = raw.seed == null || raw.seed === '' ? NaN : Number(raw.seed);
  const seed = Number.isFinite(seedNumber) ? Math.abs(Math.trunc(seedNumber)) % 2147483647 : DEFAULT_SEED;

  const intervention = INTERVENTIONS[raw.intervention] ? raw.intervention : 'none';
  return { signal, scenario: scenarioKey, days, seed, intervention };
}

function buildAgents(scenario, rng) {
  return scenario.agents.map((entry) => {
    const archetype = ARCHETYPES[entry.id];
    if (!archetype) throw new Error(`Unknown resident archetype: ${entry.id}`);
    const initial = clamp((entry.belief == null ? 0.5 : entry.belief) + (rng() - 0.5) * 0.035, BELIEF_MIN, BELIEF_MAX);
    return {
      id: entry.id,
      name: entry.name,
      handle: entry.handle,
      role: entry.role,
      bio: entry.bio,
      archetype: entry.id,
      archetypeLabel: archetype.label,
      color: archetype.color,
      traits: {
        influence: entry.influence ?? archetype.influence,
        credulity: entry.credulity ?? archetype.credulity,
        susceptibility: entry.susceptibility ?? archetype.susceptibility,
        stake: entry.stake ?? archetype.stake,
        sourceCred: archetype.sourceCred
      },
      lines: entry.lines || null,
      initialBelief: round(initial, 4),
      belief: round(initial, 4),
      history: [{ day: 0, belief: round(initial, 4) }]
    };
  });
}

function buildTrust() {
  const trust = {};
  for (const id of Object.keys(ARCHETYPES)) trust[id] = {};
  for (const [listener, source, weight] of TIES) {
    trust[listener][source] = weight;
  }
  return trust;
}

function meanBelief(belief) {
  const values = Object.values(belief);
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

function neighborAverage(id, belief, trust) {
  let weighted = 0;
  let total = 0;
  for (const [source, weight] of Object.entries(trust[id] || {})) {
    if (weight <= 0 || belief[source] == null) continue;
    weighted += weight * belief[source];
    total += weight;
  }
  return total > 0 ? weighted / total : belief[id];
}

function computeMetrics(belief, heat) {
  const values = Object.values(belief);
  const count = values.length;
  const mean = values.reduce((sum, value) => sum + value, 0) / count;
  const variance = values.reduce((sum, value) => sum + (value - mean) ** 2, 0) / count;
  const std = Math.sqrt(variance);
  const support = values.filter((value) => value >= 0.6).length;
  const oppose = values.filter((value) => value <= 0.4).length;
  const undecided = count - support - oppose;
  return {
    support,
    undecided,
    oppose,
    mean: round(mean, 3),
    std: round(std, 3),
    polarization: round(Math.min(1, std * 2.25), 3),
    heat: round(heat, 3),
    storm: Math.round(heat * 100)
  };
}

function chooseFrameKey(agent, action, belief, scenario, rng) {
  // Keep frames semantically compatible with the action: a takedown should
  // never be framed as "wait for the regulator", and a demo is never a meme.
  if (action === 'mock') return 'meme';
  if (action === 'rule' || action === 'notice' || action === 'endorse') return 'order';
  if (action === 'demo') return 'hope';
  if (action === 'leak') return 'safety';

  let allowed;
  if (action === 'amplify' || action === 'defend') allowed = ['hope', 'order', 'values'];
  else if (action === 'question') allowed = ['safety', 'cost', 'values', 'order', 'game'];
  else if (action === 'probe' || action === 'debunk') allowed = ['safety', 'cost', 'game', 'values'];
  else if (action === 'attack') allowed = ['cost', 'game', 'safety', 'values'];
  else allowed = ['order', 'safety', 'cost', 'values'];

  const bias = ARCHETYPES[agent.archetype].bias;
  const weights = {};
  for (const key of allowed) weights[key] = Math.max(0.25, bias[key] || 0);

  if (action === 'amplify' || action === 'defend') weights.hope += 3;
  if (action === 'probe' || action === 'debunk') weights.safety += 3;
  if (action === 'attack') {
    weights.cost += 2;
    weights.game += 2;
  }
  if (action === 'question') {
    weights.safety += 2;
    if (belief < 0.56) weights.cost += 1;
    if (belief >= 0.56) weights.order += 1;
  }
  if (action === 'advice') {
    weights.order += 2;
    weights.safety += 2;
  }
  if (belief >= 0.64 && weights.hope != null) weights.hope += 1;
  if (belief <= 0.36 && weights.cost != null) weights.cost += 1;

  let total = 0;
  for (const key of allowed) total += weights[key] || 0;
  let cursor = rng() * total;
  for (const key of allowed) {
    cursor -= weights[key] || 0;
    if (cursor <= 0) return key;
  }
  return allowed[0];
}

function decideAction(agent, context) {
  const forced = context.force[agent.id];
  if (forced) return forced;

  const b = context.belief[agent.id];
  const neighbor = context.neighborAvg[agent.id];
  const heat = context.heat;
  const day = context.day;
  const r = context.rng;
  const leaked = context.leaked;

  switch (agent.archetype) {
    case 'insider': {
      if (b < 0.45) return r() < 0.55 ? 'defend' : 'silence';
      // A demo works best as a rebuttal: wait until the day after a leak, or
      // until the tide is high enough that a spontaneous demo feels earned.
      const readyForDemo = !context.demoed && b > 0.5 && day >= 3
        && (leaked ? day > context.leakDay : (heat > 0.5 || day >= 4));
      if (readyForDemo) return 'demo';
      if ((leaked && day === context.leakDay + 1) || heat > 0.58) {
        return r() < 0.62 ? 'defend' : 'amplify';
      }
      return r() < 0.64 ? 'amplify' : 'defend';
    }
    case 'journalist': {
      if (leaked && !context.probed) return 'probe';
      if (day === 1) return 'question';
      if (context.probed && r() < 0.2) return 'silence';
      if (leaked) return r() < 0.56 ? 'debunk' : 'question';
      if (b < 0.46) return r() < 0.68 ? 'question' : 'debunk';
      return 'question';
    }
    case 'expert': {
      if (day === 1) return 'question';
      if (day >= 3 && r() < 0.18) return 'silence';
      if (leaked && day === context.leakDay + 1) return b < 0.52 ? 'debunk' : 'question';
      if (b > 0.7) return r() < 0.5 ? 'amplify' : 'advice';
      if (b < 0.42 || heat > 0.56) return r() < 0.68 ? 'debunk' : 'question';
      return r() < 0.7 ? 'question' : 'advice';
    }
    case 'hype': {
      if (day === 1) return 'amplify';
      if (leaked) {
        if (b < 0.55 || neighbor < 0.54) {
          if (r() < 0.64) return 'attack';
          return r() < 0.6 ? 'question' : 'mock';
        }
        return b > 0.7 ? 'defend' : 'question';
      }
      if (day > 3 && r() < 0.12) return 'silence';
      if (b > 0.58 || heat > 0.42) return r() < 0.72 ? 'amplify' : 'mock';
      return r() < 0.5 ? 'question' : 'mock';
    }
    case 'fan': {
      if (day > 3 && r() < 0.14) return 'silence';
      if (b > 0.64) return r() < 0.55 ? 'amplify' : 'defend';
      if (b > 0.46) return r() < 0.6 ? 'question' : 'defend';
      return r() < 0.5 ? 'advice' : 'question';
    }
    case 'community': {
      if (day > 2 && r() < 0.2) return 'silence';
      if (b > 0.68) return r() < 0.55 ? 'advice' : 'amplify';
      if (b < 0.48) return r() < 0.7 ? 'advice' : 'question';
      return r() < 0.55 ? 'question' : 'advice';
    }
    case 'regulator': {
      if (context.endorsed || context.ruled) return r() < 0.16 ? 'advice' : 'silence';
      if (context.noticed) {
        if (leaked && context.leakDay < day && heat > 0.46 && b < 0.6) {
          if (r() < 0.6) return 'rule';
        }
        return r() < 0.18 ? 'advice' : 'silence';
      }
      if (leaked && context.leakDay < day && heat > 0.5 && b < 0.6) {
        if (day === context.leakDay + 1) return r() < 0.28 ? 'rule' : 'notice';
        return r() < 0.62 ? 'rule' : (r() < 0.45 ? 'advice' : 'silence');
      }
      if (day >= 2 && (heat > 0.4 || day >= 4 || leaked)) return 'notice';
      return 'silence';
    }
    case 'whistleblower': {
      if (!leaked) {
        if (day === 1) return 'silence';
        // An early official endorsement can make an anonymous source hesitate.
        // This is the main way the "official backing" stone changes the tale.
        if (context.endorsed && r() < 0.55) return r() < 0.3 ? 'advice' : 'silence';
        if (day === 2) return heat > 0.48 ? 'leak' : (r() < 0.35 ? 'advice' : 'silence');
        if (day === 3) return r() < 0.84 ? 'leak' : (r() < 0.5 ? 'advice' : 'question');
        return r() < 0.8 ? 'leak' : 'advice';
      }
      if (day === context.leakDay + 1) return r() < 0.65 ? 'debunk' : 'question';
      return r() < 0.42 ? 'question' : 'silence';
    }
    case 'contrarian': {
      if (day === 1) return r() < 0.75 ? 'attack' : 'question';
      if (day > 2 && r() < 0.26) return 'silence';
      if (b < 0.55 && heat > 0.3) return r() < 0.65 ? 'attack' : 'question';
      if (b >= 0.55) return r() < 0.7 ? 'attack' : 'mock';
      return 'question';
    }
    case 'ethical': {
      if (day > 2 && r() < 0.22) return 'silence';
      if (b > 0.65) return r() < 0.5 ? 'advice' : 'question';
      if (heat > 0.34 || leaked) return r() < 0.55 ? 'question' : 'debunk';
      return r() < 0.55 ? 'advice' : 'question';
    }
    case 'wildcard': {
      if (day > 2 && r() < 0.16) return 'silence';
      if (r() < 0.7) return 'mock';
      if (b < 0.45) return 'attack';
      if (b > 0.66) return 'amplify';
      return 'question';
    }
    case 'worried': {
      if (day > 3 && r() < 0.16) return 'silence';
      if (leaked && day === context.leakDay + 1) return r() < 0.72 ? 'question' : 'debunk';
      if (b > 0.64) return r() < 0.55 ? 'amplify' : 'defend';
      if (b < 0.44) return r() < 0.65 ? 'debunk' : 'question';
      return r() < 0.55 ? 'question' : 'advice';
    }
    default:
      return 'question';
  }
}

function addEvent(events, type, title, text, tone = 'neutral') {
  events.push({
    id: `evt-${events.length + 1}`,
    type,
    title,
    text,
    tone
  });
}

function applyIntervention(interventionId, state, agents, events, trust) {
  if (interventionId === 'none') return;
  const heatBump = (amount) => {
    state.heat = clamp(state.heat + amount, 0, 1);
  };

  if (interventionId === 'leak') {
    state.force.whistleblower = 'leak';
    heatBump(0.035);
    addEvent(
      events,
      'intervention',
      '石头：匿名实锤',
      '第 2 天清晨，几家媒体收到同一封匿名邮件：有一份东西，你们会想看。',
      'warn'
    );
  } else if (interventionId === 'regulator_probe') {
    state.force.regulator = 'rule';
    state.noticed = true;
    state.ruled = true;
    state.belief.regulator = 0.3;
    heatBump(0.075);
    for (const agent of agents) {
      if (agent.id === 'regulator') continue;
      const trustInRegulator = trust[agent.id]?.regulator || 0;
      state.belief[agent.id] = clamp(
        state.belief[agent.id] - 0.058 * (0.34 + trustInRegulator * 0.72),
        BELIEF_MIN,
        BELIEF_MAX
      );
    }
    addEvent(
      events,
      'intervention',
      '石头：监管立案',
      '第 2 天一早，主管部门宣布启动专项核查。原本关于“有没有用”的争论，被按下了暂停键。',
      'cool'
    );
  } else if (interventionId === 'official_backing') {
    state.force.regulator = 'endorse';
    state.noticed = true;
    state.endorsed = true;
    state.belief.regulator = 0.82;
    heatBump(0.05);
    for (const agent of agents) {
      if (agent.id === 'regulator') continue;
      const trustInRegulator = trust[agent.id]?.regulator || 0;
      state.belief[agent.id] = clamp(
        state.belief[agent.id] + 0.062 * (0.28 + trustInRegulator * 0.78),
        BELIEF_MIN,
        BELIEF_MAX
      );
    }
    addEvent(
      events,
      'intervention',
      '石头：官方背书',
      '第 2 天一早，主管部门按程序给出肯定结论，为这件事暂时定了调。',
      'good'
    );
  } else if (interventionId === 'live_demo') {
    state.force.insider = 'demo';
    heatBump(0.05);
    addEvent(
      events,
      'intervention',
      '石头：现场演示',
      '第 2 天一早，当事方宣布加开一场不加剪辑的现场演示，把承诺直接搬上台面。',
      'good'
    );
  } else if (interventionId === 'throttle') {
    state.heat *= 0.65;
    state.reachFactor = 0.72;
    addEvent(
      events,
      'intervention',
      '石头：平台限流',
      '第 2 天一早，平台给相关话题降了权，热搜位被换成了别的明星。',
      'cool'
    );
  }
}

function timeForSlot(index, count, rng) {
  const start = 500;
  const end = 1390;
  const step = count <= 1 ? 0 : (end - start) / (count - 1);
  const minutes = Math.round(start + step * index + (rng() - 0.5) * 14);
  const bounded = clamp(minutes, 480, 1435);
  const hh = String(Math.floor(bounded / 60)).padStart(2, '0');
  const mm = String(bounded % 60).padStart(2, '0');
  return `${hh}:${mm}`;
}

function buildSpreaders(posts, agents) {
  const map = new Map();
  for (const agent of agents) {
    map.set(agent.id, {
      agentId: agent.id,
      name: agent.name,
      handle: agent.handle,
      color: agent.color,
      archetype: agent.archetype,
      archetypeLabel: agent.archetypeLabel,
      posts: 0,
      reachTotal: 0,
      swing: 0,
      peakLikes: 0
    });
  }
  for (const post of posts) {
    const row = map.get(post.agentId);
    if (!row) continue;
    row.posts += 1;
    row.reachTotal += post.reach;
    row.swing += post.meanShift || 0;
    row.peakLikes = Math.max(row.peakLikes, post.likes);
  }
  return [...map.values()]
    .map((row) => ({
      ...row,
      reachTotal: round(row.reachTotal, 2),
      swing: round(row.swing, 4)
    }))
    .sort((a, b) => b.reachTotal - a.reachTotal || a.agentId.localeCompare(b.agentId));
}

function makeVerdictSeed(run) {
  return run;
}

/**
 * Run one deterministic simulation.
 *
 * The same { signal, scenario, days, seed, intervention } always produces the
 * same run. Randomness is local to a mulberry32 stream and never touches
 * Date.now() or Math.random().
 */
export function simulate(input = {}) {
  const options = normalizeOptions(input);
  const scenario = resolveScenario(options.signal, options.scenario);
  const lex = scenario.id === 'generic' ? buildGenericLex(options.signal) : { ...scenario.lex };
  const rng = mulberry32(hashString(
    `${options.seed}|${options.signal}|${scenario.id}|${options.days}|${options.intervention}`
  ));

  const agents = buildAgents(scenario, rng);
  const layout = computeLayout(agents, TIES, options.seed);
  const trust = buildTrust();
  const belief = {};
  for (const agent of agents) belief[agent.id] = agent.initialBelief;

  const state = {
    belief,
    trust,
    heat: 0.18,
    reachFactor: 1,
    leaked: false,
    leakDay: null,
    demoed: false,
    probed: false,
    noticed: false,
    ruled: false,
    endorsed: false,
    hypeFlipped: false,
    trended: false,
    force: {},
    neighborAvg: {}
  };

  const runId = `mb-${hashString(
    `${options.seed}|${options.signal}|${scenario.id}|${options.days}|${options.intervention}|${VERSION}`
  ).toString(16).padStart(8, '0')}`;

  const run = {
    version: VERSION,
    id: runId,
    seed: options.seed,
    daysRequested: options.days,
    signal: options.signal,
    scenario: {
      id: scenario.id,
      label: scenario.label,
      en: scenario.en,
      badge: scenario.badge,
      storyTitle: scenario.storyTitle,
      subtitle: scenario.subtitle,
      defaultSignal: scenario.defaultSignal,
      frames: scenario.frames
    },
    intervention: { ...INTERVENTIONS[options.intervention], day: options.intervention === 'none' ? null : 2 },
    llm: {
      requested: false,
      used: false,
      status: 'offline',
      model: null,
      enriched: 0,
      note: '本地引擎发言；未请求 LLM 配音。'
    },
    agents: [],
    edges: layout.edges,
    layout: layout.nodes,
    posts: [],
    days: [],
    narratives: [],
    turningPoints: [],
    spreaders: [],
    flags: {},
    verdict: null,
    report: { markdown: '' }
  };

  const usedLines = new Set();
  const posts = [];
  const orderedAgents = [...agents].sort(
    (a, b) => b.traits.influence - a.traits.influence || a.id.localeCompare(b.id)
  );
  let previousMetrics = null;

  for (let day = 1; day <= options.days; day += 1) {
    const dayEvents = [];
    const dayPosts = [];
    state.reachFactor = 1;
    state.force = {};

    // 1. The tide comes back in (attention decays, then today's noise arrives).
    if (day === 1) {
      state.heat = clamp(0.17 + (rng() - 0.5) * 0.035, 0, 1);
    } else {
      state.heat = clamp(state.heat * 0.68 + 0.036 + (rng() - 0.5) * 0.028, 0, 1);
      for (const agent of agents) {
        const average = neighborAverage(agent.id, belief, trust);
        const noise = (rng() - 0.5) * 0.034 * (0.4 + agent.traits.susceptibility);
        belief[agent.id] = clamp(
          belief[agent.id] + agent.traits.susceptibility * 0.19 * (average - belief[agent.id]) + noise,
          BELIEF_MIN,
          BELIEF_MAX
        );
      }
    }

    // 2. A counterfactual stone, if this is day 2.
    if (day === 2) applyIntervention(options.intervention, state, agents, dayEvents, trust);

    for (const agent of agents) state.neighborAvg[agent.id] = neighborAverage(agent.id, belief, trust);

    // 3. Residents act in descending order of reach. The order matters: the
    // whistleblower usually speaks late, so most reactions land tomorrow.
    for (const agent of orderedAgents) {
      const action = decideAction(agent, {
        belief,
        neighborAvg: state.neighborAvg,
        heat: state.heat,
        day,
        days: options.days,
        leaked: state.leaked,
        leakDay: state.leakDay,
        demoed: state.demoed,
        probed: state.probed,
        noticed: state.noticed,
        ruled: state.ruled,
        endorsed: state.endorsed,
        force: state.force,
        rng
      });
      if (action === 'silence' || !ACTION_META[action]) continue;

      const meta = ACTION_META[action];
      const frameKey = chooseFrameKey(agent, action, belief[agent.id], scenario, rng);
      const frame = scenario.frames[frameKey];
      const currentBelief = belief[agent.id];

      let direction = meta.direction;
      if (action === 'mock') direction = currentBelief > 0.62 ? 0.12 : currentBelief < 0.42 ? -0.34 : -0.08;
      if (action === 'advice') direction = currentBelief > 0.58 ? 0.16 : currentBelief < 0.46 ? -0.3 : -0.06;

      const baseReach = 0.11 + agent.traits.influence * 0.52 + state.heat * 0.15 + (rng() - 0.5) * 0.1;
      const evidenceBonus = meta.evidence ? 0.06 : 0;
      const reach = clamp((baseReach + evidenceBonus) * state.reachFactor, 0.12, 0.96);

      const composed = composePost({
        agent,
        action,
        frame,
        scenario,
        vars: lex,
        rng,
        usedLines
      });

      const post = {
        id: `p${String(posts.length + 1).padStart(3, '0')}`,
        day,
        time: '',
        agentId: agent.id,
        name: agent.name,
        handle: agent.handle,
        archetype: agent.archetype,
        archetypeLabel: agent.archetypeLabel,
        color: agent.color,
        action,
        actionLabel: meta.label,
        tone: meta.tone,
        frame: frameKey,
        frameLabel: frame.label,
        direction: round(direction, 2),
        power: meta.power,
        reach: round(reach, 3),
        evidence: Boolean(meta.evidence),
        text: composed.text,
        textSource: composed.source,
        likes: Math.round(reach * (900 + state.heat * 2200) + rng() * 260),
        reposts: Math.round(reach * (110 + state.heat * 420) + rng() * 70),
        meanShift: 0,
        swing: 0,
        turning: 0,
        highlight: false,
        llm: false
      };

      const beforeMean = meanBelief(belief);
      let swingSum = 0;
      const evidenceScale = post.evidence
        ? (action === 'leak' ? 1.62
          : (action === 'demo' || action === 'endorse') ? 1.34
            : action === 'rule' ? 0.95 : 1.0)
        : 0.82;

      for (const target of agents) {
        if (target.id === agent.id) continue;
        const relation = trust[target.id]?.[agent.id] || 0;
        const sourceBase = 0.025 + relation * 0.35 + (agent.traits.sourceCred - 0.5) * 0.035;
        const weight = Math.max(0.012, sourceBase);
        const conviction = (agent.initialBelief - 0.5) * 2;
        let resistance = 1;
        if (direction < 0 && conviction > 0) {
          resistance *= 1 - 0.32 * conviction * (0.5 + 0.5 * agent.traits.stake);
        } else if (direction > 0 && conviction < 0) {
          resistance *= 1 - 0.22 * (-conviction) * (0.5 + 0.5 * agent.traits.stake);
        }
        let delta = target.traits.susceptibility
          * direction
          * meta.power
          * reach
          * weight
          * evidenceScale
          * resistance
          * (0.88 + rng() * 0.24);

        if (action === 'leak') {
          const loyalty = 1 - 0.42 * (trust[target.id]?.insider || 0);
          delta += -0.074 * (0.55 + 0.45 * target.traits.susceptibility) * loyalty;
        }
        if (action === 'demo' || action === 'endorse') {
          delta += direction > 0 ? 0.022 * (0.5 + relation) : 0;
        }
        if (action === 'rule') {
          delta += -0.014 * (0.4 + relation);
        }

        belief[target.id] = clamp(belief[target.id] + delta, BELIEF_MIN, BELIEF_MAX);
        swingSum += delta;
      }
      const afterMean = meanBelief(belief);
      post.meanShift = round(afterMean - beforeMean, 4);
      post.swing = round(swingSum, 3);
      post.turning = round(Math.abs(post.meanShift) * 420 + post.reach * post.power * 18 + (post.evidence ? 7 : 0), 2);

      // 4. Consequences that are bigger than a single post.
      if (action === 'leak' && !state.leaked) {
        state.leaked = true;
        state.leakDay = day;
        for (const listener of Object.keys(trust)) {
          if (listener === 'insider') continue;
          trust[listener].insider = (trust[listener].insider || 0) * 0.45;
          trust[listener].whistleblower = clamp((trust[listener].whistleblower || 0) + 0.12, 0, 1);
        }
        if (state.endorsed) {
          for (const listener of Object.keys(trust)) {
            if (listener === 'regulator') continue;
            trust[listener].regulator = (trust[listener].regulator || 0) * 0.68;
          }
          addEvent(
            dayEvents,
            'rupture',
            '背书裂缝',
            `官方定调刚落地，@${agent.handle} 的内部材料就出现在时间线上。权威与证据撞了个正着。`,
            'warn'
          );
        }
        addEvent(
          dayEvents,
          'leak',
          '深夜放料',
          `@${agent.handle} 公开了一份没出现在路演里的原始记录。话题的重心从“值不值得信”变成了“谁在说谎”。`,
          'warn'
        );
      } else if (action === 'demo' && !state.demoed) {
        state.demoed = true;
        addEvent(
          dayEvents,
          'demo',
          '现场演示',
          `@${agent.handle} 把承诺直接搬上了台面，支持者重新找到了音量。`,
          'good'
        );
      } else if (action === 'probe' && !state.probed) {
        state.probed = true;
        addEvent(
          dayEvents,
          'probe',
          '记者跟进',
          `@${agent.handle} 把拿到的材料逐页核对后公开，讨论短暂从情绪转向证据。`,
          'cool'
        );
      } else if (action === 'rule' && !state.ruled) {
        state.ruled = true;
        state.noticed = true;
        addEvent(
          dayEvents,
          'rule',
          '监管立案',
          `@${agent.handle} 宣布启动核查。故事的悬念，从“会不会成”变成了“程序怎么走”。`,
          'cool'
        );
      } else if (action === 'endorse' && !state.endorsed) {
        state.endorsed = true;
        state.noticed = true;
        addEvent(
          dayEvents,
          'endorse',
          '官方定调',
          `@${agent.handle} 按程序给出肯定结论，怀疑者暂时失去了抓手。`,
          'good'
        );
      } else if (action === 'notice') {
        state.noticed = true;
      }

      if (
        agent.archetype === 'hype'
        && !state.hypeFlipped
        && ['attack', 'debunk'].includes(action)
        && posts.some((previous) => previous.agentId === agent.id && previous.tone === 'support')
      ) {
        state.hypeFlipped = true;
        addEvent(
          dayEvents,
          'flip',
          '大V反水',
          `@${agent.handle} 删掉了最早那批推荐，开始追着数据发问。评论区比热搜还热闹。`,
          'warn'
        );
      }

      // 5. The post lands in the bay.
      state.heat = clamp(
        state.heat + reach * meta.power * 0.052 * (post.evidence ? 1.08 : 1),
        0,
        1
      );
      for (const other of agents) state.neighborAvg[other.id] = neighborAverage(other.id, belief, trust);

      posts.push(post);
      dayPosts.push(post);
    }

    // 6. Give the day's posts believable timestamps and close the books.
    for (let i = 0; i < dayPosts.length; i += 1) {
      dayPosts[i].time = timeForSlot(i, dayPosts.length, rng);
    }

    if (state.heat >= 0.82 && !state.trended) {
      state.trended = true;
      addEvent(
        dayEvents,
        'trend',
        '全湾热搜',
        '话题冲上湾内热榜第一。原本不关心的人，也开始在饭桌上转述这件事。',
        'warn'
      );
    }

    const metrics = computeMetrics(belief, state.heat);
    const dayContext = {
      day,
      days: options.days,
      scenario,
      posts: dayPosts,
      events: dayEvents,
      metrics,
      previousMetrics,
      flags: {
        leaked: state.leaked && state.leakDay === day,
        demoed: dayPosts.some((post) => post.action === 'demo'),
        ruled: dayPosts.some((post) => post.action === 'rule'),
        endorsed: dayPosts.some((post) => post.action === 'endorse'),
        probed: dayPosts.some((post) => post.action === 'probe')
      }
    };
    const description = describeDay(dayContext);

    for (const agent of agents) {
      agent.belief = round(belief[agent.id], 4);
      agent.history.push({ day, belief: agent.belief });
    }

    run.days.push({
      day,
      label: `DAY ${String(day).padStart(2, '0')}`,
      headline: description.headline,
      summary: description.summary,
      heat: metrics.heat,
      metrics,
      posts: dayPosts.map((post) => post.id),
      events: dayEvents
    });
    previousMetrics = metrics;
  }

  // 7. Final residents and final numbers.
  for (const agent of agents) {
    agent.belief = round(belief[agent.id], 4);
  }
  run.agents = agents;
  run.posts = posts;

  run.narratives = FRAME_KEYS.map((key) => {
    const frame = scenario.frames[key];
    const framePosts = posts.filter((post) => post.frame === key);
    const reach = framePosts.reduce((sum, post) => sum + post.reach, 0);
    return {
      key,
      label: frame.label,
      short: frame.short,
      desc: frame.desc,
      color: frame.color,
      count: framePosts.length,
      reach: round(reach, 2),
      share: posts.length ? round(framePosts.length / posts.length, 3) : 0,
      support: framePosts.filter((post) => post.tone === 'support').length,
      challenge: framePosts.filter((post) => post.tone === 'challenge').length,
      lead: framePosts
        .slice()
        .sort((a, b) => b.turning - a.turning)[0]?.id || null
    };
  }).sort((a, b) => b.reach - a.reach || b.count - a.count);

  run.turningPoints = posts
    .slice()
    .sort((a, b) => b.turning - a.turning || a.id.localeCompare(b.id))
    .slice(0, 6)
    .map((post) => {
      post.highlight = true;
      return {
        postId: post.id,
        day: post.day,
        time: post.time,
        agentId: post.agentId,
        name: post.name,
        handle: post.handle,
        color: post.color,
        action: post.action,
        actionLabel: post.actionLabel,
        frame: post.frame,
        frameLabel: post.frameLabel,
        text: post.text,
        reach: post.reach,
        meanShift: post.meanShift,
        turning: round(post.turning, 1)
      };
    });

  run.spreaders = buildSpreaders(posts, agents).slice(0, 5);
  run.flags = {
    leaked: state.leaked,
    leakDay: state.leakDay,
    demoed: state.demoed,
    probed: state.probed,
    noticed: state.noticed,
    ruled: state.ruled,
    endorsed: state.endorsed,
    hypeFlipped: state.hypeFlipped,
    trended: state.trended,
    intervention: options.intervention
  };

  const verdictRun = makeVerdictSeed(run);
  run.verdict = buildVerdict(verdictRun);
  run.report = { markdown: buildMarkdownReport(run) };

  return run;
}

/**
 * Run the same sentence across a range of seeds and aggregate the endings.
 * By default the scanned window is centred on the input seed, so the current
 * timeline is always one of the tiles. The engine stays fully local here:
 * LLM voicing is never requested for a scan.
 */
export function scanSeeds(input = {}, options = {}) {
  const raw = typeof input === 'string' ? { signal: input } : (input || {});
  const base = normalizeOptions(raw);
  const rawCount = Math.round(Number(options.count));
  const count = clamp(Number.isFinite(rawCount) ? rawCount : 24, 4, 100);
  const rawStart = options.startSeed == null || options.startSeed === '' ? NaN : Number(options.startSeed);
  const startSeed = Number.isFinite(rawStart)
    ? Math.max(0, Math.round(rawStart))
    : Math.max(0, base.seed - Math.floor(count / 2) + 1);

  const rows = [];
  let scenarioMeta = null;
  for (let index = 0; index < count; index += 1) {
    const seed = (startSeed + index) % 2147483647;
    const run = simulate({
      signal: base.signal,
      scenario: base.scenario,
      days: base.days,
      seed,
      intervention: base.intervention
    });
    const last = run.days[run.days.length - 1].metrics;
    if (!scenarioMeta) {
      scenarioMeta = {
        id: run.scenario.id,
        label: run.scenario.label,
        en: run.scenario.en,
        badge: run.scenario.badge,
        storyTitle: run.scenario.storyTitle
      };
    }
    rows.push({
      seed,
      runId: run.id,
      verdict: {
        id: run.verdict.id,
        title: run.verdict.title,
        en: run.verdict.en,
        kicker: run.verdict.kicker,
        tone: run.verdict.tone
      },
      metrics: {
        support: last.support,
        undecided: last.undecided,
        oppose: last.oppose,
        mean: last.mean,
        storm: last.storm,
        peakStorm: run.verdict.stats.peakStorm,
        polarization: last.polarization,
        swingPoints: run.verdict.stats.swingPoints
      },
      flags: {
        leaked: run.flags.leaked,
        leakDay: run.flags.leakDay,
        ruled: run.flags.ruled,
        endorsed: run.flags.endorsed,
        hypeFlipped: run.flags.hypeFlipped
      },
      posts: run.posts.length,
      topSpreader: run.spreaders[0]?.handle || null
    });
  }

  const verdictOrder = ['rashomon', 'boomerang', 'ebb', 'surge', 'grey', 'faded'];
  const grouped = new Map();
  for (const row of rows) {
    const current = grouped.get(row.verdict.id) || {
      id: row.verdict.id,
      title: row.verdict.title,
      en: row.verdict.en,
      tone: row.verdict.tone,
      count: 0,
      seeds: []
    };
    current.count += 1;
    current.seeds.push(row.seed);
    grouped.set(row.verdict.id, current);
  }
  const verdicts = [...grouped.values()]
    .map((item) => ({ ...item, share: round(item.count / count, 3) }))
    .sort((a, b) => {
      if (b.count !== a.count) return b.count - a.count;
      return verdictOrder.indexOf(a.id) - verdictOrder.indexOf(b.id);
    });

  const average = (picker) => rows.reduce((sum, row) => sum + picker(row), 0) / count;
  return {
    count,
    startSeed,
    endSeed: rows[rows.length - 1].seed,
    days: base.days,
    signal: base.signal,
    scenario: scenarioMeta,
    intervention: { ...INTERVENTIONS[base.intervention] },
    rows,
    verdicts,
    averages: {
      storm: round(average((row) => row.metrics.storm), 1),
      mean: round(average((row) => row.metrics.mean), 3),
      support: round(average((row) => row.metrics.support), 2),
      undecided: round(average((row) => row.metrics.undecided), 2),
      oppose: round(average((row) => row.metrics.oppose), 2)
    }
  };
}

export function describeRun(run) {
  return {
    id: run.id,
    signal: run.signal,
    scenario: run.scenario.label,
    verdict: run.verdict.title,
    storm: run.days[run.days.length - 1].metrics.storm
  };
}
