/**
 * 服务中心原型共享模型：常见问题 / 帮助文档 / 规则中心
 * - 内容：caiyi.servicecenter.v1（运营端修改后保存；初始数据来自 service-center-content.js）
 * - 门户顶栏「服务中心」下拉：ServiceCenter.mountMenu(el, { active })
 * 原型业务日期与彩豆模型一致（2026-11-18），用于判断规则版本是否生效。
 */
(function () {
  'use strict';

  var KEY = 'caiyi.servicecenter.v1';
  var TODAY = '2026-11-18';
  var NAV_MAX = 16;
  var SECTIONS = {
    faq: { key: 'faq', title: '常见问题', desc: '汇总使用彩翼平台最常见的问题与处理建议。' },
    docs: { key: 'docs', title: '帮助文档', desc: '平台操作指南与各智能体的使用手册。' },
    rules: { key: 'rules', title: '规则中心', desc: '平台现行规则与协议，可查看每份规则的历史版本。' }
  };
  var DYNAMIC_IDS = ['bean-plan'];
  // 被业务流程引用、需要用户勾选同意的规则：不能下架或删除
  var REFERENCED = { 'bean-plan': '支付确认页', agreement: '注册与登录页', privacy: '注册与登录页' };

  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function stamp() { var d = new Date(); return TODAY + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes()); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function uid(prefix) { return prefix + Date.now().toString(36) + Math.floor(Math.random() * 1e4).toString(36); }

  // ---------- 状态 ----------
  function seed() {
    var d = window.SC_DEFAULT;
    if (!d) throw new Error('服务中心默认内容未加载');
    var st = { version: 2, pricingUpdate: 1, channelUpdate: 1, trialUpdate: 3, contactPair: true, faq: clone(d.faq), docs: clone(d.docs), rules: clone(d.rules), log: [] };
    ['faq', 'docs', 'rules'].forEach(function (s) {
      st[s].groups.forEach(function (g, i) { g.order = i + 1; });
      st[s].items.forEach(function (it, i) {
        it.order = i + 1;
        if (it.on === undefined) it.on = true;
        if (!it.updatedAt) it.updatedAt = '2026-11-10 10:00';
        if (!it.updatedBy) it.updatedBy = '管理员';
      });
    });
    return st;
  }
  var memory = null;
  function load() {
    if (memory) return memory;
    try {
      var raw = localStorage.getItem(KEY);
      if (raw) {
        var st = JSON.parse(raw);
        if (st && st.version === 2 && st.faq && st.docs && st.rules) {
          if (!st.channelUpdate) {
            const old = st.rules.items.find(r => r.id === 'channel');
            const latest = seed().rules.items.find(r => r.id === 'channel');
            if (old && !old.versions.some(v=>v.version==='V2.0')) {
              old.versions.push(latest.versions.find(v=>v.version==='V2.0'));
              if (old.title==='渠道商合作规则') old.title = old.nav = latest.title;
            }
            const beans=st.faq.items.find(r=>r.id==='beans');
            if (beans?.updatedAt==='2026-11-10 10:00') beans.html=seed().faq.items.find(r=>r.id==='beans').html;
            st.channelUpdate=1;
            memory=st; save();
          }
          if (st.trialUpdate !== 3) {
            const defaults = seed();
            const find = (o, section, id) => o[section].items.find(x => x.id === id);
            if (!find(st,'docs','subscription')) st.docs.items.unshift(find(defaults,'docs','subscription'));
            for (const [section,id] of [['faq','contact'],['faq','pricing'],['docs','start']]) {
              const old = find(st,section,id);
              if (old && old.updatedAt === '2026-11-10 10:00') old.html = find(defaults,section,id).html;
            }
            const rule = find(st,'rules','billing');
            const guide = find(st,'docs','subscription');
            if (guide?.updatedAt === '2026-11-10 10:00') guide.html = find(defaults,'docs','subscription').html;
            const draft = find(defaults,'rules','billing').versions.find(v => v.version === 'V1.2');
            const saved = rule?.versions.find(v => v.version === 'V1.2');
            if (rule && !saved) rule.versions.push(draft);
            else if (saved && saved.publishedAt === draft.publishedAt && saved.note === draft.note) saved.html = draft.html;
            st.trialUpdate = 3;
            memory = st;
            save();
          }
          if (!st.contactPair) {
            const contact = st.faq.items.find(it => it.id === 'contact');
            if (contact && contact.updatedAt === '2026-11-10 10:00') {
              contact.html = window.SC_DEFAULT.faq.items.find(it => it.id === 'contact').html;
            }
            st.contactPair = true;
            memory = st;
            save();
          }
          if (!st.pricingUpdate) {
            const defaults=seed();
            for(const [section,ids] of [['faq',['pricing','contact']],['docs',['subscription','members','beans','buy']]]){
              for(const id of ids){
                const saved=st[section].items.find(x=>x.id===id);
                if(saved?.updatedAt==='2026-11-10 10:00') saved.html=defaults[section].items.find(x=>x.id===id).html;
              }
            }
            const rule=st.rules.items.find(x=>x.id==='bean-plan');
            if(rule){
              const list=defaults.rules.items.find(x=>x.id==='bean-plan').versions;
              const latest=rule.versions.slice().sort((a,b)=>cmpVer(b.version,a.version))[0];
              const next=list.find(v=>v.version==='V2.2');
              if(latest && latest.html==null){
                latest.html=list.find(v=>v.version==='V2.1').html;
              }
              if(latest && cmpVer(latest.version,next.version)>=0){
                const [major,minor]=parseVer(latest.version);
                next.version='V'+major+'.'+(minor+1);
              }
              rule.versions.push(next);
            }
            st.pricingUpdate=1;
            memory=st;save();
          }
          memory = st; return memory;
        }
      }
    } catch (_) { /* 使用默认内容 */ }
    memory = seed();
    return memory;
  }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(memory)); return true; } catch (_) { return false; }
  }
  function reset() { memory = seed(); try { localStorage.removeItem(KEY); } catch (_) { /* ignore */ } return memory; }
  function log(module, action, target, by) {
    var st = load();
    st.log.unshift({ time: stamp(), module: module, action: action, target: target, by: by || '管理员' });
    if (st.log.length > 200) st.log.length = 200;
  }

  // ---------- 查询 ----------
  function sec(s) { if (!SECTIONS[s]) throw new Error('无效的板块'); return load()[s]; }
  function groups(s) {
    return sec(s).groups.slice().sort(function (a, b) { return a.order - b.order; });
  }
  function byOrder(a, b) { return a.order - b.order; }
  // 门户可见条目：按分组顺序 → 组内顺序；all=true 时含下架
  function items(s, all) {
    var gs = groups(s), out = [];
    gs.forEach(function (g) {
      sec(s).items.filter(function (it) { return it.groupId === g.id && (all || it.on); })
        .sort(byOrder).forEach(function (it) { out.push(it); });
    });
    return out;
  }
  function find(s, id) {
    return sec(s).items.filter(function (it) { return it.id === id; })[0] || null;
  }
  function strip(html) { return String(html || '').replace(/<[^>]+>/g, ' ').replace(/\{\{[^}]+\}\}/g, ' '); }
  function agentOf(id) {
    var M = window.CYMarket;
    return M && M.agents ? M.agents.filter(function (a) { return a.id === id; })[0] || null : null;
  }
  // 智能体手册：关联智能体资料，all=false 时只返回展示中的
  function manuals(all) {
    return load().docs.manuals.filter(function (m) { return all || m.on; }).map(function (m) {
      var a = agentOf(m.agentId);
      return Object.assign({}, m, {
        id: 'manual-' + m.agentId, groupId: 'manual',
        title: a ? a.name : m.fileName.replace(/\.pdf$/i, ''),
        nav: a ? a.name : m.fileName.replace(/\.pdf$/i, ''),
        agent: a
      });
    });
  }

  // ---------- 规则版本 ----------
  function parseVer(v) {
    var m = /^V(\d+)\.(\d+)$/.exec(String(v || '').trim());
    return m ? [Number(m[1]), Number(m[2])] : null;
  }
  function cmpVer(a, b) {
    var x = parseVer(a), y = parseVer(b);
    return x[0] - y[0] || x[1] - y[1];
  }
  function versions(ruleId) {
    var r = find('rules', ruleId);
    return r ? r.versions.slice().sort(function (a, b) { return cmpVer(b.version, a.version); }) : [];
  }
  // 现行版本：已生效（生效日 ≤ 今天）中版本号最高的
  function currentVersion(ruleId) {
    return versions(ruleId).filter(function (v) { return v.effectiveDate <= TODAY; })[0] || null;
  }
  function pendingVersion(ruleId) {
    var list = versions(ruleId).filter(function (v) { return v.effectiveDate > TODAY; });
    return list.length ? list[list.length - 1] : null;
  }
  // 某版本的有效区间（用于历史版本说明）
  function versionRange(ruleId, ver) {
    var asc = versions(ruleId).filter(function (v) { return v.effectiveDate <= TODAY; }).reverse();
    for (var i = 0; i < asc.length; i++) {
      if (asc[i].version === ver) {
        var next = asc[i + 1];
        return { from: asc[i].effectiveDate, to: next ? prevDay(next.effectiveDate) : '' };
      }
    }
    return null;
  }
  function prevDay(d) {
    var p = d.split('-').map(Number), x = new Date(p[0], p[1] - 1, p[2] - 1);
    return x.getFullYear() + '-' + pad(x.getMonth() + 1) + '-' + pad(x.getDate());
  }
  function nextMinor(ruleId) {
    var top = versions(ruleId)[0], p = top ? parseVer(top.version) : [1, -1];
    return 'V' + p[0] + '.' + (p[1] + 1);
  }
  function versionHtml(ruleId, v) {
    if (!v) return '';
    if (v.html == null) {
      var r = find('rules', ruleId), B = window.BeanPlan;
      if (r && r.dynamic === 'beanRules' && B && B.rulesHtml) return B.rulesHtml(true);
      return '';
    }
    return v.html;
  }

  // ---------- 搜索 ----------
  function searchText(s, it) {
    if (s === 'rules') {
      var cv = currentVersion(it.id) || pendingVersion(it.id);
      return it.title + ' ' + it.nav + ' ' + strip(versionHtml(it.id, cv));
    }
    if (it.groupId === 'manual') {
      var a = it.agent;
      return it.title + ' ' + it.fileName + ' ' + (a ? a.desc : '');
    }
    return it.title + ' ' + (it.nav || '') + ' ' + strip(it.html);
  }
  function listFor(s) { return s === 'docs' ? items('docs').concat(manuals()) : items(s); }
  function search(s, kw) {
    var k = String(kw || '').trim().toLowerCase();
    var list = listFor(s);
    if (!k) return list;
    return list.filter(function (it) { return searchText(s, it).toLowerCase().indexOf(k) > -1; });
  }

  // ---------- 正文渲染（占位符） ----------
  function ratioRange(list) {
    var rs = list.map(function (p) { return p.ratio; }).filter(function (r) { return r > 0; });
    if (!rs.length) return '0%';
    var lo = Math.min.apply(null, rs), hi = Math.max.apply(null, rs);
    return lo === hi ? hi + '%' : lo + '%–' + hi + '%';
  }
  function plansTable(B, cycle) {
    var cfg = B.loadCfg(), list = B.salePlans(cycle, cfg);
    if (!list.length) return '<p>暂无在售' + B.cycleLabel(cycle) + '套餐。</p>';
    var isYear = cycle === 'year';
    var hasGift = list.some(function (p) { return p.giftAgents.length; });
    var th = '<th></th>' + list.map(function (p) { return '<th>' + esc(p.name) + '</th>'; }).join('');
    var row = function (label, fn, strong) {
      return '<tr><td>' + (strong ? '<strong>' + label + '</strong>' : label) + '</td>' +
        list.map(function (p) { var v = fn(p); return '<td>' + (strong ? '<strong>' + v + '</strong>' : v) + '</td>'; }).join('') + '</tr>';
    };
    return '<div class="tbl"><table><thead><tr>' + th + '</tr></thead><tbody>' +
      row(isYear ? '年付价格' : '月付价格', function (p) { return B.money(p.price, 0); }) +
      row('账号数', function (p) { return p.accounts+' 个'; }) +
      row('赠送彩豆', function (p) { return B.fmtBeans(p.gift) + '（' + p.ratio + '%）'; }) +
      row(isYear ? '全年可用彩豆' : '当月可用彩豆', function (p) { return B.fmtBeans(p.total); }, true) +
      (hasGift ? row('另赠智能体', function (p) { return p.giftAgents.length ? esc(B.giftAgentText(p.giftAgents)) : '—'; }) : '') +
      row('适用对象', function (p) { return esc(p.audience || '—'); }) +
      '</tbody></table></div>';
  }
  function boostersTable(B) {
    return '<div class="tbl">'+B.boosterTable(B.loadCfg())+'</div>';
  }
  var IMGS = {
    'qr-mp': { src: 'assets/help/qr-mp.jpg', alt: '彩翼官方公众号二维码' }
  };
  function render(html, opts) {
    opts = opts || {};
    var B = window.BeanPlan, base = opts.assetBase || '';
    return String(html || '').replace(/\{\{\s*([\w-]+)(?::([\w-]+))?\s*\}\}/g, function (m, k, arg) {
      if (k === 'trial') {
        const count = window.Trial ? Trial.rules().count : 3;
        return count ? '每个按彩豆计费的智能体可体验 ' + count + ' 次，7 天内有效' : '暂未开放新用户免费体验';
      }
      if (k === 'img' && arg === 'qr-wx') return contactCodes(base);
      if (k === 'img' && IMGS[arg]) return '<img class="qr-img" src="' + base + IMGS[arg].src + '" alt="' + IMGS[arg].alt + '" width="220" height="220" loading="lazy"/>';
      if (!B) return '';
      var cfg = B.loadCfg();
      if (k === 'plans') return plansTable(B, arg === 'month' ? 'month' : 'year');
      if (k === 'boosters') return boostersTable(B);
      if (k === 'login') {
        return cfg.login && cfg.login.on
          ? '每天首次登录赠送 ' + cfg.login.beans + ' 彩豆，每月最多 ' + cfg.login.cap + ' 彩豆'
          : '暂不赠送登录彩豆';
      }
      if (k === 'validity') return B.validityMonths(arg === 'month' ? 'month' : 'year', cfg) + ' 个月';
      if (k === 'ratio') {
        if (arg === 'booster') return B.saleBoosters(cfg).reduce(function (n, b) { return Math.max(n, b.ratio); }, 0) + '%';
        return ratioRange(B.salePlans(arg === 'month' ? 'month' : 'year', cfg));
      }
      return '';
    });
  }

  // 正文白名单：去掉脚本、事件属性与 javascript: 链接（生产需在服务端按白名单过滤）
  var ALLOWED = /^(p|h4|h5|strong|b|em|ul|ol|li|a|div|br|table|thead|tbody|tr|th|td|img|section|span|button|small)$/i;
  function sanitize(html) {
    var s = String(html || '');
    if (typeof DOMParser === 'undefined') {
      return s.replace(/<\s*(script|style|iframe|object|embed)[\s\S]*?<\s*\/\s*\1\s*>/gi, '')
        .replace(/\son\w+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '')
        .replace(/(href|src)\s*=\s*(["'])\s*javascript:[^"']*\2/gi, '$1="#"');
    }
    var doc = new DOMParser().parseFromString('<div>' + s + '</div>', 'text/html');
    var root = doc.body.firstChild;
    (function walk(node) {
      Array.prototype.slice.call(node.childNodes).forEach(function (c) {
        if (c.nodeType === 1) {
          if (!ALLOWED.test(c.tagName)) {
            if (/^(script|style|iframe|object|embed|link|meta)$/i.test(c.tagName)) { c.remove(); return; }
            while (c.firstChild) node.insertBefore(c.firstChild, c);
            c.remove();
            return;
          }
          Array.prototype.slice.call(c.attributes).forEach(function (at) {
            var n = at.name.toLowerCase();
            var keep = n === 'class' || n === 'href' || n === 'src' || n === 'alt' || n === 'width' || n === 'height' || n === 'data-sc-go' || n === 'data-bp-consult' || n === 'type' || n === 'target' || n === 'rel';
            if (!keep || ((n === 'href' || n === 'src') && /^\s*javascript:/i.test(at.value))) c.removeAttribute(at.name);
          });
          walk(c);
        } else if (c.nodeType === 8) c.remove();
      });
    })(root);
    return root.innerHTML;
  }

  // ---------- 运营端：条目与分组 ----------
  function requireText(v, msg) { var t = String(v || '').trim(); if (!t) throw new Error(msg); return t; }
  function saveItem(s, data, by) {
    if (s === 'rules') throw new Error('规则请通过“发布新版本”修改');
    var st = sec(s);
    var title = requireText(data.title, '请填写标题');
    if (title.length > 40) throw new Error('标题不超过 40 个字');
    var nav = String(data.nav || '').trim() || title;
    if (nav.length > NAV_MAX) throw new Error('左侧短标题不超过 ' + NAV_MAX + ' 个字');
    var groupId = s === 'docs' ? 'guide' : data.groupId;
    if (!st.groups.some(function (g) { return g.id === groupId; })) throw new Error('请选择分组');
    var html = sanitize(data.html);
    if (!strip(html).trim() && !/\{\{|<img/.test(html)) throw new Error('请填写正文');
    var dup = st.items.some(function (it) { return it.id !== data.id && it.groupId === groupId && it.title === title; });
    if (dup) throw new Error('同一分组下已有标题“' + title + '”');
    var it = data.id ? find(s, data.id) : null, isNew = !it;
    if (isNew) {
      var maxOrder = st.items.filter(function (x) { return x.groupId === groupId; }).reduce(function (n, x) { return Math.max(n, x.order); }, 0);
      it = { id: uid(s === 'faq' ? 'q' : 'd'), order: maxOrder + 1 };
      st.items.push(it);
    } else if (it.groupId !== groupId) {
      it.order = st.items.filter(function (x) { return x.groupId === groupId; }).reduce(function (n, x) { return Math.max(n, x.order); }, 0) + 1;
    }
    it.groupId = groupId; it.title = title; it.nav = nav; it.html = html;
    it.on = data.on !== false;
    it.updatedAt = stamp(); it.updatedBy = by || '管理员';
    log(SECTIONS[s].title, isNew ? '新增' : '编辑', title, by);
    if (!save()) throw new Error('保存失败，请重试');
    return it;
  }
  function toggleItem(s, id, by) {
    var it = find(s, id); if (!it) throw new Error('条目不存在');
    if (s === 'rules' && it.on && REFERENCED[id]) throw new Error('《' + it.title + '》在' + REFERENCED[id] + '需要用户勾选同意，不能下架');
    it.on = !it.on; it.updatedAt = stamp(); it.updatedBy = by || '管理员';
    log(SECTIONS[s].title, it.on ? '上架' : '下架', it.title, by);
    save(); return it;
  }
  function deleteItem(s, id, by) {
    var st = sec(s), it = find(s, id); if (!it) throw new Error('条目不存在');
    if (s === 'rules' && !canDeleteRule(id)) throw new Error(REFERENCED[id] ? '《' + it.title + '》被' + REFERENCED[id] + '引用，不能删除' : '已生效过的规则不能删除，可以下架');
    st.items = st.items.filter(function (x) { return x.id !== id; });
    log(SECTIONS[s].title, '删除', it.title, by);
    save(); return true;
  }
  function moveItem(s, id, dir, by) {
    var it = find(s, id); if (!it) return false;
    var peers = sec(s).items.filter(function (x) { return x.groupId === it.groupId; }).sort(byOrder);
    var i = peers.indexOf(it), j = i + (dir < 0 ? -1 : 1);
    if (j < 0 || j >= peers.length) return false;
    var t = peers[j].order; peers[j].order = it.order; it.order = t;
    log(SECTIONS[s].title, '调整排序', it.title, by);
    save(); return true;
  }
  function groupEditable(s) { if (s !== 'faq' && s !== 'rules') throw new Error('该板块分组固定'); }
  function saveGroup(s, data, by) {
    groupEditable(s);
    var st = sec(s), name = requireText(data.name, '请填写分组名称');
    if (name.length > 10) throw new Error('分组名称不超过 10 个字');
    if (st.groups.some(function (g) { return g.name === name && g.id !== data.id; })) throw new Error('分组“' + name + '”已存在');
    var g = data.id ? st.groups.filter(function (x) { return x.id === data.id; })[0] : null;
    if (g) { log(SECTIONS[s].title, '重命名分组', g.name + ' → ' + name, by); g.name = name; }
    else {
      g = { id: uid('g'), name: name, order: st.groups.reduce(function (n, x) { return Math.max(n, x.order); }, 0) + 1 };
      st.groups.push(g);
      log(SECTIONS[s].title, '新增分组', name, by);
    }
    if (!save()) throw new Error('保存失败，请重试');
    return g;
  }
  function deleteGroup(s, id, by) {
    var st = sec(s);
    groupEditable(s);
    if (st.items.some(function (it) { return it.groupId === id; })) throw new Error('分组下还有' + (s === 'rules' ? '规则' : '问题') + '，清空后才能删除');
    var g = st.groups.filter(function (x) { return x.id === id; })[0];
    st.groups = st.groups.filter(function (x) { return x.id !== id; });
    if (g) log(SECTIONS[s].title, '删除分组', g.name, by);
    save(); return true;
  }
  function moveGroup(s, id, dir, by) {
    var gs = groups(s), g = gs.filter(function (x) { return x.id === id; })[0];
    var i = gs.indexOf(g), j = i + (dir < 0 ? -1 : 1);
    if (!g || j < 0 || j >= gs.length) return false;
    var t = gs[j].order; gs[j].order = g.order; g.order = t;
    log(SECTIONS[s].title, '调整分组排序', g.name, by);
    save(); return true;
  }
  // ---------- 智能体使用手册：状态、覆盖率、提醒、运营上传 ----------
  var REMIND_GAP_MS = 24 * 3600 * 1000;
  function manualOf(agentId) {
    return load().docs.manuals.filter(function (m) { return m.agentId === agentId; })[0] || null;
  }
  function manualAvailable(agentId) { var m = manualOf(agentId); return !!(m && m.on); }
  function isOfficial(a) {
    var M = window.CYMarket;
    return M && M.source ? M.source(a) === 'official' : a && a.app === 'hosted';
  }
  // 运营端手册表：全部已上架智能体（含未上传）
  function manualRows() {
    var M = window.CYMarket, st = load();
    var reminders = st.docs.reminders || {};
    var agents = M && M.agents ? M.agents : st.docs.manuals.map(function (m) { return { id: m.agentId, name: m.fileName }; });
    return agents.map(function (a) {
      var m = manualOf(a.id);
      return { agent: a, agentId: a.id, official: isOfficial(a), manual: m, status: m ? 'uploaded' : 'missing', reminder: reminders[a.id] || null };
    });
  }
  function manualCoverage() {
    var rows = manualRows();
    return { uploaded: rows.filter(function (r) { return r.manual; }).length, total: rows.length };
  }
  function canRemind(agentId, now) {
    var r = (load().docs.reminders || {})[agentId];
    return !r || (now || Date.now()) - r.at >= REMIND_GAP_MS;
  }
  // 生态伙伴智能体未上传手册：提醒开发方（站内信 + 短信），24 小时内不重复
  function remindManual(agentId, by, now) {
    var a = agentOf(agentId);
    if (!a) throw new Error('智能体不存在');
    if (manualOf(agentId)) throw new Error('该智能体已上传使用手册');
    if (isOfficial(a)) throw new Error('平台官方智能体由运营直接上传手册');
    if (!canRemind(agentId, now)) throw new Error('24 小时内已提醒过，请稍后再试');
    var st = load();
    st.docs.reminders = st.docs.reminders || {};
    st.docs.reminders[agentId] = { at: now || Date.now(), time: stamp(), by: by || '管理员' };
    log('帮助文档', '提醒开发方上传手册', a.name, by);
    if (!save()) throw new Error('操作失败，请重试');
    return st.docs.reminders[agentId];
  }
  var MANUAL_EXT = /\.(pdf|docx?|pptx)$/i, MANUAL_MAX = 200 * 1024 * 1024;
  function fmtSize(bytes) { return bytes >= 1048576 ? (bytes / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(bytes / 1024)) + ' KB'; }
  // 平台官方智能体：运营上传或替换手册（生态伙伴的手册由开发方随变更审核提交）
  function uploadManual(agentId, file, by) {
    var a = agentOf(agentId);
    if (!a) throw new Error('智能体不存在');
    if (!isOfficial(a)) throw new Error('生态伙伴的手册由开发方提交，随智能体变更审核生效');
    if (!file || !file.name) throw new Error('请选择手册文件');
    if (!MANUAL_EXT.test(file.name)) throw new Error('仅支持 pdf、doc、docx、pptx 格式');
    if (!(file.size > 0) || file.size > MANUAL_MAX) throw new Error('文件大小须在 200MB 以内');
    var st = load(), m = manualOf(agentId), isNew = !m;
    if (isNew) { m = { agentId: agentId, on: true }; st.docs.manuals.push(m); }
    m.fileName = file.name; m.size = fmtSize(file.size); m.updatedAt = TODAY;
    log('帮助文档', isNew ? '上传手册' : '替换手册', a.name + '：' + file.name, by);
    if (!save()) throw new Error('上传失败，请重试');
    return m;
  }
  function toggleManual(agentId, by) {
    var m = load().docs.manuals.filter(function (x) { return x.agentId === agentId; })[0];
    if (!m) throw new Error('手册不存在');
    m.on = !m.on;
    var a = agentOf(agentId);
    log('帮助文档', m.on ? '展示手册' : '隐藏手册', a ? a.name : m.fileName, by);
    save(); return m;
  }

  // ---------- 运营端：规则发布 ----------
  function publishRule(ruleId, data, by) {
    var r = find('rules', ruleId); if (!r) throw new Error('规则不存在');
    if (r.dynamic) throw new Error('《' + r.title + '》随彩豆规则配置自动生成新版本');
    var ver = String(data.version || '').trim();
    if (!parseVer(ver)) throw new Error('版本号格式为 V主版本.次版本，如 V1.2');
    var top = versions(ruleId)[0];
    if (top && cmpVer(ver, top.version) <= 0) throw new Error('版本号须高于当前最高版本 ' + top.version);
    var date = String(data.effectiveDate || '').trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error('请选择生效日期');
    if (date < TODAY) throw new Error('生效日期不能早于今天');
    if (versions(ruleId).some(function (v) { return v.effectiveDate > TODAY; })) throw new Error('已有待生效版本，请先撤回后再发布');
    var note = requireText(data.note, '请填写修订说明');
    var html = sanitize(data.html);
    if (!strip(html).trim()) throw new Error('请填写规则正文');
    var v = { version: ver, effectiveDate: date, publishedAt: stamp(), by: by || '管理员', note: note, html: html };
    r.versions.push(v);
    log('规则中心', date > TODAY ? '发布待生效版本' : '发布新版本', '《' + r.title + '》' + ver + '（' + date + ' 生效）', by);
    if (!save()) throw new Error('发布失败，请重试');
    return v;
  }
  function canDeleteRule(ruleId) {
    var r = find('rules', ruleId);
    return !!r && !REFERENCED[ruleId] && !r.dynamic && !currentVersion(ruleId) && !versions(ruleId).some(function (v) { return v.effectiveDate <= TODAY; });
  }
  function ruleMeta(data, selfId) {
    var st = sec('rules');
    var title = requireText(String(data.title || '').replace(/^《|》$/g, ''), '请填写规则名称');
    if (title.length > 30) throw new Error('规则名称不超过 30 个字');
    var nav = String(data.nav || '').trim() || title;
    if (nav.length > NAV_MAX) throw new Error('左侧短标题不超过 ' + NAV_MAX + ' 个字');
    if (!st.groups.some(function (g) { return g.id === data.groupId; })) throw new Error('请选择分组');
    if (st.items.some(function (r) { return r.id !== selfId && r.title === title; })) throw new Error('已有规则《' + title + '》');
    return { title: title, nav: nav, groupId: data.groupId };
  }
  // 新增规则：同时发布首个版本
  function createRule(data, by) {
    var st = sec('rules'), m = ruleMeta(data, null);
    var ver = String(data.version || '').trim();
    if (!parseVer(ver)) throw new Error('版本号格式为 V主版本.次版本，如 V1.0');
    var date = String(data.effectiveDate || '').trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error('请选择生效日期');
    if (date < TODAY) throw new Error('生效日期不能早于今天');
    var note = requireText(data.note, '请填写修订说明');
    var html = sanitize(data.html);
    if (!strip(html).trim()) throw new Error('请填写规则正文');
    var r = {
      id: uid('r'), groupId: m.groupId, title: m.title, nav: m.nav, on: true,
      order: st.items.filter(function (x) { return x.groupId === m.groupId; }).reduce(function (n, x) { return Math.max(n, x.order); }, 0) + 1,
      updatedAt: stamp(), updatedBy: by || '管理员',
      versions: [{ version: ver, effectiveDate: date, publishedAt: stamp(), by: by || '管理员', note: note, html: html }]
    };
    st.items.push(r);
    log('规则中心', '新增规则', '《' + r.title + '》' + ver + '（' + date + ' 生效）', by);
    if (!save()) throw new Error('保存失败，请重试');
    return r;
  }
  // 编辑基本信息（名称、短标题、分组）：不改正文，不生成新版本
  function updateRuleMeta(ruleId, data, by) {
    var r = find('rules', ruleId); if (!r) throw new Error('规则不存在');
    var m = ruleMeta(data, ruleId), old = r.title;
    if (r.groupId !== m.groupId) {
      r.order = sec('rules').items.filter(function (x) { return x.groupId === m.groupId; }).reduce(function (n, x) { return Math.max(n, x.order); }, 0) + 1;
    }
    r.title = m.title; r.nav = m.nav; r.groupId = m.groupId;
    r.updatedAt = stamp(); r.updatedBy = by || '管理员';
    log('规则中心', '编辑基本信息', '《' + old + '》' + (old !== m.title ? ' → 《' + m.title + '》' : ''), by);
    if (!save()) throw new Error('保存失败，请重试');
    return r;
  }
  function withdrawPending(ruleId, by) {
    var r = find('rules', ruleId), p = pendingVersion(ruleId);
    if (!r || !p) throw new Error('没有待生效的版本');
    if (r.versions.length === 1) throw new Error('该规则只有这一个版本，可以直接删除规则');
    r.versions = r.versions.filter(function (v) { return v !== p; });
    log('规则中心', '撤回待生效版本', '《' + r.title + '》' + p.version, by);
    save(); return true;
  }
  // 彩豆规则配置保存后：冻结旧版本正文，生成新版本（当天生效，正文随配置渲染）
  function bumpDynamic(ruleId, frozenHtml, note, by) {
    var r = find('rules', ruleId); if (!r || !r.dynamic) return null;
    r.versions.forEach(function (v) { if (v.html == null) v.html = frozenHtml || ''; });
    var v = { version: nextMinor(ruleId), effectiveDate: TODAY, publishedAt: stamp(), by: by || '管理员', note: note || '彩豆规则配置调整', html: null };
    r.versions.push(v);
    log('规则中心', '自动生成新版本', '《' + r.title + '》' + v.version, by);
    save(); return v;
  }

  // ---------- 门户顶栏「服务中心」下拉 ----------
  var MENU_CSS = '' +
    '.sc-menu{position:relative;display:inline-flex}' +
    '.sc-menu .sc-trigger{display:inline-flex;align-items:center;gap:6px;height:36px;padding:0 12px;border:0;border-radius:999px;background:transparent;color:#3b4d6b;font:inherit;font-size:14px;font-weight:550;cursor:pointer;white-space:nowrap;transition:color .16s,background .16s}' +
    '.sc-menu .sc-trigger svg{width:15px;height:15px;flex-shrink:0}' +
    '.sc-menu .sc-trigger .sc-chev{width:13px;height:13px;transition:transform .18s}' +
    '.sc-menu .sc-trigger:hover,.sc-menu.open .sc-trigger,.sc-menu.active .sc-trigger{color:#2456d4;background:rgba(53,108,246,.07)}' +
    '.sc-menu.open .sc-chev{transform:rotate(180deg)}' +
    '.sc-pop{display:none;position:absolute;top:calc(100% + 8px);right:0;z-index:130;min-width:168px;padding:6px;border-radius:14px;border:1px solid #dce5f4;background:#fff;box-shadow:0 16px 38px rgba(20,42,92,.14)}' +
    '.sc-menu.open .sc-pop{display:block}' +
    '.sc-pop a{display:block;padding:10px 14px;border-radius:10px;color:#24344f;font-size:14px;text-decoration:none;white-space:nowrap}' +
    '.sc-pop a:hover,.sc-pop a:focus-visible{background:#f2f6ff;color:#2456d4;outline:none}' +
    '.sc-pop a.current{color:#2456d4;font-weight:700;background:#edf3ff}';
  var HELP_IC = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9.5"/><path d="M9.3 9.3a2.8 2.8 0 0 1 5.4 1c0 1.9-2.7 2.4-2.7 3.9"/><line x1="12" y1="17.4" x2="12.01" y2="17.4"/></svg>';
  var CHEV_IC = '<svg class="sc-chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="6 9 12 15 18 9"/></svg>';
  function mountMenu(host, opts) {
    opts = opts || {};
    if (!host) return null;
    if (!document.getElementById('scMenuStyle')) {
      var st = document.createElement('style'); st.id = 'scMenuStyle'; st.textContent = MENU_CSS; document.head.appendChild(st);
    }
    var base = opts.base || 'help-center.html';
    var wrap = document.createElement('div');
    wrap.className = 'sc-menu' + (opts.active ? ' active' : '');
    wrap.innerHTML = '<button type="button" class="sc-trigger" aria-haspopup="true" aria-expanded="false">' + HELP_IC + '服务中心' + CHEV_IC + '</button>' +
      '<div class="sc-pop" role="menu">' +
      ['faq', 'docs', 'rules'].map(function (k) {
        return '<a role="menuitem" href="' + base + '?s=' + k + '"' + (opts.active === k ? ' class="current" aria-current="page"' : '') + '>' + SECTIONS[k].title + '</a>';
      }).join('') + '</div>';
    host.parentNode.replaceChild(wrap, host);
    var btn = wrap.querySelector('.sc-trigger');
    var set = function (open) { wrap.classList.toggle('open', open); btn.setAttribute('aria-expanded', String(open)); };
    var hoverable = window.matchMedia && window.matchMedia('(hover:hover)').matches;
    // 可悬停设备：悬停已展开，点击只负责展开（避免“移入展开、点击又收起”）；触屏设备：点击切换
    btn.addEventListener('click', function (e) { e.stopPropagation(); set(hoverable ? true : !wrap.classList.contains('open')); });
    if (hoverable) {
      var t;
      wrap.addEventListener('mouseenter', function () { clearTimeout(t); set(true); });
      wrap.addEventListener('mouseleave', function () { t = setTimeout(function () { set(false); }, 160); });
    }
    document.addEventListener('click', function (e) { if (!wrap.contains(e.target)) set(false); });
    wrap.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') { set(false); btn.focus(); }
      if (e.key === 'ArrowDown' && wrap.classList.contains('open')) {
        e.preventDefault();
        var links = wrap.querySelectorAll('.sc-pop a'), i = Array.prototype.indexOf.call(links, document.activeElement);
        links[(i + 1) % links.length].focus();
      }
    });
    return wrap;
  }

  // ---------- 门户「联系客服」弹窗（首页、智能体广场、定价、服务中心共用） ----------
  var HOTLINE = '020-87150270', HOTLINE_TIME = '工作日 8:30–17:30';
  var CONTACT_CSS = '' +
    '.sc-ct{grid-template-columns:minmax(0,1fr);position:fixed;inset:0;z-index:1300;display:grid;place-items:center;padding:20px}' +
    '.sc-ct-mask{position:absolute;inset:0;background:rgba(15,28,56,.36);backdrop-filter:blur(4px)}' +
    '.sc-ct-card{position:relative;width:min(100%,460px);max-height:calc(100dvh - 40px);overflow-y:auto;border-radius:18px;background:#fff;border:1px solid #dbe5f6;box-shadow:0 24px 60px rgba(20,42,92,.22);overflow-x:hidden;font-family:inherit}' +
    '.sc-ct-hd{display:flex;align-items:center;justify-content:space-between;padding:16px 20px;border-bottom:1px solid #eef2f8}' +
    '.sc-ct-hd h3{margin:0;font-size:17px;color:#172544}' +
    '.sc-ct-x{border:0;background:transparent;font-size:22px;line-height:1;color:#64748b;cursor:pointer;padding:2px 6px}' +
    '.sc-ct-bd{padding:18px 20px 20px;display:grid;gap:14px}' +
    '.sc-ct-row{display:flex;align-items:center;gap:14px;padding:14px 16px;border-radius:14px;background:#f6f9ff;border:1px solid #e3ecfb}' +
    '.sc-ct-row b{display:block;font-size:13px;color:#6b7a96;font-weight:600}' +
    '.sc-ct-row span{display:block;margin-top:2px;font-size:19px;font-weight:750;color:#172544;letter-spacing:.01em}' +
    '.sc-ct-row small{display:block;margin-top:2px;font-size:12px;color:#7b8aa6}' +
    '.sc-pair{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;max-width:418px}' +
    '.sc-pair a{display:flex;flex-direction:column;gap:6px;align-items:center;border:1px solid #e3eaf6;border-radius:14px;padding:10px 6px;background:white;color:#304569;text-decoration:none;font-size:14px;font-weight:600;cursor:zoom-in}' +
    '.sc-pair a:hover{border-color:#809fff}' +
    '.sc-pair a img{display:block;width:100%;height:auto;max-width:176px;aspect-ratio:1;object-fit:contain;margin:0;border:0;border-radius:0}' +
    '@media(max-width:480px){.sc-ct{padding:10px}.sc-ct-card{max-height:calc(100dvh - 20px)}.sc-ct-bd{padding:12px;gap:10px}.sc-pair{gap:8px}}' +
    '.sc-ct-ft{display:flex;gap:10px;justify-content:flex-end;flex-wrap:wrap}' +
    '.sc-ct-ft a,.sc-ct-ft button{display:inline-flex;align-items:center;height:38px;padding:0 16px;border-radius:999px;font:inherit;font-size:14px;font-weight:600;text-decoration:none;cursor:pointer;border:1px solid #c9dbfc;background:#fff;color:#2456d4}' +
    '.sc-ct-ft .solid{border-color:transparent;background:linear-gradient(135deg,#3B82F6,#2563EB);color:#fff}';
  function contactCodes(base) {
    if (typeof document !== 'undefined' && document.head && !document.getElementById('scContactStyle')) {
      var st = document.createElement('style'); st.id = 'scContactStyle'; st.textContent = CONTACT_CSS; document.head.appendChild(st);
    }
    return '<span class="sc-pair">' + [1, 2].map(function (n) {
      var src = esc(base) + 'assets/help/qr-service-' + n + '.png';
      return '<a href="' + src + '" target="_blank" rel="noopener" title="查看原图"><img src="' + src + '" alt="客服 ' + n + ' 企业微信二维码"/>客服 ' + n + '</a>';
    }).join('') + '</span>';
  }
  function openContact(opts) {
    opts = opts || {};
    var old = document.getElementById('scContact'); if (old) old.remove();
    var base = opts.base || '', help = opts.helpUrl || 'help-center.html';
    var wrap = document.createElement('div');
    wrap.id = 'scContact'; wrap.className = 'sc-ct';
    wrap.innerHTML = '<div class="sc-ct-mask" data-close></div>' +
      '<div class="sc-ct-card" role="dialog" aria-modal="true" aria-labelledby="scCtTitle">' +
      '<div class="sc-ct-hd"><h3 id="scCtTitle">联系客服</h3><button type="button" class="sc-ct-x" aria-label="关闭" data-close>×</button></div>' +
      '<div class="sc-ct-bd">' +
      '<div class="sc-ct-row"><div><b>客服热线</b><span>' + HOTLINE + '</span><small>' + HOTLINE_TIME + '</small></div></div>' +
      '<div class="sc-ct-row"><div><b>官方邮箱</b><span style="font-size:16px;overflow-wrap:anywhere"><a style="color:#2456d4" href="mailto:zfcgzxcxb@gz.gov.cn">zfcgzxcxb@gz.gov.cn</a></span></div></div>' +
      '<div><div style="margin:0 0 8px;font-size:14px;font-weight:600">扫码添加企业微信</div>' + contactCodes(base) + '</div>' +
      '<div class="sc-ct-ft"><a href="' + help + '?s=faq&id=contact">更多联系方式</a>' + (opts.consult ? '<button type="button" class="solid" data-ct-consult>提交定制咨询</button>' : '') + '</div>' +
      '</div></div>';
    document.body.appendChild(wrap);
    var close = function () { wrap.remove(); document.removeEventListener('keydown', onKey); };
    var onKey = function (e) { if (e.key === 'Escape') close(); };
    wrap.addEventListener('click', function (e) {
      if (e.target.hasAttribute('data-close')) close();
      if (e.target.hasAttribute('data-ct-consult')) { close(); opts.consult(); }
    });
    document.addEventListener('keydown', onKey);
    wrap.querySelector('.sc-ct-x').focus();
    return wrap;
  }

  window.ServiceCenter = {
    TODAY: TODAY, SECTIONS: SECTIONS, NAV_MAX: NAV_MAX, DYNAMIC_IDS: DYNAMIC_IDS,
    load: load, reset: reset, groups: groups, items: items, find: find, manuals: manuals, listFor: listFor, search: search,
    versions: versions, currentVersion: currentVersion, pendingVersion: pendingVersion, versionRange: versionRange,
    versionHtml: versionHtml, nextMinor: nextMinor, parseVer: parseVer,
    render: render, sanitize: sanitize, esc: esc,
    saveItem: saveItem, toggleItem: toggleItem, deleteItem: deleteItem, moveItem: moveItem,
    saveGroup: saveGroup, deleteGroup: deleteGroup, moveGroup: moveGroup, toggleManual: toggleManual,
    publishRule: publishRule, withdrawPending: withdrawPending, bumpDynamic: bumpDynamic,
    manualOf: manualOf, manualAvailable: manualAvailable, manualRows: manualRows, manualCoverage: manualCoverage,
    canRemind: canRemind, remindManual: remindManual, uploadManual: uploadManual, isOfficialAgent: isOfficial,
    createRule: createRule, updateRuleMeta: updateRuleMeta, canDeleteRule: canDeleteRule, REFERENCED: REFERENCED,
    logs: function () { return load().log.slice(); },
    mountMenu: mountMenu, openContact: openContact, HOTLINE: HOTLINE
  };
})();
