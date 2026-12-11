(function (global) {
  'use strict';

  var REGISTERED_PLATFORM_PHONES = {
    '13800138901': true,
    '13900139902': true,
    '13700137903': true,
    '18600186904': true
  };

  var MAX_ROWS = 200;

  var PRESET = {
    user: {
      storageKey: 'caiyi.org.members.user.v20261129',
      historyKey: 'caiyi.org.import.history.user.v20261129',
      orgName: '示例科技有限公司',
      ownerName: '李用户',
      activeRoles: ['采购业务岗', '财务发票岗', '合规审查岗', '示例岗位 A', '示例岗位 B', '示例岗位 C', '示例岗位 D', '示例岗位 E'],
      disabledRoles: ['历史归档岗'],
      defaultMembers: [
        { id: 'owner', name: '李用户', phone: '13800008888', maskedPhone: '138****8888', isOwner: true, roles: [], status: 'active', joinedAt: '2026-08-07', source: '机构主账号' },
        { id: 'zhang', name: '张敏', phone: '13900001234', maskedPhone: '139****1234', isOwner: false, roles: ['示例岗位 A'], status: 'active', joinedAt: '2026-08-12', source: '单个新增' },
        { id: 'wang', name: '王晨', phone: '13600005678', maskedPhone: '136****5678', isOwner: false, roles: ['示例岗位 B', '示例岗位 D'], status: 'active', joinedAt: '2026-08-11', source: '单个新增' },
        { id: 'chen', name: '陈晓', phone: '13700009012', maskedPhone: '137****9012', isOwner: false, roles: ['示例岗位 B'], status: 'active', joinedAt: '2026-08-15', source: '单个新增' },
        { id: 'wu', name: '吴涛', phone: '13500135009', maskedPhone: '135****5009', isOwner: false, roles: ['采购业务岗'], status: 'disabled', joinedAt: '2026-08-20', source: '单个新增' }
      ],
      sampleRows: [
        { name: '林嘉俊', phone: '13811220001', roleText: '采购业务岗、合规审查岗' },
        { name: '许思琪', phone: '13800138901', roleText: '财务发票岗' },
        { name: '黄宇航', phone: '13811220002', roleText: '示例岗位 B' },
        { name: '梁雪莹', phone: '13900139902', roleText: '采购业务岗' },
        { name: '张敏', phone: '13900001234', roleText: '示例岗位 A' },
        { name: '周子轩', phone: '13811220001', roleText: '采购业务岗' },
        { name: '邓文博', phone: '138112200', roleText: '财务发票岗' },
        { name: '何婉婷', phone: '13811220005', roleText: '历史归档岗' },
        { name: '吴涛', phone: '13500135009', roleText: '采购业务岗' }
      ],
      defaultHistory: [
        {
          batchId: 'IMP20261118001',
          fileName: '采购部新员工账号名单_11月.csv',
          operator: '李用户',
          time: '2026-11-18 14:26',
          total: 6,
          created: 3,
          linked: 2,
          failed: 1,
          skipped: 0,
          failedRows: [
            { rowNo: 5, name: '郑凯', phone: '1392200', roleText: '采购业务岗', reason: '手机号格式错误，须为 11 位中国大陆手机号' }
          ]
        }
      ]
    },
    developer: {
      storageKey: 'caiyi.org.members.developer.v20261129',
      historyKey: 'caiyi.org.import.history.developer.v20261129',
      orgName: '示例科技有限公司',
      ownerName: '张开发者',
      activeRoles: ['智能体研发岗', '运维发布岗', '财务结算岗', '示例岗位 A', '示例岗位 B', '示例岗位 C', '示例岗位 D'],
      disabledRoles: ['测试停用岗'],
      defaultMembers: [
        { id: 'owner', name: '张开发者', phone: '13800008888', maskedPhone: '138****8888', isOwner: true, roles: [], status: 'active', joinedAt: '2026-08-07', source: '机构主账号' },
        { id: 'zhang', name: '张敏', phone: '13900001234', maskedPhone: '139****1234', isOwner: false, roles: ['示例岗位 A'], status: 'active', joinedAt: '2026-08-12', source: '单个新增' },
        { id: 'wang', name: '王晨', phone: '13600005678', maskedPhone: '136****5678', isOwner: false, roles: ['示例岗位 B', '示例岗位 D'], status: 'active', joinedAt: '2026-08-11', source: '单个新增' },
        { id: 'chen', name: '陈晓', phone: '13700009012', maskedPhone: '137****9012', isOwner: false, roles: ['示例岗位 C'], status: 'pending', joinedAt: '2026-08-15', source: '单个新增' },
        { id: 'wu', name: '吴涛', phone: '13500135009', maskedPhone: '135****5009', isOwner: false, roles: ['智能体研发岗'], status: 'disabled', joinedAt: '2026-08-22', source: '单个新增' }
      ],
      sampleRows: [
        { name: '陆浩明', phone: '13622110001', roleText: '智能体研发岗、运维发布岗' },
        { name: '苏韵仪', phone: '13800138901', roleText: '财务结算岗' },
        { name: '沈泽宇', phone: '13622110002', roleText: '智能体研发岗' },
        { name: '张敏', phone: '13900001234', roleText: '示例岗位 A' },
        { name: '谢明轩', phone: '13622110001', roleText: '运维发布岗' },
        { name: '彭佳慧', phone: '1362211', roleText: '财务结算岗' },
        { name: '叶知秋', phone: '13622110008', roleText: '测试停用岗' },
        { name: '吴涛', phone: '13500135009', roleText: '智能体研发岗' }
      ],
      defaultHistory: [
        {
          batchId: 'IMP20261115002',
          fileName: '研发团队成员批量开通.csv',
          operator: '张开发者',
          time: '2026-11-15 10:12',
          total: 4,
          created: 2,
          linked: 2,
          failed: 0,
          skipped: 0,
          failedRows: []
        }
      ]
    }
  };

  function maskPhone(phone) {
    var clean = String(phone || '').replace(/\D/g, '');
    if (clean.length === 11) return clean.slice(0, 3) + '****' + clean.slice(7);
    return phone || '';
  }

  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function getConfig(scope) {
    return PRESET[scope] || PRESET.user;
  }

  function loadMembers(scope) {
    var cfg = getConfig(scope);
    try {
      var raw = localStorage.getItem(cfg.storageKey);
      if (!raw) {
        localStorage.setItem(cfg.storageKey, JSON.stringify(cfg.defaultMembers));
        return cfg.defaultMembers.slice();
      }
      var list = JSON.parse(raw);
      return Array.isArray(list) ? list : cfg.defaultMembers.slice();
    } catch (e) {
      return cfg.defaultMembers.slice();
    }
  }

  function saveMembers(scope, members) {
    var cfg = getConfig(scope);
    try {
      localStorage.setItem(cfg.storageKey, JSON.stringify(members));
    } catch (e) {}
  }

  function loadHistory(scope) {
    var cfg = getConfig(scope);
    try {
      var raw = localStorage.getItem(cfg.historyKey);
      if (!raw) {
        localStorage.setItem(cfg.historyKey, JSON.stringify(cfg.defaultHistory));
        return cfg.defaultHistory.slice();
      }
      var list = JSON.parse(raw);
      return Array.isArray(list) ? list : cfg.defaultHistory.slice();
    } catch (e) {
      return cfg.defaultHistory.slice();
    }
  }

  function saveHistory(scope, history) {
    var cfg = getConfig(scope);
    try {
      localStorage.setItem(cfg.historyKey, JSON.stringify(history));
    } catch (e) {}
  }

  function parseCsvText(text) {
    var clean = String(text || '').replace(/^\uFEFF/, '');
    var lines = [];
    var row = [];
    var cur = '';
    var inQuotes = false;
    for (var i = 0; i < clean.length; i++) {
      var ch = clean[i];
      if (inQuotes) {
        if (ch === '"' && clean[i + 1] === '"') {
          cur += '"';
          i++;
        } else if (ch === '"') {
          inQuotes = false;
        } else {
          cur += ch;
        }
      } else if (ch === '"') {
        inQuotes = true;
      } else if (ch === ',') {
        row.push(cur);
        cur = '';
      } else if (ch === '\r') {
        // skip CR
      } else if (ch === '\n') {
        row.push(cur);
        lines.push(row);
        row = [];
        cur = '';
      } else {
        cur += ch;
      }
    }
    if (cur.length > 0 || row.length > 0) {
      row.push(cur);
      lines.push(row);
    }

    var nonEmpty = lines.filter(function (cols) {
      return cols.some(function (c) { return String(c || '').trim() !== ''; });
    });
    if (!nonEmpty.length) return [];

    // 跳过表头行与 # 注释行
    var dataLines = nonEmpty.filter(function (cols, idx) {
      var first = String(cols[0] || '').trim();
      if (first.startsWith('#')) return false;
      if (idx === 0 && (first.includes('姓名') || first.toLowerCase() === 'name')) return false;
      return true;
    });

    return dataLines.map(function (cols) {
      return {
        name: String(cols[0] || '').trim(),
        phone: String(cols[1] || '').trim(),
        roleText: String(cols[2] || '').trim()
      };
    });
  }

  function validateRows(scope, rawRows) {
    var cfg = getConfig(scope);
    var members = loadMembers(scope);
    var memberMap = {};
    members.forEach(function (m) {
      if (m.phone) memberMap[m.phone] = m;
    });
    var activeRoleSet = {};
    cfg.activeRoles.forEach(function (r) { activeRoleSet[r] = true; });
    var disabledRoleSet = {};
    cfg.disabledRoles.forEach(function (r) { disabledRoleSet[r] = true; });

    var seenPhones = {};
    var results = rawRows.map(function (r, idx) {
      var rowNo = idx + 2;
      var name = String(r.name || '').trim();
      var rawPhone = String(r.phone || '').trim();
      var phone = rawPhone.replace(/[\s-]/g, '');
      var roleText = String(r.roleText || '').trim();
      var errors = [];

      if (!name) {
        errors.push('姓名不能为空');
      } else if (name.length < 2 || name.length > 30) {
        errors.push('姓名长度须为 2–30 个字符');
      }

      var phoneValid = /^1[3-9]\d{9}$/.test(phone);
      if (!phone) {
        errors.push('手机号不能为空');
      } else if (!phoneValid) {
        errors.push('手机号格式错误，须为 11 位有效手机号');
      }

      var roles = [];
      if (!roleText) {
        errors.push('岗位名称不能为空');
      } else {
        var splitRoles = roleText.split(/[,，、;；]/).map(function (s) { return s.trim(); }).filter(Boolean);
        var uniqueMap = {};
        splitRoles.forEach(function (rn) {
          if (!uniqueMap[rn]) {
            uniqueMap[rn] = true;
            roles.push(rn);
          }
        });
        if (!roles.length) {
          errors.push('岗位名称不能为空');
        } else {
          var invalidRoles = [];
          var stoppedRoles = [];
          roles.forEach(function (rn) {
            if (disabledRoleSet[rn]) stoppedRoles.push(rn);
            else if (!activeRoleSet[rn]) invalidRoles.push(rn);
          });
          if (stoppedRoles.length) errors.push('岗位「' + stoppedRoles.join('、') + '」已停用');
          if (invalidRoles.length) errors.push('岗位「' + invalidRoles.join('、') + '」不存在');
        }
      }

      if (phoneValid) {
        if (seenPhones[phone]) {
          errors.push('与第 ' + seenPhones[phone] + ' 行手机号重复');
        } else {
          seenPhones[phone] = rowNo;
        }
      }

      var existing = phoneValid ? memberMap[phone] : null;
      if (!errors.length && existing) {
        if (existing.status === 'disabled') {
          errors.push('该成员在本机构已停用，请返回列表手动启用');
        } else {
          return {
            rowNo: rowNo,
            name: name,
            phone: phone,
            roleText: roleText,
            roles: roles,
            status: 'skipped',
            actionLabel: '重复跳过',
            reason: existing.isOwner ? '该手机号为机构主账号，跳过不重复导入' : '已是本机构成员，跳过不重复导入'
          };
        }
      }

      if (errors.length) {
        return {
          rowNo: rowNo,
          name: name,
          phone: rawPhone,
          roleText: roleText,
          roles: roles,
          status: 'error',
          actionLabel: '校验失败',
          reason: errors.join('；')
        };
      }

      var isRegistered = !!REGISTERED_PLATFORM_PHONES[phone];
      return {
        rowNo: rowNo,
        name: name,
        phone: phone,
        roleText: roleText,
        roles: roles,
        status: isRegistered ? 'link' : 'create',
        actionLabel: isRegistered ? '关联已有账号' : '新建账号',
        reason: isRegistered
          ? '已注册平台账号，导入后直接加入机构并保持原密码'
          : '未注册手机号，导入后创建账号并短信发送一次性临时密码'
      };
    });

    var stats = { total: results.length, create: 0, link: 0, error: 0, skipped: 0 };
    results.forEach(function (r) { stats[r.status]++; });
    stats.valid = stats.create + stats.link;
    return { rows: results, stats: stats };
  }

  function downloadCsv(fileName, rows) {
    var csv = '\uFEFF' + rows.map(function (cols) {
      return cols.map(function (cell) {
        var s = String(cell == null ? '' : cell);
        if (/[",\n\r]/.test(s)) return '"' + s.replace(/"/g, '""') + '"';
        return s;
      }).join(',');
    }).join('\r\n');
    var blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    setTimeout(function () {
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }, 100);
  }

  function downloadTemplate(scope) {
    var cfg = getConfig(scope);
    var rows = [
      ['姓名', '手机号', '岗位名称'],
      ['# 填写说明：单次最多 200 行；多岗位请用顿号（、）或英文逗号（,）分隔；当前本机构启用岗位：' + cfg.activeRoles.join('、'), '', ''],
      ['林嘉俊', '13811220001', cfg.activeRoles[0] + '、' + cfg.activeRoles[1]],
      ['许思琪', '13800138901', cfg.activeRoles[1]]
    ];
    downloadCsv('机构账号批量导入模板_' + cfg.orgName + '.csv', rows);
  }

  function downloadFailedCsv(fileName, badRows) {
    var rows = [['行号', '姓名', '手机号', '岗位名称', '未导入原因']];
    badRows.forEach(function (r) {
      rows.push([r.rowNo, r.name, r.phone, r.roleText, r.reason]);
    });
    downloadCsv(fileName, rows);
  }

  function commitImport(scope, fileName, validation) {
    var cfg = getConfig(scope);
    var members = loadMembers(scope);
    var history = loadHistory(scope);
    var now = new Date();
    var p = function (v) { return v < 10 ? '0' + v : String(v); };
    var today = '2026-11-29';
    var timeStr = today + ' ' + p(now.getHours()) + ':' + p(now.getMinutes());
    var batchId = 'IMP20261129' + String(Math.floor(100 + Math.random() * 900));

    var created = 0;
    var linked = 0;
    var newMembers = [];
    validation.rows.forEach(function (r, idx) {
      if (r.status !== 'create' && r.status !== 'link') return;
      if (r.status === 'create') created++;
      if (r.status === 'link') linked++;
      newMembers.push({
        id: 'imp_' + Date.now() + '_' + idx,
        name: r.name,
        phone: r.phone,
        maskedPhone: maskPhone(r.phone),
        isOwner: false,
        roles: r.roles,
        status: r.status === 'create' ? 'pending' : 'active',
        joinedAt: today,
        source: '批量导入（' + batchId + '）'
      });
    });

    // 插到主账号之后
    var updated = [members[0]].concat(newMembers, members.slice(1));
    saveMembers(scope, updated);

    var failedRows = validation.rows.filter(function (r) {
      return r.status === 'error' || r.status === 'skipped';
    }).map(function (r) {
      return { rowNo: r.rowNo, name: r.name, phone: r.phone, roleText: r.roleText, reason: r.reason };
    });

    var record = {
      batchId: batchId,
      fileName: fileName,
      operator: cfg.ownerName,
      time: timeStr,
      total: validation.stats.total,
      created: created,
      linked: linked,
      failed: validation.stats.error,
      skipped: validation.stats.skipped,
      failedRows: failedRows
    };
    history.unshift(record);
    saveHistory(scope, history);
    return record;
  }

  function installDialogFallback() {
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

  global.MemberImportKit = {
    MAX_ROWS: MAX_ROWS,
    getConfig: getConfig,
    loadMembers: loadMembers,
    saveMembers: saveMembers,
    loadHistory: loadHistory,
    parseCsvText: parseCsvText,
    validateRows: validateRows,
    downloadTemplate: downloadTemplate,
    downloadFailedCsv: downloadFailedCsv,
    commitImport: commitImport,
    maskPhone: maskPhone,
    esc: esc,
    installDialogFallback: installDialogFallback
  };
})(window);
