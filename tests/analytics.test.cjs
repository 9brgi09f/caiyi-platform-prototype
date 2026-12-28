const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function loadAnalytics() {
  const code = fs.readFileSync(path.join(__dirname, '../admin/analytics-data.js'), 'utf8');
  const ctx = { window: {} };
  vm.runInNewContext(code, ctx);
  return ctx.window.AdminAnalytics;
}

test('时间区间与环比对照区间计算准确，自定义反序自动纠正', () => {
  const A = loadAnalytics();
  const r7 = A.resolveRange('7d');
  assert.equal(r7.start, '2026-12-22');
  assert.equal(r7.end, '2026-12-28');
  assert.equal(r7.days, 7);
  assert.equal(r7.prevStart, '2026-12-15');
  assert.equal(r7.prevEnd, '2026-12-21');

  const today = A.resolveRange('today');
  assert.equal(today.start, '2026-12-28');
  assert.equal(today.end, '2026-12-28');
  assert.equal(today.days, 1);
  assert.equal(today.prevStart, '2026-12-27');

  const month = A.resolveRange('month');
  assert.equal(month.start, '2026-12-01');
  assert.equal(month.end, '2026-12-28');
  assert.equal(month.days, 28);

  const custom = A.resolveRange('custom', '2026-12-25', '2026-12-20');
  assert.equal(custom.start, '2026-12-20');
  assert.equal(custom.end, '2026-12-25');
  assert.equal(custom.days, 6);
});

test('转化漏斗第一层采用访问 UV（非 PV），转化率按口径计算一致', () => {
  const A = loadAnalytics();
  const res = A.query({ range: '30d' });
  assert.ok(res.kpis.pv > res.kpis.uv, 'PV 应大于 UV');
  assert.equal(res.funnel[0].key, 'uv');
  assert.equal(res.funnel[0].count, res.kpis.uv);
  assert.equal(res.funnel[1].count, res.kpis.registerUv);
  assert.equal(res.funnel[2].count, res.kpis.trialUv);
  assert.equal(res.funnel[3].count, res.kpis.paidUserUv);

  const expectedOverall = Number(((res.kpis.paidUserUv / res.kpis.uv) * 100).toFixed(1));
  assert.equal(res.funnel[3].overallRate, expectedOverall);
});

test('调用统计仅计成功调用，失败调用保留在明细表并支持多维筛选', () => {
  const A = loadAnalytics();
  const all = A.query({ range: '30d' });
  const okRows = A.query({ range: '30d', callStatus: 'success' }).tables.calls;
  const failRows = A.query({ range: '30d', callStatus: 'failed' }).tables.calls;

  assert.equal(all.kpis.callCount, okRows.length);
  assert.equal(all.kpis.failedCallCount, failRows.length);
  assert.equal(all.tables.calls.length, okRows.length + failRows.length);
  assert.ok(failRows.length > 0, '样本应含失败调用便于验证状态筛选');

  const topAgent = all.agentRanking[0];
  const byAgent = A.query({ range: '30d', callAgent: topAgent.agentId, callStatus: 'success' });
  assert.equal(byAgent.tables.calls.length, topAgent.callCount);

  const trialOnly = A.query({ range: '30d', callSource: 'trial' }).tables.calls;
  assert.ok(trialOnly.every(c => c.chargeSource === 'trial'));
});

test('付费套餐占比聚合与订单总额、订单总数完全一致，且区分付费主体与下单账号', () => {
  const A = loadAnalytics();
  const res = A.query({ range: '30d' });
  const sumOrders = res.planMix.categories.reduce((s, c) => s + c.orderCount, 0);
  const sumAmount = Number(res.planMix.categories.reduce((s, c) => s + c.amount, 0).toFixed(2));

  assert.equal(sumOrders, res.kpis.paidOrderCount);
  assert.equal(sumAmount, res.kpis.paidAmount);
  assert.equal(res.kpis.paidBuyerCount, res.kpis.paidPersonalCount + res.kpis.paidOrgCount);
  assert.ok(res.planMix.categories.every(c => c.orderCount > 0), '30 天内年付、月付、加油包均应有订单');
});

test('按个人 / 单位筛选时业务指标守恒，访问层标注全站不切分', () => {
  const A = loadAnalytics();
  const all = A.query({ range: '30d', identity: 'all' });
  const personal = A.query({ range: '30d', identity: 'personal' });
  const org = A.query({ range: '30d', identity: 'org' });

  assert.equal(all.kpis.trafficScoped, true);
  assert.equal(personal.kpis.trafficScoped, false);
  assert.equal(org.kpis.trafficScoped, false);
  assert.equal(personal.kpis.uv, all.kpis.uv);
  assert.equal(personal.kpis.registerUv + org.kpis.registerUv, all.kpis.registerUv);
  assert.equal(personal.kpis.callCount + org.kpis.callCount, all.kpis.callCount);
  assert.equal(personal.kpis.paidOrderCount + org.kpis.paidOrderCount, all.kpis.paidOrderCount);
  assert.equal(Number((personal.kpis.paidAmount + org.kpis.paidAmount).toFixed(2)), all.kpis.paidAmount);
});

test('今日区间返回 12 个分时段趋势点，CSV 导出含 UTF-8 BOM 并正确转义特殊字符', () => {
  const A = loadAnalytics();
  const today = A.query({ range: 'today' });
  assert.equal(today.trend.length, 12);
  assert.equal(today.trend[0].label, '00:00');

  const csv = A.toCsv(
    [{ name: '示例,有限公司', note: '含"引号"\n换行' }],
    [{ label: '名称', key: 'name' }, { label: '备注', key: 'note' }]
  );
  assert.ok(csv.startsWith('\uFEFF'));
  assert.ok(csv.includes('"示例,有限公司"'));
  assert.ok(csv.includes('"含""引号""\n换行"'));
});
