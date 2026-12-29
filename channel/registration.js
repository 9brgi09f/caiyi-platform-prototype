(() => {
  'use strict';
  const R=window.Rewards, qs=new URLSearchParams(location.search), code=qs.get('invite_code')||'';
  const $=id=>document.getElementById(id);
  if($('auditTableBody')) {
    const db=R.read(), body=$('auditTableBody');
    const rows=db.links.filter(l=>l.submitted);
    if(!rows.length) return;
    const stats={all:0,pending:0,rejected:0,approved:0};
    function decide(row,ok){
      const reason=ok?'':prompt('请填写注册驳回原因');
      if(reason===null) return;
      if(ok && !confirm('确认通过该注册申请？仅启用中的邀请码可建立渠道关系。')) return;
      try {
        const l=R.change(s=>R.activate(s,row.id,ok,reason));
        if(l.status==='unbound') alert('注册已通过，渠道已停用，未绑定邀请关系。');
        location.reload();
      } catch(e){alert(e.message);}
    }
    for(const l of rows.reverse()){
      const c=R.find(db.channels,l.channel);
      const tr=document.createElement('tr');
      const st=l.status==='bound'||l.status==='unbound'?'approved':l.status;
      tr.dataset.auditStatus=st;
      stats[st]++; stats.all++;
      for (const text of [l.time,l.type==='org'?l.name:'个人实名申请','—',l.label,l.contact,l.phone,
        ({pending:'待审核',bound:'已通过 · 已绑定',rejected:'已驳回',unbound:'已通过 · 未绑定'})[l.status]]) tr.insertCell().textContent=text;
      const sub=document.createElement('small');
      sub.style.cssText='display:block;color:#4266ae';
      sub.textContent='渠道方 '+c.name+' · '+c.code;
      tr.cells[1].appendChild(sub);
      const actions=tr.insertCell();
      if(st==='pending') for(const ok of [true,false]){
        const b=document.createElement('button');
        b.type='button';b.textContent=ok?'通过':'驳回';b.className='btn btn-sm '+(ok?'btn-primary':'btn-outline');
        b.onclick=()=>decide(l,ok);actions.appendChild(b);
      } else { actions.textContent=l.reason||'—'; }
      body.prepend(tr);
    }
    document.querySelectorAll('[data-audit-filter]').forEach(b=>{
      b.textContent=b.textContent.replace(/\d+/,n=>+n+stats[b.dataset.auditFilter]);
    });
    const count=document.querySelector('#tabBtn-audit .tab-count');
    count.textContent=+count.textContent+stats.pending;
    document.querySelectorAll('.audit-stats .stat-value').forEach((el,i)=>el.textContent=+el.textContent+[stats.pending,stats.approved,stats.rejected,stats.all][i]);
    return;
  }
  if(code) document.querySelectorAll('a[href*="register-form"],a[href*="register-select"]').forEach(a=>{
    const url=new URL(a.href); url.searchParams.set('invite_code',code);a.href=url.href;
  });
  const field=$('inviteCode');
  if(!field) return;
  window.changeChannelType=()=>{
    const target=new URL(window.CaiyiFriendRegistration.nextUrl('register-select.html'),location.href);
    if(field.value.trim())target.searchParams.set('invite_code',field.value.trim());
    location.href=target.href;
  };
  field.value=code;
  function validate(){
    const val=field.value.trim(), hint=$('inviteBanner');
    hint.style.display=val?'block':'none';
    if(!val) return true;
    try{
      const c=R.byCode(R.read(),val);
      hint.textContent='邀请方　'+(c.role==='个人'?c.name:c.owner+' · '+c.name);
      hint.style.color='#2456d4';return true;
    }catch(e){hint.textContent=e.message;hint.style.color='#bf3939';return false;}
  }
  validate();field.addEventListener('input',validate);
  // 原型仅保存脱敏展示值和去重标识，实际关联由服务端认证主体 ID 决定。
  window.saveChannelRegistration=async type=>{
    if(!field.value.trim())return true;
    if(!validate()){field.focus();return false;}
    try{
      const phone=$('phone').value.trim(),personal=type==='individual';
      const org=$('orgName')?.value.trim()||'', raw=personal?phone:$('creditCode').value.trim().toUpperCase();
      const contact=document.querySelector('input[placeholder="请输入真实姓名"]')?.value.trim()||'用户';
      const name=personal?contact.slice(0,1)+'**':org;
      const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(raw));
      const token=Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join('');
      const buyer=personal&&phone==='13900001234'?'personal':!personal&&raw==='91440101MA9W2XYZ3K'?'org':token;
      if(buyer==='personal'||buyer==='org'||(!personal&&org==='示例科技有限公司')) throw new Error('已有主体不支持补绑渠道，请清空邀请码');
      const info={buyer,name,type:personal?'personal':'org',phone:phone.slice(0,3)+'****'+phone.slice(-4)};
      const link=R.change(db=>{
        const l=R.register(db,field.value,info);
        return Object.assign(l,{submitted:true,contact:contact.slice(0,1)+'**',label:$('typeBadge')?.textContent||'个人用户'});
      });
      sessionStorage.setItem('cy.latestInvite',JSON.stringify(link));
      return true;
    }catch(e){showToast(e.message,field);return false;}
  };
})();
