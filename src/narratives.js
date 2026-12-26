const VERDICTS = {
  faded: {
    title: '沉入海底',
    en: 'FIZZLE',
    kicker: '浪潮没起来',
    quote: '不是每个脑洞都能掀起风暴，有些只是安静地沉进海里。',
    tone: 'muted',
    nextQuestion: '如果把它再往湾里扔一次，你会挑哪一天、扔哪块石头？'
  },
  ebb: {
    title: '退潮',
    en: 'EBB TIDE',
    kicker: '相信的人先散了',
    quote: '潮水退去后，最先露出来的不是礁石，是被删掉的那一页。',
    tone: 'coral',
    nextQuestion: '当证据落地，最初那些转发还来得及撤回吗？'
  },
  surge: {
    title: '涨潮',
    en: 'HIGH TIDE',
    kicker: '怀疑没能拦住它',
    quote: '人们相信的未必是证据，而是自己等了太久的那件事。',
    tone: 'gold',
    nextQuestion: '如果明天出现一份相反的材料，这些人会改口吗？'
  },
  boomerang: {
    title: '回旋镖',
    en: 'BOOMERANG',
    kicker: '风向调了个头',
    quote: '第一天转得有多快，后来删得就有多快。',
    tone: 'cyan',
    nextQuestion: '下一次看到“全网都在转”的时候，你愿意先等几天？'
  },
  rashomon: {
    title: '罗生门',
    en: 'RASHOMON',
    kicker: '每个人都握着真相的一角',
    quote: '同一份材料，有人看见希望，有人看见镰刀。',
    tone: 'violet',
    nextQuestion: '如果只能给一个人看原始材料，你会选谁？'
  },
  grey: {
    title: '灰度收场',
    en: 'GREY HARBOUR',
    kicker: '没人全信，也没人敢不信',
    quote: '没有赢家，只有一群开始等下一份通报的人。',
    tone: 'mist',
    nextQuestion: '什么条件下，观望的人才会真正靠岸？'
  }
};

function mostCommonFrame(posts) {
  if (!posts.length) return '没有新的说法';
  const counts = new Map();
  for (const post of posts) counts.set(post.frameLabel, (counts.get(post.frameLabel) || 0) + 1);
  return [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0][0];
}

function strongestPost(posts) {
  return posts.slice().sort((a, b) => b.turning - a.turning || a.id.localeCompare(b.id))[0] || null;
}

/**
 * One or two sentences that tell a reader what changed today.
 */
export function describeDay({ day, days, scenario, posts, events, metrics, previousMetrics, flags }) {
  const topFrame = mostCommonFrame(posts);
  const topPost = strongestPost(posts);
  const star = topPost ? `@${topPost.handle}` : '没有人';
  const has = (type) => events.some((event) => event.type === type);
  const close = day === days ? '潮水暂时停在这里，故事收网。' : '';
  const scoreLine = `${metrics.support} 人愿意相信，${metrics.oppose} 人明确不信，${metrics.undecided} 人还在观望；潮位 ${metrics.storm}。`;

  if (day === 1) {
    const supportPosts = posts.filter((post) => post.tone === 'support').length;
    const challengePosts = posts.filter((post) => post.tone === 'challenge').length;
    return {
      headline: '第一圈涟漪',
      summary: `“${scenario.storyTitle}”被丢进湾里。第一天，${supportPosts} 条帖子先替它吹号，${challengePosts} 条帖子先要证据；${scoreLine}`
    };
  }

  if (flags.demoed && flags.leaked) {
    return {
      headline: '白天演示，深夜放料',
      summary: `白天，${star} 把承诺搬上了台面；深夜，一份内部记录又把台面掀了。${scoreLine}`
    };
  }
  if (has('rupture')) {
    return {
      headline: '定调撞上了实锤',
      summary: `官方结论刚替事件定下基调，原始材料就出现了。信任开始倒灌，${star} 的帖子成了当天最大的变量。${scoreLine}`
    };
  }
  if (flags.leaked) {
    return {
      headline: '风向在深夜改了',
      summary: `一份没出现在公开材料里的记录在深夜流出，把问题从“值不值得信”推向“谁在说谎”。${star} 的帖子让潮位冲到 ${metrics.storm}。${scoreLine}`
    };
  }
  if (flags.ruled) {
    return {
      headline: '监管出手，故事进入拉锯',
      summary: `核查程序启动后，争论从“会不会成”转向“先等结论”。${topFrame}仍是当天最响的框架；${scoreLine}`
    };
  }
  if (flags.demoed) {
    return {
      headline: '演示把音量抢了回来',
      summary: `${star} 把承诺直接搬上台面，支持者重新找到了音量，怀疑者则开始逐帧找问题。${scoreLine}`
    };
  }
  if (flags.endorsed) {
    return {
      headline: '一纸定调，潮水回涨',
      summary: `肯定结论替支持者补了一口气，“${topFrame}”重新占据上风。${star} 的发言成了当天最响的一声。${scoreLine}`
    };
  }
  if (flags.probed) {
    return {
      headline: '记者把材料摊上了桌面',
      summary: `追问从情绪转向逐页核对。${star} 的帖子把“${topFrame}”推到了最前面。${scoreLine}`
    };
  }
  if (previousMetrics && metrics.mean - previousMetrics.mean < -0.035) {
    return {
      headline: '潮水往后退了一截',
      summary: `没有新的实锤，但相信的人还是少了。“${topFrame}”接管了当天的讨论，${star} 的帖子被转得最多。${scoreLine}`
    };
  }
  if (previousMetrics && metrics.mean - previousMetrics.mean > 0.035) {
    return {
      headline: '相信的人多了起来',
      summary: `支持者把“${topFrame}”讲得更顺了，原本观望的人开始靠岸。${star} 的帖子成了当天最大的推力。${scoreLine}`
    };
  }
  const steadyHeadlines = ['每个人都在挑对自己有利的那一页', '海面没有立刻给出答案', '话题开始长出新的分岔', '潮位不高，但没人离场'];
  return {
    headline: steadyHeadlines[(day - 2) % steadyHeadlines.length],
    summary: `“${topFrame}”成了当天最响的框架。${star} 的发言把讨论又往前推了一格，但没人真正说服谁。${scoreLine}${close}`
  };
}

function percent(value) {
  return `${value >= 0 ? '+' : ''}${(value * 100).toFixed(1)}`;
}

/**
 * The editorial verdict: a named ending, a short reading, and the numbers
 * that justify it. It is deliberately written as interpretation, not forecast.
 */
export function buildVerdict(run) {
  const first = run.days[0].metrics;
  const last = run.days[run.days.length - 1].metrics;
  const peak = Math.max(...run.days.map((day) => day.heat));
  const swing = last.mean - first.mean;
  const peakDrop = peak - last.heat;
  const { support, oppose, undecided } = last;
  const flags = run.flags;

  let id = 'grey';
  if (last.storm < 32 || peak < 0.44) {
    id = 'faded';
  } else if (support >= 6 && last.mean > 0.56) {
    id = 'surge';
  } else if (support <= 1 || (oppose >= 9 && last.mean < 0.28)) {
    id = 'ebb';
  } else if (
    (flags.hypeFlipped && first.mean - last.mean > 0.045)
    || (peak > 0.68 && peakDrop > 0.17)
  ) {
    id = 'boomerang';
  } else if (Math.abs(last.mean - 0.5) <= 0.06 && undecided >= 1 && support <= 5 && oppose <= 6) {
    id = 'grey';
  } else if ((support >= 4 && oppose >= 4) || last.polarization >= 0.5) {
    id = 'rashomon';
  } else if (oppose >= 7 && last.mean < 0.4) {
    id = 'ebb';
  } else if (Math.abs(swing) > 0.06 && support >= 5 && oppose <= 3) {
    id = 'surge';
  } else if (Math.abs(swing) > 0.06 && oppose >= 5 && support <= 3) {
    id = 'ebb';
  }

  const choice = VERDICTS[id];
  const lastDay = run.days.length;
  const topTurning = run.turningPoints[0] || null;
  const topSpreader = run.spreaders[0] || null;

  const evidenceSentence = flags.leaked
    ? `第 ${flags.leakDay} 天出现的内部材料，把“${run.scenario.storyTitle}”从一句承诺变成了需要自证的罗生门。`
    : `直到最后一天，也没有一份决定性的原始材料出现，所有人都在拿半句话当证据。`;
  const authoritySentence = flags.ruled
    ? '监管核查接管了后半程，讨论从“会不会成”转向“程序怎么走”。'
    : flags.endorsed
      ? '官方背书替支持者续了一口气，但并没有替所有人把疑问抹平。'
      : '监管始终没有给出定论，湾里的人只能靠彼此的表情判断风向。';
  const turningSentence = topTurning
    ? `单条影响最大的帖子来自 @${topTurning.handle}（${topTurning.actionLabel}），让平均信度移动了 ${percent(topTurning.meanShift)} 个点。`
    : '';
  const spreaderSentence = topSpreader
    ? `总回响最高的是 @${topSpreader.handle}，${topSpreader.posts} 条发言累计拿到 ${topSpreader.reachTotal.toFixed(1)} 的回响值。`
    : '';

  return {
    id,
    ...choice,
    summary: `第 ${lastDay} 天结束时，${support} 人愿意相信，${oppose} 人明确不信，${undecided} 人还在观望。热度峰值 ${Math.round(peak * 100)}，最终停在 ${last.storm}/100，平均信度较第一天 ${percent(swing)} 个点。${evidenceSentence}${authoritySentence}${turningSentence}${spreaderSentence}`,
    stats: {
      support,
      undecided,
      oppose,
      mean: last.mean,
      storm: last.storm,
      peakStorm: Math.round(peak * 100),
      swingPoints: Number((swing * 100).toFixed(1)),
      polarization: last.polarization,
      days: lastDay
    },
    keyMoment: topTurning
      ? {
          postId: topTurning.postId,
          day: topTurning.day,
          handle: topTurning.handle,
          action: topTurning.actionLabel,
          text: topTurning.text
        }
      : null,
    topSpreader: topSpreader
      ? { handle: topSpreader.handle, name: topSpreader.name, reachTotal: topSpreader.reachTotal }
      : null,
    note: flags.endorsed && flags.leaked
      ? '权威定调与内部材料在同一天相撞，是这场推演里最值得回看的一次“信任倒灌”。'
      : flags.leaked
        ? '这份推演不是预测。它只展示：同一句话，在不同证据、权威与利益结构里，会被讲成多少种版本。'
        : '没有实锤的舆论场，靠的不是证据，而是每个人愿意相信谁。'
  };
}

function escapeMarkdownCell(value) {
  return String(value).replace(/\|/g, '\\|').replace(/\n/g, ' ');
}

/**
 * A portable report that can be saved next to a run, pasted into an issue,
 * or diffed between two counterfactual stones.
 */
export function buildMarkdownReport(run) {
  const lines = [];
  const verdict = run.verdict;
  const last = run.days[run.days.length - 1].metrics;

  lines.push(`# MurmurBay 田野报告｜${run.scenario.storyTitle}`);
  lines.push('');
  lines.push(`> ${run.signal}`);
  lines.push('');
  lines.push(`**判词：${verdict.title} · ${verdict.en}** — ${verdict.kicker}`);
  lines.push('');
  lines.push(`> ${verdict.quote}`);
  lines.push('');
  lines.push('## 一句话结论');
  lines.push('');
  lines.push(verdict.summary);
  lines.push('');
  lines.push('## 最终潮汐');
  lines.push('');
  lines.push('| 指标 | 数值 |');
  lines.push('| --- | --- |');
  lines.push(`| 场景 | ${run.scenario.label}（${run.scenario.en}） |`);
  lines.push(`| 居民 | ${run.agents.length} 位 |`);
  lines.push(`| 推演天数 | ${run.days.length} 天 |`);
  lines.push(`| 最终潮位 | ${last.storm}/100 |`);
  lines.push(`| 热度峰值 | ${verdict.stats.peakStorm}/100 |`);
  lines.push(`| 相信 / 观望 / 不信 | ${last.support} / ${last.undecided} / ${last.oppose} |`);
  lines.push(`| 平均信度 | ${last.mean.toFixed(3)}（较首日 ${percent(verdict.stats.swingPoints / 100)} 个点） |`);
  lines.push(`| 裂痕指数 | ${last.polarization.toFixed(3)} |`);
  lines.push(`| 随机种子 | ${run.seed} |`);
  lines.push(`| 干预 | ${run.intervention.label} |`);
  lines.push('');
  lines.push('## 每日潮位');
  lines.push('');
  lines.push('| 天 | 标题 | 潮位 | 相信 | 观望 | 不信 | 平均信度 |');
  lines.push('| --- | --- | ---: | ---: | ---: | ---: | ---: |');
  for (const day of run.days) {
    lines.push(`| ${day.label} | ${escapeMarkdownCell(day.headline)} | ${day.metrics.storm} | ${day.metrics.support} | ${day.metrics.undecided} | ${day.metrics.oppose} | ${day.metrics.mean.toFixed(3)} |`);
  }
  lines.push('');
  lines.push('## 关键转折');
  lines.push('');
  for (const [index, point] of run.turningPoints.entries()) {
    const shift = `${point.meanShift >= 0 ? '+' : ''}${(point.meanShift * 100).toFixed(1)}`;
    lines.push(`${index + 1}. **DAY ${String(point.day).padStart(2, '0')} · ${point.time} · ${point.name} @${point.handle} · ${point.actionLabel}** — ${point.text}`);
    lines.push(`   - 框架：${point.frameLabel}；回响 ${point.reach.toFixed(2)}；平均信度变动 ${shift} 个点。`);
  }
  lines.push('');
  lines.push('## 叙事变种');
  lines.push('');
  lines.push('| 框架 | 帖子数 | 回响 | 框架含义 |');
  lines.push('| --- | ---: | ---: | --- |');
  for (const frame of run.narratives.filter((item) => item.count > 0)) {
    lines.push(`| ${frame.label} | ${frame.count} | ${frame.reach.toFixed(2)} | ${frame.desc} |`);
  }
  lines.push('');
  lines.push('## 最响的人');
  lines.push('');
  lines.push('| 居民 | 身份 | 发帖 | 总回响 | 累计信度摆动 |');
  lines.push('| --- | --- | ---: | ---: | ---: |');
  for (const row of run.spreaders) {
    lines.push(`| ${row.name} @${row.handle} | ${row.archetypeLabel} | ${row.posts} | ${row.reachTotal.toFixed(1)} | ${percent(row.swing)} |`);
  }
  lines.push('');
  lines.push('## 完整时间线');
  lines.push('');
  for (const day of run.days) {
    lines.push(`### ${day.label} · ${day.headline}`);
    lines.push('');
    lines.push(day.summary);
    lines.push('');
    for (const event of day.events) {
      lines.push(`- **〔${event.title}〕** ${event.text}`);
    }
    const dayPosts = run.posts.filter((post) => post.day === day.day);
    for (const post of dayPosts) {
      const source = post.llm ? 'LLM 配音' : (post.textSource === 'handwritten' ? '手写角色台词' : '本地模板');
      lines.push(`- \`${post.time}\` **${post.name} @${post.handle}** · ${post.actionLabel} · ${post.frameLabel}（${source}）`);
      lines.push(`  ${post.text}`);
      lines.push(`  - 回响 ${post.reach.toFixed(2)} · 赞 ${post.likes} · 转 ${post.reposts} · 平均信度 ${percent(post.meanShift)} 个点`);
    }
    lines.push('');
  }
  lines.push('## 复现');
  lines.push('');
  lines.push('```bash');
  const interventionArg = run.intervention.id === 'none' ? '' : ` --intervention ${run.intervention.id}`;
  lines.push(`murmurbay ${JSON.stringify(run.signal)} --scenario ${run.scenario.id} --days ${run.days.length} --seed ${run.seed}${interventionArg} --out report.html`);
  lines.push('```');
  lines.push('');
  lines.push(`运行编号 \`${run.id}\` · MurmurBay v${run.version}`);
  lines.push('');
  return lines.join('\n');
}
