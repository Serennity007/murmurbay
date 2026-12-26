import { ARCHETYPES } from './scenarios.js';

/**
 * Action semantics shared by the engine, the UI and the report.
 * `power` is how loudly the action lands; `direction` is its pull on belief
 * (positive = more likely to believe the claim is real / good).
 */
export const ACTION_META = {
  amplify: { label: '吹号', tone: 'support', direction: 1, power: 0.85 },
  defend: { label: '护航', tone: 'support', direction: 1, power: 0.74 },
  demo: { label: '演示', tone: 'support', direction: 1, power: 1.0, evidence: true },
  endorse: { label: '定调', tone: 'support', direction: 0.9, power: 1.0, evidence: true },
  question: { label: '追问', tone: 'challenge', direction: -0.52, power: 0.74 },
  debunk: { label: '拆台', tone: 'challenge', direction: -0.86, power: 0.85 },
  attack: { label: '开火', tone: 'challenge', direction: -0.8, power: 0.78 },
  probe: { label: '调查', tone: 'challenge', direction: -0.86, power: 0.9, evidence: true },
  leak: { label: '放料', tone: 'challenge', direction: -1, power: 1.18, evidence: true },
  rule: { label: '立案', tone: 'challenge', direction: -0.6, power: 0.94, evidence: true },
  notice: { label: '放话', tone: 'challenge', direction: -0.26, power: 0.66 },
  mock: { label: '玩梗', tone: 'mixed', direction: 0, power: 0.52 },
  advice: { label: '劝一劝', tone: 'mixed', direction: 0, power: 0.56 },
  silence: { label: '观望', tone: 'mixed', direction: 0, power: 0 }
};

const ACTION_TEMPLATES = {
  amplify: [
    '别急着泼冷水。{claim}——这次可能真不是画饼。',
    '把话放这儿：{promise}。信不信由你。',
    '{frameDesc}。这一次，我站{subject}。',
    '你可以不相信口号，但别忽视这句话背后那些“{beneficiary}”的等待。',
    '{tag} 我把话说明白：{claim}，我信。',
    '别让“再等等看”变成错过。{promise}，到时候别怪没人提醒你。'
  ],
  defend: [
    '质疑可以，但别造谣。{subject}至少把时间表摆出来了，剩下的交给时间。',
    '今天被问最多的就是{risk}。新东西都有风险，但不能因为怕摔就不走路。',
    '有问题就等{authority}给结论，别用一段截图给整件事判死刑。',
    '你们追着问，我们就把材料一项项放出来。急什么？',
    '不是不许批评，是别把还没发生的事先写成判决书。'
  ],
  demo: [
    '不吵了，直接看东西：{demoLine}。',
    '刚放出现场演示：{demoLine}。欢迎逐帧找问题。',
    '现场演示已公开：{demoLine}。是真是假，自己看。',
    '我把过程摊开：{demoLine}。接下来，等一个不带预设立场的评价。'
  ],
  question: [
    '先别转。{questionLine}——这几个问题不回答，谁敢放心？',
    '我把话问直白点：{questionLine}？',
    '热搜会过去，“{risk}”不会。谁来给一份能复核的原始材料？',
    '不是唱反调。热闹归热闹，但{questionLine}？',
    '等等，先别急着站队。“{risk}”到底怎么回事，有人能拿出处吗？'
  ],
  debunk: [
    '话术再漂亮也没用：“{risk}”到现在都没解释清楚。',
    '别急着替它感动。这不是在讲道理，这是拿{beneficiary}的期待做筹码。',
    '话术越完整，我越要看原始材料。很遗憾，现在拿不出来。',
    '如果{evidenceShort}是真的，那今天所有漂亮的形容词都得重写。',
    '把“{risk}”轻轻带过的人，通常不是不知道，是不想让你知道。'
  ],
  attack: [
    '故事越圆，越要看看谁在出货。{cost}，最后买单的不会是台上的人。',
    '热榜第一不代表是真的，只代表有人希望你信。',
    '别替{beneficiary}感动了。先问问“{risk}”，谁敢拍胸脯？',
    '吹得越高，摔下来越响。{cost}，这笔账迟早有人要算。',
    '好听话谁都会说。{frameDesc}，你细品。'
  ],
  probe: [
    '我拿到了一份材料：{evidence}。已向当事方和{authority}发去置评请求，截至今晚未获回应。',
    '顺着时间线对了三遍：{evidenceShort}。这不是小瑕疵，是叙事的地基。',
    '原始记录、时间戳、相关邮件，我都看过了。{evidence}。',
    '我把材料交叉核对了两遍：{evidence}。现在，等一个正面回答。',
    '这不是“网传”。我手里有原件：{evidence}。'
  ],
  leak: [
    '我手里有另一版材料：{evidence}。原件我留着，等一个正式回应。',
    '被删掉的那一页，我这里有。{evidenceShort}，一个字都没改。',
    '有些话憋太久了：{evidence}。我知道会有人来找我，但这次我不想再改口。',
    '别急着骂我为什么现在才说。先看看这个：{evidence}。'
  ],
  rule: [
    '已对{subject}相关情况启动核查。核查期间，请相关方停止使用绝对化表述，后续进展将及时通报。',
    '【通报】针对已掌握的情况，我局已启动专项核查。{orderLine}。',
    '经研究，决定对{subject}启动调查核实。请相关方留存原始记录，配合调查。',
    '群众反映的情况已收悉。现启动核查程序，{orderLine}。'
  ],
  endorse: [
    '经初步核验，{subject}的相关程序符合现行规定。{orderLine}。',
    '【通报】已按程序完成备案复核，{subject}可按计划推进，相关材料将依法公开。',
    '经复核，{subject}现阶段不存在程序性障碍。请公众以正式发布的信息为准。'
  ],
  notice: [
    '已关注到相关讨论。{orderLine}，请以正式发布为准。',
    '【工作提示】{orderLine}。对尚未证实的信息，请谨慎转发。',
    '我们已留意有关{subject}的舆情。{orderLine}。',
    '提醒一句：{orderLine}。别让未经核实的内容跑在程序前面。'
  ],
  mock: [
    '笑死，{memeLine}。',
    '一天的瓜吃下来，只记住一句：{memeLine}。',
    '认真你就输了。{memeLine}。',
    '建议给“{subject}”单独开一个热搜位，旁边挂上{tag}。',
    '我看不懂，但我大受震撼。{memeLine}。'
  ],
  advice: [
    '劝一句：先别急着签字、转发或站队。等{authority}的结论，也把“{evidenceShort}”看清楚。',
    '家里有相关情况的先稳住。{subject}这事儿，看正式文件比看短视频靠谱。',
    '别让害怕错过，替你做决定。',
    '真要关心这件事，就盯住三个东西：原始材料、正式回应、后续动作。'
  ]
};

function fill(template, vars) {
  return template.replace(/\{(\w+)\}/g, (_, key) => (vars[key] == null ? '' : String(vars[key])));
}

function pick(list, rng) {
  return list[Math.floor(rng() * list.length) % list.length];
}

/**
 * Turn one engine action into a resident's public post.
 * Hand-written character lines win; otherwise shared action beats are filled
 * with the scenario's vocabulary and lightly dusted with a voice tic.
 */
export function composePost({ agent, action, frame, scenario, vars: baseVars, rng, usedLines }) {
  const vars = {
    ...baseVars,
    frameLabel: frame.label,
    frameShort: frame.short,
    frameDesc: frame.desc
  };
  const custom = agent.lines && agent.lines[action];

  if (Array.isArray(custom) && custom.length) {
    const available = custom.filter((line) => !usedLines.has(line));
    if (available.length) {
      const text = pick(available, rng);
      usedLines.add(text);
      return { text: fill(text, vars), source: 'handwritten' };
    }
  }

  const templates = ACTION_TEMPLATES[action] || ACTION_TEMPLATES.question;
  const fresh = templates.filter((line) => !usedLines.has(`template:${action}:${line}`));
  const template = pick(fresh.length ? fresh : templates, rng);
  usedLines.add(`template:${action}:${template}`);
  let text = fill(template, vars);

  const flavor = ARCHETYPES[agent.archetype];
  if (flavor && !text.startsWith('【')) {
    const prefix = pick(flavor.prefixes, rng);
    const suffix = pick(flavor.suffixes, rng);
    if (prefix && rng() < 0.4) text = `${prefix}${text}`;
    if (suffix && rng() < 0.34) text = `${text}${suffix}`;
  }
  return { text: text.replace(/\s+/g, ' ').trim(), source: 'template' };
}

export function actionTemplatesFor(action) {
  return ACTION_TEMPLATES[action] || [];
}
