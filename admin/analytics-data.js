/*
 * 平台运营数据看板：样本数据生成、指标聚合引擎与 CSV 导出
 * 基准业务日：2026-12-28，覆盖连续 60 天数据以支持「今日 / 近 7 天 / 近 30 天 / 本月 / 自定义」及真实环比计算。
 * 口径与《平台运营数据看板及埋点 PRD》一致：
 * - 访问层同时统计 PV 与 UV；转化漏斗第一层采用访问 UV。
 * - 注册、试用、调用、付费均按服务端业务口径去重；调用统计以成功调用为准，明细表支持按状态筛选。
 */
(function (root) {
  'use strict';

  const TODAY = '2026-12-28';
  const DAY_MS = 86400000;

  const AGENTS = [
    { id: 'compliance', name: '采购文件合规检测智能体', billMode: '按 Token', avgBeans: 3.4, weight: 22 },
    { id: 'consult', name: '采购智能咨询助手', billMode: '按 Token', avgBeans: 1.6, weight: 16 },
    { id: 'compare', name: '家具采购项目自动比价智能体', billMode: '按次', avgBeans: 15.0, weight: 13 },
    { id: 'reply', name: '质疑回复智能体', billMode: '按 Token', avgBeans: 11.2, weight: 11 },
    { id: 'credit', name: '企业信用报告查询', billMode: '按 Token', avgBeans: 1.5, weight: 10 },
    { id: 'relation', name: '企业关系穿透分析', billMode: '按 Token', avgBeans: 1.8, weight: 8 },
    { id: 'collusion', name: '串围标检查', billMode: '按 Token', avgBeans: 185.0, weight: 6 },
    { id: 'furniture', name: '家具需求调查智能体', billMode: '按 Token', avgBeans: 96.0, weight: 5 },
    { id: 'report', name: '采购需求调查报告', billMode: '按 Token', avgBeans: 110.0, weight: 4 },
    { id: 'notice', name: '政府采购公告查询', billMode: '按 Token', avgBeans: 1.0, weight: 3 },
    { id: 'parameter', name: '技术参数条款一键提取智能体', billMode: '按 Token', avgBeans: 4.8, weight: 2 },
    { id: 'star', name: '星号条款一键提取智能体', billMode: '按 Token', avgBeans: 2.1, weight: 2 }
  ];

  const PLANS = [
    { productType: 'year', planName: '年付基础版', payAmount: 5980, beansGranted: 7774, weight: 26 },
    { productType: 'year', planName: '年付专业版', payAmount: 39800, beansGranted: 55720, weight: 7 },
    { productType: 'year', planName: '年付旗舰版', payAmount: 69800, beansGranted: 104700, weight: 3 },
    { productType: 'month', planName: '月付基础版', payAmount: 598, beansGranted: 658, weight: 30 },
    { productType: 'month', planName: '月付专业版', payAmount: 4680, beansGranted: 5616, weight: 9 },
    { productType: 'month', planName: '月付旗舰版', payAmount: 6680, beansGranted: 8684, weight: 4 },
    { productType: 'booster', planName: '小额加油包', payAmount: 40, beansGranted: 40, weight: 8 },
    { productType: 'booster', planName: '中额加油包', payAmount: 100, beansGranted: 105, weight: 14 },
    { productType: 'booster', planName: '大额加油包', payAmount: 400, beansGranted: 440, weight: 19 }
  ];

  const ORGS = [
    '广州采购科技集团', '广东正采招标采购有限公司', '华南智慧采招中心', '广州城投供应链管理有限公司',
    '珠江数智采购服务有限公司', '岭南建工集团采购部', '佛山公采咨询有限公司', '惠州招采数字化研究院',
    '深圳智算采购服务有限公司', '广州地铁物资采购中心', '白云区政务保障中心', '天河国资采购协同中心',
    '粤采通信息科技有限公司', '广东宏达工程咨询有限公司', '南沙公共采购服务中心', '越秀教育装备采购办'
  ];

  const SURNAMES = ['张', '李', '王', '陈', '林', '黄', '周', '吴', '郑', '刘', '蔡', '许', '何', '梁', '邓', '谢'];
  const GIVEN = ['敏', '晨', '明', '芳', '杰', '静', '涛', '婷', '宇', '涵', '浩', '琪', '洋', '雪', '鑫', '宁', '峰', '嘉'];

  function parseDate(str) {
    const [y, m, d] = str.split('-').map(Number);
    return Date.UTC(y, m - 1, d);
  }

  function formatDate(ms) {
    return new Date(ms).toISOString().slice(0, 10);
  }

  function shiftDate(str, days) {
    return formatDate(parseDate(str) + days * DAY_MS);
  }

  function diffDaysInclusive(start, end) {
    return Math.max(1, Math.round((parseDate(end) - parseDate(start)) / DAY_MS) + 1);
  }

  function createRng(seed) {
    let s = seed >>> 0;
    return function () {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
  }

  function pickWeighted(list, rand) {
    const total = list.reduce((sum, x) => sum + x.weight, 0);
    let r = rand() * total;
    for (const item of list) {
      r -= item.weight;
      if (r <= 0) return item;
    }
    return list[list.length - 1];
  }

  function pad2(n) { return String(n).padStart(2, '0'); }

  function maskPhone(idx) {
    const heads = ['138', '139', '136', '137', '158', '159', '186', '188', '189', '177'];
    return heads[idx % heads.length] + '****' + String(1000 + ((idx * 733) % 9000));
  }

  function buildDataset() {
    const rand = createRng(20261228);
    const totalDays = 60;
    const startMs = parseDate(TODAY) - (totalDays - 1) * DAY_MS;

    const dailyTraffic = [];
    const users = [];
    const calls = [];
    const orders = [];

    let userSeq = 1;
    let callSeq = 1;
    let orderSeq = 1;

    // 预置部分早于 60 天前的存量活跃用户（用于产生老客复购与持续调用）
    const legacyUsers = [];
    for (let i = 0; i < 42; i++) {
      const isOrg = i % 3 !== 0;
      const orgName = isOrg ? ORGS[i % ORGS.length] : '';
      const name = SURNAMES[i % SURNAMES.length] + GIVEN[(i * 3) % GIVEN.length];
      legacyUsers.push({
        userId: 'U-OLD-' + String(i + 1).padStart(3, '0'),
        name,
        phone: maskPhone(i + 50),
        registerType: isOrg ? 'org' : 'personal',
        orgId: isOrg ? 'ORG-' + String((i % ORGS.length) + 1).padStart(2, '0') : '',
        orgName,
        approvedDate: shiftDate(TODAY, -(75 + (i % 45))),
        approvedTime: shiftDate(TODAY, -(75 + (i % 45))) + ' 10:15',
        firstTrialDate: shiftDate(TODAY, -(73 + (i % 45))),
        firstTrialTime: shiftDate(TODAY, -(73 + (i % 45))) + ' 11:20',
        firstPaidDate: i % 2 === 0 ? shiftDate(TODAY, -(68 + (i % 35))) : ''
      });
    }

    const recentPool = [];

    for (let d = 0; d < totalDays; d++) {
      const date = formatDate(startMs + d * DAY_MS);
      const dow = new Date(startMs + d * DAY_MS).getUTCDay();
      const weekendFactor = (dow === 0 || dow === 6) ? 0.68 : 1.0;
      // 近期增长趋势（12 月下旬彩豆收费预热带来访问与转化抬升）
      const growth = 0.78 + (d / (totalDays - 1)) * 0.44;
      const jitter = 0.90 + rand() * 0.22;

      const uv = Math.max(48, Math.round(135 * weekendFactor * growth * jitter));
      const pv = Math.round(uv * (3.4 + rand() * 1.1));
      dailyTraffic.push({ date, pv, uv });

      // 1. 当日注册审核通过用户（约占访问 UV 的 14%~20%）
      const regCount = Math.max(4, Math.round(uv * (0.145 + rand() * 0.045)));
      const dayNewUsers = [];
      for (let i = 0; i < regCount; i++) {
        const idx = userSeq++;
        const isOrg = rand() < 0.56;
        const orgIdx = Math.floor(rand() * ORGS.length);
        const orgName = isOrg ? ORGS[orgIdx] : '';
        const orgId = isOrg ? 'ORG-' + String(orgIdx + 1).padStart(2, '0') : '';
        const name = SURNAMES[idx % SURNAMES.length] + GIVEN[(idx * 5 + d) % GIVEN.length];
        const hh = 8 + Math.floor(rand() * 11);
        const mm = Math.floor(rand() * 60);
        const u = {
          userId: 'U-' + String(idx).padStart(4, '0'),
          name,
          phone: maskPhone(idx),
          registerType: isOrg ? 'org' : 'personal',
          orgId,
          orgName,
          approvedDate: date,
          approvedTime: date + ' ' + pad2(hh) + ':' + pad2(mm),
          firstTrialDate: '',
          firstTrialTime: '',
          firstPaidDate: ''
        };
        users.push(u);
        dayNewUsers.push(u);
        recentPool.push(u);
      }

      // 2. 新注册用户产生免费体验调用（约 62%~74% 新客进入试用）
      const trialStarters = dayNewUsers.filter(() => rand() < 0.68);
      // 加上近 6 天内已注册、今日继续免费体验的用户（控制比例使常规周期漏斗自然递减）
      const activeTrialUsers = recentPool.filter(u => {
        const gap = (parseDate(date) - parseDate(u.approvedDate)) / DAY_MS;
        return gap >= 1 && gap <= 6 && rand() < 0.05;
      });

      const makeCall = (u, source, hhBase) => {
        const agent = pickWeighted(AGENTS, rand);
        const failed = rand() < 0.032;
        const hh = Math.min(22, Math.max(8, hhBase + Math.floor(rand() * 4)));
        const mm = Math.floor(rand() * 60);
        const time = date + ' ' + pad2(hh) + ':' + pad2(mm);
        let cost = 0;
        if (!failed && source === 'paid') {
          cost = agent.billMode === '按次'
            ? agent.avgBeans
            : Number((agent.avgBeans * (0.75 + rand() * 0.6)).toFixed(2));
        }
        calls.push({
          callId: 'CL' + date.replace(/-/g, '') + String(callSeq++).padStart(4, '0'),
          date,
          time,
          hour: hh,
          userId: u.userId,
          userName: u.name,
          phone: u.phone,
          identityType: u.registerType,
          orgId: u.orgId,
          orgName: u.orgName || '个人账户',
          agentId: agent.id,
          agentName: agent.name,
          billMode: agent.billMode,
          chargeSource: source,
          beansCost: cost,
          status: failed ? 'failed' : 'success'
        });
        if (!failed && source === 'trial' && !u.firstTrialDate) {
          u.firstTrialDate = date;
          u.firstTrialTime = time;
        }
      };

      trialStarters.forEach(u => {
        const times = 1 + (rand() < 0.55 ? 1 : 0) + (rand() < 0.25 ? 1 : 0);
        for (let t = 0; t < times; t++) makeCall(u, 'trial', 9 + Math.floor(rand() * 9));
      });
      activeTrialUsers.forEach(u => {
        const times = 1 + (rand() < 0.4 ? 1 : 0);
        for (let t = 0; t < times; t++) makeCall(u, 'trial', 9 + Math.floor(rand() * 10));
      });

      // 3. 存量与近期付费用户产生付费/套餐赠送调用
      const paidCallers = legacyUsers.concat(recentPool.slice(-60)).filter(() => rand() < 0.17 * weekendFactor);
      paidCallers.forEach(u => {
        const times = 1 + Math.floor(rand() * 3);
        for (let t = 0; t < times; t++) {
          const source = rand() < 0.08 ? 'gift' : 'paid';
          makeCall(u, source, 8 + Math.floor(rand() * 12));
        }
      });

      // 4. 当日付费订单（新客转化 + 老客续费/买加油包）
      const orderCount = Math.max(1, Math.round(regCount * (0.17 + rand() * 0.07)));
      for (let k = 0; k < orderCount; k++) {
        const fromRecent = rand() < 0.72 && recentPool.length > 0;
        const pool = fromRecent ? recentPool.slice(-Math.min(recentPool.length, 90)) : legacyUsers;
        const buyer = pool[Math.floor(rand() * pool.length)];
        let plan = pickWeighted(PLANS, rand);
        // 个人更偏月付基础版和加油包，单位更偏年付和专业/旗舰版
        if (buyer.registerType === 'personal' && (plan.planName.includes('专业版') || plan.planName.includes('旗舰版'))) {
          plan = PLANS[rand() < 0.55 ? 3 : 8];
        }
        const hh = 9 + Math.floor(rand() * 11);
        const mm = Math.floor(rand() * 60);
        const payTime = date + ' ' + pad2(hh) + ':' + pad2(mm);
        orders.push({
          orderId: 'ORD' + date.replace(/-/g, '') + String(orderSeq++).padStart(4, '0'),
          date,
          payTime,
          hour: hh,
          userId: buyer.userId,
          userName: buyer.name,
          phone: buyer.phone,
          buyerId: buyer.registerType === 'org' ? buyer.orgId : buyer.userId,
          buyerName: buyer.registerType === 'org' ? buyer.orgName : buyer.name + '（个人）',
          buyerType: buyer.registerType,
          productType: plan.productType,
          planName: plan.planName,
          payAmount: plan.payAmount,
          beansGranted: plan.beansGranted,
          status: 'paid'
        });
        if (!buyer.firstPaidDate) buyer.firstPaidDate = date;
      }
    }

    // 倒序排列明细，最新记录在最上方
    calls.sort((a, b) => (a.time < b.time ? 1 : -1));
    orders.sort((a, b) => (a.payTime < b.payTime ? 1 : -1));
    users.sort((a, b) => (a.approvedTime < b.approvedTime ? 1 : -1));

    return { today: TODAY, dailyTraffic, users, calls, orders, agents: AGENTS };
  }

  const DATASET = buildDataset();

  function resolveRange(range, startDate, endDate) {
    let start = shiftDate(TODAY, -6);
    let end = TODAY;
    if (range === 'today') {
      start = TODAY;
      end = TODAY;
    } else if (range === '7d') {
      start = shiftDate(TODAY, -6);
      end = TODAY;
    } else if (range === '30d') {
      start = shiftDate(TODAY, -29);
      end = TODAY;
    } else if (range === 'month') {
      start = TODAY.slice(0, 8) + '01';
      end = TODAY;
    } else if (range === 'custom' && startDate && endDate) {
      start = startDate <= endDate ? startDate : endDate;
      end = startDate <= endDate ? endDate : startDate;
    }
    const days = diffDaysInclusive(start, end);
    const prevEnd = shiftDate(start, -1);
    const prevStart = shiftDate(prevEnd, -(days - 1));
    return { start, end, days, prevStart, prevEnd };
  }

  function inRange(date, start, end) {
    return date >= start && date <= end;
  }

  function calcDelta(cur, prev) {
    if (prev === 0) return cur > 0 ? 100 : 0;
    return Number((((cur - prev) / prev) * 100).toFixed(1));
  }

  function calcRate(num, den) {
    if (!den) return 0;
    return Number(((num / den) * 100).toFixed(1));
  }

  function aggregateWindow(start, end, identity) {
    const traffic = DATASET.dailyTraffic.filter(x => inRange(x.date, start, end));
    const pv = traffic.reduce((s, x) => s + x.pv, 0);
    const uv = traffic.reduce((s, x) => s + x.uv, 0);

    const matchId = type => identity === 'all' || type === identity;

    const regUsers = DATASET.users.filter(u => inRange(u.approvedDate, start, end) && matchId(u.registerType));
    const regUserSet = new Set(regUsers.map(u => u.userId));
    const regOrgSet = new Set(regUsers.filter(u => u.registerType === 'org').map(u => u.orgId));

    const periodCalls = DATASET.calls.filter(c => inRange(c.date, start, end) && matchId(c.identityType));
    const successCalls = periodCalls.filter(c => c.status === 'success');
    const failedCalls = periodCalls.filter(c => c.status === 'failed');
    const trialCalls = successCalls.filter(c => c.chargeSource === 'trial');
    const trialUserSet = new Set(trialCalls.map(c => c.userId));
    const callUserSet = new Set(successCalls.map(c => c.userId));

    const periodOrders = DATASET.orders.filter(o => inRange(o.date, start, end) && matchId(o.buyerType));
    const paidUserSet = new Set(periodOrders.map(o => o.userId));
    const paidBuyerSet = new Set(periodOrders.map(o => o.buyerId));
    const paidPersonalSet = new Set(periodOrders.filter(o => o.buyerType === 'personal').map(o => o.buyerId));
    const paidOrgSet = new Set(periodOrders.filter(o => o.buyerType === 'org').map(o => o.buyerId));
    const paidAmount = Number(periodOrders.reduce((s, o) => s + o.payAmount, 0).toFixed(2));

    return {
      pv, uv,
      registerUv: regUserSet.size,
      registerOrgCount: regOrgSet.size,
      trialUv: trialUserSet.size,
      callCount: successCalls.length,
      failedCallCount: failedCalls.length,
      callUv: callUserSet.size,
      paidUserUv: paidUserSet.size,
      paidBuyerCount: paidBuyerSet.size,
      paidPersonalCount: paidPersonalSet.size,
      paidOrgCount: paidOrgSet.size,
      paidOrderCount: periodOrders.length,
      paidAmount,
      regUsers,
      periodCalls,
      successCalls,
      periodOrders
    };
  }

  function buildTrend(period, identity, curAgg) {
    if (period.days === 1) {
      // 单日按 2 小时分段展示（00:00 ~ 22:00 共 12 段），确保「今日」也有清晰趋势线
      const trafficDay = DATASET.dailyTraffic.find(x => x.date === period.start) || { pv: 0, uv: 0 };
      const weights = [0.01, 0.01, 0.02, 0.04, 0.11, 0.16, 0.14, 0.16, 0.15, 0.10, 0.06, 0.04];
      return weights.map((w, idx) => {
        const hStart = idx * 2, hEnd = hStart + 1;
        const inSlot = h => h >= hStart && h <= hEnd;
        const regs = curAgg.regUsers.filter(u => inSlot(Number(u.approvedTime.slice(11, 13))));
        const scalls = curAgg.successCalls.filter(c => inSlot(c.hour));
        const tUsers = new Set(scalls.filter(c => c.chargeSource === 'trial').map(c => c.userId));
        const ords = curAgg.periodOrders.filter(o => inSlot(o.hour));
        const pUsers = new Set(ords.map(o => o.userId));
        return {
          label: pad2(hStart) + ':00',
          pv: Math.round(trafficDay.pv * w),
          uv: Math.round(trafficDay.uv * w),
          registerUv: regs.length,
          trialUv: tUsers.size,
          callCount: scalls.length,
          paidUv: pUsers.size,
          paidAmount: Number(ords.reduce((s, o) => s + o.payAmount, 0).toFixed(2))
        };
      });
    }

    const points = [];
    const startMs = parseDate(period.start);
    const trafficMap = new Map(DATASET.dailyTraffic.map(x => [x.date, x]));
    const regMap = new Map();
    curAgg.regUsers.forEach(u => regMap.set(u.approvedDate, (regMap.get(u.approvedDate) || 0) + 1));

    const callMap = new Map();
    const trialMap = new Map();
    curAgg.successCalls.forEach(c => {
      callMap.set(c.date, (callMap.get(c.date) || 0) + 1);
      if (c.chargeSource === 'trial') {
        if (!trialMap.has(c.date)) trialMap.set(c.date, new Set());
        trialMap.get(c.date).add(c.userId);
      }
    });

    const paidUserMap = new Map();
    const paidAmtMap = new Map();
    curAgg.periodOrders.forEach(o => {
      if (!paidUserMap.has(o.date)) paidUserMap.set(o.date, new Set());
      paidUserMap.get(o.date).add(o.userId);
      paidAmtMap.set(o.date, (paidAmtMap.get(o.date) || 0) + o.payAmount);
    });

    for (let i = 0; i < period.days; i++) {
      const date = formatDate(startMs + i * DAY_MS);
      const tf = trafficMap.get(date) || { pv: 0, uv: 0 };
      points.push({
        date,
        label: date.slice(5),
        pv: tf.pv,
        uv: tf.uv,
        registerUv: regMap.get(date) || 0,
        trialUv: trialMap.has(date) ? trialMap.get(date).size : 0,
        callCount: callMap.get(date) || 0,
        paidUv: paidUserMap.has(date) ? paidUserMap.get(date).size : 0,
        paidAmount: Number((paidAmtMap.get(date) || 0).toFixed(2))
      });
    }
    return points;
  }

  function buildPlanMix(orders) {
    const groups = [
      { key: 'year', label: '年付套餐', color: '#356cf6', orderCount: 0, amount: 0, buyers: new Set() },
      { key: 'month', label: '月付套餐', color: '#6ea2ff', orderCount: 0, amount: 0, buyers: new Set() },
      { key: 'booster', label: '彩豆加油包', color: '#22b8cf', orderCount: 0, amount: 0, buyers: new Set() }
    ];
    const gMap = new Map(groups.map(g => [g.key, g]));
    const tierMap = new Map();

    orders.forEach(o => {
      const g = gMap.get(o.productType);
      if (g) {
        g.orderCount++;
        g.amount = Number((g.amount + o.payAmount).toFixed(2));
        g.buyers.add(o.buyerId);
      }
      if (!tierMap.has(o.planName)) {
        tierMap.set(o.planName, { productType: o.productType, planName: o.planName, orderCount: 0, amount: 0, buyers: new Set() });
      }
      const t = tierMap.get(o.planName);
      t.orderCount++;
      t.amount = Number((t.amount + o.payAmount).toFixed(2));
      t.buyers.add(o.buyerId);
    });

    const totalOrders = groups.reduce((s, g) => s + g.orderCount, 0);
    const totalAmount = groups.reduce((s, g) => s + g.amount, 0);
    const totalBuyers = groups.reduce((s, g) => s + g.buyers.size, 0);

    return {
      categories: groups.map(g => ({
        key: g.key,
        label: g.label,
        color: g.color,
        orderCount: g.orderCount,
        amount: g.amount,
        buyerCount: g.buyers.size,
        orderRatio: calcRate(g.orderCount, totalOrders),
        amountRatio: calcRate(g.amount, totalAmount),
        buyerRatio: calcRate(g.buyers.size, totalBuyers)
      })),
      tiers: Array.from(tierMap.values())
        .map(t => ({
          productType: t.productType,
          planName: t.planName,
          orderCount: t.orderCount,
          amount: t.amount,
          buyerCount: t.buyers.size
        }))
        .sort((a, b) => b.amount - a.amount)
    };
  }

  function buildAgentRanking(successCalls) {
    const map = new Map();
    successCalls.forEach(c => {
      if (!map.has(c.agentId)) {
        map.set(c.agentId, {
          agentId: c.agentId,
          agentName: c.agentName,
          billMode: c.billMode,
          callCount: 0,
          users: new Set(),
          trialCount: 0,
          giftCount: 0,
          paidCount: 0,
          beansCost: 0
        });
      }
      const item = map.get(c.agentId);
      item.callCount++;
      item.users.add(c.userId);
      if (c.chargeSource === 'trial') item.trialCount++;
      else if (c.chargeSource === 'gift') item.giftCount++;
      else item.paidCount++;
      item.beansCost = Number((item.beansCost + c.beansCost).toFixed(2));
    });

    return Array.from(map.values())
      .map(x => ({
        agentId: x.agentId,
        agentName: x.agentName,
        billMode: x.billMode,
        callCount: x.callCount,
        callUv: x.users.size,
        trialCount: x.trialCount,
        giftCount: x.giftCount,
        paidCount: x.paidCount,
        trialRatio: calcRate(x.trialCount, x.callCount),
        beansCost: x.beansCost
      }))
      .sort((a, b) => b.callCount - a.callCount || b.callUv - a.callUv)
      .slice(0, 10);
  }

  function query(opts = {}) {
    const range = opts.range || '7d';
    const identity = opts.identity || 'all';
    const period = resolveRange(range, opts.startDate, opts.endDate);
    const cur = aggregateWindow(period.start, period.end, identity);
    const prev = aggregateWindow(period.prevStart, period.prevEnd, identity);

    const kpis = {
      pv: cur.pv,
      uv: cur.uv,
      pvDelta: calcDelta(cur.pv, prev.pv),
      uvDelta: calcDelta(cur.uv, prev.uv),
      trafficScoped: identity === 'all',
      registerUv: cur.registerUv,
      registerOrgCount: cur.registerOrgCount,
      registerDelta: calcDelta(cur.registerUv, prev.registerUv),
      trialUv: cur.trialUv,
      trialDelta: calcDelta(cur.trialUv, prev.trialUv),
      callCount: cur.callCount,
      failedCallCount: cur.failedCallCount,
      callUv: cur.callUv,
      callDelta: calcDelta(cur.callCount, prev.callCount),
      paidUserUv: cur.paidUserUv,
      paidBuyerCount: cur.paidBuyerCount,
      paidPersonalCount: cur.paidPersonalCount,
      paidOrgCount: cur.paidOrgCount,
      paidOrderCount: cur.paidOrderCount,
      paidAmount: cur.paidAmount,
      paidUvDelta: calcDelta(cur.paidUserUv, prev.paidUserUv),
      paidAmountDelta: calcDelta(cur.paidAmount, prev.paidAmount)
    };

    const funnel = [
      { key: 'uv', label: '平台访问（UV）', count: cur.uv, stepRate: 100, overallRate: 100 },
      { key: 'register', label: '注册激活（UV）', count: cur.registerUv, stepRate: calcRate(cur.registerUv, cur.uv), overallRate: calcRate(cur.registerUv, cur.uv) },
      { key: 'trial', label: '免费试用（UV）', count: cur.trialUv, stepRate: calcRate(cur.trialUv, cur.registerUv), overallRate: calcRate(cur.trialUv, cur.uv) },
      { key: 'paid', label: '付费下单（UV）', count: cur.paidUserUv, stepRate: calcRate(cur.paidUserUv, cur.trialUv), overallRate: calcRate(cur.paidUserUv, cur.uv) }
    ];

    const kw = String(opts.keyword || '').trim().toLowerCase();
    const callAgent = opts.callAgent || 'all';
    const callSource = opts.callSource || 'all';
    const callStatus = opts.callStatus || 'all';
    const orderProduct = opts.orderProduct || 'all';
    const userFilter = opts.userFilter || 'all';

    const filteredCalls = cur.periodCalls.filter(c => {
      if (callAgent !== 'all' && c.agentId !== callAgent) return false;
      if (callSource !== 'all' && c.chargeSource !== callSource) return false;
      if (callStatus !== 'all' && c.status !== callStatus) return false;
      if (kw && ![c.callId, c.userName, c.phone, c.orgName, c.agentName].join(' ').toLowerCase().includes(kw)) return false;
      return true;
    });

    const filteredOrders = cur.periodOrders.filter(o => {
      if (orderProduct !== 'all' && o.productType !== orderProduct) return false;
      if (kw && ![o.orderId, o.buyerName, o.userName, o.phone, o.planName].join(' ').toLowerCase().includes(kw)) return false;
      return true;
    });

    const filteredUsers = cur.regUsers.filter(u => {
      if (userFilter === 'trialed' && !u.firstTrialDate) return false;
      if (userFilter === 'untrialed' && u.firstTrialDate) return false;
      if (userFilter === 'paid' && !u.firstPaidDate) return false;
      if (kw && ![u.userId, u.name, u.phone, u.orgName].join(' ').toLowerCase().includes(kw)) return false;
      return true;
    });

    return {
      period,
      identity,
      kpis,
      funnel,
      trend: buildTrend(period, identity, cur),
      planMix: buildPlanMix(cur.periodOrders),
      agentRanking: buildAgentRanking(cur.successCalls),
      tables: {
        calls: filteredCalls,
        orders: filteredOrders,
        users: filteredUsers
      },
      agents: AGENTS
    };
  }

  function escapeCsvCell(val) {
    const str = val == null ? '' : String(val);
    if (/[",\r\n]/.test(str)) return '"' + str.replace(/"/g, '""') + '"';
    return str;
  }

  function toCsv(rows, columns) {
    const head = columns.map(c => escapeCsvCell(c.label)).join(',');
    const body = rows.map(r => columns.map(c => escapeCsvCell(typeof c.get === 'function' ? c.get(r) : r[c.key])).join(','));
    return '\uFEFF' + [head].concat(body).join('\r\n');
  }

  root.AdminAnalytics = {
    TODAY,
    AGENTS,
    DATASET,
    resolveRange,
    query,
    toCsv
  };
})(typeof window !== 'undefined' ? window : globalThis);
