// 体验按平台个人账号归属。原型账号 ID 在机构/个人视图间共享，不用脱敏手机号作为主键。
(function (root) {
  'use strict';
  const DAY = 86400000, KEY = 'caiyi.trial.v1', SELF = 'person-zhang';
  const stamp = ms => new Date(ms + 8 * 3600000).toISOString().slice(0, 16).replace('T', ' ');
  function read() {
    return JSON.parse(localStorage.getItem(KEY)) || { count: 3, accounts: {}, changes: [] };
  }
  function save(s) { localStorage.setItem(KEY, JSON.stringify(s)); }
  function nextMonth(now) {
    const dt = new Date(now + 8 * 3600000);
    return Date.UTC(dt.getUTCFullYear(), dt.getUTCMonth() + 1, 1) - 8 * 3600000;
  }
  function rules(now = Date.now()) {
    const s = read();
    if (s.pending && now >= s.pending.at) {
      s.count = s.pending.count;
      s.pending = null;
      save(s);
    }
    return s;
  }
  function schedule(value, now = Date.now()) {
    if (!/^\d+$/.test(String(value)) || !Number.isSafeInteger(+value)) throw Error('请输入非负整数');
    const s = rules(now);
    s.pending = { at: nextMonth(now), count: +value };
    s.changes.unshift({ time: stamp(now), count: +value, date: stamp(s.pending.at).slice(0,10) });
    save(s);
  }
  function grant(s, id, now, manual) {
    const old = s.accounts[id];
    const a = { start: now, end: now + 7 * DAY, count: s.count, used: {}, history: old ? old.history : [] };
    if (old) a.history.push({ start: old.start, end: old.end, count: old.count, used: old.used, batches: old.batches, requested: old.requested });
    a.reset = manual;
    a.decisions = old?.decisions || [];
    s.accounts[id] = a;
    save(s);
    return a;
  }
  function account(id = SELF, now = Date.now()) {
    const s = rules(now);
    return s.accounts[id] || grant(s, id, now, false);
  }
  // 账号首次发放的额度为默认值，后续单项申请独立记录，互不覆盖。
  function batch(a, agent) {
    return a.batches?.[agent] || { start:a.start, end:a.end, count:a.count, used:a.used[agent] || 0 };
  }
  function balance(agent, id = SELF, now = Date.now()) {
    const b = batch(account(id, now), agent), expired = now >= b.end;
    return { expired, left: expired ? 0 : Math.max(0, b.count - b.used), total:b.count, end:b.end, until:stamp(b.end) };
  }
  function use(agent, now = Date.now()) {
    if (!balance(agent, SELF, now).left) return false;
    const s = read(), a = s.accounts[SELF];
    if (a.batches?.[agent]) a.batches[agent].used++;
    else a.used[agent] = (a.used[agent] || 0) + 1;
    save(s);
    return true;
  }
  function findAgent(agent) {
    return root.CYMarket?.agents.find(x => x.id === agent && x.pv != null);
  }
  function pending(id = SELF) {
    return Object.values(read().accounts[id]?.pending || {}).sort((x,y) => y.time - x.time);
  }
  function eligibility(agent, now = Date.now()) {
    if (!findAgent(agent)) return 'closed';
    const s = rules(now), a = s.accounts[SELF];
    if (a?.pending?.[agent]) return 'pending';
    if (!s.count) return 'closed';
    return balance(agent,SELF,now).left ? 'active' : 'eligible';
  }
  function apply(agent, now = Date.now()) {
    if (eligibility(agent, now) !== 'eligible') return false;
    const s = read(), a = s.accounts[SELF];
    s.serial = (s.serial || 0) + 1;
    (a.pending ||= {})[agent] = { agent, name:findAgent(agent).name, request:now+'-'+s.serial, time:now };
    save(s);
    return true;
  }
  // 原型首页仅调整所选智能体，保留其他申请及已完成的审核记录。
  function resetDemo(agent, now = Date.now()) {
    const s = rules(now), item = findAgent(agent);
    if (!item || !s.count) throw Error('当前智能体未开放免费体验');
    const a = s.accounts[SELF] || grant(s, SELF, now, false);
    if (a.pending) delete a.pending[agent];
    (a.batches ||= {})[agent] = { name:item.name, start:now - 7*DAY, end:now, count:s.count, used:0, demoExpired:true };
    save(s);
  }
  function checkCount(s, expected) {
    if (expected !== s.count || !s.count) throw Error('当前免费次数已变更或已关闭，请重新核对配置');
  }
  // 处理申请与写入结果共用一次保存，通知从留存的处理记录生成。
  function review(id, agent, request, decision, reason, expected, now = Date.now()) {
    const s = rules(now), a = s.accounts[id], entry = a?.pending?.[agent];
    if (!request || !entry || entry.request !== request) throw Error('申请已处理或已失效，请刷新后查看');
    const record = { agent, name:entry.name, request, requested:entry.time, time:now, decision };
    if (decision === 'rejected') {
      record.reason = String(reason || '').trim();
      if (!record.reason) throw Error('请填写驳回原因');
    } else if (decision === 'approved') {
      checkCount(s, expected);
      if (!findAgent(agent)) throw Error('该智能体已停止提供试用');
      record.previous = batch(a,agent);
      record.count = s.count;
      record.end = now + 7*DAY;
      (a.batches ||= {})[agent] = { name:entry.name, start:now, end:record.end, count:s.count, used:0 };
    } else throw Error('请选择审核结果');
    delete a.pending[agent];
    (a.decisions ||= []).unshift(record);
    save(s);
    return a;
  }
  function reset(id, expected, now = Date.now()) {
    const s = rules(now);
    if (Object.keys(s.accounts[id]?.pending || {}).length) throw Error('该账号有待审核的试用申请，请先处理申请');
    checkCount(s, expected);
    return grant(s, id, now, true);
  }
  function reminders(plans, now = Date.now()) {
    const a = account(SELF, now), out = [], today = stamp(now).slice(0,10);
    if (!plans.length && a.count && !a.demoExpired && now >= a.end) out.push({ type:'trial', date:stamp(a.end) });
    if (!plans.length) {
      for (const [agent, b] of Object.entries(a.batches || {})) {
        if (!b.demoExpired && now >= b.end) out.push({type:'agentTrial', agent, name:b.name, date:stamp(b.end)});
      }
    }
    plans.forEach(p => {
      const days = (Date.parse(p.expireAt.slice(0,10)) - Date.parse(today)) / DAY;
      if (days === 7 || (p.cycle === 'year' && days === 30)) out.push({ type:p.cycle, days, date:p.expireAt });
    });
    return out;
  }
  root.Trial = { SELF, stamp, rules, nextMonth, schedule, account, balance, use, pending, eligibility, apply, review, reset, resetDemo, reminders };
})(window);
