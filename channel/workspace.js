(() => {
  'use strict';
  const R=window.Rewards, root=document.querySelector('#rewards'), dlg=document.querySelector('#rewardDetail');
  const view=root.dataset.view, qs=new URLSearchParams(location.search);
  const qr=qs.get('role');
  if(qr==='owner'||qr==='member'){ try{sessionStorage.setItem('userRole',qr);}catch(_){} }
  const userBase=location.pathname.includes('/user/')?'':'../user/';
  const rules=userBase+'help-center.html?s=rules&id=channel';
  const titles=['推广注册用户','付费用户','付费彩豆','收益彩豆'];
  const hints=['按审核通过时间','个人和单位分别去重','实付基础彩豆 · 付款暂不返利','实际消费后按实付 3% 到账'];
  const h=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const fmt=n=>(n/100).toLocaleString('zh-CN',{minimumFractionDigits:2,maximumFractionDigits:2});
  const roleLabel=c=>c.role==='个人'?'个人渠道方':'单位'+c.role;
  const ownerLabel=c=>c.role==='个人'?c.owner+'（个人账户）':c.owner+'（单位共有）';
  const name=c=>c.role==='个人'?c.name+'（个人渠道方）':c.owner+' · '+c.name+'（'+c.role+'）';
  const kind=x=>x.type==='personal'?'个人':'单位';
  const btn=(text,action,key='',cls='link')=>`<button type="button" class="${cls}" data-action="${action}" data-key="${h(key)}">${text}</button>`;
  const options=(pairs,selected)=>pairs.map(([id,v])=>`<option value="${h(id)}" ${id===selected?'selected':''}>${h(v)}</option>`).join('');
  const badge=(s,text)=>`<span class="tag ${s}">${h(text||R.statuses[s])}</span>`;
  const pair=(a,b)=>`${h(a)}<small>${h(b)}</small>`;
  const details=rows=>'<dl class="info">'+rows.map(([k,v])=>'<dt>'+h(k)+'</dt><dd>'+h(v)+'</dd>').join('')+'</dl>';
  const wallet=c=>userBase+'balance.html?ws='+(c.role==='个人'?'personal':'org')+'&source=reward';
  const linkFor=c=>new URL(userBase+'register-select.html?invite_code='+encodeURIComponent(c.code),location.href).href;
  const table=(head,rows)=>`<div class="table-frame" tabindex="0"><table><thead><tr>${head.map(v=>'<th>'+v+'</th>').join('')}</tr></thead><tbody>${rows.map(row=>'<tr>'+row.map(v=>'<td>'+v+'</td>').join('')+'</tr>').join('')||`<tr><td class="empty" colspan="${head.length}">暂无符合条件的记录</td></tr>`}</tbody></table></div>`;

  /* 按当前所在工作台自动确定渠道推广主体（仅个人与单位使用方工作台） */
  function resolveSubjectId() {
    if(root.dataset.subject) return root.dataset.subject;
    const personal=window.BeanPlan?window.BeanPlan.isPersonal():(qs.get('ws')==='personal');
    const member=sessionStorage.getItem('userRole')==='member';
    if(personal) return member?'memberMe':'me';
    return member?'member':'owner';
  }

  let db, key=view==='embedded'?resolveSubjectId():qs.get('identity'), memberScope='all', metric=3, range='7', start='', end=R.TODAY;
  let tab=qs.get('tab')||(view==='admin'?'channels':'overview'), custTab='links', q='', status='', timer;
  const channel=id=>R.find(db.channels,id);
  const buyer=id=>R.find(db.links,id);
  const getOrder=id=>R.find(db.orders,id);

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
  function qrSvg(url, cellSize=5) {
    const code=window.qrcode(0,'M');
    code.addData(url); code.make();
    return code.createSvgTag({cellSize,margin:16,scalable:true});
  }
  function dayBefore(end,n) {
    const d=new Date(end+'T00:00:00Z'); d.setUTCDate(d.getUTCDate()-n);
    return d.toISOString().slice(0,10);
  }
  function orderProgress(o){
    return o.left===o.granted?'<span class="tag pending">尚未消费</span>':o.left?'<span class="tag info">部分消费</span>':'<span class="tag">已用完</span>';
  }
  function orderRewardCell(o){
    if(o.left===o.granted) return '<span class="rule">0.00（消费后到账）</span>';
    return `<span class="positive">+${fmt(o.returned)}</span>`;
  }
  function rewardTable(lines, withOwner=false){
    const head=withOwner
      ?['入账时间','推广成员','渠道身份','返利归属','被邀请方','触发消费单','本次消耗彩豆','折算实付金额','收益彩豆（3%）','操作']
      :['入账时间','推广成员','被邀请方','触发消费单','本次消耗彩豆','折算实付金额','收益彩豆（3%）','操作'];
    return table(head, lines.map(x=>{
      const c=channel(x.channel);
      const rewardCell=x.skipped?'<span class="tag disabled">停用期不返利</span>':`<span class="${x.reward<0?'danger':'positive'}">${x.reward>0?'+':''}${fmt(x.reward)}</span>`;
      const base=[x.time,h(c.name)];
      if(withOwner) base.push(h(roleLabel(c)),h(ownerLabel(c)));
      const srcOrder=getOrder(x.order);
      return base.concat([h(buyer(x.link).name),pair((x.reverse?'冲正 ':'')+x.call,'扣自 '+srcOrder.label+'（'+x.order+'）'),
        fmt(x.beans),'¥'+fmt(x.principal),rewardCell,btn('查看计算','line',x.id)]);
    }));
  }
  function linkTable(rows, withOwner=false){
    const head=withOwner
      ?['被邀请方','被邀请方类型','推广成员','渠道身份','返利归属','邀请码','注册通过时间','状态']
      :['被邀请方','被邀请方类型','推广成员','邀请码','注册通过时间','关系状态'];
    return table(head, rows.map(l=>{
      const c=channel(l.channel);
      const st=badge(c.status,c.status==='active'?'已绑定':'渠道已停用');
      if(withOwner) return [h(l.name),kind(l),h(c.name),h(roleLabel(c)),h(ownerLabel(c)),c.code,l.decidedAt,st];
      return [h(l.name),kind(l),h(c.name),c.code,l.decidedAt,st];
    }));
  }
  function buyerTable(buyers, orders, showPromoter=false){
    const head=showPromoter
      ?['付费用户','被邀请方类型','推广成员','区间订单数','付费彩豆','已到账返利','最近支付时间','操作']
      :['付费用户','被邀请方类型','区间订单数','付费彩豆','已到账返利','最近支付时间','操作'];
    return table(head, buyers.map(l=>{
      const list=orders.filter(o=>o.link===l.id);
      const ret=R.sum(list,'returned');
      const row=[h(l.name),kind(l)];
      if(showPromoter) row.push(h(channel(l.channel).name));
      return row.concat([list.length,fmt(R.sum(list,'paid')),
        ret?`<span class="positive">+${fmt(ret)}</span>`:'<span class="rule">0.00（待消费）</span>',
        list[0].time,btn('查看订单','buyer',l.id)]);
    }));
  }
  function orderTable(orders, showPromoter=false){
    const head=showPromoter
      ?['支付时间','订单号','推广成员','被邀请方','商品','付费彩豆','赠送彩豆','使用进度','已到账返利','操作']
      :['支付时间','订单号','被邀请方','商品','付费彩豆','赠送彩豆','使用进度','已到账返利','操作'];
    return table(head, orders.map(o=>{
      const row=[o.time,o.id];
      if(showPromoter) row.push(h(channel(o.channel).name));
      return row.concat([h(buyer(o.link).name),o.label,fmt(o.paid),fmt(o.granted-o.paid),orderProgress(o),orderRewardCell(o),btn('订单详情','order',o.id)]);
    }));
  }
  function periodBar(orgChannels, isOrgOwner){
    const scopeSel=isOrgOwner && orgChannels.length>1
      ?`<select id="memberScope" aria-label="推广成员筛选">${options([['all','全部成员（单位汇总 · '+orgChannels.length+' 人）']].concat(orgChannels.map(x=>[x.id,x.name+'（'+(x.id===key?'本人 · ':'')+x.role+'）'])),memberScope)}</select>`
      :'';
    return `<div class="group dates">${scopeSel}<select id="period" aria-label="时间范围">${options([['7','近 7 天'],['30','近 30 天'],['all','全部时间'],['custom','自定义日期']],range)}</select>
      ${range==='custom'?`<input id="from" type="date" aria-label="起始日期" value="${start}" max="${R.TODAY}"> 至 <input id="to" type="date" aria-label="结束日期" value="${end}" max="${R.TODAY}">${btn('查询','dates','','ghost')}`:
      '<span class="rule">'+(start||'开通日')+' 至 '+end+'</span>'}</div>`;
  }

  function applyCardHtml(s, current, isPersonal) {
    const selectable=!current || current.status==='rejected';
    const scope=isPersonal
      ?'当前在个人工作台：开通后获得的专属邀请码归本人使用，被邀请方实际消费产生的返利计入「'+s.owner+'」个人彩豆账户，仅限平台内消费。'
      :'当前在'+s.owner+'工作台：开通后由本人（'+s.name+'）持专属邀请码推广，业绩计在本人名下，被邀请方实际消费产生的返利归「'+s.owner+'」单位彩豆共有。';
    const switchTip=isPersonal
      ?'如需代表单位推广（返利归单位共有），请在右上角切换至单位身份后进入「渠道推广」。'
      :'如需以个人名义推广（返利归个人账户），请在右上角切换至「个人用户」后进入「渠道推广」。';
    return `<section class="box">
      <div class="row"><h3>申请开通渠道推广</h3>${current?badge(current.status):'<span class="tag info">固定返利 3% · 消费后到账</span>'}</div>
      <p style="margin-top:6px">邀请新用户或新单位注册；对方购买套餐或加油包并实际消耗彩豆后，按对应实付金额的 3% 实时返还彩豆。</p>
      <div class="fields">
        <div class="option" style="cursor:default;background:#f7faff;border-color:#d4e2fc">
          <span><b>${h(s.owner===s.name?s.name:s.owner+' · '+s.name)}</b><small>申请身份：${h(roleLabel(s))}　·　返利归属：${h(ownerLabel(s))}</small></span>
          ${current?badge(current.status):'<span class="tag info">当前身份</span>'}
        </div>
        <div class="notice">${h(scope)}<br/>${h(switchTip)}</div>
        ${current?.reason?'<div class="danger">驳回原因：'+h(current.reason)+'</div>':''}
        ${selectable?`<label>申请说明 <span class="danger">*</span><textarea id="remark" required rows="3" maxlength="200" placeholder="请填写计划推广的业务场景或客群资源（最多 200 字）"></textarea></label>
        <label><input id="consent" type="checkbox"> 已阅读并同意 <a href="${rules}" target="_blank">《渠道推广规则》</a></label>`:
        '<div class="notice">申请已提交，审核结果将通过站内信通知。审核通过后，本页将自动解锁您的专属邀请码与推广看板。</div>'}
      </div>
      ${selectable?`<div class="foot">${btn('提交申请','apply',key,'action')}</div>`:''}
    </section>`;
  }

  /* 方案 A：工作台内嵌「渠道推广」
     - 个人 / 单位未开通：原地自动锁定当前身份申请（两者界面结构一致）
     - 单位主账号：默认查看全单位推广成员汇总，支持按成员筛选；同时管理本人邀请码
     - 单位子账号 / 个人：仅查看本人推广数据 */
  function embeddedPage(){
    key=resolveSubjectId();
    const s=R.find(R.subjects,key);
    const current=db.channels.find(x=>x.id===key)||null;
    const isPersonal=s.role==='个人';
    const isOrgOwner=!isPersonal && s.role==='主账号';
    const orgChannels=isOrgOwner?db.channels.filter(x=>x.wallet===s.wallet && x.code):[];
    const hasSelf=!!(current && current.code);

    if(!hasSelf && !orgChannels.length){
      root.innerHTML=`<div class="apply-layout">
        <div class="row"><h1>渠道推广</h1><a href="${rules}" target="_blank">渠道推广规则 ↗</a></div>
        <div class="steps-strip">
          <div class="step-pill"><strong>1. 提交开通申请</strong>自动关联当前所在工作台身份，无需重复填写资料</div>
          <div class="step-pill"><strong>2. 平台审核发码</strong>审核通过后本页立即解锁专属邀请码、链接与二维码</div>
          <div class="step-pill"><strong>3. 消费后 3% 实时返利</strong>被邀请方实际消耗彩豆后，返利直接进入本账户彩豆余额</div>
        </div>
        ${applyCardHtml(s,current,isPersonal)}
      </div>`;
      return;
    }

    const activeIds=isOrgOwner
      ?(memberScope==='all' || !orgChannels.some(x=>x.id===memberScope)
          ?orgChannels.map(x=>x.id)
          :[memberScope])
      :[key];
    if(isOrgOwner && memberScope!=='all' && !orgChannels.some(x=>x.id===memberScope)) memberScope='all';
    const isAllView=isOrgOwner && memberScope==='all' && orgChannels.length>1;
    const c=hasSelf?current:orgChannels[0];
    const active=hasSelf && current.status==='active';
    const validTabs=['overview','promote','customers','rewards','notices'];
    if(!validTabs.includes(tab)) tab='overview';
    if(range!=='custom'){ end=R.TODAY; start=range==='all'?'':dayBefore(end,+range-1); }
    const data=activeIds.length>1?R.reportMany(db,activeIds,start,end):R.report(db,activeIds[0],start,end);
    const hideWallet=s.role==='子账号';
    const walletLink=hideWallet
      ?'返利归「'+h(s.owner)+'」单位共有'
      :`<a href="${wallet(s)}">${h(ownerLabel(s))} · 返利余额 ${fmt(R.balance(db,s.wallet))} 彩豆 ↗</a>`;
    const noteIds=isOrgOwner?orgChannels.map(x=>x.id):[key];
    const noteList=db.notes.filter(n=>noteIds.includes(n.channel));
    const navTabs=[
      ['overview','数据看板'],
      ['promote','我的推广'],
      ['customers','推广客户'],
      ['rewards','返利明细'],
      ['notices','消息通知'+(noteList.length?' ('+noteList.length+')':'')]
    ];
    const header=`<div class="row">
      <div class="group"><h1>渠道推广</h1><span class="tag info">${h(s.name)} · ${h(roleLabel(s))}</span>${hasSelf?badge(current.status):badge('pending','本人未开通')}</div>
      <div class="group"><a href="${rules}" target="_blank">返利规则 ↗</a></div>
    </div>
    <div class="box" style="padding:10px 14px;margin:14px 0 16px"><div class="row">
      <div class="tabs">${navTabs.map(([id,label])=>btn(label,'tab',id,id===tab?'on':'')).join('')}</div>
      <span class="rule">${walletLink}</span>
    </div></div>`;

    let sectionHtml='';
    if(tab==='overview'){
      const values=[data.links.length,data.buyers.length,fmt(data.paid),fmt(data.reward)];
      const rows=[data.links,data.buyers,data.orders,data.lines][metric];
      let body;
      if(metric===0) body=linkTable(rows,false);
      if(metric===1) body=buyerTable(rows,data.orders,isAllView);
      if(metric===2) body=orderTable(rows,isAllView);
      if(metric===3) body=rewardTable(rows,false);

      const topShare=hasSelf
        ?`<section class="box share row">
          <div class="owner"><div><small>我的专属邀请码（${h(current.name)}）</small><strong>${h(current.code)}</strong></div><p style="margin-top:4px">返利归属：${h(ownerLabel(current))}${isOrgOwner && orgChannels.length>1?' · 本单位共 '+orgChannels.length+' 名成员参与推广':''}</p></div>
          ${active?`<div class="group">${btn('复制邀请码','copy',current.code,'ghost')}${btn('复制链接','copy',linkFor(current),'ghost')}${btn('邀请二维码','qr','','action')}</div>`:'<p>已暂停新增邀请和返利，历史记录与余额保留。</p>'}
        </section>`
        :`<section class="box share row"><div class="owner"><h3>本单位已有 ${orgChannels.length} 名成员开通渠道推广</h3><p>您作为主账号可在此查看全单位推广汇总，也可以开通自己的专属邀请码参与推广。</p></div>${btn('开通我的邀请码','tab','promote','action')}</section>`;

      const memberSummary=isOrgOwner && orgChannels.length>1
        ?`<section class="box"><div class="row"><h3>本单位成员推广汇总</h3><span class="rule">当前统计区间：${start||'开通日'} 至 ${end}</span></div>
          ${table(['推广成员','角色','邀请码','推广注册','付费用户','付费彩豆','收益彩豆','状态','操作'], orgChannels.map(m=>{
            const md=R.report(db,m.id,start,end);
            return [h(m.name)+(m.id===key?'（本人）':''),h(m.role),m.code,md.links.length,md.buyers.length,fmt(md.paid),`<span class="positive">+${fmt(md.reward)}</span>`,badge(m.status),btn('查看明细','pickMember',m.id)];
          }))}</section>`
        :'';

      sectionHtml=`${topShare}
      <div class="notice">返利到账说明：被邀请方支付成功仅记录订单，<strong>实际消耗彩豆后</strong>按折算实付金额的 3% 实时返利到账（未消费订单返利为 0）。</div>
      <div class="row" style="margin-top:14px">${periodBar(orgChannels,isOrgOwner)}<div class="group">${btn('推广物料与说明 →','tab','promote','link')}</div></div>
      <section class="metrics">${titles.map((title,i)=>`<button class="metric ${i===metric?'selected':''}" aria-pressed="${i===metric}" data-action="metric" data-key="${i}">${title}<b>${values[i]}</b><small>${hints[i]}</small></button>`).join('')}</section>
      ${memberSummary}
      <section class="box"><div class="row"><h3>${titles[metric]}明细${isAllView?'（单位全部成员）':isOrgOwner?'（'+h(channel(activeIds[0]).name)+'）':''}</h3><span class="rule">共 ${rows.length} 条</span></div>
      ${metric===2?'<p class="rule">仅展示支付成功的有效订单；未消费订单的已到账返利为 0，待被邀请方实际使用后分次入账。</p>':''}
      ${metric===3?'<p class="rule">收益彩豆 = 折算实付金额 × 3%（按原订单实付占比折算，不含随单赠送彩豆；含冲正）。</p>':''}
      ${trend(activeIds)}${body}</section>`;
    } else if(tab==='promote'){
      const selfBlock=hasSelf
        ?(()=>{
          const url=linkFor(current);
          const svg=active?qrSvg(url,4):'';
          return `<section class="box">
            <div class="promote-grid">
              <div>
                <div class="group"><h3>${h(current.name)} · ${h(roleLabel(current))}</h3>${badge(current.status)}</div>
                <p style="margin-top:6px">返利归属：<strong>${h(ownerLabel(current))}</strong></p>
                <div class="code-box"><div><small>专属邀请码</small><code>${h(current.code)}</code></div>${active?btn('复制邀请码','copy',current.code,'ghost'):''}</div>
                <small style="margin-bottom:6px">专属注册链接（对方打开后自动带入邀请码）</small>
                <div class="link-box">${h(url)}</div>
                ${active?`<div class="group">${btn('复制邀请链接','copy',url,'action')}<a class="ghost" href="${h(url)}" target="_blank" rel="noopener">预览注册页 ↗</a></div>`:'<div class="notice">当前渠道推广已停用，邀请码暂不接受新绑定。</div>'}
              </div>
              <div class="promote-qr">
                ${active?svg+'<small>微信扫码或保存图片分享给客户</small><a class="ghost" download="'+h(current.code)+'.svg" href="data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg)+'">保存二维码</a>':'<p>停用期间暂不提供邀请二维码</p>'}
              </div>
            </div>
          </section>`;
        })()
        :applyCardHtml(s,current,isPersonal);
      const teamBlock=isOrgOwner && orgChannels.length>0
        ?`<section class="box"><div class="row"><h3>本单位已开通推广的成员</h3><span class="rule">共 ${orgChannels.length} 人 · 各自使用独立邀请码，返利均归单位共有</span></div>
          ${table(['成员姓名','账号角色','专属邀请码','累计收益彩豆','状态','操作'], orgChannels.map(m=>{
            const all=R.report(db,m.id);
            return [h(m.name)+(m.id===key?'（本人）':''),h(m.role),m.code,`<span class="positive">+${fmt(all.reward)}</span>`,badge(m.status),btn('查看业绩','pickMember',m.id)];
          }))}</section>`
        :'';
      sectionHtml=`${selfBlock}${teamBlock}
      <section class="box">
        <h3>推广与返利到账说明</h3>
        <div class="flow-grid">
          <div class="flow-item"><b>1. 分享专属邀请码</b><p>发送邀请码、邀请链接或二维码给新用户或新单位。</p></div>
          <div class="flow-item"><b>2. 审核通过建立绑定</b><p>对方注册审核通过后长期绑定，个人与单位归属相互独立。</p></div>
          <div class="flow-item"><b>3. 购买套餐或加油包</b><p>覆盖月付、年付、续费与加油包，支付成功先记录订单（此时暂不返利）。</p></div>
          <div class="flow-item"><b>4. 实际消费后 3% 到账</b><p>对方实际消耗彩豆时，按折算实付金额的 3% 实时返利到账；永久有效。</p></div>
        </div>
      </section>`;
    } else if(tab==='customers'){
      sectionHtml=`<div class="row">${periodBar(orgChannels,isOrgOwner)}</div>
      <section class="box">
        <div class="row head">
          <div class="tabs">
            ${btn('推广注册用户 ('+data.links.length+')','custTab','links',custTab==='links'?'on':'')}
            ${btn('付费用户 ('+data.buyers.length+')','custTab','buyers',custTab==='buyers'?'on':'')}
            ${btn('付费订单 ('+data.orders.length+')','custTab','orders',custTab==='orders'?'on':'')}
          </div>
          <span class="rule">返利归属：${h(ownerLabel(s))}</span>
        </div>
        ${custTab==='links'?linkTable(data.links,false):custTab==='buyers'?buyerTable(data.buyers,data.orders,isAllView):orderTable(data.orders,isAllView)}
      </section>`;
    } else if(tab==='rewards'){
      sectionHtml=`<section class="box share row">
        <div class="owner"><h3>返利归属：${h(ownerLabel(s))}</h3><p style="margin-top:4px">${s.role==='子账号'?'本人推广产生的返利归单位共有，由单位全体成员使用（默认最后扣减）。':'实际消费触发的返利实时入账当前工作台彩豆余额，永久有效，默认最后扣减。'}</p></div>
        <div class="divider"></div>
        <div><small>${isAllView?'期间单位合计推广收益':'期间推广收益'}</small><strong>${fmt(data.reward)} 彩豆</strong></div>
        ${hideWallet?'':`<a class="action" href="${wallet(s)}">查看彩豆余额 (${fmt(R.balance(db,s.wallet))}) →</a>`}
      </section>
      <div class="row">${periodBar(orgChannels,isOrgOwner)}<span class="rule">共 ${data.lines.length} 条流水 · 本期暂不开放提现</span></div>
      <section class="box">
        <div class="notice" style="margin-bottom:14px">计算方式：收益彩豆 = <strong>折算实付金额 × 3%</strong>（按原订单实付占比折算，随单赠送彩豆不计入实付）。未消费订单不产生返利；消费冲正时同步记负向调整。</div>
        ${rewardTable(data.lines,false)}
      </section>`;
    } else if(tab==='notices'){
      sectionHtml=`<section class="box">
        <div class="row"><h3>渠道通知记录</h3><span class="rule">共 ${noteList.length} 条</span></div>
        <div class="notice-list">${noteList.length?noteList.map(n=>{
          const nc=channel(n.channel);
          return `<div class="notice-row"><div><b>${h(nc.name)} · ${h(roleLabel(nc))}</b><p>${h(n.text)}</p></div><time>${h(n.time)}</time></div>`;
        }).join(''):'<p class="empty">暂无消息通知</p>'}</div>
      </section>`;
    }

    root.innerHTML=header+sectionHtml;
  }

  function trend(activeIds) {
    if(!start||start===end||start<dayBefore(end,30)) return '';
    const points=[];
    for(let i=0;dayBefore(end,i)>=start;i++){
      const day=dayBefore(end,i);
      const d=activeIds.length>1?R.reportMany(db,activeIds,day,day):R.report(db,activeIds[0],day,day);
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
    let body, hint='';
    if(tab==='channels') body=table(['渠道方名称','渠道身份','返利归属','邀请码','状态','操作'],
      db.channels.filter(c=>c.code && (!status||status===c.status) && matches(name(c),ownerLabel(c),c.code)).map(c=>[
        h(c.name),h(roleLabel(c)),h(ownerLabel(c)),c.code,badge(c.status),`<div class="group">${btn('查看','channel',c.id)}${c.status==='active'?btn('停用','disable',c.id,'danger'):btn('启用','enable',c.id)}</div>`]));
    if(tab==='requests') body=table(['申请时间','申请人','渠道身份','返利归属','审核状态','操作'],
      db.requests.filter(r=>matches(name(channel(r.key)),ownerLabel(channel(r.key)),r.id,channel(r.key).code)).map(r=>{
        const c=channel(r.key);
        return [r.time,h(c.name),h(roleLabel(c)),h(ownerLabel(c)),badge(r.status,r.status==='active'?'已通过':''),btn(r.status==='pending'?'审核':'查看','request',r.id)];
      }));
    if(tab==='links') {
      hint='<div class="notice" style="margin-top:14px">返利归属由<strong>渠道身份</strong>决定（个人渠道方归个人账户，单位主/子账号归所属单位共有），与被邀请方注册为个人还是单位无关。</div>';
      body=linkTable(db.links.filter(l=>l.status==='bound'&&matches(l.name,name(channel(l.channel)),ownerLabel(channel(l.channel)),channel(l.channel).code)),true);
    }
    if(tab==='lines') body=rewardTable(db.lines.filter(x=>matches(x.id,x.call,x.order,buyer(x.link).name,name(channel(x.channel)),ownerLabel(channel(x.channel)))),true);
    root.innerHTML=`<div class="row"><h2>渠道管理</h2><a href="${rules}" target="_blank">渠道推广规则 ↗</a></div>
    <section class="box"><div class="row head"><div class="tabs">${tabs.map(([id,title])=>btn(title,'tab',id,id===tab?'on':'')).join('')}</div>
    <a href="org-type-list.html?tab=audit">注册审核 →</a></div>
    <form class="group" id="search"><input type="search" id="keyword" aria-label="关键词" placeholder="${tab==='lines'?'推广成员、被邀请方或单号':'名称、归属、邀请码或申请号'}" value="${h(q)}">
    ${tab==='channels'?'<select id="filter" aria-label="渠道状态">'+options([['','全部状态'],['active','已启用'],['disabled','已停用']],status)+'</select>':''}
    <button class="action">查询</button>${btn('重置','tab',tab,'ghost')}</form>
    ${hint}${body}</section>`;
  }

  function render() {
    db=R.read();
    if(view==='admin') adminPage();
    if(view==='embedded') embeddedPage();
  }
  function showLine(id) {
    const l=R.find(db.lines,id), c=channel(l.channel), o=getOrder(l.order);
    popup(l.reverse?'返利冲正':'返利计算',details([
      ['推广成员',c.name],['渠道身份',roleLabel(c)],['返利归属',ownerLabel(c)],['被邀请方',buyer(l.link).name+'（'+kind(buyer(l.link))+'）'],
      ['触发消费单号',l.call],['本次消耗彩豆',fmt(l.beans)],
      ['彩豆来源购买单',l.order+' · '+o.label+'（实付 ¥'+fmt(o.paid)+' / 到账 '+fmt(o.granted)+' 彩豆）'],
      ['折算实付金额','¥'+fmt(l.principal)],
      ['返利流水',l.id],...(l.reverse?[['原流水',l.reverse]]:[]),['收益彩豆（3%）',fmt(l.reward)]
    ])+'<div class="notice">'+(l.skipped?'消费时渠道已停用，本笔不返利。':'由被邀请方本次实际消费触发：因原购买单含随单赠豆，先按原单实付占比折算本次实付金额，再按累计有效实付 × 3% 减去此前已返净额。')+'</div>',btn('查看原购买单','order',o.id,'ghost'));
  }
  function showRequest(id) {
    const r=R.find(db.requests,id), c=channel(r.key);
    popup('渠道推广申请',details([['申请号',id],['推广成员',c.name],['渠道身份',roleLabel(c)],['返利归属',ownerLabel(c)],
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
      const el=document.querySelector('#remark');
      const text=(el?.value||'').trim();
      if(!text){ el?.focus(); return tip('请填写申请说明'); }
      if(!document.querySelector('#consent').checked) return tip('请先阅读并同意渠道推广规则');
      commit(state=>R.apply(state,id,text),'申请已提交，审核通过后将自动解锁推广看板');
    },
    metric:id=>{metric=+id; render();root.querySelector('.metric.selected')?.focus({preventScroll:true});},
    pickMember:id=>{memberScope=id; tab='overview'; render();},
    custTab:id=>{custTab=id; render();},
    tab:id=>{
      tab=id;q=status='';
      const u=new URL(location.href); u.searchParams.set('tab',id);
      history.replaceState(null,'',u.pathname+u.search);
      render();
    },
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
      const c=R.byCode(R.read(),channel(key).code), svg=qrSvg(linkFor(c),5);
      popup('邀请注册','<div class="qr">'+svg+'</div><p style="text-align:center">'+h(name(c))+' · '+c.code+'</p>',
        '<a class="ghost" href="'+h(linkFor(c))+'">打开注册页</a><a class="action" download="'+c.code+'.svg" href="data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg)+'">保存二维码</a>');
    },
    buyer:id=>{
      const orders=db.orders.filter(o=>o.link===id && o.time.slice(0,10)>=start && o.time.slice(0,10)<=end);
      popup('付费订单',orders.map(o=>'<p style="margin-top:14px">'+h(o.label)+' · 实付 ¥'+fmt(o.paid)+' · 已返 '+(o.left===o.granted?'0（待消费）':fmt(o.returned)+' 彩豆')+'　'+btn(o.id,'order',o.id)+'</p>').join('')||'<p>暂无订单</p>');
    },
    order:id=>{
      const o=getOrder(id);
      popup('订单详情',details([['订单号',id],['推广成员',channel(o.channel).name],['被邀请方',buyer(o.link).name+'（'+kind(buyer(o.link))+'）'],['商品',o.label],['支付时间',o.time],
        ['实付','¥'+fmt(o.paid)],['到账彩豆（含赠送）',fmt(o.granted)],['已用彩豆',fmt(o.granted-o.left)],
        ['累计折算实付','¥'+fmt(o.eligible)],['累计收益彩豆',fmt(o.returned)]])+
        (o.left===o.granted?'<p class="notice">本单尚未消费，暂不返利；待被邀请方实际消耗彩豆后按折算实付 3% 入账。</p>':db.lines.filter(l=>l.order===id).map(l=>'<p>'+btn(l.id+' · '+l.time+' · '+fmt(l.reward)+' 彩豆','line',l.id)+'</p>').join('')));
    },
    line:showLine,
    channel:id=>{
      const c=channel(id),all=R.report(db,id);
      popup('渠道方详情',details([['推广成员',c.name],['渠道身份',roleLabel(c)],['返利归属',ownerLabel(c)],['邀请码',c.code],['状态',R.statuses[c.status]],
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
    if(el.id==='memberScope') {
      memberScope=el.value; render();
    } else if(el.id==='period') {
      range=el.value; if(!start) start=dayBefore(end,6);render();
    }
  });
  window.addEventListener('storage',e=>{if(e.key===R.KEY){dlg.close();render();}});
  window.addEventListener('pageshow',e=>{if(e.persisted)render();});
  render();
  if(view==='admin' && db.requests.some(r=>r.id===qs.get('request'))) showRequest(qs.get('request'));
})();
