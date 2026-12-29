(() => {
  const R=window.Rewards, admin=location.pathname.includes('/admin/');
  function show(){
    document.querySelectorAll('.channel-notice').forEach(n=>n.remove());
    const anchor=document.querySelector('.notification-card:not(.trial-notice)');
    if(!anchor) return;
    const db=R.read();
    const items=admin?db.requests.filter(r=>r.status==='pending'):db.notes.filter(n=>R.mine().includes(n.channel));
    items.forEach(x=>{
      const c=R.find(db.channels,x.key||x.channel);
      const node=document.createElement('div');
      node.className='notification-card channel-notice unread';
      node.innerHTML='<div class="notification-content"><div class="notification-title"></div><div class="notification-desc"></div><div class="notification-time"></div></div><div class="notification-tag"><a class="btn btn-sm btn-outline"></a></div>';
      node.querySelector('.notification-title').textContent=admin?'渠道方申请 · 待审核':'渠道方 · '+c.owner;
      node.querySelector('.notification-desc').textContent=admin?c.name+'（'+c.role+'）申请成为渠道方，返利归属 '+c.owner:x.text;
      node.querySelector('.notification-time').textContent=x.time;
      const a=node.querySelector('a');
      a.textContent=admin?'去审核':'查看';
      a.href=admin?'channel-list.html?tab=requests&request='+x.id:'channel-promote.html?ws='+(c.role==='个人'?'personal':'org');
      anchor.before(node);
    });
    const [all,unread]=document.querySelectorAll('.tab-nav .tab-btn');
    all.textContent='全部 ('+document.querySelectorAll('.notification-card').length+')';
    unread.textContent='未读 ('+document.querySelectorAll('.notification-card.unread').length+')';
    if(unread.classList.contains('active'))unread.click();
  }
  window.addEventListener('pageshow',show);
  window.addEventListener('storage',e=>{if(e.key===R.KEY)show();});
})();
