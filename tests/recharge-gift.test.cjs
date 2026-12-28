const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { runInNewContext } = require('node:vm');

const model = readFileSync(require('node:path').join(__dirname, '../user/bean-plan.js'), 'utf8');
const CFG_KEY = 'caiyi.beanplan.config.v2';

function storage() {
  const data = new Map();
  return { getItem: k => data.get(k) ?? null, setItem: (k, v) => data.set(k, v), removeItem: k => data.delete(k) };
}
function workspace(ws, localStorage = storage()) {
  const window = {};
  runInNewContext(model, {
    window, URLSearchParams, localStorage, sessionStorage: storage(),
    location: { search: '?ws=' + ws }, document: { readyState: 'loading', addEventListener() {} }
  });
  return window.BeanPlan;
}

test('默认年付/月付套餐与加油包计算准确，月付基础版赠送四舍五入取整为 60 得 658', () => {
  const B = workspace('org');
  const yp = B.salePlans('year');
  const mp = B.salePlans('month');
  const bs = B.saleBoosters();
  assert.deepEqual(Array.from(yp, x => [x.name, x.price, x.gift, x.total]), [
    ['基础版', 5980, 1794, 7774],
    ['专业版', 39800, 15920, 55720],
    ['旗舰版', 69800, 34900, 104700]
  ]);
  assert.deepEqual(Array.from(mp, x => [x.name, x.price, x.gift, x.total]), [
    ['基础版', 598, 60, 658],
    ['专业版', 4680, 936, 5616],
    ['旗舰版', 6680, 2004, 8684]
  ]);
  assert.deepEqual(Array.from(bs, x => [x.name, x.price, x.gift, x.total]), [
    ['小额包', 40, 0, 40],
    ['中额包', 100, 5, 105],
    ['大额包', 400, 40, 440]
  ]);
});

test('限购与跨周期叠加：企业本自然年已购年付不可再购年付，但可叠加买月付（1次）与无限次加油包', () => {
  const B = workspace('org');
  assert.equal(B.planLimitState('year').limited, true);
  assert.equal(B.createPlan('year', 'pro', '机构对公账户'), null);

  assert.equal(B.planLimitState('month').limited, false);
  const mOrder = B.createPlan('month', 'pro', '机构对公账户');
  assert.equal(mOrder.paid, 4680);
  assert.equal(mOrder.gift, 936);
  assert.equal(mOrder.expireAt, '2026-12-17');
  // 本自然月已买 1 次月付后再次购买月付被拦截
  assert.equal(B.planLimitState('month').limited, true);
  assert.equal(B.createPlan('month', 'basic', '机构对公账户'), null);
  // 生效套餐列表按先到期先扣排序（月付 2026-12-17 排在年付 2027-08-31 前面）
  assert.deepEqual(Array.from(B.activePlans(), p => p.cycle), ['month', 'year']);

  // 加油包不限次数、赠送不计入开票金额
  const before = B.buckets().recharge;
  const b1 = B.createBooster('large', '机构对公账户');
  const b2 = B.createBooster('large', '机构对公账户');
  assert.equal(b1.paid, 400);
  assert.equal(b1.gift, 40);
  assert.equal(B.buckets().recharge - before, 880);
  const inv = B.submitInvoice([b1.orderNo, b2.orderNo], { title: '示例科技有限公司', titleType: 'company', taxNo: '91440000000000000X' });
  assert.equal(inv.amount, 800);
});

test('彩豆加油包支持运营自定义配置并立即生效，旧配置自动升级', () => {
  const ls = storage();
  const B = workspace('personal', ls);
  const cfg = B.loadCfg();
  cfg.boosters.push({ code: 'xl', name: '超大包', price: 1000, ratio: 15, desc: '按需配置', on: true });
  B.saveCfg(cfg);
  const o = B.createBooster('xl', '微信支付');
  assert.equal(o.paid, 1000);
  assert.equal(o.gift, 150);

  // 旧版配置缺失 cfgVersion=2 时回退到新默认值
  const ls2 = storage();
  ls2.setItem(CFG_KEY, JSON.stringify({ plans: [] }));
  const B2 = workspace('org', ls2);
  assert.equal(B2.saleBoosters().length, 3);
  assert.equal(B2.salePlans('month').length, 3);
});

test('个人仅保留每日登录赠豆（无月度固定赠 50），企业登录不赠豆', () => {
  const B = workspace('personal');
  const g1 = B.claimLogin();
  assert.equal(g1.beans, 5);
  assert.equal(g1.month, 40);
  assert.equal(B.claimLogin(), null); // 当天幂等
  assert.equal(B.acct().flows.some(fl => fl.kind === 'monthly'), false);

  const Borg = workspace('org');
  assert.equal(Borg.claimLogin(), null);
});

function consume(B, no, time, parts, planId) {
  B.acct().flows.push({
    id: no, time, kind: 'consume', title: '测试智能体', who: '测试', orderNo: no, planId: planId || '',
    parts: Object.assign({ free: 0, plan: 0, recharge: 0 }, parts),
    meta: { billing: 'Token 计费', ch: 'Web', invoice: 'eligible', status: '成功' }
  });
}
function planTotal(B, planId) {
  const al = B.allocations();
  return Object.values(al.lines).flat().filter(l => l.plan && l.orderNo === planId).reduce((n, l) => n + Math.round(l.amount * 100), 0) / 100;
}

test('大量小额消费不累积尾差：年付基础版与月付基础版用完时合计精确等于实付', () => {
  const B = workspace('personal');
  const yp = B.createPlan('year', 'basic', '微信支付');
  for (let i = 0; i < 7774; i++) consume(B, 'Y' + i, '2026-11-19 ' + String(10000 + i), { plan: -1 }, yp.orderNo);
  assert.equal(planTotal(B, yp.orderNo), 5980);

  const mp = B.createPlan('month', 'basic', '微信支付'); // 598 得 658
  for (let i = 0; i < 658; i++) consume(B, 'M' + i, '2026-11-20 ' + String(10000 + i), { plan: -1 }, mp.orderNo);
  assert.equal(planTotal(B, mp.orderNo), 598);
});

test('套餐升级本期不开放', () => {
  const B = workspace('org');
  assert.equal(B.UPGRADE_ENABLED, false);
  assert.equal(B.createUpgrade(), null);
});

test('演示数据：个人跨中额包(5%)与大额包(10%)两批次消费，分账基数 80 + 100 = 180 元', () => {
  const B = workspace('personal');
  const row = B.consumptions().find(r => r.flow.orderNo === 'USE20261117143026');
  assert.equal(-row.delta, 204);
  assert.deepEqual(Array.from(B.principalLines(row.flow), x => x.amount), [80, 100]);
  assert.equal(B.principalBase(row.flow), 180);
});

test('年付套餐消费按本金分摊，企业演示数据 1,045.6 彩豆的分账基数为 804.31 元', () => {
  const B = workspace('org');
  const row = B.consumptions().find(r => r.flow.orderNo === 'USE20261012140522');
  assert.equal(B.principalBase(row.flow), 804.31);
});

test('监管 / 区域版定制留资校验手机号并落库，支持独立咨询管理多状态跟进与待跟进计数', () => {
  const B = workspace('org');
  const beforePending = B.pendingLeadCount();
  assert.throws(() => B.submitLead({ org: '某局', contact: '李', phone: '12345' }), /手机号/);
  const lead = B.submitLead({ org: '广州市某区政采中心', contact: '王科长', phone: '13912345678', scale: '年 1000 项目', source: '门户定价页' });
  assert.equal(B.loadLeads()[0].id, lead.id);
  assert.equal(B.pendingLeadCount(), beforePending + 1);
  B.updateLead(lead.id, { status: 'following', assignee: '李顾问', followNote: '已初步沟通需求' });
  assert.equal(B.loadLeads()[0].status, 'following');
  assert.equal(B.loadLeads()[0].assignee, '李顾问');
  assert.equal(B.loadLeads()[0].followNote, '已初步沟通需求');
  assert.equal(B.pendingLeadCount(), beforePending);
  B.markLeadDone(lead.id);
  assert.equal(B.loadLeads()[0].status, 'done');
});

test('套餐到期日：对应日前一天；目标月无对应日时取目标月最后一天', () => {
  const B = workspace('org');
  assert.equal(B.addMonths('2026-11-18', 1), '2026-12-17');
  assert.equal(B.addMonths('2026-09-01', 12), '2027-08-31');
  assert.equal(B.addMonths('2026-01-31', 1), '2026-02-28');
  assert.equal(B.addMonths('2028-01-30', 1), '2028-02-29');
  assert.equal(B.addMonths('2028-02-29', 12), '2029-02-28');
  assert.equal(B.addMonths('2026-12-31', 1), '2027-01-30');
});

test('套餐另赠次数独立于体验次数，按身份使用，扣完不透支',()=>{
  const ls=storage(), b=workspace('personal',ls);
  assert.ok(b.createPlan('year','pro','微信支付'));
  assert.equal(b.useAgentGift('report','org'),false);
  assert.equal(b.agentGiftTimes('report','personal'),1);
  assert.equal(b.useAgentGift('report','personal'),true);
  assert.equal(workspace('personal',ls).agentGiftTimes('report','personal'),0);
  assert.equal(b.useAgentGift('report','personal'),false);
});
