const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { createContext, runInContext } = require('node:vm');

const files = ['agent-taxonomy.js', 'user/agent-market.js', 'user/agent-discount.js'].map(f => [f, readFileSync(join(__dirname, '..', f), 'utf8')]);
function storage() {
  const data = new Map();
  return { getItem: k => data.get(k) ?? null, setItem: (k, v) => data.set(k, v), removeItem: k => data.delete(k) };
}
function env() {
  const window = {};
  const ctx = createContext({ window, URLSearchParams, localStorage: storage(), location: { search: '', pathname: '/user/x.html' }, document: { readyState: 'loading', addEventListener() {} } });
  files.forEach(([f, src]) => runInContext(src, ctx, { filename: f }));
  return { D: window.AgentDiscount, M: window.CYMarket };
}
const agent = (M, id) => M.agents.find(a => a.id === id);
const json = v => JSON.parse(JSON.stringify(v));

test('状态判断：待审核 / 进行中 / 待生效 / 已结束 / 已驳回，按业务日期 2026-11-18', () => {
  const { D } = env();
  const st = Object.fromEntries(D.items().map(d => [d.agentId, D.state(d)]));
  assert.deepEqual(json(st), { parameter: 'pending', 'new-bidcompare': 'pending', star: 'active', 'new-noticebrief': 'rejected', compare: 'active', 'dev-compliance': 'active', report: 'ended' });
});

test('门户价格：按次显示原价与折后价，按 Token 区间按折扣折算；排序用折后价；无进行中折扣不展示', () => {
  const { D, M } = env();
  const c = D.priceView(agent(M, 'compare'));
  assert.equal(c.orig, '30 彩豆/次');
  assert.equal(c.disc, '15 彩豆/次');
  assert.equal(c.tag, '限时 5 折 · 12-31 截止');
  assert.equal(D.effectivePv(agent(M, 'compare')), 15);
  assert.equal(D.priceView(agent(M, 'star')).disc, '约 0.8~2.4 彩豆/次');
  assert.equal(D.priceView(agent(M, 'parameter')), null);
  assert.equal(D.priceView(agent(M, 'report')), null);
  assert.equal(D.priceView(agent(M, 'xiaoyi')), null);
});

test('成本底线：折后价 × 80% 不低于单次预估算力成本（按次）；折后换算率 × 80% ≥ 0.1（按 Token）', () => {
  const { D } = env();
  assert.equal(D.quote({ billMode: 'perCall', base: { price: 10000, tokens: 2000000 }, price: 1000 }).ok, true);
  assert.equal(D.quote({ billMode: 'perCall', base: { price: 10000, tokens: 10000001 }, price: 1000 }).ok, false);
  assert.match(D.quote({ billMode: 'perCall', base: { price: 30, tokens: 1000 }, price: 30 }).msg, /须低于原价/);
  assert.match(D.quote({ billMode: 'perCall', base: { price: 30, tokens: 1000 }, price: 1.501 }).msg, /两位小数/);
  assert.equal(D.quote({ billMode: 'token', base: { rate: 0.5 }, rate: 0.5 }).ok, true);
  assert.equal(D.quote({ billMode: 'token', base: { rate: 0.15 }, rate: 0.8 }).ok, false);
  assert.match(D.quote({ billMode: 'token', base: { rate: 1 }, rate: 0.555 }).msg, /0\.1 折到 9\.9 折/);
  assert.equal(D.quote({ billMode: 'perCall', base: { price: 10000, tokens: 1000 }, price: 1000 }).fold, '1 折');
});

test('日期与重叠：开始不早于今天、最长 90 天、同一智能体同时只能有一个未结束的折扣', () => {
  const { D } = env();
  const base = { agentId: 'notice', agentName: '政府采购公告查询', billMode: 'token', base: { rate: 0.5, tkMin: 2000, tkMax: 2000 }, rate: 0.5 };
  assert.throws(() => D.validate({ ...base, start: '2026-11-17', end: '2026-11-30' }), /不能早于今天/);
  assert.throws(() => D.validate({ ...base, start: '2026-11-20', end: '2026-11-19' }), /不能早于开始/);
  assert.throws(() => D.validate({ ...base, start: '2026-11-18', end: '2027-02-16' }), /最长 90 天/);
  assert.ok(D.validate({ ...base, start: '2026-11-18', end: '2027-02-15' }));
  assert.throws(() => D.validate({ ...base, agentId: 'compare', billMode: 'perCall', base: { price: 30, tokens: 1000 }, price: 20, start: '2026-11-20', end: '2026-11-30' }), /进行中/);
  assert.throws(() => D.validate({ ...base, agentName: '' , start: '2026-11-18', end: '2026-11-30' }), /名称/);
});

test('审核流：开发者提交待审核、期间锁定原价；通过后按日期生效；驳回须填原因；运营可终止', () => {
  const { D, M } = env();
  const d = D.submit({ agentId: 'notice', agentName: '政府采购公告查询', billMode: 'token', base: { rate: 0.5, tkMin: 2000, tkMax: 2000 }, rate: 0.6, start: '2026-11-18', end: '2026-12-17' }, '开发者');
  assert.equal(D.state(d), 'pending');
  assert.equal(D.priceLocked('notice'), true);
  assert.equal(D.priceView(agent(M, 'notice')), null);
  assert.throws(() => D.reject(d.id, ' '), /驳回原因/);
  D.approve(d.id, '管理员');
  assert.equal(D.state(d), 'active');
  assert.equal(D.priceView(agent(M, 'notice')).disc, '约 0.6 彩豆/次');
  assert.throws(() => D.terminate(d.id, ''), /终止原因/);
  D.terminate(d.id, '折扣宣传与实际不符', '管理员');
  assert.equal(D.state(d), 'terminated');
  assert.equal(D.priceLocked('notice'), false);
  assert.equal(D.priceView(agent(M, 'notice')), null);
  assert.match(D.logs()[0].action, /强制终止/);
});

test('官方智能体由运营设置即生效；新上架可直接带折扣；提前结束、续期', () => {
  const { D, M } = env();
  const off = D.submit({ agentId: 'consult', agentName: '采购智能咨询助手', owner: 'platform', billMode: 'token', base: { rate: 1, tkMin: 1000, tkMax: 2000 }, rate: 0.5, start: '2026-11-18', end: '2026-11-30' }, '管理员');
  assert.equal(D.state(off), 'active');
  assert.equal(D.priceView(agent(M, 'consult')).tag, '限时 5 折 · 11-30 截止');
  const nl = D.submit({ agentName: '招标文件比对', billMode: 'perCall', base: { price: 10000, tokens: 2000000 }, price: 1000, start: '2026-11-25', end: '2026-12-31', isNewListing: true }, '开发者');
  assert.equal(nl.isNewListing, true);
  assert.equal(D.state(nl), 'pending');
  D.approve(nl.id);
  assert.equal(D.state(nl), 'scheduled');
  const r = D.renewDraft(off.id);
  assert.equal(r.start, '2026-12-01');
  assert.equal(D.submit(r, '管理员').renewOf, off.id);
  D.endEarly(off.id, '管理员');
  assert.equal(D.state(off), 'closed');
  const pend = D.forAgent('consult').find(d => d.renewOf === off.id);
  assert.equal(D.state(pend), 'scheduled');
  const w = D.submit({ agentId: 'credit', agentName: '企业信用报告查询', billMode: 'token', base: { rate: 1, tkMin: 1000, tkMax: 2000 }, rate: 0.9, start: '2026-11-20', end: '2026-11-30' }, '开发者');
  D.endEarly(w.id, '开发者');
  assert.equal(D.state(w), 'withdrawn');
});

test('按次原价和折后价支持两位小数，须大于零且不超 99999', () => {
  const {D}=env();
  for (const v of [0,-0.1,'',1.111,'1e2',99999.01]) assert.equal(D.validPrice(v),false);
  for (const v of [0.01,0.1,5.99,'99999.00']) assert.equal(D.validPrice(v),true);
  assert.ok(D.quote({billMode:'perCall',base:{price:2.99,tokens:12000},price:1.5}).ok);
});
