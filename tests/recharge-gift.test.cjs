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

test('年度、月度各四档，赠豆保留两位小数，按周期展示账号数',()=>{
  const B=workspace('personal');
  const compare=cycle=>Array.from(B.salePlans(cycle),p=>[p.name,p.price,p.ratio,p.gift,p.total,p.accounts]);
  assert.deepEqual(compare('year'),[
    ['基础版',5980,30,1794,7774,2],['高级版',19800,40,7920,27720,5],
    ['专业版',39800,50,19900,59700,10],['旗舰版',69800,60,41880,111680,20]
  ]);
  assert.deepEqual(compare('month'),[
    ['基础版',598,10,59.8,657.8,3],['高级版',2680,20,536,3216,5],
    ['专业版',4680,30,1404,6084,10],['旗舰版',6680,40,2672,9352,20]
  ]);
  assert.ok(B.salePlans('month').every(p=>!p.giftAgents.length));
  assert.equal(B.giftAgentText(B.planDef('year','advanced').giftAgents),'投标文件检测 1 次');
  assert.equal(B.giftAgentText(B.planDef('year','flagship').giftAgents),'采购需求调查报告 1 次、投标文件查重 1 次、采购智能咨询助手 不限量');
});

test('加油包按单笔全额计赠，拦截不合法金额和旧档位链接',()=>{
  const B=workspace('personal');
  for(const [amount,ratio,gift,total] of [[1,0,0,1],[299,0,0,299],[300,5,15,315],[301,5,15.05,316.05],[400,5,20,420],[499,5,24.95,523.95],[500,10,50,550],[5000,10,500,5500]]){
    const b=B.boosterDef(String(amount));
    assert.deepEqual([b.ratio,b.gift,b.total],[ratio,gift,total]);
  }
  for(const invalid of ['',0,'-1','1.3','1e2','500.1','abc','large','Infinity',Number.MAX_SAFE_INTEGER]){
    assert.equal(B.boosterDef(invalid),null);
    assert.equal(B.createBooster(invalid,'微信支付'),null);
  }
  const o=B.createBooster(499,'微信支付');
  assert.equal(o.gift,24.95);assert.equal(B.orderInvoice(o).amount,499);
  assert.equal(B.findOrder('RB20261116100512').gift,40);
});
test('年付多个权益与不限量使用，重载不扣次数，按身份隔离，过期失效',()=>{
  const ls=storage(),B=workspace('personal',ls);
  const o=B.createPlan('year','flagship','微信支付');
  assert.equal(o.accounts,20);
  assert.equal(B.agentGiftTimes('consult'),Infinity);
  assert.equal(B.useAgentGift('consult','org'),false);
  assert.ok(B.useAgentGift('consult')); assert.ok(B.useAgentGift('consult'));
  assert.equal(B.agentGiftTimes('report'),1);
  assert.equal(B.useAgentGift('bid-duplicate'),true);
  assert.equal(B.useAgentGift('bid-duplicate'),false);
  const fresh=workspace('personal',ls);
  assert.equal(fresh.agentGiftTimes('consult'),Infinity);
  assert.equal(fresh.agentGifts().find(x=>x.agentId==='consult').used,0);
  fresh.acct().agentGifts.forEach(g=>g.expireAt='2026-11-17');
  assert.equal(fresh.agentGiftTimes('consult'),0);
  assert.equal(fresh.agentGiftTimes('report'),0);
});

test('限购与跨周期叠加：企业本自然年已购年付不可再购年付，但可叠加买月付（1次）与无限次加油包', () => {
  const B = workspace('org');
  assert.equal(B.planLimitState('year').limited, true);
  assert.equal(B.createPlan('year', 'pro', '机构对公账户'), null);

  assert.equal(B.planLimitState('month').limited, false);
  const mOrder = B.createPlan('month', 'pro', '机构对公账户');
  assert.equal(mOrder.paid, 4680);
  assert.equal(mOrder.gift, 1404);
  assert.equal(mOrder.expireAt, '2026-12-17');
  // 本自然月已买 1 次月付后再次购买月付被拦截
  assert.equal(B.planLimitState('month').limited, true);
  assert.equal(B.createPlan('month', 'basic', '机构对公账户'), null);
  // 生效套餐列表按先到期先扣排序（月付 2026-12-17 排在年付 2027-08-31 前面）
  assert.deepEqual(Array.from(B.activePlans(), p => p.cycle), ['month', 'year']);

  // 加油包不限次数、赠送不计入开票金额
  const before = B.buckets().recharge;
  const b1 = B.createBooster(400, '机构对公账户');
  const b2 = B.createBooster(400, '机构对公账户');
  assert.equal(b1.paid, 400);
  assert.equal(b1.gift, 20);
  assert.equal(B.buckets().recharge - before, 840);
  const inv = B.submitInvoice([b1.orderNo, b2.orderNo], { title: '示例科技有限公司', titleType: 'company', taxNo: '91440000000000000X' });
  assert.equal(inv.amount, 800);
});

test('彩豆加油包支持运营自定义配置并立即生效，旧配置自动升级', () => {
  const ls = storage();
  const B = workspace('personal', ls);
  const cfg = B.loadCfg();
  cfg.boosters[2].min=900;
  cfg.boosters[2].ratio=15;
  B.saveCfg(cfg);
  const o=B.createBooster(1000,'微信支付');
  assert.equal(o.paid,1000);
  assert.equal(o.gift,150);
  assert.equal(B.boosterDef(800).ratio,5);
  cfg.boosters[2].ratio=12;
  B.saveCfg(cfg);
  assert.equal(B.findOrder(o.orderNo).gift,150);
  assert.equal(B.boosterDef(1000).gift,120);
  const legacy=storage();
  legacy.setItem(CFG_KEY,JSON.stringify({cfgVersion:2,login:{on:true,beans:6,cap:60}}));
  const migrated=workspace('org',legacy);
  assert.equal(migrated.salePlans('year').length,4);
  assert.equal(migrated.loadCfg().login.beans,6);
  const ls2 = storage();
  ls2.setItem(CFG_KEY, JSON.stringify({ plans: [] }));
  const B2 = workspace('org', ls2);
  assert.equal(B2.saleBoosters().length, 3);
  assert.equal(B2.salePlans('month').length, 4);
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

  const mp = B.createPlan('month', 'basic', '微信支付'); // 598 得 657.8
  for (let i = 0; i < 658; i++) consume(B, 'M' + i, '2026-11-20 ' + String(10000 + i), { plan: i===657?-0.8:-1 }, mp.orderNo);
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

test('单位套餐按账号数限制使用：主账号默认占席、超限与停用拦截、停用自动释席', () => {
  const ls = storage();
  const B = workspace('org', ls);
  const st0 = B.seatState('org');
  assert.equal(st0.limit, 2);
  assert.deepEqual(Array.from(st0.effectiveIds), ['owner', 'zhang']);
  assert.equal(B.canUsePlan('owner', 'org').allowed, true);
  assert.equal(B.canUsePlan('zhang', 'org').allowed, true);
  assert.equal(B.canUsePlan('wang', 'org').allowed, false);
  assert.equal(B.canUsePlan('wang', 'org').reason, 'unauthorized');

  // 超出 2 人上限拦截；已停用成员不可授权
  assert.throws(() => B.saveSeatAuth(['owner', 'zhang', 'wang']), /最多可授权 2 个账号/);
  assert.throws(() => B.saveSeatAuth(['owner', 'wu']), /已停用/);

  // 即使不传 owner 也默认保留主账号占 1 席
  const st1 = B.saveSeatAuth(['wang']);
  assert.deepEqual(Array.from(st1.effectiveIds), ['owner', 'wang']);
  assert.equal(B.canUsePlan('wang', 'org').allowed, true);
  assert.equal(B.canUsePlan('zhang', 'org').allowed, false);

  // 停用成员自动释席
  assert.equal(B.releaseSeat('wang'), true);
  assert.deepEqual(Array.from(B.seatState('org').effectiveIds), ['owner']);
  assert.equal(B.releaseSeat('owner'), false);
});

test('多份套餐叠加取最高席位，高档位到期后触发超席暂停，未授权成员不可用套餐彩豆与另赠权益', () => {
  const ls = storage();
  const B = workspace('org', ls);
  // 叠加基础版月付（3 个账号），合并上限升至 3
  const mp = B.createPlan('month', 'basic', '机构对公账户');
  assert.equal(mp.accounts, 3);
  assert.equal(B.planSeatLimit('org'), 3);
  const st = B.saveSeatAuth(['owner', 'zhang', 'wang']);
  assert.deepEqual(Array.from(st.effectiveIds), ['owner', 'zhang', 'wang']);

  // 给单位塞入一条年付另赠智能体权益，验证授权与未授权隔离
  B.acct('org').agentGifts = [{ agentId: 'consult', name: '采购智能咨询助手', unlimited: true, used: 0, orderNo: 'PK20260901102015', expireAt: '2027-08-31' }];
  assert.equal(B.agentGiftTimes('consult', 'org', 'wang'), Infinity);
  assert.equal(B.agentGiftTimes('consult', 'org', 'chen'), 0);
  assert.equal(B.useAgentGift('consult', 'org', 'chen'), false);

  // 未授权成员可用余额排除单位套餐彩豆，仅保留加油包与返利彩豆
  const availAuth = B.availableBeans('org', 'wang');
  const availUnauth = B.availableBeans('org', 'chen');
  assert.equal(availAuth.canUsePlan, true);
  assert.ok(availAuth.plan > 0);
  assert.equal(availUnauth.canUsePlan, false);
  assert.equal(availUnauth.plan, 0);
  assert.equal(availUnauth.excludedPlan, availAuth.plan);
  assert.equal(availUnauth.total, availAuth.nonPlan);

  // 模拟 3 席月付到期，仅剩 2 席年付：第 3 人 wang 自动进入超席暂停
  const mPlan = B.acct('org').plans.find(p => p.cycle === 'month');
  mPlan.expireAt = '2026-11-17';
  const stAfter = B.seatState('org');
  assert.equal(stAfter.limit, 2);
  assert.equal(stAfter.overLimit, true);
  assert.equal(stAfter.excessCount, 1);
  assert.deepEqual(Array.from(stAfter.effectiveIds), ['owner', 'zhang']);
  assert.equal(B.canUsePlan('wang', 'org').allowed, false);
  assert.equal(B.canUsePlan('wang', 'org').reason, 'over_limit');
  assert.equal(B.agentGiftTimes('consult', 'org', 'wang'), 0);
});
