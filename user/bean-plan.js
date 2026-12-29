/**
 * 彩翼平台收费方案（月/年付套餐 · 彩豆加油包 · 免费彩豆 · 监管/区域版咨询）原型共享模型
 * - 配置（运营端可改）：caiyi.beanplan.config.v2
 * - 账本（用户端企业/个人身份）：caiyi.beanplan.v2
 * - 咨询线索（监管/区域版）：caiyi.beanplan.leads.v1
 * 原型使用固定业务日期，保证登录赠豆、限购与有效期演示稳定。
 */
(function () {
  'use strict';

  var STATE_KEY = 'caiyi.beanplan.v2';
  var CFG_KEY = 'caiyi.beanplan.config.v2';
  var LEADS_KEY = 'caiyi.beanplan.leads.v1';
  var SEATS_KEY = 'caiyi.beanplan.seats.v1';
  var MEMBERS_KEY = 'caiyi.org.members.user.v20261129';
  var WS_KEY = 'caiyi.beanplan.ws';
  var TODAY = '2026-11-18';
  var MAX_ON_SALE = 6; // 单周期在售套餐 / 在售加油包上限
  var UPGRADE_ENABLED = false; // 套餐升级本期不做

  var DEFAULT_CFG = {
    cfgVersion: 3,
    yearValidityMonths: 12,
    monthValidityMonths: 1,
    yearLimitPerNaturalYear: 1,
    monthLimitPerNaturalMonth: 1,
    yearPlans: [
      { tier:'basic', name:'基础版', audience:'采购人、供应商', price:5980, ratio:30, accounts:2, giftAgents:[], hot:false, on:true, perks:[] },
      { tier:'advanced', name:'高级版', audience:'采购人、供应商', price:19800, ratio:40, accounts:5, hot:false, on:true, perks:[],
        giftAgents:[{agentId:'bid-check',name:'投标文件检测',times:1}] },
      { tier:'pro', name:'专业版', audience:'中型代理机构', price:39800, ratio:50, accounts:10, hot:true, on:true, perks:[],
        giftAgents:[{agentId:'report',name:'采购需求调查报告',times:1},{agentId:'consult',name:'采购智能咨询助手',unlimited:true}] },
      { tier:'flagship', name:'旗舰版', audience:'大型代理机构、集团采购中心', price:69800, ratio:60, accounts:20, hot:false, on:true, perks:[],
        giftAgents:[{agentId:'report',name:'采购需求调查报告',times:1},{agentId:'bid-duplicate',name:'投标文件查重',times:1},{agentId:'consult',name:'采购智能咨询助手',unlimited:true}] }
    ],
    monthPlans: [
      { tier:'basic', name:'基础版', audience:'采购人、供应商', price:598, ratio:10, accounts:3, giftAgents:[], hot:false, on:true, perks:[] },
      { tier:'advanced', name:'高级版', audience:'采购人、供应商', price:2680, ratio:20, accounts:5, giftAgents:[], hot:false, on:true, perks:[] },
      { tier:'pro', name:'专业版', audience:'中型代理机构', price:4680, ratio:30, accounts:10, giftAgents:[], hot:true, on:true, perks:[] },
      { tier:'flagship', name:'旗舰版', audience:'大型代理机构、集团采购中心', price:6680, ratio:40, accounts:20, giftAgents:[], hot:false, on:true, perks:[] }
    ],
    boosters: [
      { code:'small', name:'小额包', min:1, ratio:0 },
      { code:'medium', name:'中额包', min:300, ratio:5 },
      { code:'large', name:'大额包', min:500, ratio:10 }
    ],
    login: { on: true, beans: 5, cap: 50 },
    history: [
      {
        time: '2026-11-10 10:00',
        item: '收费方案初始化',
        after: '年付 基础/专业/旗舰（¥5,980 30% · ¥39,800 40% · ¥69,800 50%）；月付 基础/专业/旗舰（¥598 10% · ¥4,680 20% · ¥6,680 30%）；加油包 ¥40(0%) / ¥100(5%) / ¥400(10%)；个人登录赠豆 5/天（月上限 50）',
        by: '管理员'
      },
      {time:'2026-11-18 08:00',item:'套餐与加油包调整',after:'年付、月付各四档。新增高级版、账号数和不限量权益。加油包自选金额，满 300 元赠 5%，满 500 元赠 10%。',by:'管理员'}
    ]
  };

  var LEAD_STATUS = {
    pending: { label: '待跟进', cls: 'pending' },
    following: { label: '跟进中', cls: 'following' },
    done: { label: '已转化', cls: 'done' },
    closed: { label: '已关闭', cls: 'closed' }
  };

  var DEFAULT_LEADS = [
    {
      id: 'LD202611120935',
      time: '2026-11-12 09:35',
      type: '监管 / 区域版',
      org: '惠州市某区公共资源交易中心',
      contact: '陈主任',
      phone: '13800138201',
      scale: '区域级平台 · 年项目量 2,000+',
      remark: '希望了解监管看板、全部查询类智能体不限次使用及本地化部署方案。',
      source: '门户定价页',
      status: 'pending',
      assignee: '',
      followNote: '',
      updatedAt: '2026-11-12 09:35'
    },
    {
      id: 'LD202611081520',
      time: '2026-11-08 15:20',
      type: '企业大单定制',
      org: '粤港澳某大型建设集团采购中心',
      contact: '林总监',
      phone: '13922184560',
      scale: '集团级 · 12 家下属单位共用',
      remark: '咨询旗舰版年付叠加专属顾问服务及集团统一结算方案。',
      source: '工作台套餐与充值页',
      status: 'following',
      assignee: '王顾问',
      followNote: '11-10 已电话对接需求，约下周二线上演示监管看板。',
      updatedAt: '2026-11-10 14:20'
    }
  ];

  // ---------- 工具 ----------
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function round2(n) { return Math.round(n * 100) / 100; }
  function fmt(n, dec) {
    if (dec === undefined) dec = 2;
    return Number(n || 0).toLocaleString('zh-CN', { minimumFractionDigits: dec, maximumFractionDigits: dec });
  }
  function fmtBeans(n) { return Number(n).toLocaleString('zh-CN',{maximumFractionDigits:2}); }
  function fmtInt(n) { return fmt(n, 0); }
  function money(n, dec) { return '¥' + fmt(n, dec === undefined ? 2 : dec); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function nowTime() { var d = new Date(); return pad(d.getHours()) + ':' + pad(d.getMinutes()) + ':' + pad(d.getSeconds()); }
  function stamp() { return TODAY + ' ' + nowTime(); }
  function orderNo(prefix) { return prefix + TODAY.replace(/-/g, '') + nowTime().replace(/:/g, '') + Math.floor(Math.random() * 90 + 10); }
  function addMonths(dateStr, months) {
    var p = dateStr.split('-').map(Number);
    var d = new Date(p[0], p[1] - 1 + months, p[2]);
    // 到期日 = 对应日前一天；目标月无对应日（如 1 月 31 日 + 1 个月）时取目标月最后一天
    if (d.getDate() !== p[2]) d = new Date(p[0], p[1] - 1 + months + 1, 0);
    else d.setDate(d.getDate() - 1);
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  }
  function daysBetween(a, b) {
    var pa = a.split('-').map(Number), pb = b.split('-').map(Number);
    return Math.round((new Date(pb[0], pb[1] - 1, pb[2]) - new Date(pa[0], pa[1] - 1, pa[2])) / 86400000);
  }
  function monthEnd(dateStr) {
    var p = dateStr.split('-').map(Number);
    var d = new Date(p[0], p[1], 0);
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  }
  function param(k) { return new URLSearchParams(location.search).get(k); }

  // ---------- 配置 ----------
  function normalizeCfg(c) {
    if (c && c.cfgVersion === 2) {
      // 新价目只替换在售目录，原始配置在保存新版前保留，已购订单和批次不重算。
      var current=clone(DEFAULT_CFG);
      if(c.login) current.login=c.login;
      if(Array.isArray(c.history)) current.history=c.history.concat(current.history.slice(-1));
      return current;
    }
    if (!c || c.cfgVersion !== 3 || !Array.isArray(c.yearPlans) || !Array.isArray(c.monthPlans) || !Array.isArray(c.boosters)) {
      return clone(DEFAULT_CFG);
    }
    if (!c.login) c.login = clone(DEFAULT_CFG.login);
    if (!c.yearValidityMonths) c.yearValidityMonths = 12;
    if (!c.monthValidityMonths) c.monthValidityMonths = 1;
    if (!c.yearLimitPerNaturalYear) c.yearLimitPerNaturalYear = 1;
    if (!c.monthLimitPerNaturalMonth) c.monthLimitPerNaturalMonth = 1;
    if (!Array.isArray(c.history)) c.history = clone(DEFAULT_CFG.history);
    // 旧配置无“赠送智能体次数”字段时，按同周期同档位的默认值补齐
    [['yearPlans', 'year'], ['monthPlans', 'month']].forEach(function (k) {
      c[k[0]].forEach(function (p) {
        if (Array.isArray(p.giftAgents)) return;
        var d = DEFAULT_CFG[k[0]].filter(function (x) { return x.tier === p.tier; })[0];
        p.giftAgents = d && d.giftAgents ? clone(d.giftAgents) : [];
      });
    });
    return c;
  }
  function loadCfg() {
    try {
      var raw = localStorage.getItem(CFG_KEY);
      if (raw) return normalizeCfg(JSON.parse(raw));
    } catch (_) { /* 使用默认配置 */ }
    return normalizeCfg(clone(DEFAULT_CFG));
  }
  function saveCfg(cfg) {
    cfg.cfgVersion = 3;
    localStorage.setItem(CFG_KEY, JSON.stringify(cfg));
  }

  function cycleList(cycle, cfg) {
    cfg = cfg || loadCfg();
    return cycle === 'month' ? cfg.monthPlans : cfg.yearPlans;
  }
  function planView(p, cycle) {
    var gift = p.price * p.ratio / 100;
    return {
      cycle: cycle || p.cycle || 'year',
      tier: p.tier,
      name: p.name,
      audience: p.audience || '',
      price: p.price,
      ratio: p.ratio,
      hot: !!p.hot,
      on: p.on !== false,
      base: p.price,
      gift: gift,
      total: round2(p.price + gift),
      accounts: p.accounts,
      perks: Array.isArray(p.perks) ? p.perks.slice() : [],
      giftAgents: normGiftAgents(p.giftAgents)
    };
  }
  // 套餐赠送的智能体使用次数：[{ agentId, name, times }]
  function normGiftAgents(list) {
    return (Array.isArray(list) ? list : []).filter(function (g) {
      return g && g.agentId && (g.unlimited === true || Number(g.times) > 0);
    }).map(function (g) { return Object.assign({agentId:g.agentId, name:g.name || g.agentId},g.unlimited ? {unlimited:true} : {times:Number(g.times)}); });
  }
  function giftAgentText(list) {
    return normGiftAgents(list).map(function (g) { return g.name + ' ' + (g.unlimited ? '不限量' : g.times + ' 次'); }).join('、');
  }
  function planDef(cycle, tier, cfg) {
    // 兼容旧签名 planDef(tier, cfg)
    if (cycle !== 'year' && cycle !== 'month') {
      cfg = tier; tier = cycle; cycle = 'year';
    }
    cfg = cfg || loadCfg();
    var list = cycleList(cycle, cfg);
    for (var i = 0; i < list.length; i++) {
      if (list[i].tier === tier) return planView(list[i], cycle);
    }
    return null;
  }
  function salePlans(cycle, cfg) {
    if (cycle && typeof cycle === 'object') { cfg = cycle; cycle = 'year'; }
    cycle = cycle === 'month' ? 'month' : 'year';
    cfg = cfg || loadCfg();
    return cycleList(cycle, cfg)
      .filter(function (p) { return p.on !== false; })
      .map(function (p) { return planView(p, cycle); })
      .sort(function (a, b) { return a.price - b.price; });
  }
  function cheapestPlan(cycle, cfg) { return salePlans(cycle || 'year', cfg)[0] || null; }
  function maxRatio(cycle, cfg) {
    return salePlans(cycle || 'year', cfg).reduce(function (m, p) { return Math.max(m, p.ratio); }, 0);
  }

  // 每档按单笔全额计赠。传入金额而非档位，前后两次计算均重新匹配区间。
  function saleBoosters(cfg) {
    var list=(cfg||loadCfg()).boosters.slice().sort(function(a,b){return a.min-b.min;});
    return list.map(function(t,i){
      var max=list[i+1]?list[i+1].min-1:null;
      return Object.assign({},t,{max:max,range:max===null?'¥'+fmtInt(t.min)+' 及以上':'¥'+fmtInt(t.min)+' – '+fmtInt(max)});
    });
  }
  function boosterDef(raw, cfg) {
    if (!/^[0-9]+$/.test(String(raw))) return null;
    var price=Number(raw);
    if(price<1 || !Number.isSafeInteger(price*200)) return null;
    var tier=saleBoosters(cfg).find(function(t){return price>=t.min && (t.max===null || price<=t.max);});
    if(!tier) return null;
    var gift=price*tier.ratio/100;
    return Object.assign({},tier,{price:price,base:price,gift:gift,total:round2(price+gift),on:true});
  }
  function boosterTable(cfg){
    return '<table class="bp-mini-table"><thead><tr><th>加油包</th><th>单笔充值金额</th><th>赠送比例</th></tr></thead><tbody>'+
      saleBoosters(cfg).map(function(t){return '<tr><td>'+esc(t.name)+'</td><td>'+t.range+'</td><td>'+(t.ratio?t.ratio+'%':'不赠送')+'</td></tr>';}).join('')+'</tbody></table>';
  }
  function cycleLabel(cycle) { return cycle === 'month' ? '月付' : '年付'; }
  function cycleUnit(cycle) { return cycle === 'month' ? '月' : '年'; }
  function validityMonths(cycle, cfg) {
    cfg = cfg || loadCfg();
    return cycle === 'month' ? cfg.monthValidityMonths : cfg.yearValidityMonths;
  }

  // ---------- 种子数据 ----------
  function f(time, kind, o) {
    o = o || {};
    return {
      id: kind + '-' + time.replace(/\D/g, ''), time: time, kind: kind,
      title: o.title || '', who: o.who || '', orderNo: o.orderNo || '', channel: o.channel || '',
      planId: o.planId || '', cycle: o.cycle || '', boosterCode: o.boosterCode || '',
      note: o.note || '', meta: o.meta || null, gift: o.gift || 0, paid: o.paid || 0,
      parts: { free: o.free || 0, plan: o.plan || 0, recharge: o.recharge || 0 }
    };
  }
  function cm(billing, ch, invoice, status) { return { billing: billing, ch: ch, invoice: invoice, status: status || '成功' }; }
  var PHONE = { '张敏': '139****1234', '王晨': '136****5678', '李用户': '138****8888', '陈晓': '137****9012' };

  function seedOrg() {
    var P = 'PK20260901102015';
    return {
      flows: [
        f('2026-08-05 09:12:30', 'booster', { who: '李用户', title: '大额包', boosterCode: 'large', orderNo: 'RB20260805091230', channel: '机构对公账户', recharge: 440, gift: 40, paid: 400 }),
        f('2026-08-08 15:26:12', 'consume', { who: '李用户', title: '政府采购数据分析智能体', orderNo: 'USE20260808152612', recharge: -109.24, meta: cm('Token 计费', 'API', 'done') }),
        f('2026-08-12 09:42:06', 'consume', { who: '张敏', title: '智能体内容助手', orderNo: 'USE20260812094206', recharge: -30, meta: cm('按次计费', 'Web', 'none') }),
        f('2026-08-12 11:07:26', 'booster', { who: '张敏', title: '中额包', boosterCode: 'medium', orderNo: 'RB20260812110726', channel: '微信支付（个人支付）', recharge: 105, gift: 5, paid: 100 }),
        f('2026-08-13 14:52:08', 'consume', { who: '王晨', title: '采购需求分析智能体', orderNo: 'USE20260813145208', recharge: -195.6, meta: cm('Token 计费', 'API', 'pending') }),
        f('2026-08-14 16:06:31', 'booster', { who: '李用户', title: '大额包', boosterCode: 'large', orderNo: 'RB20260814160631', channel: '机构对公账户', recharge: 440, gift: 40, paid: 400 }),
        f('2026-08-15 11:05:31', 'consume', { who: '王晨', title: '合规监测智能体', orderNo: 'USE20260815110531', recharge: -80.15, meta: cm('Token 计费', 'Web', 'none') }),
        f('2026-08-16 10:22:05', 'consume', { who: '陈晓', title: '合规监测智能体', orderNo: 'USE20260816102205', meta: cm('Token 计费', 'Web', 'none', '失败') }),
        f('2026-08-18 14:36:21', 'consume', { who: '张敏', title: '采购需求分析智能体', orderNo: 'USE20260818143621', recharge: -10.4, meta: cm('Token 计费', 'Web', 'none') }),
        f('2026-09-01 10:20:15', 'plan', { who: '李用户', title: '基础版', cycle: 'year', orderNo: P, channel: '机构对公账户', planId: P, plan: 7774, gift: 1794, paid: 5980 }),
        f('2026-09-05 15:12:40', 'consume', { who: '王晨', title: '采购需求分析智能体', orderNo: 'USE20260905151240', planId: P, plan: -320, meta: cm('Token 计费', 'Web', 'done') }),
        f('2026-09-18 10:31:08', 'consume', { who: '张敏', title: '合规监测智能体', orderNo: 'USE20260918103108', planId: P, plan: -860, meta: cm('按次计费', 'Web', 'pending') }),
        f('2026-10-12 14:05:22', 'consume', { who: '李用户', title: '政府采购数据分析智能体', orderNo: 'USE20261012140522', planId: P, plan: -1045.6, meta: cm('Token 计费', 'API', 'none') }),
        f('2026-10-26 16:40:11', 'consume', { who: '王晨', title: '合规监测智能体', orderNo: 'USE20261026164011', planId: P, plan: -210.4, meta: cm('Token 计费', 'Web', 'none') }),
        f('2026-11-06 09:18:45', 'consume', { who: '张敏', title: '采购需求分析智能体', orderNo: 'USE20261106091845', planId: P, plan: -12, meta: Object.assign(cm('Token 计费', 'Web', 'none'), { discount: { orig: 24, fold: '5 折', start: '2026-11-01', end: '2026-11-30' } }) })
      ],
      plans: [
        { id: P, cycle: 'year', tier: 'basic', name: '基础版', buyAt: '2026-09-01', expireAt: '2027-08-31', price: 5980, ratio: 30, paid: 5980, base: 5980, gift: 1794, total: 7774, accounts: 2, upgrades: [] }
      ],
      orders: [
        { orderNo: P, time: '2026-09-01 10:20:15', who: '李用户', type: 'plan', cycle: 'year', tier: 'basic', title: '基础版 · 年付套餐', paid: 5980, base: 5980, gift: 1794, expireAt: '2027-08-31', channel: '机构对公账户', invoice: 'pending' },
        { orderNo: 'RB20260814160631', time: '2026-08-14 16:06:31', who: '李用户', type: 'booster', boosterCode: 'large', title: '大额包（加油包）', paid: 400, base: 400, gift: 40, channel: '机构对公账户', invoice: 'pending' },
        { orderNo: 'RB20260812110726', time: '2026-08-12 11:07:26', who: '张敏', type: 'booster', boosterCode: 'medium', title: '中额包（加油包）', paid: 100, base: 100, gift: 5, channel: '微信支付（个人支付）', invoice: 'pending' },
        { orderNo: 'RB20260805091230', time: '2026-08-05 09:12:30', who: '李用户', type: 'booster', boosterCode: 'large', title: '大额包（加油包）', paid: 400, base: 400, gift: 40, channel: '机构对公账户', invoice: 'processing' },
        { orderNo: 'RB20260728101502', time: '2026-07-28 10:15:02', who: '李用户', type: 'booster', boosterCode: 'large', title: '大额包（加油包）', paid: 400, base: 400, gift: 40, channel: '机构对公账户', invoice: 'complete' }
      ],
      base: 18140.39 // 2026-08-05 前的永久结余（无赠送）
    };
  }

  function seedPersonal() {
    // 免费版仅保留每日登录赠豆（5/天，月上限 50），无月度固定赠 50
    var logins = [];
    ['2026-10-08', '2026-10-09', '2026-10-10', '2026-10-15', '2026-10-20', '2026-10-28',
      '2026-11-03', '2026-11-04', '2026-11-05', '2026-11-07', '2026-11-10', '2026-11-12', '2026-11-17']
      .forEach(function (d, i) { logins.push(f(d + ' 0' + (8 + (i % 2)) + ':1' + (i % 6) + ':0' + (i % 9), 'login', { free: 5 })); });
    // 10 月登录 6 天 = 30，10-16 消费扣 20 免费 + 40 加油包，10-31 过期 10 免费
    // 11 月登录 7 天 = 35，11-10 消费扣 25 免费 + 15 加油包，11-17 消费扣 10 免费 + 200 加油包（跨小额无赠 + 中额5% + 大额10%）
    // 今日(11-18)进入自动 +5 免费 → 免费余额 5，登录累计 40/50
    var flows = [
      f('2026-10-09 20:16:42', 'booster', { who: '张敏', title: '小额包', boosterCode: 'small', orderNo: 'RB20261009201642', channel: '微信支付', recharge: 40, gift: 0, paid: 40 }),
      f('2026-10-16 15:02:19', 'consume', { who: '张敏', title: '采购需求分析智能体', orderNo: 'USE20261016150219', free: -20, recharge: -40, meta: cm('Token 计费', 'Web', 'none') }),
      f('2026-10-31 23:59:59', 'expire', { title: '10 月免费彩豆', free: -10 }),
      f('2026-11-02 19:40:05', 'booster', { who: '张敏', title: '中额包', boosterCode: 'medium', orderNo: 'RB20261102194005', channel: '支付宝', recharge: 105, gift: 5, paid: 100 }),
      f('2026-11-10 14:22:37', 'consume', { who: '张敏', title: '合规监测智能体', orderNo: 'USE20261110142237', free: -25, recharge: -21, meta: cm('Token 计费', 'Web', 'none') }),
      f('2026-11-16 10:05:12', 'booster', { who: '张敏', title: '大额包', boosterCode: 'large', orderNo: 'RB20261116100512', channel: '微信支付', recharge: 440, gift: 40, paid: 400 }),
      // 跨批次：10 免费 + 84 来自中额包（余 80 元/84 豆，全部用完 → 80 元）+ 110 来自大额包（110 × 400 ÷ 440 = 100 元）→ 本金分摊 180 元
      f('2026-11-17 14:30:26', 'consume', { who: '张敏', title: '政府采购数据分析智能体', orderNo: 'USE20261117143026', free: -10, recharge: -194, meta: cm('Token 计费', 'Web', 'none') })
    ].concat(logins);
    return {
      flows: flows,
      plans: [],
      orders: [
        { orderNo: 'RB20261116100512', time: '2026-11-16 10:05:12', who: '张敏', type: 'booster', boosterCode: 'large', title: '大额包（加油包）', paid: 400, base: 400, gift: 40, channel: '微信支付', invoice: 'pending' },
        { orderNo: 'RB20261102194005', time: '2026-11-02 19:40:05', who: '张敏', type: 'booster', boosterCode: 'medium', title: '中额包（加油包）', paid: 100, base: 100, gift: 5, channel: '支付宝', invoice: 'pending' },
        { orderNo: 'RB20261009201642', time: '2026-10-09 20:16:42', who: '张敏', type: 'booster', boosterCode: 'small', title: '小额包（加油包）', paid: 40, base: 40, gift: 0, channel: '微信支付', invoice: 'complete' }
      ],
      base: 0
    };
  }

  function seed() { return { version: 11, org: seedOrg(), personal: seedPersonal() }; }

  // ---------- 状态 ----------
  var memoryState = null;
  function loadState(refresh) {
    if (memoryState && !refresh) return memoryState;
    try {
      var raw = localStorage.getItem(STATE_KEY);
      if (raw) {
        var s = JSON.parse(raw);
        if (s && s.version === 11 && s.org && s.personal) { memoryState = s; return s; }
      }
    } catch (_) { /* 重新初始化 */ }
    if (memoryState) return memoryState;
    memoryState = seed();
    saveState();
    return memoryState;
  }
  function saveState() {
    try { localStorage.setItem(STATE_KEY, JSON.stringify(memoryState)); return true; }
    catch (_) { return false; }
  }
  function resetAll() {
    memoryState = seed();
    saveState();
    try { localStorage.removeItem(CFG_KEY); localStorage.removeItem(LEADS_KEY); localStorage.removeItem(SEATS_KEY); } catch (_) { /* ignore */ }
  }

  // ---------- 监管/区域版咨询线索 ----------
  function loadLeads() {
    try {
      var raw = localStorage.getItem(LEADS_KEY);
      if (raw) {
        var list = JSON.parse(raw);
        if (Array.isArray(list)) return list;
      }
    } catch (_) { /* ignore */ }
    return clone(DEFAULT_LEADS);
  }
  function saveLeads(list) {
    try { localStorage.setItem(LEADS_KEY, JSON.stringify(list)); return true; }
    catch (_) { return false; }
  }
  function submitLead(data) {
    var org = String(data.org || '').trim();
    var contact = String(data.contact || '').trim();
    var phone = String(data.phone || '').trim();
    if (!org) throw new Error('请填写单位或机构名称');
    if (!contact) throw new Error('请填写联系人姓名');
    if (!/^1\d{10}$/.test(phone.replace(/[-\s]/g, ''))) throw new Error('请填写有效的 11 位手机号');
    var list = loadLeads();
    var now = stamp().slice(0, 16);
    var item = {
      id: orderNo('LD').slice(0, 14),
      time: now,
      type: String(data.type || '').trim() || '监管 / 区域版',
      org: org,
      contact: contact,
      phone: phone.replace(/[-\s]/g, ''),
      scale: String(data.scale || '').trim() || '未填写',
      remark: String(data.remark || '').trim() || '—',
      source: data.source || '门户定价页',
      status: 'pending',
      assignee: '',
      followNote: '',
      updatedAt: now
    };
    list.unshift(item);
    if (!saveLeads(list)) throw new Error('咨询提交保存失败，请重试');
    return item;
  }
  function updateLead(id, patch) {
    var list = loadLeads();
    var updated = null;
    list.forEach(function (x) {
      if (x.id === id) {
        if (patch.status && LEAD_STATUS[patch.status]) x.status = patch.status;
        if (patch.assignee !== undefined) x.assignee = String(patch.assignee || '').trim();
        if (patch.followNote !== undefined) x.followNote = String(patch.followNote || '').trim();
        x.updatedAt = stamp().slice(0, 16);
        updated = x;
      }
    });
    saveLeads(list);
    return updated;
  }
  function markLeadDone(id) {
    var list = loadLeads();
    list.forEach(function (x) {
      if (x.id === id) {
        x.status = x.status === 'done' ? 'pending' : 'done';
        x.updatedAt = stamp().slice(0, 16);
      }
    });
    saveLeads(list);
    return list;
  }
  function pendingLeadCount() {
    return loadLeads().filter(function (x) { return x.status === 'pending'; }).length;
  }

  // ---------- 身份 ----------
  function setWs(ws) {
    var v = ws === 'personal' ? 'personal' : 'org';
    try { sessionStorage.setItem(WS_KEY, v); } catch (_) { /* ignore */ }
    return v;
  }
  function getWs() {
    var q = param('ws');
    try {
      if (q === 'personal' || q === 'org') sessionStorage.setItem(WS_KEY, q);
      return sessionStorage.getItem(WS_KEY) || 'org';
    } catch (_) { return q === 'personal' ? 'personal' : 'org'; }
  }
  function acct(ws) { return loadState()[ws || getWs()]; }
  function isPersonal(ws) { return (ws || getWs()) === 'personal'; }
  function walletName(ws) { return isPersonal(ws) ? '个人彩豆' : '单位彩豆'; }

  // ---------- 账本计算 ----------
  function sortedFlows(a) {
    return a.flows.slice().sort(function (x, y) { return x.time < y.time ? -1 : x.time > y.time ? 1 : 0; });
  }
  // 渠道流水只读合并，避免将同一笔返利再次写入订阅订单或本金分摊池。
  function rewardState() {
    if (window.Rewards) return window.Rewards.read();
    return JSON.parse(localStorage.getItem('caiyi.channel.rewards.v1') || 'null');
  }
  function withRewards(ws) {
    var a=acct(ws), state=rewardState(), wallet=ws || getWs();
    if (!state) return a;
    if(wallet==='personal' && sessionStorage.getItem('userRole')==='member') wallet='personal:member';
    var extra=[];
    state.lines.slice().reverse().forEach(function (line) {
      if (line.wallet!==wallet || !line.reward) return;
      var c=state.channels.find(function (item) {return item.id===line.channel;});
      var fl=f(line.time,'reward',{who:c.name,orderNo:line.id,channel:'消费单 '+line.call+' · 订单 '+line.order,
        title:line.reverse?'返利冲正':'推广返利'});
      fl.parts.reward=line.reward/100;
      extra.push(fl);
    });
    state.spent.forEach(function (use) {
      if (use.wallet!==wallet) return;
      var fl=f(use.time,'consume',{who:use.who,orderNo:use.call,title:'采购需求分析智能体',meta:cm('按次计费','Web','none')});
      fl.parts.reward=-use.beans/100;
      extra.push(fl);
    });
    // 已用完返利后发生冲正，差额只抵扣未来返利，不透支其他来源。
    var net=0;
    extra.sort(function(x,y){return x.time.localeCompare(y.time);}).forEach(function(fl){
      var before=Math.max(0,net);
      net=round2(net+fl.parts.reward);
      fl.parts.reward=round2(Math.max(0,net)-before);
      if(net<0) fl.channel+=' · 待抵扣 '+fmt(-net)+' 彩豆';
    });
    return Object.assign({},a,{flows:a.flows.concat(extra),debt:Math.max(0,-net)});
  }
  function flowTotal(fl) { return round2(fl.parts.free + fl.parts.plan + fl.parts.recharge + (fl.parts.reward || 0)); }
  function planRemaining(a, planId) {
    var s = 0;
    a.flows.forEach(function (fl) { if (fl.planId === planId) s += fl.parts.plan; });
    return round2(s);
  }
  function buckets(ws) {
    var a = withRewards(ws);
    var b = { reward: 0, free: 0, plan: 0, recharge: a.base || 0 };
    a.flows.forEach(function (fl) { b.free += fl.parts.free; b.plan += fl.parts.plan; b.recharge += fl.parts.recharge; b.reward += fl.parts.reward || 0; });
    b.free = round2(b.free); b.plan = round2(b.plan); b.recharge = round2(b.recharge);
    b.reward = round2(b.reward); b.debt=a.debt||0;
    b.total = round2(b.free + b.plan + b.recharge + b.reward);
    b.rechargeGift = a.flows.reduce(function (n, fl) { return n + ((fl.kind === 'booster' || fl.kind === 'recharge') ? fl.gift || 0 : 0); }, 0);
    b.freeExpire = monthEnd(TODAY);
    var act = activePlans(ws);
    b.planExpire = act.length ? act[0].expireAt : '';
    return b;
  }
  function isFailed(fl) { return !!(fl.meta && fl.meta.status === '失败'); }
  function ledger(ws, withFailed) {
    var a = withRewards(ws);
    var bal = a.base || 0;
    var rows = sortedFlows(a).map(function (fl) {
      var before = round2(bal);
      bal = round2(bal + flowTotal(fl));
      return { flow: fl, before: before, after: bal, delta: flowTotal(fl) };
    });
    rows = rows.reverse();
    return withFailed ? rows : rows.filter(function (r) { return !isFailed(r.flow); });
  }

  // ---------- 本金分摊（开发者分账基数） ----------
  // 每份年付/月付套餐、每笔加油包各为一个批次，记“未分摊实付（分）”与“未使用彩豆”。
  // 每笔消费的分摊金额 = 消费彩豆 × 未分摊实付 ÷ 未使用彩豆，四舍五入到分并扣减；
  // 用完批次最后一笔取全部剩余未分摊实付，确保批次用完时合计精确等于实付。
  function cents(n) { return Math.round(n * 100); }
  function take(bt, x) {
    var amt = x >= bt.S - 1e-9 ? bt.R : Math.min(bt.R, Math.round(x * bt.R / bt.S));
    var line = {
      orderNo: bt.orderNo, label: bt.label, beans: round2(x), amount: amt / 100,
      remainPaid: bt.R / 100, remainBeans: round2(bt.S), gift: bt.gift, plan: bt.plan
    };
    bt.R -= amt; bt.S = round2(bt.S - x);
    return line;
  }
  function allocations(ws) {
    var a = acct(ws), plans = {}, pool = [], out = { lines: {}, cleared: [], plans: plans, pool: pool };
    if (a.base) pool.push({ orderNo: '', label: '历史结余', R: cents(a.base), S: a.base, gift: false });
    a.plans.forEach(function (p) {
      var cLabel = cycleLabel(p.cycle);
      plans[p.id] = {
        orderNo: p.id, label: (p.name || '') + cLabel + '套餐', name: p.name, cycle: p.cycle || 'year',
        R: 0, S: 0, initPaid: p.paid, plan: true, gift: p.gift > 0
      };
    });
    sortedFlows(a).forEach(function (fl) {
      var pb = fl.planId ? plans[fl.planId] : null;
      if (fl.kind === 'plan' && pb) {
        pb.R += cents(pb.initPaid); pb.S = round2(pb.S + fl.parts.plan);
      } else if (fl.kind === 'booster' || fl.kind === 'recharge') {
        var paid = fl.paid || fl.parts.recharge;
        var lbl = fl.title ? fl.title + '（加油包）' : '彩豆加油包';
        pool.push({ orderNo: fl.orderNo, label: lbl, R: cents(paid), S: fl.parts.recharge, gift: !!fl.gift });
      } else if (fl.kind === 'expire' && pb && fl.parts.plan) {
        out.cleared.push({ planId: fl.planId, beans: -fl.parts.plan, amount: pb.R / 100 }); pb.R = 0; pb.S = 0;
      } else if (fl.kind === 'consume' && !isFailed(fl)) {
        var lines = [];
        var xp = -(fl.parts.plan || 0);
        if (xp && pb && pb.S > 0) {
          lines.push(take(pb, Math.min(xp, pb.S)));
        }
        var xr = round2(-(fl.parts.recharge || 0));
        for (var i = 0; i < pool.length && xr > 0; i++) {
          if (pool[i].S <= 0) continue;
          var t = Math.min(xr, pool[i].S);
          lines.push(take(pool[i], t)); xr = round2(xr - t);
        }
        out.lines[fl.orderNo] = lines;
      }
    });
    return out;
  }
  function principalLines(fl) {
    if (fl.kind !== 'consume' || isFailed(fl)) return [];
    var lines = allocations().lines[fl.orderNo] || [], plain = null, out = [];
    lines.forEach(function (l) {
      if (!l.plan && !l.gift) {
        if (!plain) { plain = { label: '无赠送加油包 / 结余', beans: 0, amount: 0, plain: true }; out.push(plain); }
        plain.beans = round2(plain.beans + l.beans); plain.amount = round2(plain.amount + l.amount);
      } else out.push(l);
    });
    if (fl.parts.reward < 0) out.push({label:'返利彩豆（平台承担）',beans:-fl.parts.reward,amount:-fl.parts.reward,platform:true});
    return out;
  }
  function principalBase(fl) {
    return round2(principalLines(fl).reduce(function (n, x) { return n + x.amount; }, 0));
  }
  function consumptions(ws) {
    return ledger(ws, true).filter(function (r) { return r.flow.kind === 'consume'; });
  }
  function monthStats(ws) {
    var a = withRewards(ws), m = TODAY.slice(0, 7), s = { income: 0, consume: 0, calls: 0, members: {}, free: 0, login: 0, loginDays: 0 };
    a.flows.forEach(function (fl) {
      if (fl.time.slice(0, 7) !== m) return;
      var t = flowTotal(fl);
      if (fl.kind === 'consume') { if (isFailed(fl)) return; s.consume += -t; s.calls++; if (fl.who) s.members[fl.who] = 1; }
      else if (fl.kind !== 'expire') s.income += t;
      if (fl.kind === 'login') { s.free += t; s.login += t; s.loginDays++; }
    });
    s.income = round2(s.income); s.consume = round2(s.consume); s.memberCount = Object.keys(s.members).length;
    return s;
  }

  // 生效套餐列表：按到期日升序（先到期先扣）
  function activePlans(ws) {
    var a = acct(ws), cfg = loadCfg();
    return a.plans
      .filter(function (p) { return p.expireAt >= TODAY; })
      .map(function (p) {
        var r = planRemaining(a, p.id);
        var def = planDef(p.cycle || 'year', p.tier, cfg);
        var acc = Number(p.accounts) || (def ? Number(def.accounts) || 0 : 0);
        return Object.assign({}, p, { accounts: acc, remaining: r, used: round2(p.total - r), daysLeft: daysBetween(TODAY, p.expireAt) });
      })
      .sort(function (x, y) { return x.expireAt < y.expireAt ? -1 : x.expireAt > y.expireAt ? 1 : 0; });
  }
  function currentPlan(ws) {
    var list = activePlans(ws);
    return list.length ? list[0] : null;
  }

  // ---------- 套餐账号数与成员授权（单位身份） ----------
  var DEFAULT_ORG_MEMBERS = [
    { id: 'owner', name: '李用户', phone: '13800008888', maskedPhone: '138****8888', isOwner: true, roles: [], status: 'active', joinedAt: '2026-08-07', source: '机构主账号' },
    { id: 'zhang', name: '张敏', phone: '13900001234', maskedPhone: '139****1234', isOwner: false, roles: ['示例岗位 A'], status: 'active', joinedAt: '2026-08-12', source: '单个新增' },
    { id: 'wang', name: '王晨', phone: '13600005678', maskedPhone: '136****5678', isOwner: false, roles: ['示例岗位 B', '示例岗位 D'], status: 'active', joinedAt: '2026-08-11', source: '单个新增' },
    { id: 'chen', name: '陈晓', phone: '13700009012', maskedPhone: '137****9012', isOwner: false, roles: ['示例岗位 B'], status: 'active', joinedAt: '2026-08-15', source: '单个新增' },
    { id: 'wu', name: '吴涛', phone: '13500135009', maskedPhone: '135****5009', isOwner: false, roles: ['采购业务岗'], status: 'disabled', joinedAt: '2026-08-20', source: '单个新增' }
  ];
  function orgMembers() {
    if (window.MemberImportKit && typeof window.MemberImportKit.loadMembers === 'function') {
      return window.MemberImportKit.loadMembers('user');
    }
    try {
      var raw = localStorage.getItem(MEMBERS_KEY);
      if (raw) {
        var list = JSON.parse(raw);
        if (Array.isArray(list) && list.length) return list;
      }
    } catch (_) { /* ignore */ }
    return clone(DEFAULT_ORG_MEMBERS);
  }
  function ownerMember(members) {
    return (members || orgMembers()).find(function (m) { return m.isOwner; }) || { id: 'owner', name: '李用户', isOwner: true, status: 'active' };
  }
  function currentMemberId() {
    var members = orgMembers();
    var qm = param('member');
    if (qm && members.some(function (m) { return m.id === qm; })) return qm;
    var qr = param('role');
    try {
      if (qr === 'owner' || qr === 'member') sessionStorage.setItem('userRole', qr);
      if (sessionStorage.getItem('userRole') === 'member') return 'wang';
    } catch (_) {
      if (qr === 'member') return 'wang';
    }
    return ownerMember(members).id;
  }
  function planSeatLimit(ws) {
    ws = ws || getWs();
    var acts = activePlans(ws);
    if (!acts.length) return 0;
    if (isPersonal(ws)) return 1;
    return acts.reduce(function (m, p) { return Math.max(m, Number(p.accounts) || 0); }, 0);
  }
  function loadRawSeatIds() {
    try {
      var raw = localStorage.getItem(SEATS_KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed.map(String);
      }
    } catch (_) { /* ignore */ }
    return ['owner', 'zhang'];
  }
  function seatState(ws) {
    ws = ws || getWs();
    var members = orgMembers();
    var owner = ownerMember(members);
    var limit = planSeatLimit(ws);
    if (isPersonal(ws)) {
      return {
        personal: true, limit: limit, used: limit ? 1 : 0, effectiveUsed: limit ? 1 : 0,
        remaining: 0, overLimit: false, excessCount: 0,
        authorizedIds: limit ? ['personal'] : [], effectiveIds: limit ? ['personal'] : [], members: []
      };
    }
    var memberMap = {};
    members.forEach(function (m) { memberMap[m.id] = m; });
    var raw = loadRawSeatIds();
    var seen = {}, authorizedIds = [];
    if (limit > 0 && owner && memberMap[owner.id]) {
      seen[owner.id] = true;
      authorizedIds.push(owner.id);
    }
    raw.forEach(function (id) {
      var m = memberMap[id];
      if (!m || seen[id] || m.status === 'disabled') return;
      if (limit === 0 && !m.isOwner) return;
      seen[id] = true;
      authorizedIds.push(id);
    });
    if (limit === 0) authorizedIds = [];
    var effectiveIds = authorizedIds.slice(0, limit);
    var effSet = {};
    effectiveIds.forEach(function (id) { effSet[id] = true; });
    var authSet = {};
    authorizedIds.forEach(function (id) { authSet[id] = true; });
    var rows = members.map(function (m) {
      var auth = !!authSet[m.id];
      var eff = !!effSet[m.id];
      return Object.assign({}, m, { authorized: auth, effective: eff, excess: auth && !eff });
    });
    var acts = activePlans('org');
    var topPlan = acts.reduce(function (best, p) {
      return !best || (Number(p.accounts) || 0) > (Number(best.accounts) || 0) ? p : best;
    }, null);
    return {
      personal: false,
      limit: limit,
      topPlan: topPlan,
      used: authorizedIds.length,
      effectiveUsed: effectiveIds.length,
      remaining: Math.max(0, limit - authorizedIds.length),
      overLimit: authorizedIds.length > limit,
      excessCount: Math.max(0, authorizedIds.length - limit),
      authorizedIds: authorizedIds,
      effectiveIds: effectiveIds,
      members: rows
    };
  }
  function saveSeatAuth(ids) {
    var members = orgMembers();
    var owner = ownerMember(members);
    var limit = planSeatLimit('org');
    if (limit <= 0) throw new Error('当前单位暂无生效套餐，无需配置套餐授权');
    var memberMap = {};
    members.forEach(function (m) { memberMap[m.id] = m; });
    var next = [owner.id], seen = {};
    seen[owner.id] = true;
    (Array.isArray(ids) ? ids : []).forEach(function (rawId) {
      var id = String(rawId || '');
      if (!id || seen[id]) return;
      var m = memberMap[id];
      if (!m) throw new Error('所选成员不存在，请刷新后重试');
      if (m.status === 'disabled') throw new Error('成员「' + m.name + '」已停用，不可授予套餐席位');
      seen[id] = true;
      next.push(id);
    });
    if (next.length > limit) {
      throw new Error('最多可授权 ' + limit + ' 个账号（含主账号），当前已选 ' + next.length + ' 个');
    }
    try { localStorage.setItem(SEATS_KEY, JSON.stringify(next)); }
    catch (_) { throw new Error('套餐授权保存失败，请重试'); }
    if (typeof document !== 'undefined' && document.dispatchEvent && typeof CustomEvent === 'function') {
      document.dispatchEvent(new CustomEvent('beanplan:seats'));
      document.dispatchEvent(new CustomEvent('beanplan:change'));
    }
    return seatState('org');
  }
  function releaseSeat(memberId) {
    var members = orgMembers();
    var owner = ownerMember(members);
    if (!memberId || memberId === owner.id) return false;
    var raw = loadRawSeatIds();
    var next = raw.filter(function (id) { return id !== memberId; });
    if (next.length === raw.length) return false;
    try { localStorage.setItem(SEATS_KEY, JSON.stringify(next)); } catch (_) { return false; }
    if (typeof document !== 'undefined' && document.dispatchEvent && typeof CustomEvent === 'function') {
      document.dispatchEvent(new CustomEvent('beanplan:seats'));
      document.dispatchEvent(new CustomEvent('beanplan:change'));
    }
    return true;
  }
  function canUsePlan(memberId, ws) {
    ws = ws || getWs();
    if (isPersonal(ws)) {
      var has = activePlans('personal').length > 0;
      return { allowed: has, reason: has ? '' : 'no_plan', limit: has ? 1 : 0, member: { id: 'personal', name: '张敏' } };
    }
    var st = seatState('org');
    var id = memberId || currentMemberId();
    var m = st.members.find(function (x) { return x.id === id; }) || null;
    if (!st.limit) return { allowed: false, reason: 'no_plan', limit: 0, member: m, state: st };
    if (m && m.status === 'disabled') return { allowed: false, reason: 'disabled', limit: st.limit, member: m, state: st };
    if (st.effectiveIds.indexOf(id) >= 0) return { allowed: true, reason: '', limit: st.limit, member: m, state: st };
    if (st.authorizedIds.indexOf(id) >= 0) return { allowed: false, reason: 'over_limit', limit: st.limit, member: m, state: st };
    return { allowed: false, reason: 'unauthorized', limit: st.limit, member: m, state: st };
  }
  function availableBeans(ws, memberId) {
    ws = ws || getWs();
    var b = buckets(ws);
    if (isPersonal(ws)) {
      return { total: b.total, plan: b.plan, excludedPlan: 0, nonPlan: round2(b.free + b.recharge + b.reward), canUsePlan: activePlans('personal').length > 0 };
    }
    var access = canUsePlan(memberId, 'org');
    var nonPlan = round2(b.recharge + b.reward);
    if (access.allowed) {
      return { total: b.total, plan: b.plan, excludedPlan: 0, nonPlan: nonPlan, canUsePlan: true, access: access };
    }
    return { total: nonPlan, plan: 0, excludedPlan: b.plan, nonPlan: nonPlan, canUsePlan: false, access: access };
  }

  // 限购校验：同一自然年内限购 1 次年付套餐；同一自然月内限购 1 次月付套餐
  function planLimitState(cycle, ws, cfg) {
    cycle = cycle === 'month' ? 'month' : 'year';
    cfg = cfg || loadCfg();
    var a = acct(ws);
    var prefix = cycle === 'month' ? TODAY.slice(0, 7) : TODAY.slice(0, 4);
    var limit = cycle === 'month' ? (cfg.monthLimitPerNaturalMonth || 1) : (cfg.yearLimitPerNaturalYear || 1);
    var matched = a.plans.filter(function (p) { return (p.cycle || 'year') === cycle && p.buyAt.slice(0, prefix.length) === prefix; });
    var limited = matched.length >= limit;
    var latest = matched[matched.length - 1] || null;
    var reason = '';
    if (limited) {
      reason = cycle === 'year'
        ? '本自然年（' + prefix + '）已购买' + (latest ? latest.name : '') + '年付套餐，同一自然年内仅可购买 ' + limit + ' 次；如需补充额度，可叠加购买月付套餐或彩豆加油包。'
        : '本自然月（' + prefix + '）已购买' + (latest ? latest.name : '') + '月付套餐，同一自然月内仅可购买 ' + limit + ' 次；如需补充额度，可叠加购买年付套餐或彩豆加油包。';
    }
    return { cycle: cycle, limited: limited, count: matched.length, limit: limit, latest: latest, reason: reason };
  }
  function loginToday(ws) {
    var a = acct(ws);
    return a.flows.some(function (fl) { return fl.kind === 'login' && fl.time.slice(0, 10) === TODAY; });
  }

  // ---------- 下单（模拟支付成功） ----------
  function who(ws) { return isPersonal(ws) ? '张敏' : '李用户'; }
  function createPlan(cycle, tier, channel) {
    // 兼容旧签名 createPlan(tier, channel)
    if (cycle !== 'year' && cycle !== 'month') {
      channel = tier; tier = cycle; cycle = 'year';
    }
    var ws = getWs(), a = loadState(true)[ws], cfg = loadCfg();
    var def = planDef(cycle, tier, cfg);
    if (!def || !def.on) return null;
    if (planLimitState(cycle, ws, cfg).limited) return null;
    var no = orderNo(cycle === 'month' ? 'PM' : 'PK'), t = stamp();
    var exp = addMonths(TODAY, validityMonths(cycle, cfg));
    var plan = {
      id: no, cycle: cycle, tier: tier, name: def.name, buyAt: TODAY, expireAt: exp,
      price: def.price, ratio: def.ratio, paid: def.price, base: def.base, gift: def.gift, total: def.total, upgrades: [],
      accounts:def.accounts, giftAgents: def.giftAgents
    };
    a.plans.push(plan);
    a.agentGifts = a.agentGifts || [];
    def.giftAgents.forEach(function (g) {
      a.agentGifts.push({ agentId: g.agentId, name: g.name, times: g.times, unlimited:!!g.unlimited, used: 0, orderNo: no, planName: def.name + cycleLabel(cycle) + '套餐', expireAt: exp });
    });
    a.flows.push(f(t, 'plan', {
      who: who(ws), title: def.name, cycle: cycle, orderNo: no, channel: channel,
      planId: no, plan: def.total, gift: def.gift, paid: def.price
    }));
    var o = {
      orderNo: no, time: t, who: who(ws), type: 'plan', cycle: cycle, tier: tier,
      title: def.name + ' · ' + cycleLabel(cycle) + '套餐',
      paid: def.price, base: def.base, gift: def.gift, expireAt: exp, channel: channel, invoice: 'pending',
      accounts:def.accounts, giftAgents: def.giftAgents, rulesVersion: rulesVersion()
    };
    a.orders.unshift(o);
    return saveState() ? o : null;
  }
  // 支付时同意的《彩豆与套餐规则》版本（服务中心 · 规则中心）
  function rulesVersion() {
    var SC = window.ServiceCenter;
    var v = SC && SC.currentVersion ? SC.currentVersion('bean-plan') : null;
    return v ? v.version : '';
  }
  // 有效期内、尚有剩余的套餐赠送次数，按到期日先后；单位身份按套餐授权成员生效
  function agentGifts(ws, memberId) {
    ws = ws || getWs();
    if (!isPersonal(ws) && memberId !== '__all__' && !canUsePlan(memberId, 'org').allowed) return [];
    var a = acct(ws);
    return (a.agentGifts || []).filter(function (g) { return g.expireAt >= TODAY && (g.unlimited || g.times - (g.used || 0) > 0); })
      .map(function (g) { return Object.assign({}, g, { remaining: g.unlimited ? Infinity : g.times - (g.used || 0) }); })
      .sort(function (x, y) { return x.expireAt < y.expireAt ? -1 : x.expireAt > y.expireAt ? 1 : 0; });
  }
  function agentGiftTimes(agentId, ws, memberId) {
    return agentGifts(ws, memberId).filter(function (g) { return g.agentId === agentId; })
      .reduce(function (n, g) { return n + g.remaining; }, 0);
  }
  function useAgentGift(agentId, ws, memberId) {
    ws = ws || getWs();
    if (!isPersonal(ws) && !canUsePlan(memberId, 'org').allowed) return false;
    var a = loadState(true)[ws];
    var choices=agentGifts(ws, memberId).filter(function(g){return g.agentId===agentId;});
    if(choices.some(function(g){return g.unlimited;})) return true;
    var next=choices[0];
    if (!next) return false;
    var gift = a.agentGifts.find(function (g) { return g.agentId === agentId && g.orderNo === next.orderNo; });
    gift.used = (gift.used || 0) + 1;
    if (!saveState()) { gift.used--; throw Error('未能保存赠送次数，请重试'); }
    return true;
  }
  function createBooster(amount, channel) {
    var ws = getWs(), a = loadState(true)[ws], cfg = loadCfg();
    var def = boosterDef(amount, cfg);
    if (!def || !def.on) return null;
    var no = orderNo('RB'), t = stamp();
    a.flows.push(f(t, 'booster', {
      who: who(ws), title: def.name, boosterCode: def.code, orderNo: no, channel: channel,
      recharge: def.total, gift: def.gift, paid: def.price
    }));
    var o = {
      orderNo: no, time: t, who: who(ws), type: 'booster', boosterCode: def.code, ratio:def.ratio, min:def.min, max:def.max,
      title: def.name + '（加油包）',
      paid: def.price, base: def.base, gift: def.gift, channel: channel, invoice: 'pending', rulesVersion: rulesVersion()
    };
    a.orders.unshift(o);
    return saveState() ? o : null;
  }
  function createUpgrade() { return null; }

  // ---------- 开票（只对订阅订单：年付 / 月付套餐、加油包；消费不开票） ----------
  var TAX_RATE = 0.06, INVOICE_SWITCH = '2026-11-15', INVOICE_CONTENT = '信息技术服务费';
  var INVOICE_TYPES = { normal: '增值税普通发票', special: '增值税专用发票' };
  // 售价含税：不含税金额 = 价税合计 ÷ 1.06，四舍五入到分；税额取差额，保证两者相加等于价税合计
  function taxSplit(gross) {
    var net = round2(gross / (1 + TAX_RATE));
    return { gross: round2(gross), net: net, tax: round2(gross - net) };
  }
  function invoicesOf(ws) { var a = acct(ws); a.invoices = a.invoices || []; return a.invoices; }
  // 切换前已随消费开票（含开票中）的金额，按订单汇总；从订单可开金额中扣除，避免重复开票
  function consumedInvoiced(ws) {
    var lines = allocations(ws).lines, out = {};
    acct(ws).flows.forEach(function (fl) {
      if (fl.kind !== 'consume' || !fl.meta || (fl.meta.invoice !== 'pending' && fl.meta.invoice !== 'done')) return;
      (lines[fl.orderNo] || []).forEach(function (l) { if (l.orderNo) out[l.orderNo] = round2((out[l.orderNo] || 0) + l.amount); });
    });
    return out;
  }
  function orderInvoice(o, ws, map) {
    var used = (map || consumedInvoiced(ws))[o.orderNo] || 0;
    return { paid: o.paid, invoiced: used, amount: round2(Math.max(0, o.paid - used)) };
  }
  function invoiceableOrders(ws) {
    var map = consumedInvoiced(ws);
    return acct(ws).orders.filter(function (o) { return o.invoice === 'pending' && orderInvoice(o, ws, map).amount > 0; })
      .sort(function (x, y) { return x.time < y.time ? 1 : -1; });
  }
  function submitInvoice(ids, details) {
    if (!ids || !ids.length) throw new Error('请至少选择一笔订单');
    if (new Set(ids).size !== ids.length) throw new Error('请勿重复选择同一笔订单');
    var title = (details.title || '').trim();
    var taxNo = (details.taxNo || '').trim();
    var type = details.invoiceType || 'normal';
    if (!INVOICE_TYPES[type]) throw new Error('发票类型无效');
    if (!title) throw new Error('请填写发票抬头');
    var ws = getWs();
    if (type === 'special' && (ws === 'personal' || details.titleType !== 'company')) throw new Error('增值税专用发票仅支持企业身份使用企业抬头开具');
    if ((details.titleType === 'company' || type === 'special') && !taxNo) throw new Error('请填写企业抬头的纳税人识别号');

    var a = loadState(true)[ws], map = consumedInvoiced(ws), amount = 0, targets = [], items = [];
    ids.forEach(function (id) {
      var o = a.orders.filter(function (x) { return x.orderNo === id; })[0];
      var q = o && orderInvoice(o, ws, map);
      if (!o || o.invoice !== 'pending' || q.amount <= 0) throw new Error('订单 ' + id + ' 当前不可开票，请刷新后重试');
      amount += q.amount; targets.push(o);
      items.push({ no: id, title: o.title, paid: q.paid, invoiced: q.invoiced, amount: q.amount });
    });
    var original = clone(loadState());
    var taken = (original.org.invoices || []).concat(original.personal.invoices || []);
    var prefix = 'FP' + TODAY.replace(/-/g, ''), seq = taken.length + 1, no;
    do {
      no = prefix + String(seq++).padStart(3, '0');
    } while (taken.some(function (item) { return item.id === no; }));
    var tax = taxSplit(amount);
    var req = {
      id: no, kind: 'order', type: type, rate: TAX_RATE, amount: tax.gross, net: tax.net, tax: tax.tax, content: INVOICE_CONTENT,
      title: title, taxNo: taxNo, applicant: who(ws),
      receiptPhone: details.receiptPhone || '', receiptEmail: details.receiptEmail || '',
      time: stamp().slice(0, 16), status: 'pending', ids: ids.slice(), items: items
    };
    targets.forEach(function (o) { o.invoice = 'processing'; });
    invoicesOf(ws).unshift(req);
    if (!saveState()) {
      memoryState = original;
      throw new Error('开票申请保存失败，请重试');
    }
    return req;
  }
  // 已有开票记录：order = 订阅订单（6%）；recharge / consumption = 切换前的历史发票，只读
  function h(id, kind, amount, time, status, number, items, extra) {
    var o = kind === 'order', t = o ? taxSplit(amount) : null;
    return Object.assign({
      id: id, kind: kind, type: 'normal', rate: o ? TAX_RATE : kind === 'recharge' ? 0 : null, amount: amount,
      net: t ? t.net : null, tax: t ? t.tax : null, content: INVOICE_CONTENT, time: time, status: status, number: number || '',
      applicant: '张敏', receiptEmail: 'finance@example.com', items: items
    }, extra || {});
  }
  function it(no, amount, title) { return { no: no, title: title || '', paid: amount, invoiced: 0, amount: amount }; }
  var HISTORY = {
    org: [
      h('FP20261117001', 'order', 400, '2026-11-17 10:12', 'processing', '', [it('RB20260805091230', 400, '大额包（加油包）')]),
      h('FP20261116001', 'order', 400, '2026-11-16 14:05', 'done', '26442000000031857204', [it('RB20260728101502', 400, '大额包（加油包）')], { type: 'special', applicant: '李用户' }),
      h('FP20260919001', 'consumption', 661.54, '2026-09-19 09:30', 'processing', '', [it('USE20260918103108', 661.54)]),
      h('FP20260906001', 'consumption', 246.15, '2026-09-06 11:20', 'done', '031001600221', [it('USE20260905151240', 246.15)]),
      h('FP20260819001', 'consumption', 195.6, '2026-08-19 09:41', 'pending', '', [it('USE20260813145208', 195.6)]),
      h('FP20260816003', 'consumption', 80.15, '2026-08-16 10:06', 'rejected', '', [it('USE20260815110531', 80.15)], { applicant: '王晨' }),
      h('FP20260815001', 'consumption', 268.4, '2026-08-15 15:22', 'done', '031001600218', [it('USE20260814102033', 268.4)]),
      h('FP20260812001', 'recharge', 1000, '2026-08-12 16:44', 'done', '031001600213', [it('RC20260811093000', 1000)]),
      h('FP20260809001', 'consumption', 109.24, '2026-08-09 10:16', 'done', '031001600215', [it('USE20260808152612', 109.24)], { applicant: '李用户' }),
      h('FP20260802001', 'consumption', 45.6, '2026-08-02 11:05', 'done', '031001600209', [it('USE20260731165240', 45.6)]),
      h('FP20260730002', 'recharge', 300, '2026-07-30 10:26', 'rejected', '', [it('RC20260729151802', 300)]),
      h('FP20260725001', 'consumption', 152.8, '2026-07-25 14:52', 'done', '031001600206', [it('USE20260722090831', 152.8)]),
      h('FP20260723001', 'recharge', 500, '2026-07-23 09:30', 'done', '031001600208', [it('RC20260722143010', 500)]),
      h('FP20260718001', 'recharge', 800, '2026-07-18 09:12', 'done', '031001600203', [it('RC20260712084627', 800)]),
      h('FP20260710001', 'consumption', 96.3, '2026-07-10 16:38', 'done', '031001600199', [it('USE20260709112230', 96.3)])
    ],
    personal: [
      h('FP20261010001', 'recharge', 40, '2026-10-10 09:20', 'done', '031001600226', [it('RB20261009201642', 40, '小额包（加油包）')])
    ]
  };
  function allInvoices(ws) {
    return invoicesOf(ws).concat(HISTORY[ws || getWs()] || []).sort(function (x, y) { return x.time < y.time ? 1 : -1; });
  }
  function invoiceTypeText(r) {
    return r.kind === 'recharge' ? '预付卡发票' : INVOICE_TYPES[r.type || 'normal'];
  }
  function findInvoice(id) { return allInvoices().find(function (r) { return r.id === id; }) || null; }

  // 个人身份每日首次登录发放登录赠豆（已移除月度固定赠豆）
  function claimLogin() {
    var ws = getWs();
    if (!isPersonal(ws)) return null;
    loadState(true);
    var cfg = loadCfg();
    if (!cfg.login || !cfg.login.on || loginToday(ws)) return null;
    var s = monthStats(ws);
    var give = Math.min(cfg.login.beans, cfg.login.cap - s.login);
    if (give <= 0) return { beans: 0, login: 0, cap: cfg.login.cap, month: s.login, capped: true };
    acct(ws).flows.push(f(stamp(), 'login', { free: give }));
    if (!saveState()) return null;
    return { beans: give, login: give, cap: cfg.login.cap, month: monthStats(ws).login };
  }

  // 已产生订单的套餐与加油包：运营端只能停售不能删除
  function soldKeys() {
    var s = loadState(), plans = { year: {}, month: {} }, boosters = {};
    ['org', 'personal'].forEach(function (k) {
      s[k].plans.forEach(function (p) { plans[p.cycle || 'year'][p.tier] = 1; });
      s[k].orders.forEach(function (o) {
        if (o.type === 'booster' && o.boosterCode) boosters[o.boosterCode] = 1;
      });
    });
    return { plans: plans, boosters: boosters };
  }
  function findOrder(no) { return acct().orders.find(function (o) { return o.orderNo === no; }) || null; }

  // ---------- 通用 UI 文案与弹窗 ----------
  var KIND = {
    reward: { icon: '返', cls: 'in', label: '推广返利' },
    booster: { icon: '加', cls: 'in', label: '彩豆加油包' },
    recharge: { icon: '充', cls: 'in', label: '单次充值' },
    plan: { icon: '套', cls: 'plan', label: '套餐购买' },
    login: { icon: '赠', cls: 'gift', label: '登录赠豆' },
    consume: { icon: '消', cls: 'out', label: '智能体消费' },
    expire: { icon: '期', cls: 'exp', label: '到期清零' }
  };
  var PART_LABEL = { free: '免费彩豆', plan: '套餐彩豆', recharge: '加油包彩豆', reward: '返利彩豆' };
  function flowTitle(fl) {
    switch (fl.kind) {
      case 'reward': return fl.title + ' · 渠道方名称　' + fl.who;
      case 'booster': return '购买' + (fl.title || '加油包') + ' · ' + fl.who;
      case 'recharge': return '单次充值 · ' + fl.who;
      case 'plan': return '购买' + fl.title + cycleLabel(fl.cycle) + '套餐 · ' + fl.who;
      case 'login': return '每日登录赠豆';
      case 'expire': return fl.title + '到期清零';
      default: return fl.who + ' · ' + fl.title;
    }
  }
  function partsText(fl) {
    var out = [];
    ['free', 'plan', 'recharge', 'reward'].forEach(function (k) {
      var v = fl.parts[k];
      if (v) out.push(PART_LABEL[k] + ' ' + (v > 0 ? '+' : '−') + fmt(Math.abs(v)));
    });
    return out.join(' · ');
  }

  function toast(html, tone) {
    var el = document.createElement('div');
    el.className = 'bp-toast' + (tone ? ' ' + tone : '');
    el.setAttribute('role', 'status');
    el.innerHTML = html;
    document.body.appendChild(el);
    requestAnimationFrame(function () { el.classList.add('show'); });
    setTimeout(function () { el.classList.remove('show'); setTimeout(function () { el.remove(); }, 300); }, 4200);
  }

  function rulesHtml(forcePersonal) {
    var cfg = loadCfg();
    var personal = forcePersonal !== undefined ? forcePersonal : isPersonal();
    var ySale = salePlans('year', cfg), mSale = salePlans('month', cfg), bSale = saleBoosters(cfg);
    var planTable = function (list, unit) {
      var hasGift = list.some(function (v) { return v.giftAgents.length; });
      return '<table class="bp-mini-table"><thead><tr><th>档位</th><th>价格 / ' + unit + '</th><th>赠送比例</th><th>总彩豆</th><th>账号数</th>' + (hasGift ? '<th>另赠智能体</th>' : '') + '</tr></thead><tbody>' +
        list.map(function (v) {
          return '<tr><td>' + esc(v.name) + '</td><td>' + money(v.price, 0) + '</td><td>' + v.ratio + '%（+' + fmtBeans(v.gift) + '）</td><td>' + fmtBeans(v.total) + '</td><td>' + v.accounts + '</td>' +
            (hasGift ? '<td>' + (v.giftAgents.length ? esc(giftAgentText(v.giftAgents)) : '—') + '</td>' : '') + '</tr>';
        }).join('') + '</tbody></table>';
    };
    var boostTable = boosterTable(cfg);
    return '' +
      '<section><h4>兑换与共用</h4><p>1 元 = 1 彩豆，所有智能体共用彩豆、按任务扣费。免费版含 1 个账号；个人购买套餐仅限本人使用。单位套餐按所选档位核定可使用套餐权益的账号数（含主账号），需在「账号管理」或「彩豆管理」中为子账号授权。</p></section>' +
      '<section><h4>账号数与成员授权</h4><p>单位套餐账号数限制可使用套餐彩豆与另赠智能体权益的成员总数（含主账号，主账号默认占 1 席不可取消），不限制单位创建子账号。多份套餐同时生效时，席位上限取生效套餐中的最高账号数；若高档位到期导致已授权人数超过上限，超出席位的成员暂不可使用套餐直至主账号调整。未获授权的子账号仍可使用本人免费体验次数及单位加油包、返利彩豆；成员停用时自动释放所占席位。</p></section>' +
      (ySale.length ? '<section><h4>年付套餐</h4>' + planTable(ySale, '年') + '<p>一次性到账，自购买日起 ' + cfg.yearValidityMonths + ' 个月有效，到期未使用部分清零。同一自然年内限购 ' + cfg.yearLimitPerNaturalYear + ' 次年付套餐，可与月付套餐、加油包叠加使用。</p></section>' : '') +
      (mSale.length ? '<section><h4>月付套餐</h4>' + planTable(mSale, '月') + '<p>一次性到账，自购买日起 ' + cfg.monthValidityMonths + ' 个月有效，到期未使用部分清零。同一自然月内限购 ' + cfg.monthLimitPerNaturalMonth + ' 次月付套餐，可与年付套餐、加油包叠加使用。</p></section>' : '') +
      (bSale.length ? '<section><h4>彩豆加油包</h4>' + boostTable + '<p>自选正整数元，按单笔全额赠送，彩豆保留两位小数。永久有效，不限购买次数，可与任意套餐叠加。</p></section>' : '') +
      (personal && cfg.login && cfg.login.on ? '<section><h4>免费彩豆（仅个人身份）</h4><p>每日首次登录赠送 ' + cfg.login.beans + ' 彩豆，每月最多 ' + cfg.login.cap + ' 彩豆，当月有效、月底清零；可用于全部智能体，已购套餐的个人用户同样享有；企业身份不赠豆。</p></section>' : '') +
      '<section><h4>扣减顺序</h4><p>' + (personal ? '免费彩豆 → ' : '') + '套餐彩豆（月付 / 年付按先到期先扣）→ 加油包彩豆（按入账先后）→ 返利彩豆（永久有效）。调用智能体时优先使用对应的套餐不限量权益或赠送次数（与套餐同有效期），其次是新用户免费体验次数，二者都不扣彩豆。</p></section>' +
      '<section><h4>开票</h4><p>只对购买套餐和加油包的订单开票：按实付金额开具税率 6% 的增值税发票，售价已含税，发票内容为“信息技术服务费”。赠送彩豆' + (personal ? '和免费彩豆' : '') + '不计入开票金额，消费彩豆不再开票。</p></section>' +
      '<section><h4>开发者分账</h4><p>消费套餐彩豆或加油包彩豆时，按来源批次“未分摊实付 ÷ 未使用彩豆”逐笔折算分账基数；赠送彩豆' + (personal ? '和免费彩豆' : '') + '不参与分账。</p></section>' +
      '<section><h4>退款与账户归属</h4><p>套餐彩豆与加油包彩豆一经支付生效后，不支持退款、提现或转入其他账户。单位身份购买的彩豆归单位；个人身份购买的彩豆仅限个人账户使用，无法与企业成员共享。</p></section>';
  }

  // 服务中心页面地址（工作台、门户在 user/ 下；运营端等其他目录走 ../user/）
  function helpUrl(query) {
    var base = /\/user\/[^/]*$/.test(location.pathname) ? 'help-center.html' : '../user/help-center.html';
    return base + (query ? '?' + query : '');
  }
  function openRules(forcePersonal) {
    var SC = window.ServiceCenter, rv = SC && SC.currentVersion ? SC.currentVersion('bean-plan') : null;
    var old = document.getElementById('bpRules');
    if (old) old.remove();
    var wrap = document.createElement('div');
    wrap.id = 'bpRules';
    wrap.className = 'bp-modal';
    wrap.innerHTML = '<div class="bp-modal-mask" data-close></div><div class="bp-modal-card" role="dialog" aria-modal="true" aria-labelledby="bpRulesTitle">' +
      '<div class="bp-modal-head"><h3 id="bpRulesTitle">彩豆与套餐规则' + (rv ? ' <small class="bp-rules-ver">' + esc(rv.version) + ' · ' + esc(rv.effectiveDate) + ' 生效</small>' : '') + '</h3><button type="button" class="bp-modal-x" aria-label="关闭" data-close>×</button></div>' +
      '<div class="bp-modal-body">' + rulesHtml(forcePersonal) +
      '<p class="bp-rules-more"><a class="bp-link" href="' + helpUrl('s=rules&id=bean-plan') + '" target="_blank" rel="noopener">在规则中心查看历史版本 ↗</a></p></div></div>';
    document.body.appendChild(wrap);
    wrap.addEventListener('click', function (e) { if (e.target.hasAttribute('data-close')) wrap.remove(); });
    document.addEventListener('keydown', function onKey(e) { if (e.key === 'Escape') { wrap.remove(); document.removeEventListener('keydown', onKey); } });
    var x = wrap.querySelector('.bp-modal-x'); if (x) x.focus();
  }

  // 监管 / 区域版留资咨询弹窗（门户定价页与工作台共用，支持已登录预填）
  function openConsult(source, prefill) {
    var old = document.getElementById('bpConsult');
    if (old) old.remove();
    prefill = prefill || {};
    var wrap = document.createElement('div');
    wrap.id = 'bpConsult';
    wrap.className = 'bp-modal';
    wrap.innerHTML =
      '<div class="bp-modal-mask" data-close></div>' +
      '<div class="bp-modal-card" role="dialog" aria-modal="true" aria-labelledby="bpConsultTitle">' +
      '<div class="bp-modal-head"><h3 id="bpConsultTitle">' + esc(prefill.title || '监管 / 区域版定制咨询') + '</h3><button type="button" class="bp-modal-x" aria-label="关闭" data-close>×</button></div>' +
      '<div class="bp-modal-body" style="padding:18px 22px 22px">' +
      '<p class="bp-note" style="margin:0 0 14px">' + esc(prefill.desc || '面向监管单位、集团采购中心及区域平台，¥10万起按区域项目量核定，含监管看板、查询类智能体不限次使用及专属部署服务。提交后客户成功顾问将在 1 个工作日内联系您。') + '</p>' +
      '<form id="bpLeadForm" class="bp-lead-form" novalidate>' +
      '<div class="bp-lead-grid">' +
      '<label><span>单位 / 机构名称 <em>*</em></span><input type="text" name="org" required placeholder="如：XX 市公共资源交易中心" value="' + esc(prefill.org || '') + '"/></label>' +
      '<label><span>联系人 <em>*</em></span><input type="text" name="contact" required placeholder="请填写姓名" value="' + esc(prefill.contact || '') + '"/></label>' +
      '<label><span>联系电话 <em>*</em></span><input type="tel" name="phone" required placeholder="11 位手机号" value="' + esc(prefill.phone || '') + '"/></label>' +
      '<label><span>覆盖范围 / 年项目量</span><input type="text" name="scale" placeholder="如：市级平台 · 约 1,500 项目/年"/></label>' +
      '<label class="full"><span>定制需求说明</span><textarea name="remark" rows="3" placeholder="可补充监管看板、专属部署或集成诉求（选填）"></textarea></label>' +
      '</div>' +
      '<div class="bp-err" id="bpLeadErr" role="alert" hidden></div>' +
      '<div class="bp-lead-actions"><button type="button" class="bp-btn ghost" data-close>取消</button><button type="submit" class="bp-btn">提交咨询</button></div>' +
      '</form></div></div>';
    document.body.appendChild(wrap);
    wrap.addEventListener('click', function (e) { if (e.target.hasAttribute('data-close')) wrap.remove(); });
    document.addEventListener('keydown', function onKey(e) { if (e.key === 'Escape') { wrap.remove(); document.removeEventListener('keydown', onKey); } });
    var form = wrap.querySelector('#bpLeadForm');
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var errEl = wrap.querySelector('#bpLeadErr');
      errEl.hidden = true;
      var fd = new FormData(form);
      try {
        var saved = submitLead({
          type: prefill.type || '监管 / 区域版',
          org: fd.get('org'), contact: fd.get('contact'), phone: fd.get('phone'),
          scale: fd.get('scale'), remark: fd.get('remark'), source: source || '门户定价页'
        });
        wrap.querySelector('.bp-modal-body').innerHTML =
          '<div style="text-align:center;padding:18px 8px">' +
          '<div class="bp-result-icon" aria-hidden="true">✓</div>' +
          '<h3 style="margin:14px 0 6px;color:var(--bp-ink);font-size:19px">咨询已提交</h3>' +
          '<p class="bp-note" style="margin:0 0 18px">单号 ' + esc(saved.id) + ' · 专属顾问将在 1 个工作日内联系 ' + esc(saved.contact) + '（' + esc(saved.phone) + '）。</p>' +
          '<button type="button" class="bp-btn" data-close>我知道了</button></div>';
        document.dispatchEvent(new CustomEvent('beanplan:leads'));
      } catch (err) {
        errEl.hidden = false;
        errEl.textContent = err.message;
      }
    });
    var first = form.querySelector('input'); if (first) first.focus();
  }

  // 单位套餐成员授权弹窗（彩豆管理与账号管理共用）
  function openSeatModal(opts) {
    opts = opts || {};
    var old = document.getElementById('bpSeatsModal');
    if (old) old.remove();
    var st = seatState('org');
    if (!st.limit) {
      toast('<span><b>暂无生效中的单位套餐</b><small>购买年付或月付套餐后可配置授权成员</small></span>', 'err');
      return;
    }
    var selected = {};
    st.authorizedIds.forEach(function (id) { selected[id] = true; });
    var wrap = document.createElement('div');
    wrap.id = 'bpSeatsModal';
    wrap.className = 'bp-modal';
    var topLabel = st.topPlan ? st.topPlan.name + ' · ' + cycleLabel(st.topPlan.cycle) + '（' + st.limit + ' 个账号）' : st.limit + ' 个账号';
    wrap.innerHTML =
      '<div class="bp-modal-mask" data-close></div>' +
      '<div class="bp-modal-card bp-seat-card" role="dialog" aria-modal="true" aria-labelledby="bpSeatTitle">' +
        '<div class="bp-modal-head">' +
          '<div><h3 id="bpSeatTitle">管理套餐授权成员</h3><small class="bp-seat-sub">当前席位上限：' + esc(topLabel) + '</small></div>' +
          '<button type="button" class="bp-modal-x" aria-label="关闭" data-close>×</button>' +
        '</div>' +
        '<div class="bp-modal-body">' +
          '<div class="bp-seat-bar">' +
            '<span class="bp-seat-quota">已选 <b id="bpSeatCount">0</b> / ' + st.limit + ' 人（含主账号）</span>' +
            '<span class="bp-seat-hint" id="bpSeatHint"></span>' +
          '</div>' +
          (st.overLimit ? '<div class="bp-seat-warn" role="alert">当前已授权 ' + st.used + ' 人，超出当前生效套餐上限 ' + st.limit + ' 人。请先取消 ' + st.excessCount + ' 名成员再保存。</div>' : '') +
          '<p class="bp-seat-desc">主账号默认占用 1 席不可取消。仅获授权成员可使用套餐彩豆与另赠智能体权益；未授权成员仍可使用单位加油包与返利彩豆。</p>' +
          '<div class="bp-seat-list" id="bpSeatList"></div>' +
          '<div class="bp-err" id="bpSeatErr" role="alert" hidden></div>' +
          '<div class="bp-lead-actions">' +
            '<button type="button" class="bp-btn ghost" data-close>取消</button>' +
            '<button type="button" class="bp-btn" id="bpSeatSave">保存授权</button>' +
          '</div>' +
        '</div>' +
      '</div>';
    document.body.appendChild(wrap);

    function renderList() {
      var listEl = wrap.querySelector('#bpSeatList');
      var selIds = Object.keys(selected).filter(function (k) { return selected[k]; });
      var full = selIds.length >= st.limit;
      wrap.querySelector('#bpSeatCount').textContent = String(selIds.length);
      var hintEl = wrap.querySelector('#bpSeatHint');
      if (selIds.length > st.limit) {
        hintEl.textContent = '超出上限 ' + (selIds.length - st.limit) + ' 人';
        hintEl.className = 'bp-seat-hint over';
      } else if (full) {
        hintEl.textContent = '席位已满';
        hintEl.className = 'bp-seat-hint full';
      } else {
        hintEl.textContent = '还可授权 ' + (st.limit - selIds.length) + ' 人';
        hintEl.className = 'bp-seat-hint';
      }
      listEl.innerHTML = st.members.map(function (m) {
        var checked = !!selected[m.id];
        var isOff = m.status === 'disabled';
        var lockOff = isOff || (!checked && full && !m.isOwner);
        var badge = m.isOwner ? '<span class="bp-seat-tag main">主账号 · 默认占席</span>'
          : isOff ? '<span class="bp-seat-tag off">已停用</span>'
          : m.excess && checked ? '<span class="bp-seat-tag warn">超席暂停</span>'
          : m.status === 'pending' ? '<span class="bp-seat-tag wait">待首次登录</span>'
          : '<span class="bp-seat-tag ok">已激活</span>';
        var sub = [m.maskedPhone || m.phone || ''].concat(m.isOwner ? ['机构主账号'] : (m.roles || [])).filter(Boolean).join(' · ');
        return '<label class="bp-seat-row' + (checked ? ' on' : '') + (isOff ? ' off' : '') + (m.isOwner ? ' owner' : '') + '">' +
          '<input type="checkbox" value="' + esc(m.id) + '"' + (checked ? ' checked' : '') + (m.isOwner || lockOff ? ' disabled' : '') + '/>' +
          '<span class="bp-seat-av">' + esc((m.name || '?').slice(0, 1)) + '</span>' +
          '<span class="bp-seat-info"><b>' + esc(m.name) + '</b><small>' + esc(sub) + '</small></span>' +
          badge +
          '</label>';
      }).join('');
      listEl.querySelectorAll('input[type=checkbox]').forEach(function (cb) {
        cb.addEventListener('change', function () {
          wrap.querySelector('#bpSeatErr').hidden = true;
          if (cb.checked) selected[cb.value] = true;
          else delete selected[cb.value];
          renderList();
        });
      });
    }

    renderList();
    function close() { wrap.remove(); }
    wrap.addEventListener('click', function (e) { if (e.target.hasAttribute('data-close')) close(); });
    document.addEventListener('keydown', function onKey(e) {
      if (e.key === 'Escape') { close(); document.removeEventListener('keydown', onKey); }
    });
    wrap.querySelector('#bpSeatSave').addEventListener('click', function () {
      var errEl = wrap.querySelector('#bpSeatErr');
      errEl.hidden = true;
      var ids = Object.keys(selected).filter(function (k) { return selected[k]; });
      try {
        var updated = saveSeatAuth(ids);
        close();
        toast('<span><b>套餐成员授权已更新</b><small>当前已授权 ' + updated.used + ' / ' + updated.limit + ' 人（含主账号）</small></span>');
        if (typeof opts.onSave === 'function') opts.onSave(updated);
      } catch (err) {
        errEl.hidden = false;
        errEl.textContent = err.message;
      }
    });
    var x = wrap.querySelector('.bp-modal-x'); if (x) x.focus();
  }

  // 运营端彩豆规则摘要（用于 rules-list.html 动态展示）
  function configSummary(cfg) {
    cfg = cfg || loadCfg();
    var ys = salePlans('year', cfg), ms = salePlans('month', cfg), bs = saleBoosters(cfg);
    var yTxt = ys.length ? '年付 ' + ys.length + ' 档（最高赠 ' + maxRatio('year', cfg) + '%，' + cfg.yearValidityMonths + ' 个月）' : '暂无在售年付';
    var mTxt = ms.length ? '月付 ' + ms.length + ' 档（最高赠 ' + maxRatio('month', cfg) + '%，' + cfg.monthValidityMonths + ' 个月）' : '暂无在售月付';
    var bTxt = bs.length ? '加油包 ' + bs.map(function (b) { return b.range + (b.ratio ? '赠' + b.ratio + '%' : '不赠'); }).join(' / ') : '暂无加油包';
    var lTxt = cfg.login && cfg.login.on ? '个人登录赠豆 ' + cfg.login.beans + '/天（月上限 ' + cfg.login.cap + '）' : '登录赠豆关闭';
    return '1元=1彩豆；' + yTxt + '；' + mTxt + '；' + bTxt + '；' + lTxt;
  }

  // 顶栏身份切换：企业身份 / 个人身份 / 开发者
  function renderTopbar() {
    var right = document.querySelector('.top-bar.user .top-bar-right');
    if (!right) return;
    var old = right.querySelector('.id-switcher, .top-bar-user');
    var personal = isPersonal();
    var sw = document.createElement('div');
    sw.className = 'id-switcher';
    sw.id = 'idSwitcher';
    var item = function (ws, org, type, current) {
      return '<a class="id-menu-item' + (current ? ' current' : '') + '" href="' + (ws ? 'index.html?ws=' + ws : '../developer/index.html') + '">' +
        '<div class="id-dot ' + (current ? 'active' : 'idle') + '"></div><div class="id-item-body"><div class="id-item-org">' + org + '</div><div class="id-item-type">' + type + '</div></div>' +
        (current ? '<span class="id-item-tag current-tag">当前</span>' : '') + '</a>';
    };
    var state = rewardState();
    var member = sessionStorage.getItem('userRole')==='member';
    var mine = member ? ['member','memberMe'] : ['owner','me'];
    var roleLinks = (state ? state.channels : []).filter(function (c) {
      return mine.indexOf(c.id)>=0 && c.code;
    }).map(function (c) {
      var text = c.role==='个人'?'个人渠道方':'单位渠道方';
      return '<a class="id-menu-action" href="../channel/index.html?identity='+c.id+'">'+text+' · 渠道看板'+(c.status==='disabled'?'（已停用）':'')+'</a>';
    }).join('');
    sw.innerHTML = '<div class="id-trigger" tabindex="0" role="button" aria-haspopup="true"><div class="id-avatar">张</div><div class="id-info"><span class="id-org">' +
      (personal ? (member?'王晨':'张敏') : '示例科技有限公司') + '</span><span class="id-type-badge">' + (personal ? '个人用户' : '采购单位') + '</span></div><span class="id-chevron">▾</span></div>' +
      '<div class="id-menu"><div class="id-menu-hd">切换工作台身份</div>' +
      item('org', '示例科技有限公司', '采购单位', !personal) +
      item('personal', member?'王晨':'张敏', '个人用户', personal) +
      item('', '示例科技有限公司', '开发者', false) + roleLinks +
      '<div class="id-menu-sep"></div><a class="id-menu-action" href="pricing.html" target="_blank" rel="noopener">查看定价 ↗</a><a class="id-menu-action" href="help-center.html" target="_blank" rel="noopener">服务中心 ↗</a><a class="id-menu-action" href="../channel/onboard.html">＋ 申请新增身份</a><a class="id-menu-action" href="login.html">退出登录</a></div>';
    if (member) sw.querySelector('.id-avatar').textContent='王';
    if (old) old.replaceWith(sw); else right.appendChild(sw);
    var trig = sw.querySelector('.id-trigger');
    var toggle = function (e) { e.stopPropagation(); sw.classList.toggle('open'); };
    trig.addEventListener('click', toggle);
    trig.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(e); } });
    document.addEventListener('click', function (e) { if (!sw.contains(e.target)) sw.classList.remove('open'); });
  }

  function applyPersonalSidebar() {
    if (!isPersonal()) return;
    var sidebar = document.querySelector('.sidebar.user');
    if (!sidebar) return;
    ['member-list.html', 'role-list.html', 'payment-accounts.html'].forEach(function (href) {
      sidebar.querySelectorAll('a[href="' + href + '"]').forEach(function (a) { a.style.display = 'none'; });
    });
  }

  function init() {
    if (param('bpreset') === '1') {
      resetAll();
      var u = new URL(location.href); u.searchParams.delete('bpreset');
      history.replaceState(null, '', u.toString());
    }
    document.addEventListener('click', function (e) {
      var r = e.target.closest && e.target.closest('[data-bp-rules]');
      if (r) { e.preventDefault(); openRules(r.getAttribute('data-bp-rules') === 'all' ? true : undefined); return; }
      var c = e.target.closest && e.target.closest('[data-bp-consult]');
      if (c) {
        e.preventDefault();
        var pre = {};
        if (document.querySelector('.sidebar.user')) {
          pre = isPersonal() ? { contact: '张敏', phone: PHONE } : { org: '示例科技有限公司', contact: '李用户' };
        }
        openConsult(c.getAttribute('data-bp-consult') || '门户定价页', pre);
      }
    });
    if (!document.querySelector('.sidebar.user')) return;
    window.addEventListener('pageshow', function (event) { if (event.persisted) location.reload(); });
    getWs();
    renderTopbar();
    applyPersonalSidebar();
    if (isPersonal()) {
      var r = claimLogin();
      if (r && r.beans) {
        toast('<span class="bp-toast-coin">+' + r.beans + '</span><span><b>今日登录赠送 ' + r.login + ' 彩豆</b><small>本月登录赠豆 ' + r.month + ' / ' + r.cap + '，当月有效</small></span>');
        document.dispatchEvent(new CustomEvent('beanplan:change'));
      }
    }
  }

  window.BeanPlan = {
    TODAY: TODAY, MAX_ON_SALE: MAX_ON_SALE, UPGRADE_ENABLED: UPGRADE_ENABLED, KIND: KIND, PART_LABEL: PART_LABEL,
    SOURCE_LABEL: { free: '免费彩豆', plan: '套餐彩豆', recharge: '加油包彩豆', reward: '返利彩豆' },
    PHONE: PHONE,
    fmt: fmt, fmtInt: fmtInt, fmtBeans:fmtBeans, money: money, esc: esc, param: param, daysBetween: daysBetween, addMonths: addMonths,
    cycleLabel: cycleLabel, cycleUnit: cycleUnit, validityMonths: validityMonths,
    loadCfg: loadCfg, saveCfg: saveCfg, defaultCfg: function () { return clone(DEFAULT_CFG); }, configSummary: configSummary,
    planDef: planDef, planView: planView, salePlans: salePlans, cheapestPlan: cheapestPlan, maxRatio: maxRatio,
    boosterDef: boosterDef, boosterTable:boosterTable, saleBoosters: saleBoosters, soldKeys: soldKeys,
    getWs: getWs, setWs: setWs, isPersonal: isPersonal, walletName: walletName, acct: acct,
    buckets: buckets, ledger: ledger, consumptions: consumptions, principalBase: principalBase, principalLines: principalLines,
    allocations: allocations, isFailed: isFailed, monthStats: monthStats, activePlans: activePlans, currentPlan: currentPlan,
    planLimitState: planLimitState, createPlan: createPlan, createBooster: createBooster, createUpgrade: createUpgrade,
    claimLogin: claimLogin, findOrder: findOrder,
    invoicesOf: invoicesOf, allInvoices: allInvoices, invoiceableOrders: invoiceableOrders, orderInvoice: orderInvoice, taxSplit: taxSplit,
    TAX_RATE: TAX_RATE, INVOICE_SWITCH: INVOICE_SWITCH, INVOICE_CONTENT: INVOICE_CONTENT, INVOICE_TYPES: INVOICE_TYPES, invoiceTypeText: invoiceTypeText,
    submitInvoice: submitInvoice, findInvoice: findInvoice,
    LEAD_STATUS: LEAD_STATUS, loadLeads: loadLeads, submitLead: submitLead, updateLead: updateLead, markLeadDone: markLeadDone, pendingLeadCount: pendingLeadCount,
    flowTitle: flowTitle, partsText: partsText, toast: toast, openRules: openRules, openConsult: openConsult, resetAll: resetAll,
    rulesHtml: rulesHtml, helpUrl: helpUrl, normGiftAgents: normGiftAgents, giftAgentText: giftAgentText,
    agentGifts: agentGifts, agentGiftTimes: agentGiftTimes, useAgentGift: useAgentGift, rulesVersion: rulesVersion,
    orgMembers: orgMembers, currentMemberId: currentMemberId, planSeatLimit: planSeatLimit, seatState: seatState,
    saveSeatAuth: saveSeatAuth, releaseSeat: releaseSeat, canUsePlan: canUsePlan, availableBeans: availableBeans, openSeatModal: openSeatModal
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
