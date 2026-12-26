/**
 * Self-contained HTML field report. No external CSS, fonts, images or JS:
 * the file can be emailed, committed or printed as-is.
 */

export function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function hexToRgb(hex) {
  const clean = hex.replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  return [0, 2, 4].map((index) => parseInt(full.slice(index, index + 2), 16));
}

function lerpColor(a, b, t) {
  const from = hexToRgb(a);
  const to = hexToRgb(b);
  const mixed = from.map((value, index) => Math.round(value + (to[index] - value) * t));
  return `rgb(${mixed.join(', ')})`;
}

export function beliefColor(belief) {
  const b = Math.max(0, Math.min(1, belief));
  if (b < 0.5) return lerpColor('#FF766B', '#E8CF7A', b / 0.5);
  return lerpColor('#E8CF7A', '#B8E06A', (b - 0.5) / 0.5);
}

function formatPercent(value) {
  return `${value >= 0 ? '+' : ''}${(value * 100).toFixed(1)}`;
}

function compactLikes(value) {
  if (value >= 10000) return `${(value / 10000).toFixed(1)}w`;
  if (value >= 1000) return `${(value / 1000).toFixed(1)}k`;
  return String(value);
}

function renderNetwork(run) {
  const width = 760;
  const height = 470;
  const positions = new Map(run.layout.map((node) => [node.id, node]));
  const point = (id) => {
    const node = positions.get(id) || { x: 0.5, y: 0.5 };
    return { x: 58 + node.x * 644, y: 56 + node.y * 350 };
  };
  const edges = run.edges.map((edge) => {
    const a = point(edge.source);
    const b = point(edge.target);
    const alpha = 0.1 + edge.weight * 0.28;
    const bendX = (a.x + b.x) / 2 + (a.y - b.y) * 0.08;
    const bendY = (a.y + b.y) / 2 - (a.x - b.x) * 0.08;
    return `<path d="M ${a.x.toFixed(1)} ${a.y.toFixed(1)} Q ${bendX.toFixed(1)} ${bendY.toFixed(1)} ${b.x.toFixed(1)} ${b.y.toFixed(1)}" fill="none" stroke="#CFE7E2" stroke-opacity="${alpha.toFixed(3)}" stroke-width="${(0.7 + edge.weight * 1.2).toFixed(2)}"/>`;
  }).join('');

  const nodes = run.agents.map((agent) => {
    const p = point(agent.id);
    const r = 12 + agent.traits.influence * 9;
    const fill = beliefColor(agent.belief);
    return [
      '<g class="node">',
      `<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="${(r + 7).toFixed(1)}" fill="${fill}" fill-opacity="0.11"/>`,
      `<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="${r.toFixed(1)}" fill="#0B2530" stroke="${fill}" stroke-width="2.4"/>`,
      `<text x="${p.x.toFixed(1)}" y="${(p.y + 4.5).toFixed(1)}" text-anchor="middle" font-size="12" font-weight="700" fill="${fill}">${escapeHtml(agent.name.slice(0, 2))}</text>`,
      `<text x="${p.x.toFixed(1)}" y="${(p.y + r + 17).toFixed(1)}" text-anchor="middle" font-size="11.5" fill="#DCEBE6" class="node-label">${escapeHtml(agent.name)}</text>`,
      '</g>'
    ].join('');
  }).join('');

  return `<svg class="bay-map" viewBox="0 0 ${width} ${height}" role="img" aria-label="十二位居民的信任网络与最终信度">
    <defs><radialGradient id="waterGlow" cx="50%" cy="48%" r="60%"><stop offset="0%" stop-color="#1C5A63" stop-opacity="0.55"/><stop offset="70%" stop-color="#0A2530" stop-opacity="0.1"/><stop offset="100%" stop-color="#071922" stop-opacity="0"/></radialGradient></defs>
    <rect width="${width}" height="${height}" rx="20" fill="#081E29"/>
    <rect width="${width}" height="${height}" rx="20" fill="url(#waterGlow)"/>
    ${[120, 235, 350].map((cy, i) => `<path d="M 20 ${cy} Q 190 ${cy - 18 - i * 3} 380 ${cy} T 740 ${cy}" fill="none" stroke="#78C6E8" stroke-opacity="0.08" stroke-width="1.2"/>`).join('')}
    ${edges}
    ${nodes}
  </svg>`;
}

function renderTrend(run) {
  const width = 760;
  const height = 255;
  const left = 42;
  const right = 22;
  const top = 22;
  const bottom = 36;
  const plotW = width - left - right;
  const plotH = height - top - bottom;
  const days = run.days;
  const xFor = (index) => left + (days.length === 1 ? plotW / 2 : (index / (days.length - 1)) * plotW);
  const yFor = (value) => top + (1 - value) * plotH;
  const heatPoints = days.map((day, index) => [xFor(index), yFor(day.heat)]);
  const meanPoints = days.map((day, index) => [xFor(index), yFor(day.metrics.mean)]);
  const heatLine = heatPoints.map(([x, y], i) => `${i ? 'L' : 'M'} ${x.toFixed(1)} ${y.toFixed(1)}`).join(' ');
  const meanLine = meanPoints.map(([x, y], i) => `${i ? 'L' : 'M'} ${x.toFixed(1)} ${y.toFixed(1)}`).join(' ');
  const heatArea = `${heatLine} L ${xFor(days.length - 1).toFixed(1)} ${(top + plotH).toFixed(1)} L ${xFor(0).toFixed(1)} ${(top + plotH).toFixed(1)} Z`;
  const grid = [0, 0.25, 0.5, 0.75, 1].map((value) => {
    const y = yFor(value);
    return `<line x1="${left}" y1="${y}" x2="${width - right}" y2="${y}" stroke="#CFE7E2" stroke-opacity="0.1" stroke-dasharray="3 6"/><text x="${left - 10}" y="${y + 4}" text-anchor="end" font-size="10.5" fill="#7FA2A4">${Math.round(value * 100)}</text>`;
  }).join('');
  const labels = days.map((day, index) => `<text x="${xFor(index)}" y="${height - 12}" text-anchor="middle" font-size="10.5" fill="#8FB0AF">D${day.day}</text>`).join('');
  const heatDots = heatPoints.map(([x, y]) => `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="3.4" fill="#FFB36B" stroke="#081E29" stroke-width="2"/>`).join('');
  const meanDots = meanPoints.map(([x, y]) => `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="3.4" fill="#6FE0D3" stroke="#081E29" stroke-width="2"/>`).join('');

  return `<svg class="trend-chart" viewBox="0 0 ${width} ${height}" role="img" aria-label="每日潮位与平均信度曲线">
    <defs><linearGradient id="heatFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#FF8B68" stop-opacity="0.28"/><stop offset="100%" stop-color="#FF8B68" stop-opacity="0"/></linearGradient></defs>
    ${grid}
    <path d="${heatArea}" fill="url(#heatFill)"/>
    <path d="${heatLine}" fill="none" stroke="#FFB36B" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="${meanLine}" fill="none" stroke="#6FE0D3" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>
    ${heatDots}${meanDots}${labels}
    <g font-size="11">
      <line x1="${width - 180}" y1="20" x2="${width - 160}" y2="20" stroke="#FFB36B" stroke-width="2.4"/><text x="${width - 152}" y="24" fill="#DCEBE6">潮位</text>
      <line x1="${width - 96}" y1="20" x2="${width - 76}" y2="20" stroke="#6FE0D3" stroke-width="2.4"/><text x="${width - 68}" y="24" fill="#DCEBE6">平均信度</text>
    </g>
  </svg>`;
}

function postCard(post) {
  const toneLabel = post.tone === 'support' ? '支持' : post.tone === 'challenge' ? '质疑' : '围观';
  const shift = `${post.meanShift >= 0 ? '+' : ''}${(post.meanShift * 100).toFixed(1)}`;
  return `<article class="rp-post tone-${escapeHtml(post.tone)}">
    <div class="rp-avatar" style="--a:${escapeHtml(post.color)}">${escapeHtml(post.name.slice(0, 1))}</div>
    <div class="rp-post-body">
      <header>
        <strong>${escapeHtml(post.name)}</strong>
        <span class="rp-handle">@${escapeHtml(post.handle)}</span>
        <time>${escapeHtml(post.time)}</time>
        <span class="rp-chip">${escapeHtml(post.actionLabel)} · ${escapeHtml(toneLabel)}</span>
        ${post.llm ? '<span class="rp-chip rp-llm">LLM 配音</span>' : ''}
      </header>
      <p>${escapeHtml(post.text)}</p>
      <footer>
        <span>${escapeHtml(post.frameLabel)}</span><span>回响 ${post.reach.toFixed(2)}</span>
        <span>赞 ${compactLikes(post.likes)}</span><span>转 ${compactLikes(post.reposts)}</span><span>信度 ${shift}</span>
      </footer>
    </div>
  </article>`;
}

const REPORT_CSS = `
:root{--ink:#071922;--foam:#E5F0EA;--muted:#8EAEAE;--line:rgba(201,231,224,.14);--amber:#FFB36B;--coral:#FF766B;--mint:#6FE0D3;--lime:#B8E06A;--serif:"Noto Serif SC","Songti SC","STSong",Georgia,serif;--sans:"Noto Sans SC","Microsoft YaHei","PingFang SC",system-ui,sans-serif;--mono:"JetBrains Mono",Consolas,"SFMono-Regular",monospace}
*{box-sizing:border-box}html{background:var(--ink);color:var(--foam);font-family:var(--sans);line-height:1.6}body{margin:0;background:radial-gradient(1100px 600px at 82% -8%,rgba(43,133,138,.2),transparent 65%),radial-gradient(800px 480px at 0% 22%,rgba(255,118,107,.07),transparent 60%),var(--ink)}
.rp-wrap{width:min(1080px,calc(100% - 40px));margin:0 auto;padding:28px 0 64px}
.rp-top{display:flex;justify-content:space-between;align-items:center;gap:16px;border-bottom:1px solid var(--line);padding-bottom:18px;margin-bottom:36px}
.rp-brand{display:flex;align-items:center;gap:12px}.rp-mark{width:34px;height:34px;border-radius:50%;border:1px solid rgba(111,224,211,.45);display:grid;place-items:center;color:var(--mint);font-size:19px;background:rgba(111,224,211,.06)}.rp-brand b{letter-spacing:.18em;font-size:13px}.rp-brand small{color:var(--muted);letter-spacing:.08em}.rp-top-note{font-family:var(--mono);font-size:11px;color:var(--muted);letter-spacing:.08em;text-transform:uppercase}
.rp-kicker{display:inline-flex;align-items:center;gap:10px;font-family:var(--mono);font-size:11px;letter-spacing:.16em;color:var(--mint);text-transform:uppercase;margin-bottom:14px}.rp-kicker::before{content:"";width:28px;height:1px;background:var(--mint);opacity:.6}
h1{font-family:var(--serif);font-size:clamp(38px,7vw,82px);line-height:1.06;letter-spacing:-.035em;font-weight:800;margin:0 0 18px;text-wrap:balance}.rp-signal{font-family:var(--serif);font-size:clamp(17px,2.2vw,23px);color:#CADDD8;border-left:2px solid var(--amber);padding:2px 0 2px 18px;margin:0 0 34px;max-width:800px}
.rp-verdict{display:grid;grid-template-columns:minmax(0,1.05fr) minmax(0,.95fr);gap:20px;margin:0 0 26px}.rp-verdict-main{position:relative;overflow:hidden;background:linear-gradient(150deg,#123B43 0%,#0A222D 66%);border:1px solid rgba(255,179,107,.26);border-radius:24px;padding:30px 32px 28px}.rp-verdict-main::after{content:"";position:absolute;right:-60px;bottom:-90px;width:290px;height:290px;border-radius:50%;border:1px solid rgba(255,179,107,.16);box-shadow:0 0 0 34px rgba(255,179,107,.035),0 0 0 70px rgba(255,179,107,.025)}
.rp-verdict-en{font-family:var(--mono);font-size:11px;letter-spacing:.24em;color:var(--amber)}.rp-verdict-title{font-family:var(--serif);font-size:clamp(54px,9vw,104px);font-weight:900;line-height:1;letter-spacing:-.05em;margin:8px 0;color:#FFE4C4}.rp-verdict-kicker{font-size:17px;color:#D6E6E1;margin:0 0 22px}.rp-quote{font-family:var(--serif);font-size:19px;line-height:1.65;margin:0;color:#EDF6F2;border-top:1px solid var(--line);padding-top:18px}
.rp-verdict-side{background:rgba(9,29,38,.82);border:1px solid var(--line);border-radius:24px;padding:28px;display:flex;flex-direction:column;justify-content:space-between}.rp-verdict-side h2{font-family:var(--mono);font-size:11px;letter-spacing:.18em;color:var(--mint);font-weight:500;text-transform:uppercase;margin:0 0 12px}.rp-verdict-side p{font-size:15px;line-height:1.9;color:#D2E3DE;margin:0 0 16px}.rp-next{font-size:12.5px;color:var(--muted);border-top:1px dashed var(--line);padding-top:14px;margin:0}.rp-next b{color:var(--amber);font-weight:500}
.rp-stats{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:10px;margin:0 0 42px}.rp-stat{background:rgba(11,37,48,.76);border:1px solid var(--line);border-radius:16px;padding:16px 15px 13px}.rp-stat span{display:block;font-size:11px;color:var(--muted);margin-bottom:5px}.rp-stat b{display:block;font-family:var(--serif);font-size:30px;line-height:1.1;font-weight:700}.rp-stat small{display:block;color:var(--muted);font-size:10.5px;margin-top:5px}.rp-stat.gold b{color:var(--amber)}.rp-stat.mint b{color:var(--mint)}.rp-stat.lime b{color:var(--lime)}.rp-stat.coral b{color:var(--coral)}
section{margin:46px 0 0}.rp-sec-head{display:flex;align-items:baseline;gap:12px;margin:0 0 16px}.rp-sec-num{font-family:var(--mono);font-size:11px;color:var(--mint);letter-spacing:.1em}.rp-sec-head h2{font-family:var(--serif);font-size:26px;margin:0;letter-spacing:-.02em}.rp-sec-head p{color:var(--muted);font-size:12.5px;margin:0 0 0 auto}
.rp-panel{background:rgba(9,29,38,.76);border:1px solid var(--line);border-radius:22px;padding:20px 20px 16px;min-width:0}.rp-panel h3{font-size:13px;font-weight:500;color:#BFD6D1;margin:0 0 12px;display:flex;justify-content:space-between;gap:12px}.rp-panel h3 span{font-family:var(--mono);font-size:10.5px;color:var(--muted)}svg{display:block;width:100%;height:auto}.node-label{paint-order:stroke;stroke:#081E29;stroke-width:3.5px;stroke-linejoin:round}
.rp-legend{display:flex;flex-wrap:wrap;gap:10px 18px;margin-top:10px;font-size:11.5px;color:var(--muted)}.rp-legend i{display:inline-block;width:9px;height:9px;border-radius:50%;margin-right:6px}
.rp-frames{display:flex;flex-direction:column;gap:12px}.rp-frame{display:grid;grid-template-columns:minmax(130px,1.3fr) 2fr auto;gap:14px;align-items:center;font-size:12.5px}.rp-frame-name{min-width:0}.rp-frame-name b{display:block;font-weight:500;color:#E5F0EA;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.rp-frame-name small{color:var(--muted);font-size:10.5px;display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.rp-bar{height:7px;background:rgba(255,255,255,.06);border-radius:99px;overflow:hidden}.rp-bar i{display:block;height:100%;border-radius:99px;opacity:.86}.rp-frame-num{font-family:var(--mono);font-size:11px;color:var(--muted);white-space:nowrap;min-width:74px;text-align:right}
.rp-turns{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}.rp-turn{background:rgba(11,37,48,.8);border:1px solid var(--line);border-radius:18px;padding:18px 19px 16px}.rp-turn-top{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:9px;font-size:11.5px;color:var(--muted)}.rp-turn-top strong{color:#EDF5F1;font-weight:600}.rp-turn-top .rp-day{font-family:var(--mono);color:var(--mint);font-size:10.5px}.rp-turn-top .rp-shift{margin-left:auto;font-family:var(--mono);color:var(--amber);font-size:11px}.rp-turn p{margin:0;font-size:14px;line-height:1.78;color:#D5E5E0}.rp-turn-meta{display:flex;gap:12px;margin-top:12px;color:var(--muted);font-size:11px;flex-wrap:wrap}
.rp-spreaders{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:10px}.rp-spreader{padding:15px 14px;border:1px solid var(--line);border-radius:16px;background:rgba(11,37,48,.7)}.rp-spreader b{display:block;font-size:13px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.rp-spreader small{display:block;color:var(--muted);font-size:10.5px;margin:2px 0 10px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.rp-spreader strong{display:block;font-family:var(--serif);font-size:25px;color:var(--amber);line-height:1}.rp-spreader span{font-size:10.5px;color:var(--muted)}
.rp-day{border:1px solid var(--line);border-radius:22px;background:rgba(9,29,38,.62);margin-bottom:14px;overflow:hidden}.rp-day summary{cursor:pointer;list-style:none;display:flex;align-items:center;gap:14px;padding:19px 22px;border-bottom:1px solid var(--line)}.rp-day summary::-webkit-details-marker{display:none}.rp-day-num{font-family:var(--mono);font-size:11px;letter-spacing:.08em;color:var(--mint);flex:none}.rp-day summary b{font-family:var(--serif);font-size:20px;font-weight:700}.rp-day summary .rp-day-score{margin-left:auto;font-family:var(--mono);font-size:11px;color:var(--muted);white-space:nowrap;flex:none}.rp-day-inner{padding:18px 22px 20px}.rp-day-summary{font-size:14px;line-height:1.85;color:#C8DDD7;margin:0 0 14px;max-width:880px}
.rp-event{display:flex;gap:10px;align-items:baseline;border-left:2px solid var(--amber);background:rgba(255,179,107,.065);border-radius:0 12px 12px 0;padding:10px 14px;margin:0 0 9px;font-size:12.5px;color:#D9E7E2}.rp-event b{color:var(--amber);font-weight:600;white-space:nowrap}
.rp-post{display:flex;gap:13px;padding:14px 0;border-top:1px solid rgba(201,231,224,.08)}.rp-post:first-of-type{border-top:0}.rp-avatar{width:36px;height:36px;flex:none;border-radius:12px;display:grid;place-items:center;color:#071922;font-weight:800;font-size:14px;background:var(--a);margin-top:2px}.rp-post-body{min-width:0;flex:1}.rp-post header{display:flex;align-items:center;flex-wrap:wrap;gap:7px 8px;font-size:12px;color:var(--muted)}.rp-post header strong{color:#EDF5F1;font-size:13px;font-weight:600}.rp-post time{font-family:var(--mono);font-size:10.5px;color:#739797}.rp-chip{font-size:10px;padding:1px 7px;border-radius:99px;border:1px solid var(--line);color:#A9C4BF;white-space:nowrap}.tone-support .rp-chip:not(.rp-llm){border-color:rgba(184,224,106,.32);color:#C5E28D}.tone-challenge .rp-chip:not(.rp-llm){border-color:rgba(255,118,107,.32);color:#FFA198}.rp-chip.rp-llm{border-color:rgba(111,224,211,.4);color:var(--mint)}.rp-post p{margin:8px 0 9px;font-size:14px;line-height:1.8;color:#E2EFEA}.rp-post footer{display:flex;flex-wrap:wrap;gap:5px 14px;font-size:10.5px;color:#789B9A;font-family:var(--mono)}
.rp-repro{background:#081C26;border:1px solid var(--line);border-radius:18px;padding:18px 20px;overflow:auto;font-family:var(--mono);font-size:12px;color:#B9D8D2;line-height:1.7}.rp-repro .c{color:var(--mint)}.rp-foot{margin-top:38px;padding-top:18px;border-top:1px solid var(--line);display:flex;justify-content:space-between;gap:16px;flex-wrap:wrap;font-size:11.5px;color:var(--muted)}.rp-foot b{color:#CFE3DE;font-weight:500}
@media(max-width:860px){.rp-verdict{grid-template-columns:1fr}.rp-stats{grid-template-columns:repeat(3,1fr)}.rp-turns{grid-template-columns:1fr}.rp-spreaders{grid-template-columns:repeat(2,1fr)}}
@media(max-width:560px){.rp-wrap{width:min(100% - 26px,1080px);padding-top:18px}.rp-top-note{display:none}.rp-stats{grid-template-columns:repeat(2,1fr)}.rp-verdict-main,.rp-verdict-side{padding:22px}.rp-day summary{flex-wrap:wrap;gap:7px 12px}.rp-day summary .rp-day-score{margin-left:0}.rp-frame{grid-template-columns:minmax(90px,1.1fr) 1.5fr auto}}
@media print{html,body{background:#fff;color:#14272d}.rp-wrap{width:100%;padding:0}.rp-panel,.rp-verdict-main,.rp-verdict-side,.rp-turn,.rp-stat,.rp-day,.rp-spreader{background:#fff;color:#14272d;border-color:#d5dfdc}.rp-verdict-title,.rp-verdict-side p,.rp-turn p,.rp-post p,.rp-day-summary,.rp-frame-name b,.rp-spreader b,.rp-post header strong,.rp-brand b,.rp-sec-head h2,.rp-day summary b{color:#14272d}.rp-day{break-inside:auto}}
`;

export function renderReportHTML(run) {
  const last = run.days[run.days.length - 1].metrics;
  const verdict = run.verdict;
  const maxReach = Math.max(...run.narratives.map((frame) => frame.reach), 1);

  const statCards = [
    ['最终潮位', `${last.storm}`, '/ 100', 'gold'],
    ['愿意相信', `${last.support}`, `/ ${run.agents.length} 人`, 'lime'],
    ['仍在观望', `${last.undecided}`, `/ ${run.agents.length} 人`, 'mint'],
    ['明确不信', `${last.oppose}`, `/ ${run.agents.length} 人`, 'coral'],
    ['平均信度', last.mean.toFixed(2), `首日 ${run.days[0].metrics.mean.toFixed(2)}`, ''],
    ['裂痕指数', last.polarization.toFixed(2), '0 缝合 · 1 撕裂', '']
  ].map(([label, value, sub, tone]) => `<div class="rp-stat ${tone}"><span>${label}</span><b>${value}</b><small>${sub}</small></div>`).join('');

  const frameRows = run.narratives.filter((frame) => frame.count > 0).map((frame) => `
    <div class="rp-frame">
      <div class="rp-frame-name"><b>${escapeHtml(frame.label)}</b><small>${escapeHtml(frame.desc)}</small></div>
      <div class="rp-bar"><i style="width:${Math.max(4, Math.round((frame.reach / maxReach) * 100))}%;background:${escapeHtml(frame.color)}"></i></div>
      <div class="rp-frame-num">${frame.count} 帖 · ${frame.reach.toFixed(1)}</div>
    </div>`).join('');

  const turnCards = run.turningPoints.map((point) => `
    <article class="rp-turn">
      <div class="rp-turn-top">
        <span class="rp-day">DAY ${String(point.day).padStart(2, '0')} · ${escapeHtml(point.time)}</span>
        <strong>${escapeHtml(point.name)}</strong>
        <span>@${escapeHtml(point.handle)} · ${escapeHtml(point.actionLabel)}</span>
        <span class="rp-shift">${formatPercent(point.meanShift)} 信度</span>
      </div>
      <p>${escapeHtml(point.text)}</p>
      <div class="rp-turn-meta"><span>${escapeHtml(point.frameLabel)}</span><span>回响 ${point.reach.toFixed(2)}</span><span>影响力 ${point.turning.toFixed(1)}</span></div>
    </article>`).join('');

  const spreaderCards = run.spreaders.map((row, index) => `
    <div class="rp-spreader">
      <b>${index + 1}. ${escapeHtml(row.name)}</b>
      <small>@${escapeHtml(row.handle)} · ${escapeHtml(row.archetypeLabel)}</small>
      <strong>${row.reachTotal.toFixed(1)}</strong>
      <span>总回响 · ${row.posts} 条发言</span>
    </div>`).join('');

  const timeline = run.days.map((day) => {
    const events = day.events.map((event) => `<div class="rp-event"><b>〔${escapeHtml(event.title)}〕</b><span>${escapeHtml(event.text)}</span></div>`).join('');
    const posts = run.posts.filter((post) => post.day === day.day).map(postCard).join('');
    return `<details class="rp-day" open>
      <summary>
        <span class="rp-day-num">${escapeHtml(day.label)}</span>
        <b>${escapeHtml(day.headline)}</b>
        <span class="rp-day-score">潮位 ${day.metrics.storm} · 信 ${day.metrics.support} / 望 ${day.metrics.undecided} / 疑 ${day.metrics.oppose}</span>
      </summary>
      <div class="rp-day-inner">
        <p class="rp-day-summary">${escapeHtml(day.summary)}</p>
        ${events}${posts}
      </div>
    </details>`;
  }).join('');

  const interventionText = run.intervention.id === 'none'
    ? '顺其自然（无干预）'
    : `${run.intervention.label}：${run.intervention.desc}`;
  const command = `murmurbay ${JSON.stringify(run.signal)} --scenario ${run.scenario.id} --days ${run.days.length} --seed ${run.seed}${run.intervention.id === 'none' ? '' : ` --intervention ${run.intervention.id}`} --out report.html`;

  return `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(verdict.title)} · ${escapeHtml(run.scenario.storyTitle)}｜MurmurBay 田野报告</title>
<meta name="description" content="${escapeHtml(verdict.summary)}">
<style>${REPORT_CSS}</style>
</head>
<body>
<main class="rp-wrap">
  <header class="rp-top">
    <div class="rp-brand"><div class="rp-mark">≈</div><div><b>MURMURBAY</b><br><small>呢喃湾 · 多智能体舆论沙盘</small></div></div>
    <div class="rp-top-note">Field Report · ${escapeHtml(run.id)} · v${escapeHtml(run.version)}</div>
  </header>

  <div class="rp-kicker">${escapeHtml(run.scenario.badge)} · ${escapeHtml(run.scenario.label)} · ${run.days.length} 天推演</div>
  <h1>${escapeHtml(run.scenario.storyTitle)}</h1>
  <p class="rp-signal">“${escapeHtml(run.signal)}”</p>

  <section class="rp-verdict" aria-label="判词">
    <div class="rp-verdict-main">
      <div class="rp-verdict-en">VERDICT · ${escapeHtml(verdict.en)}</div>
      <div class="rp-verdict-title">${escapeHtml(verdict.title)}</div>
      <p class="rp-verdict-kicker">${escapeHtml(verdict.kicker)}</p>
      <p class="rp-quote">“${escapeHtml(verdict.quote)}”</p>
    </div>
    <div class="rp-verdict-side">
      <div>
        <h2>一句话结论</h2>
        <p>${escapeHtml(verdict.summary)}</p>
      </div>
      <p class="rp-next"><b>下一个问题：</b>${escapeHtml(verdict.nextQuestion)}<br><b>本次石头：</b>${escapeHtml(interventionText)}<br><b>LLM 配音：</b>${escapeHtml(run.llm?.note || '未启用')}</p>
    </div>
  </section>

  <div class="rp-stats">${statCards}</div>

  <section>
    <div class="rp-sec-head"><span class="rp-sec-num">01</span><h2>潮汐与水域</h2><p>上：每日潮位 / 平均信度　下：最终信任网络</p></div>
    <div class="rp-panel">
      <h3>热度不是真相，但它决定谁被听见 <span>${run.days.length} DAYS · PEAK ${verdict.stats.peakStorm}</span></h3>
      ${renderTrend(run)}
    </div>
    <div class="rp-panel" style="margin-top:14px">
      <h3>十二位居民，谁在听谁 <span>圆越大，声量越大；颜色越绿，越愿意相信</span></h3>
      ${renderNetwork(run)}
      <div class="rp-legend"><span><i style="background:#B8E06A"></i>相信</span><span><i style="background:#E8CF7A"></i>摇摆</span><span><i style="background:#FF766B"></i>不信</span><span>连线：信任关系（越粗越信）</span></div>
    </div>
  </section>

  <section>
    <div class="rp-sec-head"><span class="rp-sec-num">02</span><h2>这句话长出了哪些版本</h2><p>按总回响排序</p></div>
    <div class="rp-panel"><div class="rp-frames">${frameRows}</div></div>
  </section>

  <section>
    <div class="rp-sec-head"><span class="rp-sec-num">03</span><h2>关键转折</h2><p>按平均信度摆动 × 回响排序</p></div>
    <div class="rp-turns">${turnCards}</div>
  </section>

  <section>
    <div class="rp-sec-head"><span class="rp-sec-num">04</span><h2>最响的人</h2><p>累计回响值 Top 5</p></div>
    <div class="rp-spreaders">${spreaderCards}</div>
  </section>

  <section>
    <div class="rp-sec-head"><span class="rp-sec-num">05</span><h2>完整时间线</h2><p>${run.posts.length} 条发言 · ${run.days.reduce((sum, day) => sum + day.events.length, 0)} 个事件</p></div>
    ${timeline}
  </section>

  <section>
    <div class="rp-sec-head"><span class="rp-sec-num">06</span><h2>复现这次潮汐</h2><p>相同参数与种子 = 相同结果</p></div>
    <div class="rp-repro"><span class="c">$</span> ${escapeHtml(command)}</div>
  </section>

  <footer class="rp-foot">
    <span><b>MurmurBay</b> · 开源多智能体舆论沙盘 · MIT</span>
    <span>${escapeHtml(verdict.note)}</span>
    <span>github.com/Serennity007/murmurbay</span>
  </footer>
</main>
</body>
</html>`;
}
