const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { createContext, runInContext } = require('node:vm');

const files = ['agent-taxonomy.js', 'user/agent-market.js', 'user/bean-plan.js', 'user/service-center-content.js', 'user/service-center.js']
  .map(f => [f, readFileSync(join(__dirname, '..', f), 'utf8')]);

function storage() {
  const data = new Map();
  return { getItem: k => data.get(k) ?? null, setItem: (k, v) => data.set(k, v), removeItem: k => data.delete(k) };
}
function env(ws = 'org', localStorage = storage()) {
  const window = {};
  const ctx = createContext({
    window, URLSearchParams, localStorage, sessionStorage: storage(),
    location: { search: '?ws=' + ws, pathname: '/user/help-center.html' },
    document: { readyState: 'loading', addEventListener() {} }
  });
  files.forEach(([f, src]) => runInContext(src, ctx, { filename: f }));
  return { SC: window.ServiceCenter, B: window.BeanPlan, localStorage };
}
const json = v => JSON.parse(JSON.stringify(v));

test('默认内容：常见问题 3 组 7 条，帮助文档 7 篇指南 + 11 份手册，规则 7 份', () => {
  const { SC } = env();
  assert.deepEqual(json(SC.groups('faq').map(g => g.name)), ['入门了解', '订阅与费用', '技术支持']);
  assert.equal(SC.items('faq').length, 7);
  assert.equal(SC.items('docs').length, 7);
  assert.equal(SC.manuals().length, 11);
  assert.equal(SC.items('rules').length, 7);
});

test('常见问题文案与收费方案 PRD 一致：月付基础版 657.8、分档账号数、登录赠豆当月有效', () => {
  const { SC } = env();
  const pricing = SC.render(SC.find('faq', 'pricing').html);
  assert.match(pricing, /657\.8/);
  assert.match(pricing, /59\.8/);
  assert.doesNotMatch(pricing, /不限账号数|监管 \/ 区域版/);
  assert.match(pricing,/账号数/);
  assert.match(pricing,/采购智能咨询助手 不限量/);
  assert.match(pricing,/300 – 499/);
  assert.match(pricing, /采购需求调查报告 1 次/);
  assert.doesNotMatch(pricing, /\{\{/);
  const beans = SC.render(SC.find('faq', 'beans').html);
  assert.match(beans, /当月有效，月底未用完的部分清零/);
  assert.match(beans, /单位身份登录不赠送/);
  assert.doesNotMatch(beans, /每日登录赠送：<\/strong>彩豆永久有效/);
});

test('占位符随彩豆规则配置渲染', () => {
  const { SC, B } = env();
  assert.equal(SC.render('{{login}}'), '每天首次登录赠送 5 彩豆，每月最多 50 彩豆');
  assert.equal(SC.render('{{ratio:year}}/{{ratio:month}}/{{ratio:booster}}'), '30%–60%/10%–40%/10%');
  const cfg = B.loadCfg();
  cfg.login = { on: true, beans: 8, cap: 80 };
  B.saveCfg(cfg);
  assert.equal(SC.render('{{login}}'), '每天首次登录赠送 8 彩豆，每月最多 80 彩豆');
  const contact = SC.render(SC.find('faq','contact').html);
  for (const n of [1,2]) {
    assert.ok(contact.includes('src="assets/help/qr-service-' + n + '.png"'));
    assert.ok(contact.includes('客服 ' + n + ' 企业微信二维码'));
  }
  assert.ok(contact.includes('assets/help/qr-mp.jpg'));
});

test('规则版本：现行取已生效的最高版本，待生效单独提示，历史版本有有效区间', () => {
  const { SC } = env();
  assert.equal(SC.currentVersion('developer').version, 'V1.0');
  assert.equal(SC.pendingVersion('developer').version, 'V1.1');
  assert.equal(SC.currentVersion('invoice').version, 'V1.2');
  assert.deepEqual(json(SC.versionRange('invoice', 'V1.0')), { from: '2026-08-27', to: '2026-11-09' });
  assert.equal(SC.nextMinor('billing'), 'V1.3');
});

test('发布规则：版本号须递增、生效日不早于今天、已有待生效版本时不能再发布，撤回后可以', () => {
  const { SC } = env();
  const base = { effectiveDate: '2026-11-18', note: '调整', html: '<p>正文</p>' };
  assert.throws(() => SC.publishRule('billing', { ...base, version: '1.2' }), /版本号格式/);
  assert.throws(() => SC.publishRule('billing', { ...base, version: 'V1.1' }), /须高于/);
  assert.throws(() => SC.publishRule('billing', { ...base, version: 'V1.3', effectiveDate: '2026-11-17' }), /不能早于今天/);
  assert.throws(() => SC.publishRule('billing', { ...base, version: 'V1.3', note: ' ' }), /修订说明/);
  assert.throws(() => SC.publishRule('developer', { ...base, version: 'V1.2' }), /待生效版本/);
  assert.throws(() => SC.publishRule('bean-plan', { ...base, version: 'V3.0' }), /自动生成/);
  SC.withdrawPending('developer');
  assert.equal(SC.pendingVersion('developer'), null);
  const v = SC.publishRule('developer', { ...base, version: 'V1.2', effectiveDate: '2026-12-20' });
  assert.equal(v.version, 'V1.2');
  assert.equal(SC.currentVersion('developer').version, 'V1.0');
  assert.equal(SC.pendingVersion('developer').version, 'V1.2');
  assert.match(SC.logs()[0].action, /待生效/);
});

test('正文过滤：去掉脚本、事件属性与 javascript 链接', () => {
  const { SC } = env();
  const out = SC.sanitize('<p onclick="x()">a<script>alert(1)</script><a href="javascript:alert(1)">b</a></p>');
  assert.doesNotMatch(out, /script|onclick|javascript:/);
});

test('彩豆规则配置保存后自动升版本：旧版本冻结快照，新版本随配置渲染，订单记录同意的版本', () => {
  const { SC, B } = env('personal');
  assert.equal(B.rulesVersion(), 'V2.2');
  const before = B.rulesHtml(true);
  const cfg = B.loadCfg();
  cfg.yearPlans[0].giftAgents = [{ agentId: 'credit', name: '企业信用报告查询', times: 2 }];
  B.saveCfg(cfg);
  const v = SC.bumpDynamic('bean-plan', before, '配置调整');
  assert.equal(v.version, 'V2.3');
  assert.equal(B.rulesVersion(), 'V2.3');
  const old = SC.versions('bean-plan').find(x => x.version === 'V2.2');
  assert.equal(old.html, before);
  const v20 = SC.versions('bean-plan').find(x => x.version === 'V2.0');
  assert.match(v20.html, /预付卡发票/); // 切换前版本保留原文
  assert.doesNotMatch(before, /预付卡|消费发票/);
  assert.doesNotMatch(old.html, /企业信用报告查询 2 次/);
  assert.match(SC.versionHtml('bean-plan', SC.currentVersion('bean-plan')), /企业信用报告查询 2 次/);
  const o = B.createPlan('year', 'pro', '微信支付');
  assert.equal(o.rulesVersion, 'V2.3');
});

test('套餐另赠智能体：年付专业版购买后赠送 1 次，与套餐同有效期，企业与个人分开', () => {
  const { B } = env('personal');
  assert.deepEqual(json(B.planDef('year', 'pro').giftAgents), [{ agentId: 'report', name: '采购需求调查报告', times: 1 },{agentId:'consult',name:'采购智能咨询助手',unlimited:true}]);
  assert.deepEqual(json(B.planDef('month', 'pro').giftAgents), []);
  assert.equal(B.agentGiftTimes('report'), 0);
  const o = B.createPlan('year', 'pro', '微信支付');
  assert.equal(B.giftAgentText(o.giftAgents), '采购需求调查报告 1 次、采购智能咨询助手 不限量');
  assert.equal(B.agentGiftTimes('report'), 1);
  assert.equal(B.agentGifts()[0].expireAt, o.expireAt);
  assert.equal(B.agentGiftTimes('report', 'org'), 0);
});

test('旧配置没有赠送字段时按默认补齐，未改动的配置读写结果一致', () => {
  const ls = storage();
  const { B } = env('org', ls);
  const cfg = B.loadCfg();
  cfg.yearPlans.forEach(p => delete p.giftAgents);
  cfg.monthPlans.forEach(p => delete p.giftAgents);
  ls.setItem('caiyi.beanplan.config.v2', JSON.stringify(cfg));
  const { B: B2 } = env('org', ls);
  const pro = B2.loadCfg().yearPlans.find(p => p.tier === 'pro');
  assert.equal(pro.giftAgents[0].agentId, 'report');
  assert.ok(B2.loadCfg().monthPlans.every(p => Array.isArray(p.giftAgents)));
});

test('条目与分组：标题必填、同组不重名、短标题不超过 16 字、非空分组不能删除', () => {
  const { SC } = env();
  assert.throws(() => SC.saveItem('faq', { groupId: 'intro', title: '', html: '<p>x</p>' }), /请填写标题/);
  assert.throws(() => SC.saveItem('faq', { groupId: 'intro', title: '彩翼平台简介', html: '<p>x</p>' }), /已有标题/);
  assert.throws(() => SC.saveItem('faq', { groupId: 'intro', title: '新问题', nav: '一二三四五六七八九十一二三四五六七', html: '<p>x</p>' }), /16 个字/);
  assert.throws(() => SC.saveItem('faq', { groupId: 'intro', title: '新问题', html: '<p> </p>' }), /请填写正文/);
  const it = SC.saveItem('faq', { groupId: 'intro', title: '怎么切换专区', html: '<p>在广场顶部切换。</p>' });
  assert.equal(SC.items('faq').filter(x => x.groupId === 'intro').pop().id, it.id);
  SC.toggleItem('faq', it.id);
  assert.ok(!SC.items('faq').some(x => x.id === it.id));
  assert.ok(SC.items('faq', true).some(x => x.id === it.id));
  assert.throws(() => SC.deleteGroup('faq', 'intro'), /清空后才能删除/);
  assert.throws(() => SC.saveGroup('faq', { name: '技术支持' }), /已存在/);
  const g = SC.saveGroup('faq', { name: '账号与权限' });
  assert.equal(SC.groups('faq').pop().id, g.id);
  assert.ok(SC.deleteGroup('faq', g.id));
});

test('搜索只在当前板块内，覆盖正文与手册所属智能体', () => {
  const { SC } = env();
  assert.deepEqual(json(SC.search('faq', '发票').map(x => x.id)), ['invoice']);
  assert.ok(SC.search('docs', '批量导入').some(x => x.id === 'members'));
  assert.ok(SC.search('rules', '分佣').some(x => x.id === 'developer'));
  assert.equal(SC.search('faq', '不存在的词').length, 0);
});

test('新增规则：名称、分组、版本、生效日、说明、正文校验；未生效的新规则门户可预告、可删除', () => {
  const { SC } = env();
  const base = { groupId: 'partner', title: '智能体上架审核规则', version: 'V1.0', effectiveDate: '2026-12-01', note: '首次发布', html: '<p>上架前须通过审核。</p>' };
  assert.throws(() => SC.createRule({ ...base, title: ' ' }), /请填写规则名称/);
  assert.throws(() => SC.createRule({ ...base, title: '开票规则' }), /已有规则/);
  assert.throws(() => SC.createRule({ ...base, groupId: 'none' }), /请选择分组/);
  assert.throws(() => SC.createRule({ ...base, version: '1.0' }), /版本号格式/);
  assert.throws(() => SC.createRule({ ...base, effectiveDate: '2026-11-01' }), /不能早于今天/);
  assert.throws(() => SC.createRule({ ...base, html: '<p></p>' }), /请填写规则正文/);
  const r = SC.createRule({ ...base, title: '《智能体上架审核规则》' });
  assert.equal(r.title, '智能体上架审核规则');
  assert.equal(SC.currentVersion(r.id), null);
  assert.equal(SC.pendingVersion(r.id).version, 'V1.0');
  assert.ok(SC.search('rules', '上架前须通过审核').some(x => x.id === r.id));
  assert.throws(() => SC.withdrawPending(r.id), /只有这一个版本/);
  assert.ok(SC.canDeleteRule(r.id));
  SC.deleteItem('rules', r.id);
  assert.equal(SC.find('rules', r.id), null);
});

test('编辑规则基本信息不生成新版本；生效过的规则只能下架；被勾选同意的规则不能下架或删除', () => {
  const { SC } = env();
  const before = SC.versions('channel').length;
  SC.updateRuleMeta('channel', { title: '渠道商合作管理规则', nav: '渠道商合作规则', groupId: 'partner' });
  assert.equal(SC.find('rules', 'channel').title, '渠道商合作管理规则');
  assert.equal(SC.versions('channel').length, before);
  assert.throws(() => SC.updateRuleMeta('channel', { title: '开票规则', groupId: 'partner' }), /已有规则/);
  assert.throws(() => SC.deleteItem('rules', 'channel'), /只能.*下架|可以下架/);
  SC.toggleItem('rules', 'channel');
  assert.ok(!SC.items('rules').some(r => r.id === 'channel'));
  for (const id of ['bean-plan', 'agreement', 'privacy']) {
    assert.throws(() => SC.toggleItem('rules', id), /不能下架/);
    assert.throws(() => SC.deleteItem('rules', id), /不能删除/);
  }
  SC.updateRuleMeta('bean-plan', { title: '彩豆与套餐规则', nav: '彩豆与套餐', groupId: 'user' });
  assert.equal(SC.find('rules', 'bean-plan').nav, '彩豆与套餐');
});

test('规则分组可维护：新增、重命名、排序，非空分组不能删除', () => {
  const { SC } = env();
  const g = SC.saveGroup('rules', { name: '平台公告' });
  assert.equal(SC.groups('rules').pop().id, g.id);
  SC.moveGroup('rules', g.id, -1);
  assert.equal(SC.groups('rules')[1].id, g.id);
  SC.updateRuleMeta('privacy', { title: '隐私政策', groupId: g.id });
  assert.throws(() => SC.deleteGroup('rules', g.id), /还有规则/);
  SC.updateRuleMeta('privacy', { title: '隐私政策', groupId: 'user' });
  assert.ok(SC.deleteGroup('rules', g.id));
  assert.throws(() => SC.saveGroup('docs', { name: 'x' }), /分组固定/);
});

test('智能体使用手册：覆盖率按全部已上架智能体统计，未上传的门户不展示', () => {
  const { SC } = env();
  assert.deepEqual(json(SC.manualCoverage()), { uploaded: 11, total: 18 });
  const missing = SC.manualRows().filter(r => !r.manual).map(r => r.agentId);
  assert.deepEqual(json(missing.sort()), ['biaozhida', 'compare', 'notice', 'parameter', 'report', 'star', 'tender']);
  assert.equal(SC.manualAvailable('report'), false);
  assert.equal(SC.manualAvailable('collusion'), true);
  SC.toggleManual('collusion');
  assert.equal(SC.manualAvailable('collusion'), false);
  assert.ok(!SC.manuals().some(m => m.agentId === 'collusion'));
});

test('提醒开发方上传：仅生态伙伴且未上传，24 小时内不重复', () => {
  const { SC } = env();
  const t0 = Date.UTC(2026, 10, 18, 2, 0);
  assert.throws(() => SC.remindManual('collusion', '管理员', t0), /已上传/);
  assert.throws(() => SC.remindManual('report', '管理员', t0), /平台官方/);
  const r = SC.remindManual('star', '管理员', t0);
  assert.equal(r.at, t0);
  assert.equal(SC.canRemind('star', t0 + 3600e3), false);
  assert.throws(() => SC.remindManual('star', '管理员', t0 + 3600e3), /24 小时内/);
  assert.equal(SC.canRemind('star', t0 + 24 * 3600e3), true);
  assert.match(SC.logs()[0].action, /提醒开发方/);
});

test('运营上传手册：仅平台官方智能体，校验格式与大小，上传后门户可见', () => {
  const { SC } = env();
  assert.throws(() => SC.uploadManual('star', { name: 'a.pdf', size: 1000 }), /开发方提交/);
  assert.throws(() => SC.uploadManual('report', null), /请选择/);
  assert.throws(() => SC.uploadManual('report', { name: 'a.zip', size: 1000 }), /仅支持/);
  assert.throws(() => SC.uploadManual('report', { name: 'a.pdf', size: 201 * 1024 * 1024 }), /200MB/);
  const m = SC.uploadManual('report', { name: '采购需求调查报告操作手册.pdf', size: 2.4 * 1048576 });
  assert.equal(m.size, '2.4 MB');
  assert.equal(SC.manualAvailable('report'), true);
  assert.deepEqual(json(SC.manualCoverage()), { uploaded: 12, total: 18 });
  SC.uploadManual('report', { name: '采购需求调查报告操作手册v2.pdf', size: 3 * 1048576 });
  assert.equal(SC.manualOf('report').fileName, '采购需求调查报告操作手册v2.pdf');
  assert.match(SC.logs()[0].action, /替换手册/);
});
