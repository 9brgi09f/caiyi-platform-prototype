/* 订阅开票申请：价税合计含 6% 税额，税额 = 价税合计 − 不含税金额 */
var INVOICES = {
  INV20261118002: { user: '北京科技有限公司', title: '北京科技有限公司', type: '增值税普通发票', amount: '¥5,980.00', net: '¥5,641.51', tax: '¥338.49', time: '2026-11-18 09:20', status: '待审核', order: 'PK20261115093012', plan: '基础版 · 年付套餐' },
  INV20261117003: { user: '上海云帆网络科技有限公司', title: '上海云帆网络科技有限公司', type: '增值税专用发票', amount: '¥4,680.00', net: '¥4,415.09', tax: '¥264.91', time: '2026-11-17 15:30', status: '待审核', order: 'PK20261117141206', plan: '专业版 · 月付套餐' },
  INV20261117001: { user: '深圳市数睿信息技术有限公司', title: '深圳市数睿信息技术有限公司', type: '增值税普通发票', amount: '¥400.00', net: '¥377.36', tax: '¥22.64', time: '2026-11-17 09:15', status: '开票中', order: 'RB20261116201533', plan: '大额包（加油包）' },
  INV20261116001: { user: '北京科技有限公司', title: '北京科技有限公司', type: '增值税专用发票', amount: '¥39,800.00', net: '¥37,547.17', tax: '¥2,252.83', time: '2026-11-16 10:00', status: '开票中', order: 'PK20261115101825', plan: '专业版 · 年付套餐' },
  // 切换前的历史发票：预付卡发票税率 0%；消费发票只留价税合计
  INV20260512001: { user: '北京科技有限公司', title: '北京科技有限公司', type: '增值税普通发票', amount: '¥3.50', time: '2026-05-12 16:00', status: '已开票', order: 'XF20260512143015', plan: '智能体消费' },
  INV20260510001: { user: '北京科技有限公司', title: '北京科技有限公司', type: '预付卡发票', rate: '0%', content: '预付卡充值', amount: '¥100.00', net: '¥100.00', tax: '¥0.00', time: '2026-05-10 15:00', status: '已开票', order: 'RC20260510001', plan: '单次充值' },
  INV20260508003: { user: '广州明睿数据服务有限公司', title: '广州明睿数据服务有限公司', type: '增值税普通发票', amount: '¥100.00', time: '2026-05-08 11:40', status: '已开票', order: 'XF20260507101122', plan: '智能体消费' },
  INV20260428002: { user: '杭州启航电子商务有限公司', title: '杭州启航电子商务有限公司', type: '增值税普通发票', amount: '¥83.50', time: '2026-04-28 14:05', status: '已开票', order: 'XF20260427093506', plan: '智能体消费' },
  INV20260426001: { user: '北京科技有限公司', title: '北京科技有限公司', type: '预付卡发票', rate: '0%', content: '预付卡充值', amount: '¥50.00', net: '¥50.00', tax: '¥0.00', time: '2026-04-26 09:30', status: '已驳回', order: 'RC20260425001', plan: '单次充值' },
  INV20260426002: { user: '成都锐见软件有限公司', title: '成都锐见软件有限公司', type: '增值税普通发票', amount: '¥35.00', time: '2026-04-26 10:10', status: '已驳回', order: 'XF20260425160418', plan: '智能体消费' }
};
var INV_ID = new URLSearchParams(location.search).get('id'); if (!INVOICES[INV_ID]) INV_ID = 'INV20261118002';
var INV = INVOICES[INV_ID]; INV.id = INV_ID;
var ACCOUNTS = {
  '北京科技有限公司': { taxNo: '91110108MA01XXXX20', bank: '中国工商银行北京分行', account: '6222021234567890123' },
  '上海云帆网络科技有限公司': { taxNo: '91310115MA1KXXXX6P', bank: '招商银行上海张江支行', account: '1219086754210801' },
  '深圳市数睿信息技术有限公司': { taxNo: '91440300MA5FXXXX3T' }, '广州明睿数据服务有限公司': { taxNo: '91440101MA9UXXXX2K' },
  '杭州启航电子商务有限公司': { taxNo: '91330106MA2BXXXX8R' }, '成都锐见软件有限公司': { taxNo: '91510100MA6CXXXX5H' }
};
Object.assign(INV, ACCOUNTS[INV.title]);
if (INV_ID >= 'INV20261115') { INV.rate = '6%'; INV.content = '信息技术服务费'; }
document.querySelectorAll('[data-inv]').forEach(function (el) { el.textContent = INV[el.dataset.inv] || '—'; });
