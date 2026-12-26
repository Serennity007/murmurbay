#!/usr/bin/env node
import { spawn } from 'node:child_process';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import {
  DEFAULT_DAYS,
  DEFAULT_SEED,
  INTERVENTION_LIST,
  INTERVENTIONS,
  MAX_DAYS,
  MAX_SIGNAL_LENGTH,
  MIN_DAYS,
  VERSION,
  scanSeeds,
  simulate
} from '../src/engine.js';
import { SCENARIOS, scenarioSummaries } from '../src/scenarios.js';
import { getLLMConfig, enrichRun } from '../src/llm.js';
import { renderReportHTML } from '../src/report.js';

const HELP = `
MurmurBay · 呢喃湾 — 丢一句话进湾里，看它被传成什么。

用法
  murmurbay "<一句话>" [选项]
  node bin/murmurbay.js "<一句话>" [选项]

选项
  -s, --scenario <id>       场景：auto（默认）、memory-shot、autopods、four-day、generic
  -d, --days <3-10>         推演天数，默认 ${DEFAULT_DAYS}
      --seed <整数>         随机种子，默认 ${DEFAULT_SEED}；同种子结果可复现
  -i, --intervention <id>   第 2 天扔一块石头：none（默认）、${Object.keys(INTERVENTIONS).filter((id) => id !== 'none').join('、')}
      --scan <4-100>        额外扫描邻近种子（以当前种子为中心），打印判词分布
      --llm                 用 OpenAI 兼容接口为关键发言配音（需配置环境变量）
  -o, --out <file.html>     导出单文件田野报告（零外部资源，可直接打印）
      --json <file.json>    导出完整运行数据
      --open                导出报告后用默认浏览器打开（需同时给 --out）
  -q, --quiet               不在终端打印摘要
      --no-color            关闭终端颜色
  -h, --help                显示本帮助
  -v, --version             显示版本

示例
  murmurbay "星尘生物宣布：一针让记忆年轻十岁，三个月内上市。" --seed 42 --out report.html
  murmurbay "速达集团宣布：三个月内用无人配送车替换 3000 名骑手，配送费降一半。" --intervention regulator_probe
  murmurbay --scenario four-day --llm --out report.html
  murmurbay --seed 42 --scan 24

LLM 配音（可选）
  export MURMURBAY_LLM_API_KEY="sk-..."        # Ollama 等本地服务可填任意非空值
  export MURMURBAY_LLM_MODEL="gpt-4o-mini"    # 或 deepseek-chat / qwen-plus / qwen2.5:7b ...
  export MURMURBAY_LLM_BASE_URL="https://api.openai.com/v1"
  兼容 OpenAI Chat Completions 的服务均可。LLM 只改台词，不改变仿真结果。

场景
  memory-shot  记忆针
  autopods     无人配送
  four-day     四天工作制
  ai-maintainer AI 维护者
  generic      任意一句话的自定义漂流瓶
`;

function fail(message) {
  console.error(`错误：${message}`);
  console.error('运行 murmurbay --help 查看用法。');
  process.exit(1);
}

function parseArgs(argv) {
  const options = {
    signal: '',
    scenario: 'auto',
    days: DEFAULT_DAYS,
    seed: DEFAULT_SEED,
    intervention: 'none',
    scan: null,
    llm: false,
    out: null,
    json: null,
    open: false,
    quiet: false,
    color: Boolean(process.stdout.isTTY) && !process.env.NO_COLOR && !argv.includes('--no-color'),
    help: false,
    version: false
  };
  const signalParts = [];
  const need = (index, flag) => {
    if (index + 1 >= argv.length) fail(`${flag} 缺少参数`);
    return argv[index + 1];
  };

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--') {
      signalParts.push(...argv.slice(i + 1));
      break;
    }
    if (arg === '-h' || arg === '--help') options.help = true;
    else if (arg === '-v' || arg === '--version') options.version = true;
    else if (arg === '--llm') options.llm = true;
    else if (arg === '--open') options.open = true;
    else if (arg === '-q' || arg === '--quiet') options.quiet = true;
    else if (arg === '--no-color') options.color = false;
    else if (arg === '-s' || arg === '--scenario') {
      options.scenario = need(i, arg);
      i += 1;
    } else if (arg === '-d' || arg === '--days') {
      options.days = Number(need(i, arg));
      i += 1;
    } else if (arg === '--seed') {
      options.seed = Number(need(i, arg));
      i += 1;
    } else if (arg === '-i' || arg === '--intervention') {
      options.intervention = need(i, arg);
      i += 1;
    } else if (arg === '--scan') {
      options.scan = Number(need(i, arg));
      i += 1;
    } else if (arg === '-o' || arg === '--out') {
      options.out = need(i, arg);
      i += 1;
    } else if (arg === '--json') {
      options.json = need(i, arg);
      i += 1;
    } else if (arg.startsWith('-')) {
      fail(`未知选项 ${arg}`);
    } else {
      signalParts.push(arg);
    }
  }
  options.signal = signalParts.join(' ').replace(/\s+/g, ' ').trim();
  return options;
}

function validate(options) {
  if (options.signal.length > MAX_SIGNAL_LENGTH) fail(`一句话最多 ${MAX_SIGNAL_LENGTH} 个字符。`);
  if (!(options.scenario in SCENARIOS) && options.scenario !== 'auto') fail(`未知场景 ${options.scenario}`);
  if (!Number.isFinite(options.days) || options.days < MIN_DAYS || options.days > MAX_DAYS) {
    fail(`--days 需在 ${MIN_DAYS} 到 ${MAX_DAYS} 之间`);
  }
  options.days = Math.round(options.days);
  if (!Number.isFinite(options.seed)) fail('--seed 必须是整数');
  options.seed = Math.abs(Math.trunc(options.seed)) % 2147483647;
  if (!INTERVENTIONS[options.intervention]) fail(`未知干预 ${options.intervention}`);
  if (options.scan != null && (!Number.isInteger(options.scan) || options.scan < 4 || options.scan > 100)) {
    fail('--scan 需要 4 到 100 之间的整数');
  }
  if (options.open && !options.out) fail('--open 需要同时指定 --out <file.html>');
}

function makeColor(enabled) {
  const wrap = (code) => (text) => (enabled ? `\x1b[${code}m${text}\x1b[0m` : String(text));
  return {
    bold: wrap('1'),
    dim: wrap('2'),
    coral: wrap('38;5;209'),
    amber: wrap('38;5;215'),
    mint: wrap('38;5;80'),
    blue: wrap('38;5;110')
  };
}

function displayWidth(text) {
  let width = 0;
  for (const char of text) {
    const code = char.codePointAt(0);
    width += code > 0x2e7f && code !== 0x2014 && code !== 0x2026 ? 2 : 1;
  }
  return width;
}

function wrapText(text, width = 86) {
  const lines = [];
  let line = '';
  let lineWidth = 0;
  for (const char of String(text)) {
    if (char === '\n') {
      lines.push(line);
      line = '';
      lineWidth = 0;
      continue;
    }
    const charWidth = displayWidth(char);
    if (lineWidth + charWidth > width && line) {
      lines.push(line);
      line = '';
      lineWidth = 0;
    }
    line += char;
    lineWidth += charWidth;
  }
  if (line) lines.push(line);
  return lines;
}

function sparkline(values) {
  const bars = '▁▂▃▄▅▆▇█';
  return values.map((value) => bars[Math.min(bars.length - 1, Math.floor(Math.max(0, Math.min(1, value)) * bars.length))]).join('');
}

function toneColor(tone, c) {
  if (tone === 'coral') return c.coral;
  if (tone === 'gold') return c.amber;
  if (tone === 'cyan') return c.mint;
  if (tone === 'violet') return c.blue;
  return c.dim;
}

function scanLines(scan, c) {
  const lines = [];
  lines.push(`  ${c.dim(`平行湾宇宙 · seed ${scan.startSeed}–${scan.endSeed} · ${scan.count} 条时间线`)}`);
  const parts = scan.verdicts.map((verdict) => `${toneColor(verdict.tone, c)(verdict.title)} ${c.bold(String(verdict.count))} ${c.dim(`(${(verdict.share * 100).toFixed(1)}%)`)}`);
  lines.push(`  ${parts.join('   ')}`);
  for (let i = 0; i < scan.rows.length; i += 4) {
    const chunk = scan.rows.slice(i, i + 4).map((row) => {
      const current = row.seed === scan.currentSeed ? c.amber('*') : ' ';
      return `${current}${c.dim(`#${String(row.seed).padStart(2, '0')}`)} ${toneColor(row.verdict.tone, c)(row.verdict.title)} ${c.dim(`${row.metrics.support}/${row.metrics.undecided}/${row.metrics.oppose}`)}`;
    });
    lines.push(`  ${chunk.join('   ')}`);
  }
  lines.push(`  ${c.dim(`平均潮位 ${scan.averages.storm} · 平均信度 ${scan.averages.mean.toFixed(3)} · 平均相信 ${scan.averages.support} 人 / 不信 ${scan.averages.oppose} 人 · * 当前种子`)}`);
  return lines;
}

function printSummary(run, options, color, scan = null) {
  const c = makeColor(color);
  const last = run.days[run.days.length - 1].metrics;
  const out = [];
  out.push('');
  out.push(`  ${c.mint('≈')} ${c.dim('MURMURBAY / 呢喃湾')}  ${c.dim(`seed ${run.seed} · ${run.days.length} 天 · ${run.posts.length} 条发言`)}`);
  out.push('');
  out.push(`  ${c.amber(run.scenario.storyTitle)}  ${c.dim('/')}  ${c.bold(run.verdict.title)} ${c.dim(`· ${run.verdict.en}`)}`);
  out.push(`  ${c.dim('“' + run.signal + '”')}`);
  out.push('');
  out.push(`  ${c.amber('▎')}${c.bold(run.verdict.kicker)}  ${c.dim('—')}  ${run.verdict.quote}`);
  out.push('');
  for (const line of wrapText(run.verdict.summary, 84)) out.push(`  ${line}`);
  out.push('');
  out.push(`  ${c.dim('最终潮位')} ${c.amber(String(last.storm).padStart(3))}/100   ${c.dim('信')} ${c.mint(String(last.support))}   ${c.dim('望')} ${String(last.undecided)}   ${c.dim('疑')} ${c.coral(String(last.oppose))}   ${c.dim('平均信度')} ${last.mean.toFixed(3)}   ${c.dim('裂痕')} ${last.polarization.toFixed(2)}`);
  out.push(`  ${c.dim('潮位曲线')} ${c.amber(sparkline(run.days.map((day) => day.heat)))}  ${c.dim(run.days.map((day) => `D${day.day}:${day.metrics.storm}`).join('  '))}`);
  out.push('');
  out.push(`  ${c.dim('每日标题')}`);
  for (const day of run.days) {
    out.push(`  ${c.blue(day.label)}  ${c.bold(day.headline.padEnd(12, ' '))}  ${c.dim(`潮位 ${String(day.metrics.storm).padStart(3)} · 信 ${day.metrics.support} / 望 ${day.metrics.undecided} / 疑 ${day.metrics.oppose}`)}`);
  }
  out.push('');
  out.push(`  ${c.dim('最响的三声')}`);
  for (const point of run.turningPoints.slice(0, 3)) {
    const shift = `${point.meanShift >= 0 ? '+' : ''}${(point.meanShift * 100).toFixed(1)}`;
    out.push(`  ${c.mint(`D${String(point.day).padStart(2, '0')}`)} ${c.bold(point.name)} ${c.dim('@' + point.handle)} · ${point.actionLabel} ${c.dim(`· 信度 ${shift}`)}`);
    for (const line of wrapText(point.text, 80)) out.push(`     ${line}`);
  }
  if (scan) {
    out.push('');
    out.push(...scanLines(scan, c));
  }
  out.push('');
  out.push(`  ${c.dim('运行编号')} ${run.id}  ${c.dim('·')}  ${c.dim('LLM')} ${run.llm.used ? run.llm.model : 'offline'}`);
  if (options.out) out.push(`  ${c.mint('报告已写入')} ${path.resolve(options.out)}`);
  if (options.json) out.push(`  ${c.mint('数据已写入')} ${path.resolve(options.json)}`);
  out.push('');
  console.log(out.join('\n'));
}

function openInBrowser(filePath) {
  const target = path.resolve(filePath);
  let command;
  let args;
  if (process.platform === 'win32') {
    command = 'cmd';
    args = ['/c', 'start', '', target];
  } else if (process.platform === 'darwin') {
    command = 'open';
    args = [target];
  } else {
    command = 'xdg-open';
    args = [target];
  }
  try {
    const child = spawn(command, args, { detached: true, stdio: 'ignore' });
    child.on('error', () => {});
    child.unref();
  } catch {
    // Opening the browser is a convenience; the exported file is already saved.
  }
}

async function writeFileEnsured(filePath, content) {
  const target = path.resolve(filePath);
  await mkdir(path.dirname(target), { recursive: true });
  await writeFile(target, content, 'utf8');
  return target;
}

async function main() {
  const options = parseArgs(process.argv.slice(2));
  if (options.help) {
    console.log(HELP.trim());
    return;
  }
  if (options.version) {
    console.log(VERSION);
    return;
  }
  if (!options.signal && options.scenario === 'auto' && !options.out && !options.json && !options.llm && options.scan == null) {
    console.log(HELP.trim());
    return;
  }
  validate(options);

  const run = simulate({
    signal: options.signal,
    scenario: options.scenario,
    days: options.days,
    seed: options.seed,
    intervention: options.intervention
  });

  let scan = null;
  if (options.scan != null) {
    scan = scanSeeds({
      signal: run.signal,
      scenario: run.scenario.id,
      days: run.days.length,
      seed: run.seed,
      intervention: run.intervention.id
    }, { count: options.scan });
    scan.currentSeed = run.seed;
  }

  if (options.llm) {
    const config = getLLMConfig();
    if (!config.configured) {
      run.llm = {
        requested: true,
        used: false,
        status: 'not_configured',
        model: null,
        enriched: 0,
        note: '未检测到 MURMURBAY_LLM_API_KEY / MURMURBAY_LLM_MODEL，已使用本地引擎发言。'
      };
      console.error('提示：未配置 LLM 环境变量，本次使用本地引擎发言。');
    } else {
      try {
        await enrichRun(run, config, { allowFallback: true });
        if (!run.llm.used) console.error(`提示：${run.llm.note}`);
      } catch (error) {
        run.llm = {
          requested: true,
          used: false,
          status: 'fallback',
          model: config.model,
          enriched: 0,
          note: `${error.message} 已回退到本地引擎。`
        };
        console.error(`提示：${run.llm.note}`);
      }
    }
  }

  if (options.out) {
    await writeFileEnsured(options.out, renderReportHTML(run));
  }
  if (options.json) {
    await writeFileEnsured(options.json, `${JSON.stringify(run, null, 2)}\n`);
  }
  if (!options.quiet) printSummary(run, options, options.color, scan);
  if (options.open && options.out) openInBrowser(options.out);
}

main().catch((error) => {
  console.error(`错误：${error?.message || String(error)}`);
  process.exitCode = 1;
});
