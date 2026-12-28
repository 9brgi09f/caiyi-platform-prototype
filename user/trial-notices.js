(function () {
  const admin = location.pathname.includes('/admin/');
  const first = document.querySelector('.notification-card');
  const T = window.Trial;
  function card(title, body, time, link, label, unread = true) {
    const el = document.createElement('div');
    el.className = 'notification-card trial-notice' + (unread ? ' unread' : '');
    el.innerHTML = '<div class="notification-content"><div class="notification-title"></div><div class="notification-desc"></div><div class="notification-time"></div></div><div class="notification-tag"><a class="btn btn-sm btn-outline"></a></div>';
    el.querySelector('.notification-title').textContent = title;
    el.querySelector('.notification-desc').textContent = body;
    el.querySelector('.notification-content').style.overflowWrap = 'anywhere';
    el.querySelector('.notification-time').textContent = time;
    const a = el.querySelector('a'); a.href = link; a.textContent = label;
    first.before(el);
  }
  function refresh() {
    document.querySelectorAll('.trial-notice').forEach(n => n.remove());
    const account = T.rules().accounts[T.SELF];
    const decisions = account?.decisions || [];
    const manage = 'org-type-list.html?tab=account';
    if (admin) {
      T.pending().forEach(r => {
        const url = manage+'&trial=pending&agent='+encodeURIComponent(r.agent)+'&request='+encodeURIComponent(r.request);
        card('免费试用申请 · 待审核','张敏（138****1234）申请试用「'+r.name+'」。',T.stamp(r.time),url,'去处理');
      });
      decisions.forEach(d => {
        const title = d.decision === 'approved' ? '已通过' : '已驳回';
        card('免费试用申请 · '+title,'张敏（138****1234） · '+(d.name||'历史账号申请')+(d.reason?' · 驳回原因：'+d.reason:''),T.stamp(d.time),manage,'账号管理',false);
      });
    } else {
      const a = T.account(), B = window.BeanPlan;
      const detail = agent => agent ? 'agent-view.html?id='+encodeURIComponent(agent)+'&from=square' : 'agent-square.html';
      decisions.forEach(d => {
        const label = d.name ? '「'+d.name+'」' : '历史账号申请 · ';
        if (d.decision === 'approved') {
          card('免费试用申请已通过',label+'已恢复 '+d.count+' 次免费体验，有效至 '+T.stamp(d.end)+'。',T.stamp(d.time),detail(d.agent),'去使用');
        } else {
          card('免费试用申请已驳回',label+'驳回原因：'+d.reason,T.stamp(d.time),detail(d.agent),'查看详情');
        }
      });
      const priceUrl = 'pricing.html?auth=' + B.getWs();
      const plans = B.activePlans().filter(p => p.expireAt >= T.stamp(Date.now()).slice(0,10));
      const due = T.reminders(plans);
      if (a.reset && !decisions.some(d => d.decision === 'approved' && d.time === a.start)) card('免费次数已重置','每个智能体恢复 '+a.count+' 次免费额度，有效至 '+T.stamp(a.end)+'。',T.stamp(a.start),'agent-square.html','去使用');
      if (due.some(n => n.type === 'trial')) card('免费体验已到期','本批体验额度已到期，单独获批的智能体按各自截止时间使用。',T.stamp(a.end),'agent-square.html','查看广场');
      due.filter(n=>n.type==='agentTrial').forEach(n=>card('免费体验已到期','「'+n.name+'」的体验期已结束。',n.date,detail(n.agent),'查看详情'));
      function plan(type, days, end, date, unread) {
        const cycle = type === 'year' ? '年付' : '月付';
        card(cycle+'套餐还有 '+days+' 天到期','套餐将于 '+end+' 到期，届时未使用的套餐彩豆和另赠次数将清零。',date,priceUrl+'&cycle='+type,'查看套餐',unread);
      }
      due.filter(n => n.type === 'year' || n.type === 'month').forEach(n => plan(n.type,n.days,n.date,T.stamp(Date.now()).slice(0,10),true));
      // 和通知列表中其他历史消息一样，保留各提醒节点的已读样例。
      plan('month',7,'2026-10-31','2026-10-24 09:00',false);
      plan('year',7,'2026-08-31','2026-08-24 09:00',false);
      plan('year',30,'2026-08-31','2026-08-01 09:00',false);
      card('免费体验已到期','7 天体验期已结束，未使用次数已清零。','2026-06-18 10:00','agent-square.html','申请试用',false);
    }
    const [all,unread] = document.querySelectorAll('.tab-nav .tab-btn');
    all.textContent='全部 ('+document.querySelectorAll('.notification-card').length+')';
    unread.textContent='未读 ('+document.querySelectorAll('.notification-card.unread').length+')';
    if(unread.classList.contains('active')) unread.click();
  }
  window.addEventListener('pageshow',refresh);
  window.addEventListener('storage',e=>{if(e.key==='caiyi.trial.v1')refresh();});
})();
