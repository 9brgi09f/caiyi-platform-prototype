/**
 * 智能体限时折扣原型共享模型（门户 / 工作台展示、开发者申请、运营审核共用）
 * - 存储：caiyi.discount.v1
 * - 原型业务日期 2026-11-18（与彩豆模型一致），用于判断折扣是否生效
 * 规则：限时（最长 90 天）、到期自动恢复原价；折后价 × 80% 不低于算力成本；开发者折扣需平台审核，
 *       平台官方智能体由运营直接设置；新上架智能体可直接带折扣（审核时核对原价）；折扣期间原价不可修改。
 */
(function () {
  'use strict';

  var KEY = 'caiyi.discount.v1';
  var TODAY = '2026-11-18';
  var MAX_DAYS = 90;
  var COST_RATE = 0.1;  // 平台算力成本：每 1,000 token = 0.1 彩豆
  var DEV_SHARE = 0.8;  // 开发者分成 80%
  var OPEN = { pending: 1, approved: 1 };

  var STATE = {
    pending: { label: '待审核', cls: 'pend' },
    scheduled: { label: '待生效', cls: 'sched' },
    active: { label: '进行中', cls: 'on' },
    ended: { label: '已结束', cls: 'off' },
    closed: { label: '已提前结束', cls: 'off' },
    rejected: { label: '已驳回', cls: 'rej' },
    withdrawn: { label: '已撤回', cls: 'off' },
    terminated: { label: '已终止', cls: 'rej' }
  };

  function seed() {
    return { version: 1, log: [], items: [
      { id: 'DC202611100001', agentId: 'compare', agentName: '家具采购项目自动比价智能体', owner: 'platform', ownerName: '平台官方',
        billMode: 'perCall', base: { price: 30, tokens: 100000 }, price: 15, rate: 0.5, start: '2026-11-10', end: '2026-12-31',
        status: 'approved', submittedAt: '2026-11-09 16:20', submittedBy: '管理员', reviewedAt: '2026-11-09 16:20', reviewer: '管理员' },
      { id: 'DC202611140002', agentId: 'star', agentName: '星号条款一键提取智能体', owner: 'developer', ownerName: '中启智采（广州）数字科技有限公司',
        billMode: 'token', base: { rate: 0.5, tkMin: 2000, tkMax: 6000 }, rate: 0.8, start: '2026-11-15', end: '2026-12-15',
        status: 'approved', submittedAt: '2026-11-13 10:05', submittedBy: '开发者', reviewedAt: '2026-11-14 09:30', reviewer: '管理员' },
      { id: 'DC202611170003', agentId: 'parameter', agentName: '技术参数条款一键提取智能体', owner: 'developer', ownerName: '中启智采（广州）数字科技有限公司',
        billMode: 'token', base: { rate: 0.5, tkMin: 4000, tkMax: 20000 }, rate: 0.5, start: '2026-11-18', end: '2026-12-20',
        status: 'pending', submittedAt: '2026-11-17 15:42', submittedBy: '开发者' },
      { id: 'DC202611160004', agentId: 'new-bidcompare', agentName: '招标文件智能比对智能体', owner: 'developer', ownerName: '杭州阳光采购管理咨询有限公司',
        billMode: 'perCall', base: { price: 10000, tokens: 2000000 }, price: 1000, rate: 0.1, start: '2026-11-25', end: '2027-01-20',
        status: 'pending', isNewListing: true, submittedAt: '2026-11-16 11:18', submittedBy: '开发者' },
      { id: 'DC202611010005', agentId: 'dev-compliance', agentName: '合规监测智能体', owner: 'developer', ownerName: '杭州阳光采购管理咨询有限公司',
        billMode: 'token', base: { rate: 1, tkMin: 10000, tkMax: 150000 }, rate: 0.8, start: '2026-11-01', end: '2026-11-30',
        status: 'approved', submittedAt: '2026-10-28 14:00', submittedBy: '开发者', reviewedAt: '2026-10-29 10:12', reviewer: '管理员' },
      { id: 'DC202611120006', agentId: 'new-noticebrief', agentName: '采购公告智能摘要智能体', owner: 'developer', ownerName: '粤采信息技术有限公司',
        billMode: 'perCall', base: { price: 500, tokens: 60000 }, price: 50, rate: 0.1, start: '2026-11-15', end: '2026-12-15',
        status: 'rejected', isNewListing: true, submittedAt: '2026-11-11 09:40', submittedBy: '开发者', reviewedAt: '2026-11-12 15:20', reviewer: '管理员',
        reason: '原价明显高于同类智能体（同类约 20–50 彩豆/次），请按实际定价重新提交' },
      { id: 'DC202610010007', agentId: 'report', agentName: '采购需求调查报告', owner: 'platform', ownerName: '平台官方',
        billMode: 'token', base: { rate: 1, tkMin: 80000, tkMax: 150000 }, rate: 0.7, start: '2026-10-01', end: '2026-10-31',
        status: 'approved', submittedAt: '2026-09-28 10:00', submittedBy: '管理员', reviewedAt: '2026-09-28 10:00', reviewer: '管理员' }
    ] };
  }

  var memory = null;
  function load() {
    if (memory) return memory;
    try {
      var raw = localStorage.getItem(KEY);
      if (raw) { var st = JSON.parse(raw); if (st && st.version === 1 && Array.isArray(st.items)) { memory = st; return memory; } }
    } catch (_) { /* 使用默认数据 */ }
    memory = seed();
    return memory;
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(memory)); return true; } catch (_) { return false; } }
  function reset() { memory = seed(); try { localStorage.removeItem(KEY); } catch (_) { /* ignore */ } return memory; }

  // ---------- 工具 ----------
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function stamp() { var d = new Date(); return TODAY + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes()); }
  function days(a, b) {
    var x = a.split('-').map(Number), y = b.split('-').map(Number);
    return Math.round((Date.UTC(y[0], y[1] - 1, y[2]) - Date.UTC(x[0], x[1] - 1, x[2])) / 86400000);
  }
  function addDays(d, n) {
    var p = d.split('-').map(Number), t = new Date(Date.UTC(p[0], p[1] - 1, p[2] + n));
    return t.getUTCFullYear() + '-' + pad(t.getUTCMonth() + 1) + '-' + pad(t.getUTCDate());
  }
  function num(n) { var v = Math.round(n * 10) / 10; return (v % 1 === 0 ? v.toFixed(0) : v.toFixed(1)); }
  function fold(rate) { return num(rate * 10) + ' 折'; }
  function short(d) { return d.slice(5); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; });
  }

  // ---------- 状态 ----------
  function state(d) {
    if (d.status === 'pending') return 'pending';
    if (d.status === 'rejected') return 'rejected';
    if (d.status === 'terminated') return 'terminated';
    if (d.status === 'closed') return 'closed';
    if (d.status === 'withdrawn') return 'withdrawn';
    if (TODAY < d.start) return 'scheduled';
    if (TODAY > d.end) return 'ended';
    return 'active';
  }
  function items() { return load().items.slice().sort(function (a, b) { return a.submittedAt < b.submittedAt ? 1 : -1; }); }
  function find(id) { return load().items.filter(function (d) { return d.id === id; })[0] || null; }
  function forAgent(agentId) { return items().filter(function (d) { return d.agentId === agentId; }); }
  // 待审核 / 待生效 / 进行中：同一智能体同时只能有一个；期间原价不可修改
  var OPEN_RANK = { active: 0, scheduled: 1, pending: 2 };
  // 未结束的折扣（进行中 → 待生效 → 待审核，同类按开始日期）；续期时可能同时存在“进行中 + 续期申请”
  function openList(agentId) {
    return forAgent(agentId).filter(function (d) { return OPEN_RANK[state(d)] !== undefined; })
      .sort(function (a, b) { return OPEN_RANK[state(a)] - OPEN_RANK[state(b)] || (a.start < b.start ? -1 : 1); });
  }
  function openFor(agentId) { return openList(agentId)[0] || null; }
  function activeFor(agentId) { return forAgent(agentId).filter(function (d) { return state(d) === 'active'; })[0] || null; }
  function priceLocked(agentId) { return !!openFor(agentId); }

  // ---------- 价格计算 ----------
  function unitCost(input) {
    return input.billMode === 'perCall' ? input.base.tokens / 1000 * COST_RATE : COST_RATE; // 按次：单次预估；按 Token：每千 token
  }
  // 返回折后价格与成本校验结果；按次填折后价，按 Token 填折扣率（0.01–0.99）
  function validPrice(v) {
    return /^(?:\d+|\d*\.\d{1,2})$/.test(String(v)) && +v > 0 && +v <= 99999;
  }
  function quote(input) {
    var b = input.base || {};
    if (input.billMode === 'perCall') {
      var price = Number(input.price);
      if (!validPrice(b.price)) return { ok: false, msg: '请先设定原价（每次价格）' };
      if (!validPrice(input.price)) return { ok: false, msg: '折后价须为 0.01～99,999 彩豆，最多两位小数' };
      if (price >= b.price) return { ok: false, msg: '折后价须低于原价 ' + b.price + ' 彩豆' };
      var rate = price / b.price;
      if (rate < 0.01) return { ok: false, msg: '折扣不能低于 0.1 折' };
      var cost = unitCost(input), income = price * DEV_SHARE;
      var ok = income + 1e-10 >= cost;
      return { ok: ok, rate: rate, price: price, cost: cost, income: income, fold: fold(rate),
        msg: ok ? '折后 ' + price + ' 彩豆/次（' + fold(rate) + '）；折后价 × 80% = ' + num(income) + ' 彩豆，不低于单次预估算力成本 ' + num(cost) + ' 彩豆'
          : '折后价 × 80%（' + num(income) + ' 彩豆）低于单次预估算力成本（' + num(cost) + ' 彩豆），每次调用将亏损，不能提交' };
    }
    var r = Number(input.rate);
    if (!(b.rate > 0)) return { ok: false, msg: '请先设定原价（token → 彩豆换算率）' };
    if (!(r >= 0.01 && r <= 0.99) || Math.round(r * 100) !== Math.round(r * 1000) / 10) return { ok: false, msg: '折扣须在 0.1 折到 9.9 折之间，最多一位小数' };
    var dr = b.rate * r, okT = dr * DEV_SHARE >= COST_RATE;
    var range = b.tkMin && b.tkMax ? '约 ' + num(b.tkMin / 1000 * dr) + '~' + num(b.tkMax / 1000 * dr) + ' 彩豆/次' : '';
    return { ok: okT, rate: r, discRate: dr, fold: fold(r), range: range,
      msg: okT ? '折后每 1,000 token = ' + (Math.round(dr * 1000) / 1000) + ' 彩豆' + (range ? '，预估 ' + range : '') + '；折后换算率 × 80% 不低于算力成本 0.1 彩豆/千 token'
        : '折后换算率（每 1,000 token = ' + (Math.round(dr * 1000) / 1000) + ' 彩豆）× 80% 低于算力成本 0.1 彩豆/千 token，每次调用将亏损，不能提交' };
  }
  function validate(input) {
    if (!input.agentName) throw new Error('请填写智能体名称');
    var q = quote(input);
    if (!q.ok) throw new Error(q.msg);
    var s = String(input.start || ''), e = String(input.end || '');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(s) || !/^\d{4}-\d{2}-\d{2}$/.test(e)) throw new Error('请选择折扣开始和结束日期');
    if (s < TODAY) throw new Error('开始日期不能早于今天');
    if (e < s) throw new Error('结束日期不能早于开始日期');
    if (days(s, e) + 1 > MAX_DAYS) throw new Error('单次折扣最长 ' + MAX_DAYS + ' 天，到期后可续期');
    var others = input.agentId ? openList(input.agentId).filter(function (d) { return d.id !== input.renewOf; }) : [];
    if (others.length) throw new Error(input.renewOf ? '该智能体已有待处理的续期申请' : '该智能体已有' + STATE[state(others[0])].label + '的折扣，提前结束或到期后再设置');
    var prev = input.renewOf ? find(input.renewOf) : null;
    if (prev && s <= prev.end) throw new Error('续期的开始日期须晚于当前折扣结束日期 ' + prev.end);
    return q;
  }
  function log(action, d, by) {
    var st = load();
    st.log.unshift({ time: stamp(), action: action, target: d.agentName + '（' + fold(d.rate) + '，' + d.start + ' 至 ' + d.end + '）', by: by || '管理员' });
  }
  function newId() {
    var st = load(), n = st.items.length + 1, id;
    do { id = 'DC' + TODAY.replace(/-/g, '') + String(n++).padStart(4, '0'); } while (st.items.some(function (d) { return d.id === id; }));
    return id;
  }
  // 开发者提交：待审核；平台官方由运营设置：直接通过
  function submit(input, by) {
    var q = validate(input);
    var platform = input.owner === 'platform';
    var d = {
      id: newId(), agentId: input.agentId || ('new-' + Date.now().toString(36)), agentName: input.agentName,
      owner: platform ? 'platform' : 'developer', ownerName: input.ownerName || (platform ? '平台官方' : '开发者'),
      billMode: input.billMode, base: input.base, rate: q.rate, start: input.start, end: input.end,
      status: platform ? 'approved' : 'pending', isNewListing: !!input.isNewListing,
      submittedAt: stamp(), submittedBy: by || (platform ? '管理员' : '开发者'), renewOf: input.renewOf || ''
    };
    if (input.billMode === 'perCall') d.price = q.price;
    if (platform) { d.reviewedAt = d.submittedAt; d.reviewer = d.submittedBy; }
    load().items.push(d);
    log(platform ? '设置官方折扣' : (input.renewOf ? '提交续期申请' : '提交折扣申请'), d, d.submittedBy);
    if (!save()) throw new Error('提交失败，请重试');
    return d;
  }
  function approve(id, by) {
    var d = find(id); if (!d || d.status !== 'pending') throw new Error('该申请不是待审核状态');
    var q = quote(d); if (!q.ok) throw new Error(q.msg);
    var other = openList(d.agentId).filter(function (x) { return x.id !== id && x.id !== d.renewOf; })[0];
    if (other) throw new Error('该智能体已有其他未结束的折扣');
    if (d.end < TODAY) throw new Error('折扣结束日期已过，请驳回');
    d.status = 'approved'; d.reviewedAt = stamp(); d.reviewer = by || '管理员';
    log('审核通过', d, by); save(); return d;
  }
  function reject(id, reason, by) {
    var d = find(id); if (!d || d.status !== 'pending') throw new Error('该申请不是待审核状态');
    var r = String(reason || '').trim(); if (!r) throw new Error('请填写驳回原因');
    d.status = 'rejected'; d.reason = r; d.reviewedAt = stamp(); d.reviewer = by || '管理员';
    log('驳回', d, by); save(); return d;
  }
  // 运营强制终止（违规）：待生效 / 进行中
  function terminate(id, reason, by) {
    var d = find(id), s = d && state(d);
    if (s !== 'scheduled' && s !== 'active') throw new Error('只能终止待生效或进行中的折扣');
    var r = String(reason || '').trim(); if (!r) throw new Error('请填写终止原因');
    d.status = 'terminated'; d.reason = r; d.endedAt = stamp(); d.reviewer = by || '管理员';
    log('强制终止', d, by); save(); return d;
  }
  // 开发方 / 运营（官方智能体）提前结束：立即恢复原价
  function endEarly(id, by) {
    var d = find(id), s = d && state(d);
    if (s !== 'scheduled' && s !== 'active' && s !== 'pending') throw new Error('该折扣已结束');
    d.status = s === 'pending' ? 'withdrawn' : 'closed';
    d.endedAt = stamp();
    log(s === 'pending' ? '撤回申请' : '提前结束', d, by); save(); return d;
  }
  // 续期：按原折扣预填，开始日期为当前结束日期次日
  function renewDraft(id) {
    var d = find(id); if (!d) return null;
    var start = addDays(d.end, 1);
    return { agentId: d.agentId, agentName: d.agentName, owner: d.owner, ownerName: d.ownerName, billMode: d.billMode, base: d.base,
      price: d.price, rate: d.rate, start: start, end: addDays(start, Math.min(MAX_DAYS, days(d.start, d.end) + 1) - 1), renewOf: d.id };
  }

  // ---------- 门户展示 ----------
  function parseRange(s) {
    var m = /约?\s*([\d.]+)(?:\s*~\s*([\d.]+))?\s*彩豆/.exec(String(s || ''));
    return m ? [Number(m[1]), m[2] ? Number(m[2]) : null] : null;
  }
  // 市场智能体（agent-market 数据）的价格展示：有进行中的折扣时返回原价 / 折后价
  function priceView(a) {
    if (!a || a.pv === null || a.pv === undefined) return null;
    var d = activeFor(a.id); if (!d) return null;
    var disc;
    if (d.billMode === 'perCall') disc = d.price + ' 彩豆/次';
    else {
      var r = parseRange(a.price);
      disc = r ? '约 ' + num(r[0] * d.rate) + (r[1] ? '~' + num(r[1] * d.rate) : '') + ' 彩豆/次' : a.price;
    }
    return { discount: d, orig: a.price, disc: disc, fold: fold(d.rate), end: d.end, endShort: short(d.end), pv: a.pv * d.rate,
      tag: '限时 ' + fold(d.rate) + ' · ' + short(d.end) + ' 截止' };
  }
  function effectivePv(a) { var v = priceView(a); return v ? v.pv : a.pv; }

  window.AgentDiscount = {
    TODAY: TODAY, MAX_DAYS: MAX_DAYS, COST_RATE: COST_RATE, DEV_SHARE: DEV_SHARE, STATE: STATE,
    load: load, reset: reset, items: items, find: find, forAgent: forAgent, openFor: openFor, openList: openList, activeFor: activeFor, priceLocked: priceLocked,
    state: state, validPrice: validPrice, quote: quote, validate: validate, submit: submit, approve: approve, reject: reject, terminate: terminate,
    endEarly: endEarly, renewDraft: renewDraft, priceView: priceView, effectivePv: effectivePv, fold: fold, num: num, esc: esc,
    days: days, addDays: addDays, logs: function () { return load().log.slice(); }
  };
})();
