const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { runInNewContext } = require('node:vm');

const model = readFileSync(require('node:path').join(__dirname, '../user/bean-plan.js'), 'utf8');
const stateKey = 'caiyi.beanplan.v2';

function storage() {
  const data = new Map();
  return {
    getItem: key => data.get(key) ?? null,
    setItem: (key, value) => data.set(key, value)
  };
}

function createWorkspace(ws, localStorage = storage()) {
  const window = {};
  runInNewContext(model, {
    window, URLSearchParams, localStorage, sessionStorage: storage(),
    location: { search: '?ws=' + ws },
    document: { readyState: 'loading', addEventListener() {} }
  });
  return window.BeanPlan;
}
const ids = B => Array.from(B.invoiceableOrders(), o => o.orderNo);
const COMPANY = { title: '示例科技有限公司', titleType: 'company', taxNo: '91440101MA5EXMPL3K' };

test('只对订阅订单开票：套餐、加油包按实付开具，消费单和其他账户订单不可开票', () => {
  const personal = createWorkspace('personal');
  assert.deepEqual(ids(personal), ['RB20261116100512', 'RB20261102194005']);
  assert.throws(() => personal.submitInvoice(['USE20261117143026'], { title: '张敏' }), /不可开票/);
  assert.throws(() => personal.submitInvoice(['PK20260901102015'], { title: '张敏' }), /不可开票/);
  assert.throws(() => personal.submitInvoice(['RB20261009201642'], { title: '张敏' }), /不可开票/); // 已开 0% 发票
  const inv = personal.submitInvoice(ids(personal), { title: '张敏', taxNo: '' });
  assert.equal(inv.amount, 500); // 赠送 45 彩豆不计入
  assert.equal(inv.type, 'normal');
  assert.equal(ids(personal).length, 0);

  const plan = personal.createPlan('year', 'basic', '支付宝');
  assert.equal(personal.submitInvoice([plan.orderNo], { title: '张敏' }).amount, 5980);
});

test('税率 6%、售价含税：不含税金额四舍五入到分，税额取差额，两者相加等于价税合计', () => {
  const B = createWorkspace('org');
  const split = n => { const t = B.taxSplit(n); return [t.net, t.tax]; };
  assert.deepEqual(split(5980), [5641.51, 338.49]);
  assert.deepEqual(split(598), [564.15, 33.85]);
  assert.deepEqual(split(400), [377.36, 22.64]);
  for (const p of [40, 100, 400, 598, 4680, 6680, 5980, 39800, 69800, 5072.31]) {
    const t = B.taxSplit(p);
    assert.equal(Math.round(t.net * 100) + Math.round(t.tax * 100), Math.round(p * 100));
  }
});

test('切换前部分消费已开票的订单只开剩余金额，合并开票时合计后计税', () => {
  const B = createWorkspace('org');
  const plan = B.invoiceableOrders().find(o => o.orderNo === 'PK20260901102015');
  const q = B.orderInvoice(plan);
  assert.deepEqual([q.paid, q.invoiced, q.amount], [5980, 907.69, 5072.31]); // 246.15 已开票 + 661.54 开票中
  const inv = B.submitInvoice(['PK20260901102015', 'RB20260814160631'], { ...COMPANY, invoiceType: 'special' });
  assert.equal(inv.amount, 5472.31);
  assert.deepEqual([inv.net, inv.tax, inv.rate], [5162.56, 309.75, 0.06]);
  assert.deepEqual(Array.from(inv.items, x => x.amount), [5072.31, 400]);
});

test('专用发票仅限企业身份和企业抬头；企业抬头须填税号', () => {
  const org = createWorkspace('org'), personal = createWorkspace('personal');
  const o = ids(org)[0], p = ids(personal)[0];
  assert.throws(() => personal.submitInvoice([p], { ...COMPANY, invoiceType: 'special' }), /仅支持企业身份/);
  assert.throws(() => org.submitInvoice([o], { title: '张敏', titleType: 'personal', invoiceType: 'special' }), /企业抬头/);
  assert.throws(() => org.submitInvoice([o], { ...COMPANY, taxNo: '  ' }), /纳税人识别号/);
  assert.throws(() => org.submitInvoice([o], { ...COMPANY, invoiceType: 'prepaid' }), /发票类型无效/);
  const inv = org.submitInvoice([o], { ...COMPANY, invoiceType: 'special', receiptPhone: '13900000000', receiptEmail: 'invoice@example.com' });
  assert.equal(org.invoiceTypeText(inv), '增值税专用发票');
  assert.equal(inv.receiptPhone, '13900000000');
  assert.equal(inv.receiptEmail, 'invoice@example.com');
});

test('历史充值发票和消费发票保留可查，个人与单位互相隔离', () => {
  const shared = storage();
  const org = createWorkspace('org', shared), personal = createWorkspace('personal', shared);
  const a = org.submitInvoice([ids(org)[0]], COMPANY);
  const b = personal.submitInvoice([ids(personal)[0]], { title: '张敏' });
  assert.notEqual(a.id, b.id);
  const o2 = createWorkspace('org', shared), p2 = createWorkspace('personal', shared);
  assert.equal(o2.findInvoice(a.id).amount, a.amount);
  assert.equal(p2.findInvoice(b.id).amount, 400);
  assert.equal(p2.findInvoice(a.id), null);
  assert.equal(o2.findInvoice(b.id), null);
  assert.equal(o2.allInvoices()[0].id, a.id);
  assert.equal(o2.findInvoice('FP20260809001').kind, 'consumption');
  assert.equal(o2.invoiceTypeText(o2.findInvoice('FP20260812001')), '预付卡发票');
  assert.equal(p2.findInvoice('FP20260809001'), null);
  // 新口径发票均不早于切换日，历史发票均早于切换日
  o2.allInvoices().forEach(r => assert.equal(r.kind === 'order', r.time.slice(0, 10) >= o2.INVOICE_SWITCH, r.id));
});

test('重复选择、旧页面重复提交和保存失败均不会占用额外开票资格', () => {
  const shared = storage();
  const personal = createWorkspace('personal', shared);
  const stale = createWorkspace('personal', shared);
  const [first, second] = ids(personal);
  stale.invoiceableOrders();
  assert.throws(() => personal.submitInvoice([first, first], { title: '张敏' }), /重复/);
  personal.submitInvoice([first], { title: '张敏' });
  assert.throws(() => stale.submitInvoice([first], { title: '张敏' }), /不可开票/);
  const setItem = shared.setItem;
  shared.setItem = (key, value) => {
    if (key === stateKey) throw new Error('quota');
    setItem(key, value);
  };
  assert.throws(() => personal.submitInvoice([second], { title: '张敏' }), /保存失败/);
  assert.deepEqual(ids(personal), [second]);
  assert.equal(personal.invoicesOf().length, 1);
});

test('旧支付页写入新订单时保留其他页面已提交的个人申请', () => {
  const shared = storage();
  const org = createWorkspace('org', shared);
  const personal = createWorkspace('personal', shared);
  org.invoiceableOrders();
  const [order] = ids(personal);
  const invoice = personal.submitInvoice([order], { title: '张敏' });
  const orgOrder = org.createBooster('large', '机构对公账户');
  const updatedPersonal = createWorkspace('personal', shared);
  assert.equal(updatedPersonal.findInvoice(invoice.id).amount, 400);
  assert.equal(ids(updatedPersonal).includes(order), false);
  assert.equal(updatedPersonal.findOrder(orgOrder.orderNo), null);
  assert.equal(org.findOrder(orgOrder.orderNo).paid, 400);
});
