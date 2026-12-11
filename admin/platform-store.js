(function (global) {
  'use strict';

  var STORAGE_KEY = 'caiyi.platform.store.v20261129';
  var CURRENT_MONTH_START = '2026-11-01';
  var NEXT_MONTH = '2026-12-01';
  var TODAY = '2026-11-29';

  var ORG_TYPE_META = {
    buyer: { label: '采购单位', cls: 'badge-buyer' },
    supplier: { label: '供应商', cls: 'badge-supplier' },
    agency: { label: '代理机构', cls: 'badge-agency' },
    developer: { label: '开发者', cls: 'badge-developer' },
    supervisor: { label: '采购监管', cls: 'badge-supervisor' },
    channel: { label: '渠道机构', cls: 'badge-channel' }
  };

  function defaultData() {
    return {
      today: TODAY,
      nextMonth: NEXT_MONTH,
      orgs: [
        {
          id: 'org_dev_01',
          name: '中启智采（广州）数字科技有限公司',
          creditCode: '914401065983167461',
          type: 'developer',
          ownerName: '蔡少鹏',
          ownerPhone: '137****6700',
          ownerNick: 'cai',
          source: '公开注册',
          status: 'active',
          createdAt: '2026-11-26 15:38',
          members: [
            { id: 'm1', name: '蔡少鹏', phone: '137****6700', isOwner: true, roles: [], status: 'active', joinedAt: '2026-11-26 15:38' },
            { id: 'm2', name: '林志远', phone: '138****2109', isOwner: false, roles: ['智能体研发', '运维发布'], status: 'active', joinedAt: '2026-11-27 10:15' },
            { id: 'm3', name: '周思敏', phone: '136****8842', isOwner: false, roles: ['财务结算'], status: 'active', joinedAt: '2026-11-27 14:20' }
          ]
        },
        {
          id: 'org_agency_01',
          name: '广东谨华工程管理有限公司',
          creditCode: '91441402MACLJX1C6F',
          type: 'agency',
          ownerName: '陈钢林',
          ownerPhone: '158****9996',
          ownerNick: 'chengl',
          source: '公开注册',
          status: 'active',
          createdAt: '2026-11-23 15:31',
          members: [
            { id: 'm1', name: '陈钢林', phone: '158****9996', isOwner: true, roles: [], status: 'active', joinedAt: '2026-11-23 15:31' },
            { id: 'm2', name: '何婉清', phone: '159****3321', isOwner: false, roles: ['招标代理专员'], status: 'active', joinedAt: '2026-11-24 09:40' }
          ]
        },
        {
          id: 'org_dev_02',
          name: '公诚管理咨询有限公司',
          creditCode: '91440000721197608E',
          type: 'developer',
          ownerName: '秦世豪',
          ownerPhone: '177****2502',
          ownerNick: 'qinsh',
          source: '公开注册',
          status: 'active',
          createdAt: '2026-10-20 11:37',
          members: [
            { id: 'm1', name: '秦世豪', phone: '177****2502', isOwner: true, roles: [], status: 'active', joinedAt: '2026-10-20 11:37' },
            { id: 'm2', name: '吴嘉豪', phone: '177****8103', isOwner: false, roles: ['智能体配置'], status: 'active', joinedAt: '2026-10-22 16:08' },
            { id: 'm3', name: '郑晓彤', phone: '135****4419', isOwner: false, roles: ['财务核对'], status: 'pending', joinedAt: '2026-11-25 11:12' }
          ]
        },
        {
          id: 'org_buyer_01',
          name: '广州采购科技集团',
          creditCode: '91440101MA1234XX00',
          type: 'buyer',
          ownerName: '张敏',
          ownerPhone: '138****1234',
          ownerNick: 'zhangm',
          source: '公开注册',
          status: 'active',
          createdAt: '2026-07-10 10:20',
          members: [
            { id: 'm1', name: '张敏', phone: '138****1234', isOwner: true, roles: [], status: 'active', joinedAt: '2026-07-10 10:20' },
            { id: 'm2', name: '刘小明', phone: '139****5678', isOwner: false, roles: ['采购业务岗', '合同复核岗'], status: 'active', joinedAt: '2026-07-15 09:30' },
            { id: 'm3', name: '王丽', phone: '139****4321', isOwner: false, roles: ['财务发票岗'], status: 'active', joinedAt: '2026-07-18 14:10' },
            { id: 'm4', name: '陈凯', phone: '139****0026', isOwner: false, roles: ['采购业务岗'], status: 'pending', joinedAt: '2026-08-18 16:40' }
          ]
        },
        {
          id: 'org_dev_03',
          name: '彩翼科技有限公司',
          creditCode: '91440101MA3456XX00',
          type: 'developer',
          hasMonthlyConsumption: true,
          monthlyConsumptionCount: 18,
          ownerName: '陈晓',
          ownerPhone: '136****3456',
          ownerNick: 'chenxiao',
          source: '公开注册',
          status: 'active',
          createdAt: '2026-07-05 09:15',
          members: [
            { id: 'm1', name: '陈晓', phone: '136****3456', isOwner: true, roles: [], status: 'active', joinedAt: '2026-07-05 09:15' },
            { id: 'm2', name: '黄明哲', phone: '136****7721', isOwner: false, roles: ['智能体研发'], status: 'active', joinedAt: '2026-07-08 11:00' },
            { id: 'm3', name: '杨雪', phone: '135****9912', isOwner: false, roles: ['运营专员'], status: 'active', joinedAt: '2026-07-19 15:20' }
          ]
        },
        {
          id: 'org_buyer_02',
          name: '彩翼科技有限公司',
          creditCode: '91440101MA3456XX00',
          type: 'buyer',
          ownerName: '陈晓',
          ownerPhone: '136****3456',
          ownerNick: 'chenxiao',
          source: '身份申请',
          status: 'active',
          createdAt: '2026-09-12 14:22',
          members: [
            { id: 'm1', name: '陈晓', phone: '136****3456', isOwner: true, roles: [], status: 'active', joinedAt: '2026-09-12 14:22' },
            { id: 'm2', name: '孙佳宁', phone: '139****6631', isOwner: false, roles: ['采购经办'], status: 'active', joinedAt: '2026-09-15 10:10' }
          ]
        },
        {
          id: 'org_buyer_03',
          name: '广东省政府采购中心',
          creditCode: '12440000455863201N',
          type: 'buyer',
          ownerName: '刘洋',
          ownerPhone: '135****7890',
          ownerNick: 'liuyang',
          source: '运营代录',
          status: 'active',
          createdAt: '2026-06-20 08:45',
          members: [
            { id: 'm1', name: '刘洋', phone: '135****7890', isOwner: true, roles: [], status: 'active', joinedAt: '2026-06-20 08:45' },
            { id: 'm2', name: '梁建国', phone: '135****2311', isOwner: false, roles: ['项目评审岗'], status: 'active', joinedAt: '2026-06-22 10:05' },
            { id: 'm3', name: '冯雅琳', phone: '135****8820', isOwner: false, roles: ['档案管理岗'], status: 'active', joinedAt: '2026-07-02 14:30' }
          ]
        },
        {
          id: 'org_agency_02',
          name: '紫金县致诚工程管理有限公司',
          creditCode: '91441621MA7DQ8Y01Q',
          type: 'agency',
          ownerName: '唐超珍',
          ownerPhone: '181****3228',
          ownerNick: 'tangcz',
          source: '公开注册',
          status: 'active',
          createdAt: '2026-10-26 09:50',
          members: [
            { id: 'm1', name: '唐超珍', phone: '181****3228', isOwner: true, roles: [], status: 'active', joinedAt: '2026-10-26 09:50' }
          ]
        },
        {
          id: 'org_supplier_01',
          name: '深圳智算供应有限公司',
          creditCode: '91440300MA5678XX00',
          type: 'supplier',
          ownerName: '王芳',
          ownerPhone: '139****5678',
          ownerNick: 'wangf',
          source: '公开注册',
          status: 'active',
          createdAt: '2026-08-18 11:05',
          members: [
            { id: 'm1', name: '王芳', phone: '139****5678', isOwner: true, roles: [], status: 'active', joinedAt: '2026-08-18 11:05' },
            { id: 'm2', name: '谢宏伟', phone: '137****1123', isOwner: false, roles: ['投标专员'], status: 'active', joinedAt: '2026-08-21 15:40' }
          ]
        },
        {
          id: 'org_dev_04',
          name: '粤政智联数科有限公司',
          creditCode: '91440101MA9W88K12P',
          type: 'developer',
          hasMonthlyConsumption: false,
          monthlyConsumptionCount: 0,
          ownerName: '陆景明',
          ownerPhone: '186****4910',
          ownerNick: 'lujm',
          source: '公开注册',
          status: 'active',
          createdAt: '2026-09-28 16:12',
          members: [
            { id: 'm1', name: '陆景明', phone: '186****4910', isOwner: true, roles: [], status: 'active', joinedAt: '2026-09-28 16:12' },
            { id: 'm2', name: '谭浩然', phone: '186****7734', isOwner: false, roles: ['模型工程师'], status: 'active', joinedAt: '2026-10-08 09:30' }
          ]
        },
        {
          id: 'org_sup_01',
          name: '广州市公共采购监管中心',
          creditCode: '11440100007482510K',
          type: 'supervisor',
          ownerName: '方正华',
          ownerPhone: '138****6601',
          ownerNick: 'fangzh',
          source: '运营代录',
          status: 'active',
          createdAt: '2026-08-01 09:00',
          members: [
            { id: 'm1', name: '方正华', phone: '138****6601', isOwner: true, roles: [], status: 'active', joinedAt: '2026-08-01 09:00' },
            { id: 'm2', name: '邓文静', phone: '138****6602', isOwner: false, roles: ['合规巡检岗'], status: 'active', joinedAt: '2026-08-03 10:15' }
          ]
        },
        {
          id: 'org_supplier_02',
          name: '广州华信政采物资有限公司',
          creditCode: '91440101MA1122XX00',
          type: 'supplier',
          ownerName: '赵雪',
          ownerPhone: '134****1122',
          ownerNick: 'zhaoxue',
          source: '公开注册',
          status: 'disabled',
          createdAt: '2026-08-05 11:00',
          members: [
            { id: 'm1', name: '赵雪', phone: '134****1122', isOwner: true, roles: [], status: 'disabled', joinedAt: '2026-08-05 11:00' }
          ]
        }
      ],
      commission: {
        defaultRule: {
          currentDevRatio: 70,
          pendingDevRatio: null,
          pendingEffectiveDate: NEXT_MONTH,
          pendingRemark: ''
        },
        overrides: [
          {
            id: 'ov_01',
            orgId: 'org_dev_01',
            orgName: '中启智采（广州）数字科技有限公司',
            creditCode: '914401065983167461',
            currentDevRatio: 80,
            pendingDevRatio: null,
            pendingAction: null,
            effectiveDate: '2026-11-01',
            expireMonth: '',
            remark: '战略合作协议 CY-DEV-2026-018，优质采购审查智能体扶持政策',
            updatedAt: '2026-10-25 14:20',
            operator: '管理员'
          },
          {
            id: 'ov_02',
            orgId: 'org_dev_02',
            orgName: '公诚管理咨询有限公司',
            creditCode: '91440000721197608E',
            currentDevRatio: null,
            pendingDevRatio: 75,
            pendingAction: 'create',
            effectiveDate: NEXT_MONTH,
            expireMonth: '2027-12',
            remark: '联合生态签约补充协议，首年按 75%/25% 执行',
            updatedAt: '2026-11-22 10:15',
            operator: '管理员'
          }
        ],
        logs: [
          {
            id: 'log_3',
            time: '2026-11-22 10:15:08',
            operator: '管理员',
            scope: 'custom',
            targetName: '公诚管理咨询有限公司',
            change: '新增单独配置：平台默认（70% / 30%）→ 开发者 75% / 平台 25%（有效期至 2027-12）',
            effectiveDate: '2026-12-01',
            remark: '联合生态签约补充协议，首年按 75%/25% 执行'
          },
          {
            id: 'log_2',
            time: '2026-10-25 14:20:33',
            operator: '管理员',
            scope: 'custom',
            targetName: '中启智采（广州）数字科技有限公司',
            change: '新增单独配置：平台默认（70% / 30%）→ 开发者 80% / 平台 20%（长期有效）',
            effectiveDate: '2026-11-01',
            remark: '战略合作协议 CY-DEV-2026-018，优质采购审查智能体扶持政策'
          },
          {
            id: 'log_1',
            time: '2026-09-10 11:20:26',
            operator: 'system',
            scope: 'default',
            targetName: '全平台默认',
            change: '初始化平台默认分佣比例：开发者 70% / 平台 30%',
            effectiveDate: '2026-01-01',
            remark: '初始化开发者分佣规则'
          }
        ]
      }
    };
  }

  function load() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        var init = defaultData();
        save(init);
        return init;
      }
      var parsed = JSON.parse(raw);
      if (!parsed || !parsed.orgs || !parsed.commission) {
        var reset = defaultData();
        save(reset);
        return reset;
      }
      return parsed;
    } catch (e) {
      return defaultData();
    }
  }

  function save(data) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch (e) {
      // ignore storage quota errors
    }
  }

  function roundRatio(n) {
    return Math.round(Number(n) * 100) / 100;
  }

  function formatRatio(n) {
    var r = roundRatio(n);
    return Number.isInteger(r) ? String(r) : r.toFixed(2).replace(/0$/, '');
  }

  function nowStamp() {
    var d = new Date();
    var p = function (v) { return v < 10 ? '0' + v : String(v); };
    return TODAY + ' ' + p(d.getHours()) + ':' + p(d.getMinutes()) + ':' + p(d.getSeconds());
  }

  function getDeveloperEffectiveRule(data, orgId) {
    var def = data.commission.defaultRule;
    var ov = data.commission.overrides.find(function (item) { return item.orgId === orgId; });
    if (ov && ov.currentDevRatio !== null && ov.currentDevRatio !== undefined) {
      return {
        source: 'custom',
        devRatio: ov.currentDevRatio,
        platformRatio: roundRatio(100 - ov.currentDevRatio),
        pendingDevRatio: ov.pendingAction === 'revert' ? def.currentDevRatio : ov.pendingDevRatio,
        pendingAction: ov.pendingAction,
        override: ov
      };
    }
    return {
      source: 'default',
      devRatio: def.currentDevRatio,
      platformRatio: roundRatio(100 - def.currentDevRatio),
      pendingDevRatio: ov && ov.pendingDevRatio !== null ? ov.pendingDevRatio : def.pendingDevRatio,
      pendingAction: ov ? ov.pendingAction : null,
      override: ov || null
    };
  }

  function getCommissionSummary(data) {
    var def = data.commission.defaultRule;
    var activeCount = data.commission.overrides.filter(function (o) {
      return o.currentDevRatio !== null && o.currentDevRatio !== undefined;
    }).length;
    var pendingCount = data.commission.overrides.filter(function (o) {
      return o.currentDevRatio === null && o.pendingDevRatio !== null;
    }).length;
    var parts = [
      '平台默认：开发者 ' + formatRatio(def.currentDevRatio) + '% / 平台 ' + formatRatio(100 - def.currentDevRatio) + '%'
    ];
    if (activeCount > 0 || pendingCount > 0) {
      var customDesc = '已单独配置 ' + (activeCount + pendingCount) + ' 家开发者';
      if (pendingCount > 0) customDesc += '（含 ' + pendingCount + ' 家次月生效）';
      parts.push(customDesc);
    } else {
      parts.push('支持按开发者单独配置差异化比例');
    }
    parts.push('调整次月 1 日生效');
    return parts.join('；');
  }

  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function installDialogLightDismissFallback() {
    if ('closedBy' in HTMLDialogElement.prototype) return;
    var outside = function (e, dialog) {
      var r = dialog.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };
    document.querySelectorAll('dialog[closedby="any"]').forEach(function (dialog) {
      if (dialog.dataset.lightDismissBound) return;
      dialog.dataset.lightDismissBound = '1';
      var pressedOutside = false;
      dialog.addEventListener('pointerdown', function (e) { pressedOutside = outside(e, dialog); });
      dialog.addEventListener('pointerup', function (e) {
        if (pressedOutside && outside(e, dialog)) dialog.close();
      });
    });
  }

  global.PlatformStore = {
    CURRENT_MONTH_START: CURRENT_MONTH_START,
    NEXT_MONTH: NEXT_MONTH,
    TODAY: TODAY,
    ORG_TYPE_META: ORG_TYPE_META,
    load: load,
    save: save,
    reset: function () {
      var d = defaultData();
      save(d);
      return d;
    },
    roundRatio: roundRatio,
    formatRatio: formatRatio,
    nowStamp: nowStamp,
    getDeveloperEffectiveRule: getDeveloperEffectiveRule,
    getCommissionSummary: getCommissionSummary,
    esc: esc,
    installDialogLightDismissFallback: installDialogLightDismissFallback
  };
})(window);
