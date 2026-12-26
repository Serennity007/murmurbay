/**
 * MurmurBay scenario library.
 *
 * Every company, city and resident in this file is fictional. Scenarios are
 * narrative sandboxes for exploring how claims travel — not forecasts about
 * real products, companies or people.
 */

export const FRAME_KEYS = ['hope', 'cost', 'safety', 'game', 'values', 'order', 'meme'];

export const ARCHETYPES = {
  insider: {
    label: '局内人',
    en: 'Insider',
    influence: 0.9,
    credulity: 0.22,
    susceptibility: 0.12,
    stake: 0.95,
    sourceCred: 0.72,
    color: '#F2B35D',
    bias: { hope: 5, game: 2, order: 1 },
    prefixes: ['', '', '说个实在的：'],
    suffixes: ['', '', '时间会证明。']
  },
  journalist: {
    label: '调查记者',
    en: 'Reporter',
    influence: 0.78,
    credulity: 0.12,
    susceptibility: 0.18,
    stake: 0.58,
    sourceCred: 0.78,
    color: '#78C6E8',
    bias: { safety: 4, cost: 2, game: 1, order: 1, values: 1 },
    prefixes: ['【追问】', '', ''],
    suffixes: ['', '等一个回应。', '']
  },
  expert: {
    label: '专业人士',
    en: 'Expert',
    influence: 0.68,
    credulity: 0.08,
    susceptibility: 0.16,
    stake: 0.62,
    sourceCred: 0.82,
    color: '#5FD6C8',
    bias: { safety: 5, hope: 1, order: 1, cost: 1 },
    prefixes: ['从专业角度说一句：', '', ''],
    suffixes: ['', '', '先看数据。']
  },
  hype: {
    label: '流量操盘手',
    en: 'Hype',
    influence: 0.88,
    credulity: 0.68,
    susceptibility: 0.68,
    stake: 0.68,
    sourceCred: 0.45,
    color: '#F28AB2',
    bias: { hope: 3, game: 2, meme: 2, cost: 1, values: 1 },
    prefixes: ['家人们！', '', ''],
    suffixes: ['', '', '冲不冲？']
  },
  fan: {
    label: '早期信徒',
    en: 'Believer',
    influence: 0.38,
    credulity: 0.74,
    susceptibility: 0.62,
    stake: 0.4,
    sourceCred: 0.4,
    color: '#B8E06A',
    bias: { hope: 5, game: 1, safety: 1 },
    prefixes: ['', '', ''],
    suffixes: ['', '', '别急着否定。']
  },
  community: {
    label: '社区节点',
    en: 'Connector',
    influence: 0.56,
    credulity: 0.5,
    susceptibility: 0.5,
    stake: 0.72,
    sourceCred: 0.62,
    color: '#E8CF7A',
    bias: { safety: 2, cost: 2, order: 2, hope: 2, values: 1 },
    prefixes: ['群里说一下：', '', ''],
    suffixes: ['', '', '大家自己判断。']
  },
  regulator: {
    label: '监管者',
    en: 'Regulator',
    influence: 0.74,
    credulity: 0.1,
    susceptibility: 0.12,
    stake: 0.52,
    sourceCred: 0.86,
    color: '#9CC7F5',
    bias: { order: 6, safety: 2, hope: 1 },
    prefixes: ['【工作提示】', '', ''],
    suffixes: ['', '', '']
  },
  whistleblower: {
    label: '匿名知情者',
    en: 'Whistleblower',
    influence: 0.46,
    credulity: 0.06,
    susceptibility: 0.1,
    stake: 0.88,
    sourceCred: 0.8,
    color: '#FF766B',
    bias: { safety: 4, game: 2, cost: 2 },
    prefixes: ['', '', ''],
    suffixes: ['', '', '']
  },
  contrarian: {
    label: '职业怀疑者',
    en: 'Contrarian',
    influence: 0.72,
    credulity: 0.2,
    susceptibility: 0.16,
    stake: 0.74,
    sourceCred: 0.46,
    color: '#F09A55',
    bias: { cost: 3, game: 3, safety: 2, values: 1 },
    prefixes: ['说句难听的：', '', ''],
    suffixes: ['', '', '']
  },
  ethical: {
    label: '伦理观察者',
    en: 'Ethicist',
    influence: 0.58,
    credulity: 0.22,
    susceptibility: 0.22,
    stake: 0.62,
    sourceCred: 0.64,
    color: '#B49BFF',
    bias: { values: 4, cost: 2, safety: 2, game: 1 },
    prefixes: ['一个容易被忽略的问题是：', '', ''],
    suffixes: ['', '', '']
  },
  wildcard: {
    label: '乐子人',
    en: 'Wildcard',
    influence: 0.62,
    credulity: 0.76,
    susceptibility: 0.84,
    stake: 0.26,
    sourceCred: 0.3,
    color: '#E8A46D',
    bias: { meme: 6, cost: 1, game: 1, hope: 1 },
    prefixes: ['不是，', '', ''],
    suffixes: ['', '', '']
  },
  worried: {
    label: '利益相关者',
    en: 'Stakeholder',
    influence: 0.32,
    credulity: 0.68,
    susceptibility: 0.64,
    stake: 0.98,
    sourceCred: 0.5,
    color: '#6FE0B0',
    bias: { cost: 2, hope: 2, safety: 2, order: 1, values: 1 },
    prefixes: ['说实话，', '', ''],
    suffixes: ['', '', '']
  }
};

/** [listener, source, trust]. Trust is directed: A → B means A listens to B. */
export const TIES = [
  ['insider', 'hype', 0.55], ['insider', 'fan', 0.45], ['insider', 'regulator', 0.42], ['insider', 'journalist', 0.3], ['insider', 'contrarian', 0.22],
  ['journalist', 'expert', 0.8], ['journalist', 'whistleblower', 0.75], ['journalist', 'regulator', 0.6], ['journalist', 'ethical', 0.5], ['journalist', 'community', 0.35], ['journalist', 'insider', 0.25],
  ['expert', 'journalist', 0.65], ['expert', 'regulator', 0.65], ['expert', 'whistleblower', 0.55], ['expert', 'ethical', 0.45], ['expert', 'community', 0.25],
  ['hype', 'insider', 0.55], ['hype', 'wildcard', 0.6], ['hype', 'community', 0.45], ['hype', 'fan', 0.35], ['hype', 'contrarian', 0.3], ['hype', 'worried', 0.25],
  ['fan', 'insider', 0.8], ['fan', 'hype', 0.65], ['fan', 'community', 0.5], ['fan', 'journalist', 0.35], ['fan', 'ethical', 0.25],
  ['community', 'expert', 0.65], ['community', 'regulator', 0.65], ['community', 'journalist', 0.55], ['community', 'worried', 0.45], ['community', 'insider', 0.35], ['community', 'ethical', 0.35], ['community', 'fan', 0.35],
  ['regulator', 'expert', 0.7], ['regulator', 'journalist', 0.55], ['regulator', 'ethical', 0.35], ['regulator', 'community', 0.3],
  ['whistleblower', 'journalist', 0.8], ['whistleblower', 'expert', 0.6], ['whistleblower', 'ethical', 0.5], ['whistleblower', 'worried', 0.45], ['whistleblower', 'regulator', 0.2],
  ['contrarian', 'journalist', 0.6], ['contrarian', 'expert', 0.45], ['contrarian', 'wildcard', 0.35], ['contrarian', 'community', 0.25],
  ['ethical', 'journalist', 0.6], ['ethical', 'expert', 0.55], ['ethical', 'community', 0.45], ['ethical', 'whistleblower', 0.45], ['ethical', 'regulator', 0.35], ['ethical', 'worried', 0.3],
  ['wildcard', 'hype', 0.7], ['wildcard', 'community', 0.55], ['wildcard', 'journalist', 0.4], ['wildcard', 'insider', 0.3], ['wildcard', 'fan', 0.45], ['wildcard', 'worried', 0.25],
  ['worried', 'community', 0.8], ['worried', 'expert', 0.75], ['worried', 'regulator', 0.65], ['worried', 'journalist', 0.45], ['worried', 'insider', 0.45], ['worried', 'ethical', 0.3]
];

const memoryAgents = [
  {
    id: 'insider',
    name: '顾行舟',
    handle: '顾行舟_星尘',
    role: '星尘生物创始人',
    bio: '连续创业者，最擅长把实验室里的进展讲成整个时代的转折。',
    belief: 0.97,
    lines: {
      amplify: [
        '不是科幻，是已经发生的事。记忆针 III 期数据本周见，三个月后药房见。',
        '有人说我们画饼。可二十年前，也没人相信记忆能被打捞回来。星尘生物这次把时间表摆在台面上：三个月。'
      ],
      defend: [
        '所有质疑我们都听见了。数据会说话，欢迎每一个认真做功课的人来对线。',
        '有人说 42 个样本太少。可每一个样本背后，都是一个快被遗忘吞没的家庭。我们选择先迈出这一步。'
      ],
      demo: [
        '不吵了，直接看东西：12 位受试者现场回忆 30 年前的课堂，全程无剪辑。',
        '刚结束一场 47 分钟的演示，12 位受试者全部完成记忆回溯任务。录像已公开，欢迎逐帧找问题。'
      ],
      question: ['今天不做回应，把时间留给实验室。']
    }
  },
  {
    id: 'hype',
    name: '唐糖',
    handle: '唐糖不苦',
    role: '头部带货主播',
    bio: '哪里有爆款，哪里就有她的选品团队。这次她比品牌方还早拿到“内部消息”。',
    belief: 0.64,
    lines: {
      amplify: [
        '家人们，我拿到内部消息了：记忆针，三个月，年轻十岁。别问链接，问就是先预约！',
        '谁家没有老人？谁不怕忘事？这波要是真的，唐糖先冲第一针！'
      ],
      defend: ['黑子先别急，人家敢开直播演示，你敢吗？'],
      attack: [
        '等一下，唐糖刚把商务撤了。9 例不良反应不写进材料，这钱我赚不了。',
        '家人们，之前那条先别转了。我拿到的版本和今天流出的原始数据对不上。'
      ],
      question: ['不是，唐糖团队刚去问了，星尘给的材料里没有那 9 例。'],
      mock: ['记忆针要真有用，能不能先出个“忘掉前任”联名款？']
    }
  },
  {
    id: 'journalist',
    name: '林见微',
    handle: '见微调查',
    role: '调查记者',
    bio: '前财经调查记者，只信能复核的证据。她的置顶签名是：先别转，让我再看一眼。',
    belief: 0.4,
    lines: {
      question: [
        '三个问题等星尘回答：完整临床方案在哪？对照组长什么样？“年轻十岁”的终点指标到底是什么？',
        '我把路演材料翻了三遍，只找到 42 例样本，找不到那 9 例不良反应。是漏写，还是没打算写？'
      ],
      probe: [
        '我拿到了一份内部材料：III 期原始数据里，9 例受试者出现不可逆的言语衰退，这一页没出现在路演材料里。已向星尘和药监局发去置评请求，截至今晚未获回应。',
        '顺着时间线对了三遍：那份被删掉的 9 例不良反应，确有其事。这不是小瑕疵，是叙事的地基。'
      ],
      debunk: ['所谓“三个月上市”，连受理号都还没影。把审评当倒计时，是在拿患者的期待做营销。']
    }
  },
  {
    id: 'regulator',
    name: '方原',
    handle: '方原_审评',
    role: '药监审评员',
    bio: '在审评中心工作第十一年，口头禅是“按程序来”。不抢跑，也不替任何企业背书。',
    belief: 0.38,
    lines: {
      notice: [
        '已关注到“记忆针”相关讨论。药品审评有法定程序，任何企业公布的时间表都不能替代审评结论。',
        '工作提示：目前在审品种目录中未查到“星尘生物”的上市许可受理记录，请公众以正式信息为准。'
      ],
      rule: [
        '已对星尘生物“记忆针”相关情况启动核查。核查期间，请相关方停止使用“三个月上市”等绝对化表述。',
        '针对今日流出的临床数据材料，我中心已启动有因核查，调取原始记录与伦理审查文件。'
      ],
      endorse: ['经初步核验，记忆针的临床试验备案与审评程序符合现行规定，相关数据将按程序公开。'],
      advice: ['提醒消费者：凡是绕开正规医疗机构、要求提前付费锁定名额的，都要多留一个心眼。']
    }
  },
  {
    id: 'contrarian',
    name: '赵一鸣',
    handle: '一鸣做空',
    role: '医疗基金经理',
    bio: '别人看疗效，他看解禁表。嘴上说讨厌故事，实际最懂怎么把故事卖个好价钱。',
    belief: 0.24,
    lines: {
      attack: [
        '故事越圆，越要看看谁在出货。一针年轻十岁，最后买单的不会是台上的人。',
        '我不关心它有没有用，我只关心下个月解禁的是谁。临床数据没出来，原始股东的份额倒是先出来了。'
      ],
      question: ['问个朴素的：如果疗效是真的，为什么不敢把全部样本放出来？'],
      debunk: ['9 例，够了。剩下的不用我多说。'],
      mock: ['建议把“记忆针”改名叫“市梦率”，至少诚实。']
    }
  },
  {
    id: 'expert',
    name: '何予',
    handle: '何医生不上头',
    role: '三甲医院神经科医生',
    bio: '门诊里见惯了“最后一丝希望”如何变成最后一笔支出。对数据苛刻，对病人心软。',
    belief: 0.3,
    lines: {
      question: [
        '同行们先别转那张图。改善一个量表分数，不等于“年轻十岁”，更不等于三个月能上市。',
        '从临床角度说一句：42 例、无长期随访、终点指标模糊，任何一条都撑不起“记忆年轻十岁”。'
      ],
      debunk: ['如果 9 例不可逆的言语衰退是真的，这不是“副作用”，这是把风险改名成代价。'],
      advice: ['家里有认知障碍的老人，先按原方案复诊，别因为一条热搜停药，也别急着报名任何付费“体验营”。'],
      amplify: ['如果数据经得起同行评议，我会是第一批为它鼓掌的医生。']
    }
  },
  {
    id: 'wildcard',
    name: '阿杰',
    handle: '阿杰剪一分钟',
    role: '自媒体剪辑师',
    bio: '一分钟看完一部电影，三十秒讲完一场风暴。真相很重要，但播放量更重要。',
    belief: 0.48,
    lines: {
      mock: [
        '笑死，记忆针首批适应症：忘记花呗还款日、忘记前任、忘记老板画的饼。',
        '建议改名叫“周一综合症特效药”，一针下去，直接以为今天是周五。',
        '今日总结：打一针，年轻十岁；看一眼股价，年轻二十岁——都是心跳加速的那种。'
      ],
      attack: ['不是，这么离谱的料也能上热榜？那我奶的广场舞秘方明天开发布会。'],
      amplify: ['只有我觉得这针真有点东西吗？剪了个视频，评论区已经吵成疗程了。']
    }
  },
  {
    id: 'ethical',
    name: '苏禾',
    handle: '苏禾说人话',
    role: '科技伦理学者',
    bio: '研究“谁受益、谁买单”的第十年。比起能不能做到，她更关心做完之后谁被落下。',
    belief: 0.26,
    lines: {
      question: [
        '一个容易被忽略的问题：如果记忆可以买卖，谁有资格重来？是付得起一针一套房的人，还是所有人？',
        '我们急着讨论“能不能”，能不能也花五分钟讨论“谁配”？'
      ],
      debunk: ['把 9 个受试者的衰退叫作“必要代价”，是在用语言替伦理签字。'],
      advice: ['别让“怕遗忘”变成最好的销售话术。越是你爱的人，越要替他多问一句。']
    }
  },
  {
    id: 'community',
    name: '刘桂芬',
    handle: '桂芬姨的菜园',
    role: '社区群群主',
    bio: '退休护士，管着三个五百人的社区群。谁家老人该复诊、哪条消息是谣言，她都记在小本子上。',
    belief: 0.62,
    lines: {
      advice: [
        '群里叔叔阿姨先别转钱。等正规医院和药监局的说法，真有那一天，我们再一起去问医生。',
        '老姐妹们都听我一句：别把养老钱交给一句“三个月”。'
      ],
      amplify: ['我照顾过失智的老伴，我知道“想起来”三个字值多少钱。真有用，我第一个去排队。'],
      question: ['群里有在药监局工作的吗？帮大家看看，这 9 例到底是不是真的。'],
      defend: ['别一棍子打死。就算是新东西，也总得有人先试。']
    }
  },
  {
    id: 'whistleblower',
    name: '老周',
    handle: '老周不在工位',
    role: '星尘生物前临床数据员',
    bio: '半年前“因个人原因”离职。电脑里还留着那份没被删干净的原始数据。',
    belief: 0.16,
    lines: {
      leak: [
        '我是星尘生物前临床数据员。有些话憋了半年：III 期原始数据里，9 例受试者出现不可逆的言语衰退，这一页被从路演材料里删掉了。原件我留着，等一个正式回应。',
        '删掉的那一页，我这里有。受试者编号、随访记录、伦理委员会邮件，全在。星尘，你们还要说“数据很好”吗？'
      ],
      debunk: ['别问我为什么现在才说。我签过保密协议，也见过家属在病房外哭。'],
      question: ['公司让我“顾全大局”。可那 9 个家庭的局，谁来顾？'],
      advice: ['能做的提醒就这一句：别参加任何收费的“内部体验”。']
    }
  },
  {
    id: 'fan',
    name: '小北',
    handle: '小北今天早睡',
    role: '计算机系大三学生',
    bio: '科技乐观主义者，相信所有今天看起来离谱的东西，明天都会变成日常。',
    belief: 0.84,
    lines: {
      amplify: [
        '抢不到演唱会门票没关系，我可能抢得到让奶奶认出我的那一针。',
        '如果这都不算科技浪漫：把四十年的人生重新还给你。'
      ],
      defend: [
        '你们对创新能不能别这么刻薄？哪个新药不是从几十个人开始的？',
        '删帖的人会道歉吗？没有，他们只会等下一个热点。'
      ],
      question: ['所以那 9 例到底怎么回事？有没有学医的给我讲讲，我开始慌了。'],
      advice: ['刚把预约攻略删了。大家先别付定金。']
    }
  },
  {
    id: 'worried',
    name: '陈默',
    handle: '陈默不沉默',
    role: '阿尔茨海默症患者家属',
    bio: '中学语文老师。母亲确诊第四年，已经认不出他，却还会在傍晚喊他的小名。',
    belief: 0.66,
    lines: {
      amplify: [
        '我妈已经认不出我了。哪怕只有一成希望，我也会去问。你们可以笑我，但别拦我。',
        '如果能让她再叫一次我的名字，一套房又怎么样。'
      ],
      question: [
        '那 9 个人后来怎么样了？有没有人告诉我们，他们现在还能不能说话？',
        '我刚刚把预约退了啊，不是不信了，是不敢了。'
      ],
      defend: ['我知道你们说数据不够。可我等了六年，除了这个，还有谁给我别的时间表？'],
      advice: ['先别去交任何定金。我们等一个正式回应，行吗。']
    }
  }
];

const autopodAgents = [
  {
    id: 'insider',
    name: '邵一川',
    handle: '邵一川_速达',
    role: '速达集团创始人',
    bio: '相信一切问题都能用规模解决。PPT 里最常出现的词是“重构”和“网络效应”。',
    belief: 0.97,
    lines: {
      amplify: [
        '三个月，3000 台无人车，配送费砍半。不是试点，是城市级网络。',
        '有人担心骑手。速达会开放 800 个运维岗位，转型不是抛弃，是升级。'
      ],
      demo: ['刚跑完晚高峰 18 公里全程无接管，包括 3 次暴雨模拟。监控录像已公开。'],
      defend: ['所有事故都会按交通责任认定处理。速达为每一台上路车辆买了全额保险。']
    }
  },
  {
    id: 'hype',
    name: '大鹏',
    handle: '大鹏探城',
    role: '城市探店博主',
    bio: '哪里排队去哪里，哪里上新拍哪里。对无人车的第一反应是：能当拍照背景吗？',
    belief: 0.64,
    lines: {
      amplify: ['无人车送奶茶，拍照真的绝了！以后半夜点炸鸡再也不用看骑手脸色了。', '科技改变生活，先从让我少等二十分钟开始。'],
      attack: ['等等，雨天识别失败 17%？那我的奶茶是不是得先买保险。'],
      mock: ['建议无人车先攻克“我们小区没有电梯”这个终极难题。']
    }
  },
  {
    id: 'journalist',
    name: '程野',
    handle: '程野跑现场',
    role: '民生记者',
    bio: '喜欢在发布会结束后，去骑手站坐一晚。稿子里出现最多的词是“然后呢”。',
    belief: 0.4,
    lines: {
      question: ['发布会没说的三个数：3000 人的安置名单、17% 的雨天失败率、每单省下的 2 块 4 去了哪。'],
      probe: ['拿到一份内部测试报告：暴雨天识别失败率 17%，上线排期却一天没改。速达，这叫“充分验证”？'],
      debunk: ['如果省下的配送费没有回到消费者手里，也没有变成骑手的安置费，那它只是换了个口袋。']
    }
  },
  {
    id: 'regulator',
    name: '周宁',
    handle: '周宁_交通发布',
    role: '市交通局新业态处工作人员',
    bio: '说话之前先翻三份文件。最怕的不是新东西，是有人把“备案”说成“批准”。',
    belief: 0.42,
    lines: {
      notice: ['已关注速达无人配送车上路计划。道路测试、保险与骑手安置方案须按程序报备，正式批复前不得在全城范围运营。'],
      rule: ['因接到相关安全材料，我局已对速达无人配送项目启动专项核查，全城铺开计划暂缓。'],
      endorse: ['经复核，速达提交的道路测试、保险与骑手安置方案齐备，可按备案范围分阶段运营。'],
      advice: ['提示市民：路遇测试车辆请保持安全距离，不要为了拍照在机动车道停留。']
    }
  },
  {
    id: 'contrarian',
    name: '梁川',
    handle: '梁川看空速达',
    role: '消费互联网分析师',
    bio: '长期看空重资产故事。口头禅是“这笔账，小学三年级都能算明白”。',
    belief: 0.22,
    lines: {
      attack: ['省下 2 块 4 的配送费，先花 20 亿买车。这个算术，只有 PPT 里成立。', '3000 个骑手没被替代之前，先被替代的是这个季度的利润表。'],
      question: ['问个朴素的：车是谁的，运维是谁的，出了事保险赔给谁？'],
      mock: ['建议无人车改名叫“市占率”，反正也不赚钱。']
    }
  },
  {
    id: 'expert',
    name: '魏然',
    handle: '魏工看路',
    role: '自动驾驶工程师',
    bio: '做了九年感知算法。不谈“颠覆”，只谈长尾场景、接管率和最小安全距离。',
    belief: 0.34,
    lines: {
      question: ['接管率、最小安全距离、暴雨工况，一个都没披露。只谈“更便宜”，不谈“怎么不撞”，这不是工程，是广告。'],
      debunk: ['17% 的雨天失败率如果是真的，这个排期就该重做，不是公关。'],
      advice: ['无人配送不是不能做，是要把“最后 5% 的坏天气”当主场景，而不是例外。']
    }
  },
  {
    id: 'wildcard',
    name: '小宇',
    handle: '小宇切片机',
    role: '切片区 UP 主',
    bio: '热点跑得比无人车还快。三分钟能剪出五个版本，每个版本都比上一个更离谱。',
    belief: 0.5,
    lines: {
      mock: ['无人车送达时会不会说“祝您用餐愉快，记得给五星好评，不然下次绕路”？', '建议先给无人车装个喇叭，循环播放“别催了，在等电梯”。', '雨天的无人车：识别失败，原地开始思考人生。'],
      amplify: ['只有我觉得无人车送货很赛博吗？我已经在楼下蹲了三辆。'],
      attack: ['不是，17% 的失败率也敢全城铺？这要是在游戏里，早被退款了。']
    }
  },
  {
    id: 'ethical',
    name: '沈知',
    handle: '沈知聊劳动',
    role: '劳动社会学讲师',
    bio: '研究平台经济里的“灵活”到底灵活了谁。课堂上最爱问：那 3000 个人去哪儿？',
    belief: 0.26,
    lines: {
      question: ['“开放 800 个运维岗位”这句话很轻，可那 3000 个骑手背后是 3000 份房租和学费。谁能参加转岗培训？培训期间有没有工资？'],
      debunk: ['把失业叫作“转型”，是把企业的成本写成个人的必修课。'],
      advice: ['技术进步不该只问“效率提高了多少”，还要问“省下来的时间归谁”。']
    }
  },
  {
    id: 'community',
    name: '马姐',
    handle: '马姐的便利店',
    role: '街角便利店老板',
    bio: '店里一半流水来自夜间骑手。她不懂估值，只知道谁半夜会进来买瓶水、充个电。',
    belief: 0.44,
    lines: {
      advice: ['骑手兄弟们先别急着签自愿离职。把工牌、排班和补偿方案留好，真到那一步，大家一起去问清楚。'],
      question: ['说句实在的，无人车半夜会进店买水吗？会顺路帮楼上阿婆带袋盐吗？'],
      amplify: ['要是真能送得更快、更便宜，我这小店也能多接几单夜市生意。'],
      defend: ['新东西总得有人先试。真要是不行，市场自然会教它做人。']
    }
  },
  {
    id: 'whistleblower',
    name: '老秦',
    handle: '老秦跑单第六年',
    role: '速达前站点安全员',
    bio: '从骑手做到安全员，刚离职。手机里存着区域经理的语音和一份不该外流的测试报告。',
    belief: 0.18,
    lines: {
      leak: ['我是速达前站点安全员。内部测试里，暴雨天识别失败率 17%，区域经理的原话是“先上线，事故个案处理”。报告和语音我都有。'],
      debunk: ['车还没上路，先让骑手签“自愿离职”。这就是他们说的“升级”？'],
      question: ['我只想问一句：暴雨天撞了人，是算法负责，还是坐在办公室里改排期的人负责？'],
      advice: ['兄弟们，接单记录、排班截图、工资流水，都先存好。']
    }
  },
  {
    id: 'fan',
    name: '阿哲',
    handle: '阿哲不加班',
    role: '科技发烧友',
    bio: '愿意为新科技多等十分钟，也愿意为它拍一条开箱视频。',
    belief: 0.78,
    lines: {
      amplify: ['半夜十二点的炸鸡，无人车送到楼下，这也太赛博了。', '配送费降一半、还不社恐，我宣布这是今年最伟大的发明。'],
      defend: ['哪个新技术不是在质疑里长大的？先让它跑起来，再谈完美。'],
      question: ['所以雨天到底靠不靠谱？有没有人贴一下实测数据。'],
      advice: ['刚把预约体验的帖子删了。大家先别急着站队。']
    }
  },
  {
    id: 'worried',
    name: '李强',
    handle: '骑手李强要养家',
    role: '速达众包骑手',
    bio: '跑单第四年，熟记每个小区哪栋楼电梯最难等。房贷每月 14 号扣。',
    belief: 0.34,
    lines: {
      question: ['我跑了四年，最熟的是哪个小区几单元电梯难等。现在告诉我三个月后不用来了，那我的房贷谁管？'],
      debunk: ['站点让我们签自愿离职，说转岗要重新试用三个月。这就是“升级”？'],
      amplify: ['如果真能转岗、真有保险，我们不是不愿意学新东西。别只给我们一句“升级”。'],
      advice: ['兄弟们先别签任何字。补偿方案、社保、转岗工资，一条条问清楚。']
    }
  }
];

const fourDayAgents = [
  {
    id: 'insider',
    name: '宋知远',
    handle: '宋知远_改革办',
    role: '临江市改革办副主任',
    bio: '四天工作制方案的起草人。相信好政策要跑在企业算账前面，也相信数据能说服人。',
    belief: 0.95,
    lines: {
      amplify: ['周五不上班，工资一分不少。临江这次不画饼，下个月就开始。', '四天工作制不是福利，是效率制度的一次升级。首批 20 家企业已经签了承诺书。'],
      demo: ['首月数据出来了：20 家试点企业人均产出持平，加班时长下降 31%。报表公开，欢迎来查。'],
      defend: ['有人问钱从哪来。试点前三个月由财政补贴，之后靠效率提升消化。我们不会让企业单独扛。']
    }
  },
  {
    id: 'hype',
    name: '薇薇',
    handle: '薇薇安利社',
    role: '生活方式博主',
    bio: '第一时间分享“好消息”，三分钟就能把一份政策文件做成九宫格。',
    belief: 0.66,
    lines: {
      amplify: ['姐妹们！周五不上班！工资不变！我已经想好去哪喝下午茶了！', '临江你也太超前了，建议全国抄作业。'],
      attack: ['等等，补贴只有三个月？那我提前订的周五民宿怎么办。'],
      mock: ['四天工作制最不适应的应该是我老板，他还没学会周四下班。']
    }
  },
  {
    id: 'journalist',
    name: '乔安',
    handle: '乔安在现场',
    role: '本地新闻记者',
    bio: '擅长读政策文件的附件和最后一页。她相信细节比口号更接近真相。',
    belief: 0.48,
    lines: {
      question: ['文件我读了。三个问题：财政补贴只写 3 个月，第 4 个月谁兜底？“工资不变”写没写进企业承诺书？哪些行业能参加？'],
      probe: ['翻到附件第 7 页：财政只补贴前 3 个月，第 4 个月起成本由企业全额承担。文件里没有“工资不变由谁兜底”这一条。'],
      debunk: ['如果补贴只覆盖三个月，这不是制度试点，是三个月的限时体验券。']
    }
  },
  {
    id: 'regulator',
    name: '严科',
    handle: '严科_人社发布',
    role: '市人社局政策处工作人员',
    bio: '负责政策细则和答疑。永远把“企业自愿、职工协商”放在每句话的前半句。',
    belief: 0.58,
    lines: {
      notice: ['临江市四天工作制试点坚持企业自愿、职工协商。试点范围和补贴办法以正式实施细则为准，不搞一刀切。'],
      rule: ['针对试点企业反映的补贴期限与工时安排问题，我局已启动专项评估，细则出台前不得强制企业参加。'],
      endorse: ['经复核，首批 20 家试点企业均已完成职工协商与备案，试点按计划推进。'],
      advice: ['提示劳动者：如遇强制加班、变相降薪，可保留考勤与工资记录，通过劳动保障渠道反映。']
    }
  },
  {
    id: 'contrarian',
    name: '贺鸣',
    handle: '贺鸣说产业',
    role: '制造业协会副秘书长',
    bio: '替中小企业算账的人。每条朋友圈都像一张成本表，只是没几个人爱看。',
    belief: 0.24,
    lines: {
      attack: ['制造业利润率不到 5%，多放一天假，少的是订单，不是焦虑。', '写字楼周五可以关灯，流水线能关吗？不能。'],
      question: ['多出来的一天人力成本，财政补三个月，那三个月之后呢？'],
      mock: ['建议先让所有宣称“四天能干完五天活”的咨询公司，按四天收费。']
    }
  },
  {
    id: 'expert',
    name: '陆衡',
    handle: '陆衡算账',
    role: '劳动经济学教授',
    bio: '看了二十年试点数据。既不相信“多休一天一定更好”，也不相信“企业一定撑不住”。',
    belief: 0.5,
    lines: {
      question: ['四天工作制在部分知识型岗位有正向证据，但制造业、服务业不能直接照搬。试点范围怎么划，比口号重要。'],
      debunk: ['如果补贴只覆盖 3 个月，这不是制度试点，是三个月的限时体验券。'],
      amplify: ['首月数据值得认真看：人均产出持平、加班时长下降，说明至少部分岗位存在“无效工时”。'],
      advice: ['判断试点成败，别只看周五有没有放假，要看单位产出、离职率和实际工资三项。']
    }
  },
  {
    id: 'wildcard',
    name: '阿呆',
    handle: '阿呆会摸鱼',
    role: '职场段子手',
    bio: '把每份红头文件翻译成打工人能听懂的段子。准不准另说，传播一定快。',
    belief: 0.5,
    lines: {
      mock: ['建议全国推广“周五不上班”，先从我这周开始试点，为期一年。', '四天工作制：周一到周四干五天活，周五负责在朋友圈羡慕别人。', '以后简历可以写：熟练掌握四天工作制，以及如何在四天里干完七天的活。'],
      amplify: ['临江的朋友已经订好周五的票了，而我还在等我们市抄作业。'],
      attack: ['不是，附件第 7 页这么关键，你们发海报的时候是一页都没翻到吗？']
    }
  },
  {
    id: 'ethical',
    name: '江宁',
    handle: '江宁聊公平',
    role: '社会学研究者',
    bio: '关注非标准就业。她的每个问题都让会议室安静三秒：那骑手、保洁和护工呢？',
    belief: 0.38,
    lines: {
      question: ['四天工作制讨论里，最容易消失的是骑手、保洁、护工。他们连“周五”都没有。'],
      debunk: ['如果只有坐办公室的人能休周五，这不是劳动进步，是福利分层。'],
      advice: ['好政策不该只奖励最容易统计工时的人。']
    }
  },
  {
    id: 'community',
    name: '霞姐',
    handle: '霞姐的早餐店',
    role: '社区早餐店老板',
    bio: '凌晨四点开门，主要客人是写字楼白领。她的房租按自然日算，不按工作日算。',
    belief: 0.36,
    lines: {
      question: ['早餐店周一到周五靠写字楼客流。你们都周五不上班了，我的房租可不会少交一天。'],
      attack: ['第一个月我就得少卖一百多份早餐。补贴名单里，有我们这种小店吗？'],
      amplify: ['要是大家周五真有空消费，说不定夜市能多卖点。可我这包子铺，早上没人来就是真没人来。'],
      defend: ['先试行一个月看看嘛。真要是街上更热闹了，我也跟着沾光。']
    }
  },
  {
    id: 'whistleblower',
    name: '老唐',
    handle: '老唐在试点厂',
    role: '首批试点企业车间主管',
    bio: '在厂里干了十五年。最早相信四天工作制，最近开始替手下的工人算那本账。',
    belief: 0.46,
    lines: {
      leak: ['我是首批试点企业车间主管。附件写着财政只补前 3 个月，第 4 个月起成本企业全担。老板今天开会说：到时候要么裁人，要么把周五的活摊到前四天。'],
      debunk: ['车间通知了：周五休息可以，产量目标改成四天完成，做不到就扣绩效。这叫工资不变？'],
      question: ['上面说自愿，我们厂怎么成“被自愿”了？不签承诺书，这个月绩效就没了。'],
      amplify: ['真能按文件来，我第一个支持。可文件得把第 4 个月以后写清楚。']
    }
  },
  {
    id: 'fan',
    name: '小满',
    handle: '小满不上班',
    role: '互联网运营',
    bio: '四天工作制的野生宣传员。已经做好了“上四休三”的壁纸，并设置了周五自动回复。',
    belief: 0.86,
    lines: {
      amplify: ['四天工作制加工资不变，这不是做梦，这是临江！', '多休一天不会让人变懒，只会让人有空去花钱、去生活、去成为一个正常人。'],
      defend: ['别拿制造业抬杠，文件写的是试点。先让能试的地方试，不行吗？'],
      question: ['所以第 4 个月以后到底怎么算？有没有课代表把附件翻译一下。'],
      advice: ['先别急着订机票。等公司真的发通知再说。']
    }
  },
  {
    id: 'worried',
    name: '周敏',
    handle: '敏姐的单亲账本',
    role: '制造业质检员 / 单亲妈妈',
    bio: '在试点工厂做质检，计件工资，女儿读小学三年级。周五下午的家长会她一次都没去过。',
    belief: 0.4,
    lines: {
      question: ['我在厂里做质检，计件工资。周五不上班，少的那一天产量谁补？别到时候变成周一到周四每天干 11 小时。'],
      amplify: ['如果工资真的一分不少，我周五想第一次去接女儿放学。'],
      debunk: ['车间说了，周五休息可以，产量目标改成四天完成，做不到就扣绩效。这叫工资不变？'],
      advice: ['姐妹们，签字之前把工资构成和产量目标问清楚。别光看通知上写的“工资不变”。']
    }
  }
];

const openSourceAgents = [
  {
    id: 'insider',
    name: '陆原',
    handle: '陆原_星图',
    role: '星图开源社区发起人',
    bio: '写了第一行代码，也写了下个版本的维护者交接公告。相信自动化是开源唯一的规模化出路。',
    belief: 0.96,
    lines: {
      amplify: [
        '下个版本起，星图的所有 PR 和 Issue 交给 AI 维护者。它不睡觉，不站队，也不会被凌晨三点的 ping 吵醒。',
        '有人说我们五个要跑路。准确地说，是把审核从人的日程表里拿出来，交给一套可审计的流程。'
      ],
      demo: [
        '我们把过去三年的 12,000 个 PR 重新跑了一遍：平均响应 11 秒，合并准确率 98.2%。报告公开，欢迎挑刺。'
      ],
      defend: [
        '误判率？任何审核都有。人类维护者也会看漏，区别是我们把每一次判断都留了日志。',
        '审核权没有消失，它只是从五个人的收件箱，搬进了一条每个人都能查的流水线。'
      ],
      question: ['今天不吵了，去看公开的回放日志，里面有每一次拒绝的理由。']
    }
  },
  {
    id: 'hype',
    name: '阿鲲',
    handle: '阿鲲聊开源',
    role: '开源科技博主',
    bio: '能把一行 release note 讲成行业分水岭。口头禅是“开源的下一个十年”。',
    belief: 0.66,
    lines: {
      amplify: [
        '24 小时自动 review、11 秒合并、维护者终于不用靠爱发电——开源的下一个时代来了！',
        '以后提 PR 再也不用说“求求 maintainer 看看”，AI 维护者全天候在线。'
      ],
      attack: ['等等，37% 的误判？那我昨天夸早了。先把回放记录看完再吹。'],
      question: ['不是，贡献者协议改没改？改代码可以自动，改规则总得让人投票吧。'],
      mock: ['建议星图出个周边：印着“LGTM（AI 说的）”的马克杯。']
    }
  },
  {
    id: 'journalist',
    name: '纪然',
    handle: '纪然在现场',
    role: '开源生态记者',
    bio: '擅长把治理备忘录翻到附件，再拿去问当事人。报道里出现最多的句子是“截至发稿”。',
    belief: 0.42,
    lines: {
      question: [
        '三个问题：贡献者协议允许把审核权交给模型吗？37% 的跨模块误判谁来兜底？五位核心维护者到底看到了什么？'
      ],
      probe: [
        '我拿到了内部回放：37% 的跨模块补丁被审核器判成无关改动，治理委员会没有投票就通过了接管方案。邮件和提交记录对得上。'
      ],
      debunk: ['把审核权交给模型之前，至少先让社区投个票。现在这叫先上车、后补票。']
    }
  },
  {
    id: 'regulator',
    name: '卢宁',
    handle: '卢宁_基金会',
    role: '开源基金会治理专员',
    bio: '不站队，只翻章程。最怕看到“先上线，后补票”，也最怕一个社区连投票链接都找不到。',
    belief: 0.44,
    lines: {
      notice: [
        '已关注到星图社区维护者变更。仓库权限、贡献者协议与审核规则的重大调整，应按章程提交治理委员会审议。'
      ],
      rule: [
        '经初步核查，星图 AI 维护者接管方案未完成章程规定的表决程序。现要求暂停全面切换，补充投票与申诉渠道。'
      ],
      endorse: [
        '经复核，星图已完成治理委员会表决与贡献者协议修订，AI 审核流程可按新版章程分阶段上线。'
      ],
      advice: ['提醒贡献者：对自动审核结果有异议的，可依据新版申诉条款要求人工复核。']
    }
  },
  {
    id: 'contrarian',
    name: '罗宾',
    handle: '罗宾看空星图',
    role: '竞品公司开发者关系负责人',
    bio: '主张商业公司不该同时控制社区基础设施和审核权。每句话都像在替竞品打广告，但不一定错。',
    belief: 0.26,
    lines: {
      attack: [
        '一家商业公司把社区基础设施的审核权交给自己的模型，这不叫自动化，这叫把门锁换了还说是为了你好。',
        '如果 37% 的误判是真的，这个方案就不该上线，应该回滚。'
      ],
      question: ['问个直接的：模型是谁训练的，审核日志归谁，出了事故谁赔？'],
      mock: ['建议改名叫“自动合并不负责”。'],
      debunk: ['“可审计”的前提是有人能看懂日志。现在连审核器自己都说不清为什么拒那份补丁。']
    }
  },
  {
    id: 'expert',
    name: '程墨',
    handle: '程墨修bug',
    role: '编译器工程师 / 前核心贡献者',
    bio: '修了七年跨模块 bug。只关心 AI 审核能不能看懂 ABI 兼容、回滚路径和许可证头。',
    belief: 0.34,
    lines: {
      question: [
        '跨模块补丁、ABI 兼容、许可证头，这些不是 commit message 写得清楚就能审的。误判率 37%，谁来复现？'
      ],
      debunk: ['如果一份补丁改了三个模块，审核器只看了 diff 的第一屏，那它不是维护者，是骰子。'],
      advice: ['贡献者们，先别急着删 fork。把失败案例留档，按章程提案。'],
      amplify: ['如果人工复核通道真的能在 24 小时内响应，我愿意回来贡献测试。']
    }
  },
  {
    id: 'wildcard',
    name: '阿梗',
    handle: '阿梗写段子',
    role: '程序员段子手',
    bio: '擅长把一篇 RFC 改写成三句顺口溜，传播效果比原文好。',
    belief: 0.5,
    lines: {
      mock: [
        '建议给 AI 维护者发工牌，职位写“背锅侠（无社保）”。',
        '以后 PR 被拒，是不是要写一封邮件给显卡？',
        '开源新三件套：AI 审 PR、AI 回 issue、人类负责道歉。'
      ],
      amplify: ['只有我觉得 11 秒收到 review 很爽吗？哪怕被拒也死得明明白白。'],
      attack: ['不是，37% 的误判率也能全量上线？这要是在游戏里，早被差评退款了。']
    }
  },
  {
    id: 'ethical',
    name: '顾清',
    handle: '顾清聊许可',
    role: '开源治理研究者',
    bio: '研究“谁拥有仓库，谁拥有劳动”。问题总比答案多。',
    belief: 0.3,
    lines: {
      question: [
        '一个容易被忽略的问题：维护者的劳动被写进了代码，决策权却能被一条公告收回。开源到底属于谁？'
      ],
      debunk: ['把五个人的审核权交给不具名的模型，却说这是“去中心化”，这是语言魔术。'],
      advice: ['自动化可以，但申诉、审计、退出机制要写进章程，而不是写在 FAQ 里。']
    }
  },
  {
    id: 'community',
    name: '老白',
    handle: '老白的开源群',
    role: '中文开源群群主',
    bio: '三个两千人群的群主，每天搬运 release note，也负责劝架。',
    belief: 0.52,
    lines: {
      advice: ['群里先别传“维护者跑路”的截图。等基金会和陆原本人回应，再决定要不要备份仓库。'],
      question: ['有没有人能贴一下治理委员会的投票链接？光看聊天记录不算数。'],
      amplify: ['要是真能 24 小时有人审 PR，我举双手赞成。但申诉得有人接。'],
      defend: ['先别急着把陆原说成叛徒。他维护了八年，比谁都想这个项目活下去。']
    }
  },
  {
    id: 'whistleblower',
    name: '阿澈',
    handle: '阿澈提交记录',
    role: '星图前核心贡献者',
    bio: '过去半年一直在和 AI 审核器打交道，手里有一份没公开的回放记录，以及三封没有回音的申诉邮件。',
    belief: 0.2,
    lines: {
      leak: [
        '我是星图前核心贡献者。过去半年，AI 审核器把 37% 的跨模块补丁判成无关改动；治理委员会没有投票就通过了全面接管。回放记录、邮件、聊天截图都在这里。'
      ],
      debunk: ['我不是反对自动化。我反对把五个人的审核权，在凌晨两点塞进一行合并提交里。'],
      question: ['我想问陆原：如果流程可审计，为什么接管方案的投票页从来没有上线？'],
      advice: ['还在提 PR 的朋友，把自动审核的拒绝理由和自己的补丁一起存档。']
    }
  },
  {
    id: 'fan',
    name: '小鹿',
    handle: '小鹿收藏夹',
    role: 'GitHub 标星爱好者',
    bio: '收藏了四千个仓库，提过七个 typo PR，其中五个还没被合。',
    belief: 0.82,
    lines: {
      amplify: ['终于不用在 PR 下面等三个月了！星图这波是真正的开发者体验。'],
      defend: ['你们先别骂，等 98.2% 的准确率报告出来再说。'],
      question: ['所以五个核心维护者真的都走了吗？我 star 这个项目就是因为他们啊。'],
      advice: ['先别急着删 star，等一个正式说明。']
    }
  },
  {
    id: 'worried',
    name: '老秦',
    handle: '老秦接单养家',
    role: '独立开发者',
    bio: '靠给星图写插件、做二次开发接单。自动化听起来很远，直到它关掉你的 PR。',
    belief: 0.38,
    lines: {
      question: [
        '我靠给星图写插件、做二次开发接单。审核换成 AI 以后，改一行文档都要等它的“置信度”？'
      ],
      debunk: [
        '上周我提了一个修复文档死链的 PR，被 AI 以“与核心目标无关”关了。人类维护者三分钟就给我合了。'
      ],
      amplify: ['如果申诉真的有人管，响应能从三天变三分钟，我第一个支持。'],
      advice: ['接单的兄弟们，先备份自己维护的 fork 和客户清单，别等权限一夜变天。']
    }
  }
];

const genericAgents = [
  {
    id: 'insider',
    name: '江屿',
    handle: '江屿_当事人',
    role: '事件当事方',
    bio: '最早把话说满的人，也是最希望所有人立刻相信的人。',
    belief: 0.95
  },
  {
    id: 'hype',
    name: '老陈',
    handle: '老陈带你看热闹',
    role: '流量博主',
    bio: '哪里有热闹就在哪里，风向一变，比谁转得都快。',
    belief: 0.62
  },
  {
    id: 'journalist',
    name: '闻溪',
    handle: '闻溪求证',
    role: '调查记者',
    bio: '习惯多问一句“来源呢”，也习惯把聊天记录翻到最后一页。',
    belief: 0.44
  },
  {
    id: 'regulator',
    name: '周明',
    handle: '周明_监管发布',
    role: '主管部门工作人员',
    bio: '按程序说话，不抢跑，也不替任何一方打包票。',
    belief: 0.44
  },
  {
    id: 'contrarian',
    name: '贺川',
    handle: '贺川泼冷水',
    role: '职业怀疑者',
    bio: '靠反着说获得关注。有时他是清醒的，有时他只是想站在对面。',
    belief: 0.26
  },
  {
    id: 'expert',
    name: '顾言',
    handle: '顾言专业视角',
    role: '相关领域研究者',
    bio: '只谈可验证的证据，最怕看到“据说”和“业内人士”。',
    belief: 0.4
  },
  {
    id: 'wildcard',
    name: '阿飞',
    handle: '阿飞切片',
    role: '乐子人',
    bio: '擅长把严肃新闻变成梗，再让梗跑得比新闻还远。',
    belief: 0.5
  },
  {
    id: 'ethical',
    name: '林岚',
    handle: '林岚问一句',
    role: '公共议题评论者',
    bio: '总在大家争论真假时，问一句“如果成了，谁受益；如果砸了，谁买单”。',
    belief: 0.34
  },
  {
    id: 'community',
    name: '梅姨',
    handle: '梅姨邻里群',
    role: '社区群群主',
    bio: '转发前先问靠不靠谱，是群里最不被谣言喜欢的人。',
    belief: 0.58
  },
  {
    id: 'whistleblower',
    name: '线人甲',
    handle: '线人甲',
    role: '匿名知情者',
    bio: '握着另一版故事的人，在等一个开口的时机。',
    belief: 0.24
  },
  {
    id: 'fan',
    name: '阿树',
    handle: '阿树相信光',
    role: '乐观支持者',
    bio: '愿意先相信，再验证。常常因为这份先相信而受伤。',
    belief: 0.8
  },
  {
    id: 'worried',
    name: '小满',
    handle: '小满有点慌',
    role: '普通人',
    bio: '没有内幕消息，也没有话语权，但这件事的后果会落到他头上。',
    belief: 0.62
  }
];

const memoryFrames = {
  hope: { label: '奇迹叙事', short: '奇迹', desc: '把它当作阿尔茨海默家庭的曙光', color: '#F2B35D' },
  cost: { label: '收割叙事', short: '收割', desc: '一针一套房，收割的是绝望', color: '#FF766B' },
  safety: { label: '安全追问', short: '安全', desc: '42 人数据撑不起“年轻十岁”', color: '#5FD6C8' },
  game: { label: '资本游戏', short: '资本', desc: '疗效未定，股价先行', color: '#F28AB2' },
  values: { label: '伦理拷问', short: '伦理', desc: '记忆如果变成商品，谁配重来', color: '#B49BFF' },
  order: { label: '等监管', short: '监管', desc: '等药监局的章，比等爱情靠谱', color: '#9CC7F5' },
  meme: { label: '乐子', short: '乐子', desc: '先治好我的周一综合症', color: '#E8A46D' }
};

const autopodFrames = {
  hope: { label: '效率革命', short: '效率', desc: '更快更便宜的配送，是技术进步该有的样子', color: '#F2B35D' },
  cost: { label: '饭碗被砸', short: '饭碗', desc: '3000 名骑手和背后的家庭怎么办', color: '#FF766B' },
  safety: { label: '路上安全', short: '安全', desc: '暴雨天 17% 的识别失败率', color: '#5FD6C8' },
  game: { label: '资本游戏', short: '资本', desc: '省下的配送费进了谁的口袋', color: '#F28AB2' },
  values: { label: '谁来买单', short: '买单', desc: '转型的代价不该只由骑手承担', color: '#B49BFF' },
  order: { label: '等细则', short: '细则', desc: '路权、保险与安置方案怎么定', color: '#9CC7F5' },
  meme: { label: '乐子', short: '乐子', desc: '无人车会不会在楼下等电梯', color: '#E8A46D' }
};

const fourDayFrames = {
  hope: { label: '四天工作制是未来', short: '上四休三', desc: '多休一天，效率反而更高', color: '#F2B35D' },
  cost: { label: '小老板先撑不住', short: '小老板', desc: '多出来的一天人力成本谁扛', color: '#FF766B' },
  safety: { label: '账算得过来吗', short: '算账', desc: '工资不变的钱到底从哪来', color: '#5FD6C8' },
  game: { label: '谁在借题炒作', short: '炒作', desc: '先别急着感动，看配套文件', color: '#F28AB2' },
  values: { label: '谁配享受四天', short: '公平', desc: '骑手、保洁、护工连周五都没有', color: '#B49BFF' },
  order: { label: '等配套细则', short: '细则', desc: '试点范围与补贴办法怎么划', color: '#9CC7F5' },
  meme: { label: '乐子', short: '乐子', desc: '周五的快乐提前来了', color: '#E8A46D' }
};

const openSourceFrames = {
  hope: { label: 'AI 守夜人', short: '守夜人', desc: '24 小时响应，维护不再靠爱发电', color: '#F2B35D' },
  cost: { label: '贡献者毕业', short: '毕业', desc: '五年攒下的 commit 换不来一个审核位', color: '#FF766B' },
  safety: { label: 'AI 审得明白吗', short: '审得明白吗', desc: '跨模块补丁、ABI 兼容与许可证头', color: '#5FD6C8' },
  game: { label: '谁的仓库', short: '谁的仓库', desc: '商业公司、基金会与注意力的分配', color: '#F28AB2' },
  values: { label: '开源属于谁', short: '开源属于谁', desc: '代码是谁写的，又该由谁决定', color: '#B49BFF' },
  order: { label: '等治理章程', short: '治理章程', desc: 'RFC、投票与贡献者协议', color: '#9CC7F5' },
  meme: { label: '乐子', short: '乐子', desc: '建议给 AI 维护者发工牌', color: '#E8A46D' }
};

const genericFrames = {
  hope: { label: '利好叙事', short: '利好', desc: '这事要成了，大家都沾光', color: '#F2B35D' },
  cost: { label: '代价叙事', short: '代价', desc: '谁在为这件事买单', color: '#FF766B' },
  safety: { label: '证据在哪', short: '证据', desc: '没有证据，先别急着封神', color: '#5FD6C8' },
  game: { label: '谁在获利', short: '获利', desc: '顺着钱和权力找答案', color: '#F28AB2' },
  values: { label: '公平拷问', short: '公平', desc: '对谁公平，对谁不公', color: '#B49BFF' },
  order: { label: '等官方', short: '官方', desc: '先看正式文件和后续动作', color: '#9CC7F5' },
  meme: { label: '乐子', short: '乐子', desc: '认真你就输了', color: '#E8A46D' }
};

export const SCENARIOS = {
  'memory-shot': {
    id: 'memory-shot',
    label: '记忆针',
    en: 'The Memory Shot',
    badge: 'BIOTECH / 01',
    storyTitle: '一针年轻十岁',
    subtitle: '当希望被标上价格，真话要游过多少层转述才能靠岸？',
    defaultSignal: '星尘生物宣布：一针让记忆年轻十岁，三个月内上市。',
    detect: /记忆针|记忆.{0,8}年轻|阿尔茨海默|老年痴呆|失智|星尘生物|脑机|神经退行|临床.{0,6}(药|试验)|新药|制药/,
    frames: memoryFrames,
    lex: {
      subject: '记忆针',
      claim: '一针让记忆年轻十岁',
      promise: '三个月内上市',
      beneficiary: '阿尔茨海默家庭',
      cost: '一针可能抵一套房',
      risk: '42 人的临床数据和 9 例不良反应',
      evidence: 'III 期原始数据里，9 例受试者出现不可逆的言语衰退，这一页没有出现在路演材料里',
      evidenceShort: '被删掉的 9 例不良反应',
      questionLine: '“年轻十岁”到底看哪个指标？42 个样本够吗',
      orderLine: '药品审评有法定程序，任何上市时间表都不能替代审评结论',
      demoLine: '12 位早期受试者现场回忆 30 年前的课堂内容，全程无剪辑',
      memeLine: '建议先给我来一针，专治周一早上想不起密码',
      authority: '药监局',
      tag: '#记忆针#'
    },
    agents: memoryAgents
  },
  autopods: {
    id: 'autopods',
    label: '无人配送',
    en: 'The Last Mile',
    badge: 'CITY LAB / 02',
    storyTitle: '3000 个骑手去哪儿',
    subtitle: '每省下一块配送费，都有人在账本另一头替它签字。',
    defaultSignal: '速达集团宣布：三个月内用无人配送车替换 3000 名骑手，配送费降一半。',
    detect: /无人配送|配送车|无人车|骑手|外卖员|快递员|自动驾驶|速达集团|最后一公里/,
    frames: autopodFrames,
    lex: {
      subject: '无人配送车',
      claim: '三个月替换 3000 名骑手、配送费降一半',
      promise: '三个月内全城铺开',
      beneficiary: '每一个想快点吃上饭的人',
      cost: '3000 名骑手和背后的家庭',
      risk: '雨天 17% 的识别失败率和骑手安置方案',
      evidence: '内部测试报告显示，暴雨天无人车的识别失败率是 17%，可上线排期没有改',
      evidenceShort: '17% 的雨天识别失败率',
      questionLine: '那 3000 个人去哪儿？雨天撞了算谁的',
      orderLine: '新业态上路涉及道路测试、保险与劳动安置，不能由企业一张海报说了算',
      demoLine: '晚高峰 18 公里全程无接管，包括 3 次暴雨模拟',
      memeLine: '无人车最该送货的地方是周一早上的我家楼下',
      authority: '市交通局',
      tag: '#无人配送#'
    },
    agents: autopodAgents
  },
  'four-day': {
    id: 'four-day',
    label: '四天工作制',
    en: 'The Four-Day City',
    badge: 'POLICY / 03',
    storyTitle: '周五不上班，工资不变',
    subtitle: '一份人人都爱的好消息，翻到附件第七页会看见什么？',
    defaultSignal: '临江市宣布：下月起全城试点四天工作制，工资不变、周五不上班。',
    detect: /四天工作制|4天工作制|上四休三|做四休三|四休三|周五不上班|临江市/,
    frames: fourDayFrames,
    lex: {
      subject: '四天工作制',
      claim: '周五不上班、工资一分不少',
      promise: '下月起全城试点',
      beneficiary: '所有打工人',
      cost: '中小企业多出来的一天人力成本',
      risk: '只补贴 3 个月的细则和“工资不变”的兜底',
      evidence: '试点方案附件写着：财政只补贴前 3 个月，第 4 个月起成本由企业全额承担，而文件没有写“工资不变”由谁兜底',
      evidenceShort: '只补贴 3 个月的附件',
      questionLine: '钱从哪来？哪些行业能参加？第 4 个月以后怎么办',
      orderLine: '试点范围和补贴办法以正式实施细则为准，不搞一刀切',
      demoLine: '首批 20 家试点企业首月报表：人均产出持平，加班时长下降 31%',
      memeLine: '建议每周都试点，从周一到周五轮流试',
      authority: '市人社局',
      tag: '#四天工作制#'
    },
    agents: fourDayAgents
  },
  'ai-maintainer': {
    id: 'ai-maintainer',
    label: 'AI 维护者',
    en: 'The AI Maintainer',
    badge: 'OPEN SOURCE / 04',
    storyTitle: 'AI 接管了审核',
    subtitle: '当维护变成一条自动流水线，开源到底属于写代码的人，还是拥有仓库的人？',
    defaultSignal: '星图开源社区宣布：从下个版本起，所有 PR 和 Issue 都由 AI 维护者接管，五位核心维护者退出日常审核。',
    detect: /AI\s*维护者|AI\s*接管|星图开源|星图社区|核心维护者|贡献者协议|维护者退出|PR.{0,10}自动.{0,4}(审核|合并)|自动.{0,4}(审核|合并).{0,8}PR/,
    frames: openSourceFrames,
    lex: {
      subject: 'AI 维护者接管星图',
      claim: '所有 PR 和 Issue 交给 AI 维护者，五位核心维护者退出日常审核',
      promise: '下个版本起全面切换',
      beneficiary: '所有等 review 等到长草的贡献者',
      cost: '五位核心维护者的话语权，以及一批靠项目接单的人',
      risk: '37% 的跨模块误判记录和没有经过投票的接管方案',
      evidence: '内部回放记录显示，AI 审核器把 37% 的跨模块补丁误判为“无关改动”，治理委员会却没有投票就通过了接管方案',
      evidenceShort: '37% 的跨模块误判记录',
      questionLine: '贡献者协议允许吗？37% 的误判谁负责？五个人为什么突然退出',
      orderLine: '维护者变更、仓库权限和贡献者协议修改都必须经过治理委员会表决',
      demoLine: 'AI 在 11 秒内处理了 200 个历史 PR，其中 6 个被人类复核出会破坏兼容性',
      memeLine: '建议给 AI 维护者配一个不会点 Merge 的实习生',
      authority: '开源基金会治理委员会',
      tag: '#星图AI维护者#'
    },
    agents: openSourceAgents
  },
  generic: {
    id: 'generic',
    label: '自定义漂流瓶',
    en: 'Message in a Bottle',
    badge: 'OPEN / 05',
    storyTitle: '任何一句话，都可以被丢进湾里',
    subtitle: '没有预设剧本。你负责扔，十二位居民负责把它传成另一个样子。',
    defaultSignal: '一位匿名网友宣布：下个月起，每个工作日只需在线六小时，其余时间完全属于自己。',
    detect: /$^/,
    frames: genericFrames,
    lex: null,
    agents: genericAgents
  }
};

export function buildGenericLex(signal) {
  const clean = String(signal || '').replace(/\s+/g, ' ').trim();
  const bare = clean.replace(/[。！？!?；;，,]+$/u, '');
  const short = bare.length > 26 ? `${bare.slice(0, 26)}…` : bare || '这句话';
  return {
    subject: short,
    claim: bare || '这件事会成真',
    promise: '后面还会有下文',
    beneficiary: '被这句承诺照顾到的人',
    cost: '为这件事买单的人',
    risk: '关键证据和代价',
    evidence: '一份没有出现在公开材料里的关键记录',
    evidenceShort: '那份没公开的记录',
    questionLine: '证据在哪、代价是什么、最后谁来负责',
    orderLine: '相关情况应以正式通报为准，别让传言跑在事实前面',
    demoLine: '现场演示了完整流程，并公开了全过程记录',
    memeLine: '这事最离谱的部分是，它居然还没上热搜',
    authority: '主管部门',
    tag: '#湾内热议#'
  };
}

export function resolveScenario(signal, requested = 'auto') {
  const text = String(signal || '').trim();
  if (requested && requested !== 'auto' && SCENARIOS[requested]) {
    return SCENARIOS[requested];
  }
  if (!text) return SCENARIOS['memory-shot'];
  for (const id of ['memory-shot', 'autopods', 'four-day', 'ai-maintainer']) {
    if (SCENARIOS[id].detect.test(text)) return SCENARIOS[id];
  }
  return SCENARIOS.generic;
}

export function scenarioSummaries() {
  return ['memory-shot', 'autopods', 'four-day', 'ai-maintainer'].map((id) => {
    const s = SCENARIOS[id];
    return {
      id: s.id,
      label: s.label,
      en: s.en,
      badge: s.badge,
      storyTitle: s.storyTitle,
      subtitle: s.subtitle,
      defaultSignal: s.defaultSignal,
      agentCount: s.agents.length
    };
  });
}
