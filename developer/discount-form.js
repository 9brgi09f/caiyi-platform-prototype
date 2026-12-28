/**
 * 开发者端「限时折扣」表单（上架 agent-add / 变更 agent-edit 共用）
 * 依赖 ../user/agent-discount.js；读取页面计费区的计费方式与原价（devRate / tkMin / tkMax / pcPrice / pcTk）
 */
(function () {
  'use strict';
  var AD = window.AgentDiscount;
  var cfg = { mode: 'add', agentId: '', agentName: '', ownerName: '杭州阳光采购管理咨询有限公司' };
  var renewOf = '';
  function $(id) { return document.getElementById(id); }
  function val(id) { var el = $(id); return el ? Number(el.value) || 0 : 0; }
  function billMode() { var r = document.querySelector('input[name="billMode"]:checked'); return r ? r.value : 'token'; }
  function base() {
    return billMode() === 'perCall' ? { price: val('pcPrice'), tokens: val('pcTk') } : { rate: val('devRate'), tkMin: val('tkMin'), tkMax: val('tkMax') };
  }
  function agentName() {
    if (cfg.agentName) return cfg.agentName;
    var el = document.querySelector('input[placeholder="请输入产品名称"]');
    return el && el.value.trim() ? el.value.trim() : '';
  }

  var CSS = '' +
    '.dc-box [hidden]{display:none!important}' +
    '.dc-box{margin-top:var(--spacing-lg);padding:16px 18px;border:1px solid #fde1d6;border-radius:12px;background:#fffaf7}' +
    '.dc-switch{display:flex;align-items:center;gap:10px;cursor:pointer;font-size:14px;color:#1e293b}' +
    '.dc-switch input{width:16px;height:16px}' +
    '.dc-switch span{font-size:12px;color:var(--text-muted)}' +
    '.dc-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:var(--spacing-md);margin-top:14px}' +
    '.dc-inline{display:flex;align-items:center;gap:6px;white-space:nowrap}' +
    '.dc-check{margin-top:10px;padding:10px 12px;border-radius:8px;font-size:13px;line-height:1.7;background:#f8fafc;color:#475569}' +
    '.dc-check.ok{background:#ecfdf5;color:#047857}.dc-check.bad{background:#fef2f2;color:#b91c1c}' +
    '.dc-cur{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-bottom:12px;padding:10px 12px;border-radius:10px;background:#fff;border:1px solid #fde1d6;font-size:13px;color:#334155}' +
    '.dc-cur b{color:#c2410c}.dc-cur .acts{display:flex;gap:8px}' +
    '.dc-st{display:inline-flex;margin-left:6px;padding:1px 8px;border-radius:999px;font-size:12px;font-weight:650;background:#eef3fb;color:#2456d4}' +
    '.dc-st.pend{background:#fff4de;color:#a16207}.dc-st.on{background:#e5f8f0;color:#07845b}' +
    '.dc-lock{margin-bottom:var(--spacing-md);padding:10px 14px;border-radius:8px;background:#fff7ed;border:1px solid #fed7aa;color:#9a3412;font-size:13px;line-height:1.7}' +
    '.dc-box .pricing-desc{margin-top:12px}';

  function html() {
    return '<div class="dc-box" id="dcBox">' +
      '<div id="dcCur"></div>' +
      '<label class="dc-switch"><input type="checkbox" id="dcOn"/><b>设置限时折扣</b><span>选填 · 最长 ' + AD.MAX_DAYS + ' 天，到期自动恢复原价</span></label>' +
      '<div id="dcFields" hidden>' +
        '<div class="dc-grid">' +
          '<div class="form-item" id="dcPerCallItem"><label class="form-label">折后价<span style="color:red;">*</span></label><div class="dc-inline"><input class="input" id="dcPrice" type="number" min="0.01" max="99999" step="0.01" style="width:120px" placeholder="如 1000"/> 彩豆/次</div><span class="form-hint" id="dcPriceHint">须低于原价</span></div>' +
          '<div class="form-item" id="dcTokenItem"><label class="form-label">折扣<span style="color:red;">*</span></label><div class="dc-inline"><input class="input" id="dcRate" type="number" min="0.1" max="9.9" step="0.1" style="width:90px" placeholder="如 5"/> 折</div><span class="form-hint">0.1–9.9 折，换算率与预估区间按比例折算</span></div>' +
          '<div class="form-item"><label class="form-label">开始日期<span style="color:red;">*</span></label><input class="input" id="dcStart" type="date"/></div>' +
          '<div class="form-item"><label class="form-label">结束日期<span style="color:red;">*</span></label><input class="input" id="dcEnd" type="date"/></div>' +
        '</div>' +
        '<div class="dc-check" id="dcCheck">填写折扣后自动核验成本底线</div>' +
        '<div class="pricing-desc"><h4>折扣说明</h4>' +
          '<div class="desc-row"><span>1.</span><span>原价即上方定价，市场和详情页同时展示原价与折后价；折扣期间原价与计费方式不能修改。</span></div>' +
          '<div class="desc-row"><span>2.</span><span>成本底线：折后价 × 80% 不低于单次预估算力成本（按 Token 计费即折后换算率 × 80% ≥ 0.1 彩豆/千 token）。</span></div>' +
          '<div class="desc-row"><span>3.</span><span>折扣随审核生效：审核期间按原价，审核通过后在开始日期生效；' + (cfg.mode === 'add' ? '新上架智能体审核时会一并核对原价是否合理。' : '可提前结束或续期。') + '</span></div>' +
          '<div class="desc-row"><span>4.</span><span>用户按折后价扣费，您的收入与结算按实际扣除的彩豆计算；新用户免费体验与套餐赠送次数照常使用。</span></div>' +
        '</div>' +
      '</div>' +
    '</div>';
  }

  function refreshMode() {
    var pc = billMode() === 'perCall';
    $('dcPerCallItem').hidden = !pc; $('dcTokenItem').hidden = pc;
    var b = base();
    $('dcPriceHint').textContent = b.price ? '原价 ' + b.price.toLocaleString() + ' 彩豆/次' : '须低于上方的每次价格';
    check();
  }
  function input() {
    var pc = billMode() === 'perCall';
    return {
      agentId: cfg.agentId, agentName: agentName(), owner: 'developer', ownerName: cfg.ownerName,
      billMode: pc ? 'perCall' : 'token', base: base(),
      price: pc ? Number($('dcPrice').value) : undefined,
      rate: pc ? undefined : Math.round(Number($('dcRate').value) * 10) / 100,
      start: $('dcStart').value, end: $('dcEnd').value, isNewListing: cfg.mode === 'add', renewOf: renewOf
    };
  }
  function check() {
    if (!$('dcOn').checked) return;
    var box = $('dcCheck'), q = AD.quote(input());
    var filled = billMode() === 'perCall' ? $('dcPrice').value : $('dcRate').value;
    if (!filled) { box.className = 'dc-check'; box.textContent = '填写折扣后自动核验成本底线'; return; }
    box.className = 'dc-check ' + (q.ok ? 'ok' : 'bad');
    box.textContent = (q.ok ? '✓ ' : '⚠ ') + q.msg;
  }
  function lockPrice(lock) {
    ['devRate', 'tkMin', 'tkMax', 'pcPrice', 'pcTk'].forEach(function (id) { if ($(id)) $(id).disabled = lock; });
    document.querySelectorAll('input[name="billMode"]').forEach(function (r) { r.disabled = lock; });
    var note = $('dcLock');
    if (lock && !note) {
      note = document.createElement('div'); note.id = 'dcLock'; note.className = 'dc-lock';
      $('chargeDetail').insertBefore(note, $('chargeDetail').firstChild);
    }
    if (note) {
      note.hidden = !lock;
      if (lock) { var d = AD.openFor(cfg.agentId); note.textContent = '当前有' + AD.STATE[AD.state(d)].label + '的限时折扣（' + AD.fold(d.rate) + '，' + d.start + ' 至 ' + d.end + '），折扣期间原价与计费方式不能修改；如需调整，请先提前结束折扣。'; }
    }
  }
  function renderCurrent() {
    var cur = $('dcCur');
    if (cfg.mode !== 'edit') { cur.innerHTML = ''; return; }
    var list = AD.openList(cfg.agentId);
    lockPrice(list.length > 0);
    if (!list.length) { cur.innerHTML = ''; $('dcOn').disabled = false; return; }
    var hasPending = list.some(function (d) { return AD.state(d) === 'pending'; });
    cur.innerHTML = list.map(function (d) {
      var s = AD.state(d);
      return '<div class="dc-cur"><span>' + (d.renewOf ? '续期申请' : '当前折扣') + ' <b>' + AD.fold(d.rate) + '</b>' + (d.billMode === 'perCall' ? '（' + d.price + ' 彩豆/次）' : '') + ' · ' + d.start + ' 至 ' + d.end +
        '<span class="dc-st ' + AD.STATE[s].cls + '">' + AD.STATE[s].label + '</span></span>' +
        '<span class="acts">' + (s === 'pending' ? '<button type="button" class="btn btn-sm btn-outline" data-dc="withdraw" data-id="' + d.id + '">撤回申请</button>'
          : '<button type="button" class="btn btn-sm btn-outline" data-dc="end" data-id="' + d.id + '">提前结束</button>' + (hasPending ? '' : '<button type="button" class="btn btn-sm btn-primary" data-dc="renew" data-id="' + d.id + '">续期</button>')) + '</span></div>';
    }).join('');
    $('dcOn').checked = false; $('dcOn').disabled = true; $('dcFields').hidden = true;
  }
  function onCurClick(e) {
    var b = e.target.closest('[data-dc]'); if (!b) return;
    var d = AD.find(b.getAttribute('data-id')); if (!d) return;
    var act = b.getAttribute('data-dc');
    if (act === 'end' || act === 'withdraw') {
      if (!confirm(act === 'end' ? '提前结束折扣？结束后立即恢复原价。' : '撤回这次折扣申请？')) return;
      AD.endEarly(d.id, '开发者'); renewOf = ''; renderCurrent();
      toast(act === 'end' ? '折扣已结束，已恢复原价' : '已撤回折扣申请');
      return;
    }
    var r = AD.renewDraft(d.id);
    renewOf = r.renewOf;
    $('dcOn').disabled = false; $('dcOn').checked = true; $('dcFields').hidden = false;
    if (r.billMode === 'perCall') $('dcPrice').value = r.price; else $('dcRate').value = AD.num(r.rate * 10);
    $('dcStart').value = r.start; $('dcEnd').value = r.end;
    refreshMode();
    $('dcFields').scrollIntoView({ block: 'center', behavior: 'smooth' });
  }
  function toast(msg) {
    if (window.showToast) return window.showToast(msg, '✓');
    var t = document.createElement('div');
    t.textContent = msg;
    t.style.cssText = 'position:fixed;left:50%;top:80px;transform:translateX(-50%);z-index:2000;padding:10px 18px;border-radius:10px;background:#172b4d;color:#fff;font-size:13px';
    document.body.appendChild(t); setTimeout(function () { t.remove(); }, 2200);
  }

  window.DiscountForm = {
    init: function (opts) {
      for (var k in opts) cfg[k] = opts[k];
      if (!document.getElementById('dcStyle')) { var st = document.createElement('style'); st.id = 'dcStyle'; st.textContent = CSS; document.head.appendChild(st); }
      var anchor = $('chargeError');
      var wrap = document.createElement('div'); wrap.innerHTML = html();
      anchor.parentNode.insertBefore(wrap.firstChild, anchor);
      $('dcStart').min = AD.TODAY; $('dcEnd').min = AD.TODAY;
      $('dcOn').addEventListener('change', function () { $('dcFields').hidden = !this.checked; if (this.checked && !$('dcStart').value) { $('dcStart').value = AD.TODAY; $('dcEnd').value = AD.addDays(AD.TODAY, 29); } refreshMode(); });
      ['dcPrice', 'dcRate', 'dcStart', 'dcEnd', 'devRate', 'tkMin', 'tkMax', 'pcPrice', 'pcTk'].forEach(function (id) { if ($(id)) $(id).addEventListener('input', function () { refreshMode(); }); });
      document.querySelectorAll('input[name="billMode"]').forEach(function (r) { r.addEventListener('change', refreshMode); });
      $('dcCur').addEventListener('click', onCurClick);
      renderCurrent();
      refreshMode();
    },
    enabled: function () { return $('dcOn').checked; },
    // 提交前校验：返回错误文案（空字符串表示通过或未开启）
    validate: function () {
      if (!$('dcOn').checked) return '';
      try { AD.validate(input()); return ''; } catch (e) { return e.message; }
    },
    submit: function () { return $('dcOn').checked ? AD.submit(input(), '开发者') : null; }
  };
})();
