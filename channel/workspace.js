(() => {
  'use strict';
  const R=window.Rewards, root=document.querySelector('#rewards'), dlg=document.querySelector('#rewardDetail');
  const view=root.dataset.view, qs=new URLSearchParams(location.search);
  const mine=R.mine(), rules='../user/help-center.html?s=rules&id=channel';
  const titles=['推广注册用户','付费用户','付费彩豆','收益彩豆'];
  const hints=['按审核通过时间','个人和单位分别去重','实付对应的基础彩豆','消费返利减去冲正'];
  const h=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const fmt=n=>(n/100).toLocaleString('zh-CN',{minimumFractionDigits:2,maximumFractionDigits:2});
  const name=c=>c.role==='个人'?c.name+'（个人）':c.owner+' · '+c.name;
  const kind=x=>x.type==='personal'?'个人':'单位';
  const btn=(text,action,key='',cls='link')=>`<button type="button" class="${cls}" data-action="${action}" data-key="${h(key)}">${text}</button>`;
  const options=(pairs,selected)=>pairs.map(([id,v])=>`<option value="${h(id)}" ${id===selected?'selected':''}>${h(v)}</option>`).join('');
  const badge=(s,text)=>`<span class="tag ${s}">${h(text||R.statuses[s])}</span>`;
  const pair=(a,b)=>`${h(a)}<small>${h(b)}</small>`;
  const details=rows=>'<dl class="info">'+rows.map(([k,v])=>'<dt>'+h(k)+'</dt><dd>'+h(v)+'</dd>').join('')+'</dl>';
  const wallet=c=>`../user/balance.html?ws=${c.role==='个人'?'personal':'org'}&source=reward`;
  const user=R.find(R.subjects,mine[0]);
  if(view!=='admin'){
    document.querySelector('.top-bar-avatar').textContent=user.name[0];
    document.querySelector('.top-bar-user span').textContent=user.name;
  }
  const linkFor=c=>new URL('../user/register-select.html?invite_code='+encodeURIComponent(c.code),location.href).href;
  const table=(head,rows)=>`<div class="table-frame" tabindex="0"><table><thead><tr>${head.map(v=>'<th>'+v+'</th>').join('')}</tr></thead><tbody>${rows.map(row=>'<tr>'+row.map(v=>'<td>'+v+'</td>').join('')+'</tr>').join('')||`<tr><td class="empty" colspan="${head.length}">暂无符合条件的记录</td></tr>`}</tbody></table></div>`;
  let db, key=qs.get('identity'), metric=3, range='7', start='', end=R.TODAY, tab=qs.get('tab')||'channels', q='', status='', timer;
  const channel=id=>R.find(db.channels,id);
  const buyer=id=>R.find(db.links,id);
  const getOrder=id=>R.find(db.orders,id);
  const own=()=>db.channels.filter(c=>mine.includes(c.id) && c.code);
  function tip(s) {
    const el=document.createElement('div');
    el.className='cr-tip'; el.role='status'; el.textContent=s;
    document.querySelector('.cr-tip')?.remove();
    document.body.append(el);
    clearTimeout(timer); timer=setTimeout(()=>el.remove(),3200);
  }
  function popup(title,body,footer='') {
    dlg.innerHTML='<div class="row"><h3>'+title+'</h3><button type="button" aria-label="关闭" class="close-x" data-action="close">×</button></div>'+body+
      '<div class="danger" role="alert"></div>'+(footer?'<div class="foot">'+footer+'</div>':'');
    if(!dlg.open) dlg.showModal();
  }
  function applyPage(){
    const selves=R.subjects.filter(s=>mine.includes(s.id));
    const state=id=>db.channels.find(x=>x.id===id);
    if(!mine.includes(key)) key=selves.find(s=>!state(s.id)||state(s.id).status==='rejected')?.id||mine[0];
    const current=state(key), s=R.find(selves,key);
    const selectable=!current||current.status==='rejected';
    const org=s.wallet==='org';
    const scope=org?'本人使用专属单位邀请码推广，返利归单位所有，全体成员共用。':'个人推广所得归个人所有，仅限本人在平台内消费。';
    root.innerHTML=`<div class="row"><h1>申请新增身份</h1><a href="../user/register-select.html">注册新机构类型 ↗</a></div>
    <section class="box"><div class="row"><h3>渠道方</h3><a href="${rules}" target="_blank">渠道推广规则 ↗</a></div>
    <p>邀请用户注册，对方消费套餐或加油包彩豆后，按对应实付金额的 3% 获得返利彩豆。</p>
    <div class="fields"><b>选择申请身份</b>${selves.map(a=>`<label class="option"><input name="identity" type="radio" value="${a.id}" ${key===a.id?'checked':''}><span><b>${a.owner}</b><small>${a.role==='个人'?'个人账号':a.name+' · 单位'+a.role}</small></span>${state(a.id)?badge(state(a.id).status):''}</label>`).join('')}
    <div class="notice">${scope}</div>
    ${current?.reason?'<div class="danger">'+(current.status==='disabled'?'停用':'驳回')+'原因　'+h(current.reason)+'</div>':''}
    ${selectable?`<label>申请说明（选填）<textarea id="remark" rows="3" maxlength="200" placeholder="可填写计划推广的场景"></textarea></label>
    <label><input id="consent" type="checkbox"> 已阅读并同意 <a href="${rules}" target="_blank">《渠道推广规则》</a></label>`:
    current.code?'<p>专属邀请码　'+current.code+'</p>':'<p>申请已提交，审核结果将通过站内信通知。</p>'}</div>
    <div class="foot"><a class="ghost" href="../user/index.html">返回工作台</a>${selectable?btn('提交申请','apply',key,'action'):current.code?`<a class="action" href="index.html?identity=${key}">进入渠道看板</a>`:''}</div></section>`;
  }
  function dayBefore(end,n) {
    const d=new Date(end+'T00:00:00Z'); d.setUTCDate(d.getUTCDate()-n);
    return d.toISOString().slice(0,10);
  }
  function orderLabel(o){
    return o.left===o.granted?'尚未消费':o.left?'部分消费':'已用完';
  }
  function rewardTable(lines){
    return table(['入账时间','渠道方名称','被邀请方','关联订单','扣减彩豆','分摊实付','收益彩豆','操作'],
      lines.map(x=>[x.time,h(channel(x.channel).name),h(buyer(x.link).name),pair(x.order,getOrder(x.order).label),
        fmt(x.beans),'¥'+fmt(x.principal),x.skipped?'停用期不返利':`<span class="${x.reward<0?'danger':'positive'}">${x.reward>0?'+':''}${fmt(x.reward)}</span>`,btn('查看计算','line',x.id)]));
  }
  function dashboard(){
    const choices=own();
    if(!choices.length) {
      root.innerHTML='<section class="box"><h2>渠道看板</h2><p>审核通过后可查看推广数据。</p><a href="onboard.html">查看渠道方申请 →</a></section>';
      return;
    }
    if(!choices.some(c=>c.id===key)) key=choices[0].id;
    const c=channel(key), active=c.status==='active';
    if(range!=='custom'){ end=R.TODAY; start=range==='all'?'':dayBefore(end,+range-1); }
    const data=R.report(db,key,start,end);
    const recordLabel=c.role==='个人'?'个人渠道方':c.name+' · '+c.role;
    const walletLink=c.role==='子账号'?'返利归单位共有':`<a href="${wallet(c)}">${c.wallet==='org'?'单位共有':'个人'}返利余额 ${fmt(R.balance(db,c.wallet))} ↗</a>`;
    const values=[data.links.length,data.buyers.length,fmt(data.paid),fmt(data.reward)];
    const rows=[data.links,data.buyers,data.orders,data.lines][metric];
    let body;
    if(metric===0) body=table(['被邀请方','类型','渠道方名称','邀请码','注册通过时间','关系状态'],
      rows.map(l=>[h(l.name),kind(l),c.name,c.code,l.decidedAt,badge(c.status,active?'已绑定':'渠道已停用')]));
    if(metric===1) body=table(['付费用户','类型','区间订单数','付费彩豆','最近支付时间','操作'],rows.map(l=>{
      const orders=data.orders.filter(o=>o.link===l.id);
      return [h(l.name),kind(l),orders.length,fmt(R.sum(orders,'paid')),orders[0].time,btn('查看订单','buyer',l.id)];
    }));
    if(metric===2) body=table(['支付时间','订单号','被邀请方','商品','付费彩豆','赠送彩豆','使用进度','操作'],
      rows.map(o=>[o.time,o.id,h(buyer(o.link).name),o.label,fmt(o.paid),fmt(o.granted-o.paid),orderLabel(o),btn('订单详情','order',o.id)]));
    if(metric===3) body=rewardTable(rows);
    root.innerHTML=`<div class="row"><h1>渠道看板</h1><div class="group">
    <select aria-label="切换渠道身份" id="switch">${options(choices.map(c=>[c.id,name(c)]),key)}</select><a href="onboard.html">申请新增身份</a></div></div>
    <section class="box share row">
    <div class="owner"><div class="group"><h3>${c.owner}</h3>${badge(c.status)}</div><p>${recordLabel}　${walletLink}</p></div>
    <div class="divider"></div><div><small>专属邀请码</small><strong>${c.code}</strong></div>
    ${active?`<div class="group">${btn('复制邀请码','copy',c.code,'ghost')}${btn('复制链接','copy',linkFor(c),'ghost')}${btn('邀请二维码','qr','','action')}</div>`:'<p>已暂停新增邀请和返利，历史记录与余额保留。</p>'}
    </section>
    <div class="row"><div class="group dates"><select id="period" aria-label="时间范围">${options([['7','近 7 天'],['30','近 30 天'],['all','全部时间'],['custom','自定义日期']],range)}</select>
    ${range==='custom'?`<input id="from" type="date" aria-label="起始日期" value="${start}" max="${R.TODAY}"> 至 <input id="to" type="date" aria-label="结束日期" value="${end}" max="${R.TODAY}">${btn('查询','dates','','ghost')}`:
      '<span class="rule">'+(start||'开通日')+' 至 '+end+'</span>'}</div><div class="group"><a href="${rules}" target="_blank">返利规则 ↗</a>${btn('消息通知','notes')}</div></div>
    <section class="metrics">${titles.map((title,i)=>`<button class="metric ${i===metric?'selected':''}" aria-pressed="${i===metric}" data-action="metric" data-key="${i}">${title}<b>${values[i]}</b><small>${hints[i]}</small></button>`).join('')}</section>
    <section class="box"><div class="row"><h3>${titles[metric]}明细</h3><span class="rule">共 ${rows.length} 条</span></div>
    ${metric===3?'<p class="rule">仅统计本人推广所得，按实际消费对应的实付金额返利 3%。</p>':''}
    ${trend()}${body}</section>`;
  }
  function trend() {
    if(!start||start===end||start<dayBefore(end,30)) return '';
    const points=[];
    for(let i=0;dayBefore(end,i)>=start;i++){
      const day=dayBefore(end,i), d=R.report(db,key,day,day);
      points.unshift([day,[d.links.length,d.buyers.length,d.paid,d.reward][metric]]);
    }
    const max=Math.max(1,...points.map(p=>Math.abs(p[1])));
    return '<div class="plot">'+points.map(([day,value])=>{
      const v=metric>=2?fmt(value):value;
      return `<div class="bar" tabindex="0" aria-label="${day.slice(5)} · ${v}"><i style="height:${Math.abs(value)*77/max}%;position:relative;${value<0?'background:#c63e51':''}">${points.length<=10 && value?'<span style="left:50%;transform:translateX(-50%)">'+v+'</span>':''}</i></div>`;
    }).join('')+'</div><div class="axis"><span>'+start.slice(5)+'</span><span>按日统计</span><span>'+end.slice(5)+'</span></div>';
  }
  function adminPage(){
    const pending=db.requests.filter(r=>r.status==='pending').length;
    const tabs=[['channels','渠道方列表'],['requests','申请审核'+(pending?' ('+pending+')':'')],['links','邀请关系'],['lines','返利记录']];
    if(!tabs.some(x=>x[0]===tab)) tab='channels';
    const matches=(...items)=>items.join(' ').toLowerCase().includes(q.toLowerCase());
    let body;
    if(tab==='channels') body=table(['渠道方名称','返利归属','账号类型','邀请码','状态','操作'],
      db.channels.filter(c=>c.code && (!status||status===c.status) && matches(name(c),c.code)).map(c=>[
        c.name,h(c.owner),c.role,c.code,badge(c.status),`<div class="group">${btn('查看','channel',c.id)}${c.status==='active'?btn('停用','disable',c.id,'danger'):btn('启用','enable',c.id)}</div>`]));
    if(tab==='requests') body=table(['申请时间','申请人','申请身份','返利归属','审核状态','操作'],
      db.requests.filter(r=>matches(name(channel(r.key)),r.id,channel(r.key).code)).map(r=>{
        const c=channel(r.key);
        return [r.time,c.name,c.role,c.owner,badge(r.status,r.status==='active'?'已通过':''),btn(r.status==='pending'?'审核':'查看','request',r.id)];
      }));
    if(tab==='links') body=table(['被邀请方','类型','渠道方名称','返利归属','邀请码','注册通过时间','状态'],
      db.links.filter(l=>l.status==='bound'&&matches(l.name,name(channel(l.channel)),channel(l.channel).code)).map(l=>{
        const c=channel(l.channel);
        return [h(l.name),kind(l),c.name,c.owner,c.code,l.decidedAt,badge(c.status,c.status==='active'?'已绑定':'渠道已停用')];
      }));
    if(tab==='lines') body=rewardTable(db.lines.filter(x=>matches(x.id,x.call,x.order,buyer(x.link).name,name(channel(x.channel)))));
    root.innerHTML=`<div class="row"><h2>渠道管理</h2><a href="${rules}" target="_blank">渠道推广规则 ↗</a></div>
    <section class="box"><div class="row head"><div class="tabs">${tabs.map(([id,title])=>btn(title,'tab',id,id===tab?'on':'')).join('')}</div>
    <a href="org-type-list.html?tab=audit">注册审核 →</a></div>
    <form class="group" id="search"><input type="search" id="keyword" aria-label="关键词" placeholder="${tab==='lines'?'渠道方、被邀请方或单号':'名称、邀请码或申请号'}" value="${h(q)}">
    ${tab==='channels'?'<select id="filter" aria-label="渠道状态">'+options([['','全部状态'],['active','已启用'],['disabled','已停用']],status)+'</select>':''}
    <button class="action">查询</button>${btn('重置','tab',tab,'ghost')}</form>
    ${body}</section>`;
  }
  function render() {
    db=R.read();
    if(view==='admin') adminPage();
    if(view==='apply') applyPage();
    if(view==='dashboard') dashboard();
  }
  function showLine(id) {
    const l=R.find(db.lines,id), c=channel(l.channel), o=getOrder(l.order);
    popup(l.reverse?'返利冲正':'返利计算',details([
      ['渠道方名称',c.name],['返利归属',c.owner],['被邀请方',buyer(l.link).name],
      ['消费单号',l.call],['支付订单',l.order+' · '+o.label],
      ['订单实付 / 到账彩豆','¥'+fmt(o.paid)+' / '+fmt(o.granted)],
      ['本次扣减彩豆',fmt(l.beans)],['本次分摊实付','¥'+fmt(l.principal)],
      ['返利流水',l.id],...(l.reverse?[['原流水',l.reverse]]:[]),['收益彩豆',fmt(l.reward)]
    ])+'<div class="notice">'+(l.skipped?'消费时渠道已停用，本笔不返利。':'按订单累计有效分摊实付 × 3% 取两位小数，再减去此前已返净额。')+'</div>',btn('查看订单','order',o.id,'ghost'));
  }
  function showRequest(id) {
    const r=R.find(db.requests,id), c=channel(r.key);
    popup('渠道方申请',details([['申请号',id],['渠道方名称',c.name],['账号类型',c.role],['返利归属',c.owner],
       ['申请时间',r.time],['申请说明',r.remark||'—'],...(r.reason?[['驳回原因',r.reason]]:[])]),
       r.status==='pending'?btn('驳回','reject',id,'ghost')+btn('审核通过','approve',id,'action'):'');
  }
  const reason=()=>dlg.querySelector('textarea')?.value||'';
  function commit(fn,message) {
    R.change(fn);
    dlg.close();render();tip(message);
  }
  const actions={
    close:()=>dlg.close(),
    apply:id=>{
      if(!document.querySelector('#consent').checked) return tip('请先阅读并同意渠道推广规则');
      const text=document.querySelector('#remark').value;
      commit(state=>R.apply(state,id,text),'申请已提交');
    },
    metric:id=>{metric=+id; render();root.querySelector('.metric.selected').focus({preventScroll:true});},
    tab:id=>{tab=id;q=status='';history.replaceState(null,'','?tab='+id);render();},
    dates:()=>{
      const a=document.querySelector('#from').value,b=document.querySelector('#to').value;
      if(!a||!b||a>b||b>R.TODAY) return tip('请选择有效的起止日期');
      start=a;end=b;render();
    },
    copy:async value=>{
      try{await navigator.clipboard.writeText(value);tip('已复制');}
      catch{popup('复制邀请信息','<p>'+h(value)+'</p>');}
    },
    qr:()=>{
      const c=R.byCode(R.read(),channel(key).code), code=window.qrcode(0,'M');
      code.addData(linkFor(c));code.make();
      const svg=code.createSvgTag({cellSize:5,margin:20,scalable:true});
      popup('邀请注册','<div class="qr">'+svg+'</div><p style="text-align:center">'+h(name(c))+' · '+c.code+'</p>',
        '<a class="ghost" href="'+h(linkFor(c))+'">打开注册页</a><a class="action" download="'+c.code+'.svg" href="data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg)+'">保存二维码</a>');
    },
    notes:()=>popup('渠道消息',db.notes.filter(n=>n.channel===key).map(n=>'<div style="margin-top:16px"><small>'+n.time+'</small>'+h(n.text)+'</div>').join('')||'<p>暂无消息</p>'),
    buyer:id=>popup('付费订单',R.report(db,key,start,end).orders.filter(o=>o.link===id).map(o=>'<p style="margin-top:16px">'+o.label+' · '+fmt(o.paid)+' 彩豆　'+btn(o.id,'order',o.id)+'</p>').join('')),
    order:id=>{
      const o=getOrder(id);
      popup('订单详情',details([['订单号',id],['被邀请方',buyer(o.link).name],['商品',o.label],['支付时间',o.time],
        ['实付','¥'+fmt(o.paid)],['到账彩豆（含赠送）',fmt(o.granted)],['已用彩豆',fmt(o.granted-o.left)],
        ['累计有效分摊实付','¥'+fmt(o.eligible)],['累计收益彩豆',fmt(o.returned)]])+
        (o.left===o.granted?'<p class="notice">本单尚未消费，暂无返利。</p>':db.lines.filter(l=>l.order===id).map(l=>'<p>'+btn(l.id+' · '+l.time+' · '+fmt(l.reward)+' 彩豆','line',l.id)+'</p>').join('')));
    },
    line:showLine,
    channel:id=>{
      const c=channel(id),all=R.report(db,id);
      popup('渠道方详情',details([['渠道方名称',c.name],['返利归属',c.owner],['身份',c.role],['邀请码',c.code],['状态',R.statuses[c.status]],
        ['推广注册',all.links.length],['付费用户',all.buyers.length],['付费彩豆',fmt(all.paid)],['收益彩豆',fmt(all.reward)],...(c.reason?[['原因',c.reason]]:[])]));
    },
    request:showRequest,
    approve:id=>commit(s=>R.review(s,id,true),'已通过，专属邀请码已生成'),
    reject:id=>popup('驳回申请','<label>驳回原因<textarea required rows="3" maxlength="200"></textarea></label>',btn('取消','close','','ghost')+btn('确认驳回','rejectNow',id,'action')),
    rejectNow:id=>commit(s=>R.review(s,id,false,reason()),'申请已驳回'),
    disable:id=>popup('停用渠道方','<p>仅停用 '+h(name(channel(id)))+' 的邀请与新增返利，保留余额、原关系和历史记录。</p><label>停用原因<textarea required rows="3" maxlength="200"></textarea></label>',btn('取消','close','','ghost')+btn('确认停用','stop',id,'action')),
    stop:id=>commit(s=>R.toggle(s,id,false,reason()),'已停用'),
    enable:id=>popup('启用渠道方','<p>原邀请码和邀请关系恢复生效，停用期间的消费不补发返利。</p>',btn('取消','close','','ghost')+btn('确认启用','resume',id,'action')),
    resume:id=>commit(s=>R.toggle(s,id,true),'已启用')
  };
  document.addEventListener('click',e=>{
    const b=e.target.closest('[data-action]');
    if(!b||(!root.contains(b)&&!dlg.contains(b))) return;
    try{ actions[b.dataset.action](b.dataset.key); }
    catch(error){ if(dlg.open) dlg.querySelector('[role=alert]').textContent=error.message;else tip(error.message); }
  });
  root.addEventListener('submit',e=>{
    e.preventDefault();q=document.querySelector('#keyword').value.trim();status=document.querySelector('#filter')?.value||'';render();
  });
  root.addEventListener('change',e=>{
    const el=e.target;
    if(el.name==='identity'||el.id==='switch') {
      key=el.value; history.replaceState(null,'','?identity='+key);render();
    } else if(el.id==='period') {
      range=el.value; if(!start) start=dayBefore(end,6);render();
    }
  });
  window.addEventListener('storage',e=>{if(e.key===R.KEY){dlg.close();render();}});
  window.addEventListener('pageshow',e=>{if(e.persisted)render();});
  render();
  if(view==='admin' && db.requests.some(r=>r.id===qs.get('request'))) showRequest(qs.get('request'));
})();
