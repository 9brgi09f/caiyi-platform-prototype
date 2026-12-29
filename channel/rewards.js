/* 渠道方原型。金额用分，彩豆用百分之一彩豆。日期与 BeanPlan 的业务日对齐。 */
(function (root) {
  'use strict';
  const KEY = 'caiyi.channel.rewards.v1';
  const TODAY = '2026-11-18';
  const org = '示例科技有限公司';
  const subjects = [
    {id:'owner', name:'张敏', role:'主账号', wallet:'org', owner:org},
    {id:'me', name:'张敏', role:'个人', wallet:'personal', owner:'张敏'},
    {id:'member', name:'王晨', role:'子账号', wallet:'org', owner:org},
    {id:'memberMe', name:'王晨', role:'个人', wallet:'personal:member', owner:'王晨'},
    {id:'orgNew', name:'陈明', role:'主账号', wallet:'org:new', owner:'广州智采科技有限公司'},
    {id:'solo', name:'林晓峰', role:'个人', wallet:'outside:solo', owner:'林晓峰'},
    {id:'other', name:'刘一帆', role:'主账号', wallet:'outside', owner:'华南数智科技有限公司'}
  ];
  const products = {
    monthly:['基础版月付',59800,65800], annual:['基础版年付',598000,777400],
    refill:['大额加油包',40000,44000], renew:['基础版续费（月付）',59800,65800]
  };
  const statuses = {pending:'待审核',active:'已启用',disabled:'已停用',rejected:'已驳回'};
  const stamp = () => TODAY+' '+new Date().toTimeString().slice(0,8);
  const sum = (list, field) => list.reduce((n,x)=>n+x[field],0);
  const id = (db,prefix) => prefix + (++db.seq);
  const check = (pass,message) => { if (!pass) throw new Error(message); };
  function find(list,key) {
    const item = list.find(x=>x.id===key);
    check(item,'记录已变更，请刷新后重试');
    return item;
  }
  function notice(db,c,text,time) {
    db.notes.unshift({channel:c.id,text,time});
  }
  function apply(db,key,remark='',time=stamp()) {
    const subject = find(subjects,key);
    const old = db.channels.find(x=>x.id===key);
    check(!old || old.status==='rejected','该身份已申请，请勿重复提交');
    check(String(remark||'').trim(),'请填写申请说明');
    const request = {id:id(db,'SQ'), key, time, remark:String(remark).trim().slice(0,200), status:'pending'};
    db.requests.unshift(request);
    const c = old || {...subject};
    Object.assign(c,{request:request.id, code:'',status:'pending',reason:'', time});
    if(!old) db.channels.unshift(c);
    return request;
  }
  function review(db,requestId,approve,reason='',time=stamp()) {
    const r = find(db.requests,requestId), c = find(db.channels,r.key);
    check(r.status==='pending' && c.request===r.id,'该申请已经处理');
    check(approve || reason.trim(),'请填写驳回原因');
    r.status=c.status=approve?'active':'rejected';
    r.reason=c.reason=approve?'':reason.trim();
    r.decidedAt=time;
    if(approve) c.code=id(db,'CY');
    notice(db,c,approve?'渠道方申请已通过，专属邀请码为 '+c.code:'渠道方申请已驳回，原因是'+c.reason,time);
    return c;
  }
  function toggle(db,key,enabled,reason='',time=stamp()) {
    const c=find(db.channels,key);
    check(c.status===(enabled?'disabled':'active'),'当前状态已改变');
    check(enabled || reason.trim(),'请填写停用原因');
    c.status=enabled?'active':'disabled';
    c.reason=enabled?'':reason.trim();
    notice(db,c,enabled?'渠道方身份已恢复，原邀请码再次生效':'渠道方已停用，原因是'+c.reason,time);
  }
  function byCode(db,code) {
    const c=db.channels.find(x=>x.code && x.code===code.trim().toUpperCase());
    check(c && c.status==='active','邀请码无效或已停用，请核对或清空');
    return c;
  }
  function register(db,code,{buyer,name,type,phone=''},time=stamp()) {
    const c=byCode(db,code);
    check(['personal','org'].includes(type) && name && buyer,'请完善注册信息');
    check(buyer!==c.wallet && !(type==='org' && name===c.owner),'不能邀请本主体');
    check(!db.links.some(x=>x.type===type && x.buyer===buyer && x.status!=='rejected'),'该主体已提交注册或已有邀请关系');
    const row={id:id(db,'ZC'),buyer,name,type,phone,channel:c.id,time,status:'pending'};
    db.links.unshift(row);
    return row;
  }
  function activate(db,key,approve,reason='',time=stamp()) {
    const r=find(db.links,key);
    check(r.status==='pending','注册申请已处理');
    check(approve || reason.trim(),'请填写驳回原因');
    r.status=!approve?'rejected':find(db.channels,r.channel).status==='active'?'bound':'unbound';
    r.reason=approve?'':reason.trim();
    r.decidedAt=time;
    return r;
  }
  function pay(db,link,product,orderId,time=stamp()) {
    const existing=db.orders.find(x=>x.id===orderId);
    if(existing) {
      check(existing.link===link && existing.product===product,'支付单号冲突');
      return existing;
    }
    const l=find(db.links,link), p=products[product];
    check(l.status==='bound' && p && orderId,'请先完成注册审核并选择有效商品');
    const [label,paid,granted]=p;
    const o={id:orderId,link,channel:l.channel,product,label,paid,granted,time,
      left:granted,unallocated:paid,eligible:0,returned:0};
    db.orders.unshift(o);
    return o;
  }
  // 消费单中的每个来源订单分别记账。停用期间仍核销批次，但不增加可返利本金。
  function consume(db,orderId,beans,callId,time=stamp()) {
    const prior=db.lines.find(x=>x.order===orderId && x.call===callId && !x.reverse);
    if(prior) {
      check(prior.beans===beans,'扣豆记录与原消费不一致');
      return prior;
    }
    const o=find(db.orders,orderId), c=find(db.channels,o.channel);
    check(callId && Number.isSafeInteger(beans) && beans>0 && beans<=o.left,'扣豆量应大于 0 且不超过该订单剩余彩豆');
    const principal=beans===o.left?o.unallocated:Math.round(beans*o.unallocated/o.left);
    o.left-=beans;
    o.unallocated-=principal;
    const eligible=c.status==='active'?principal:0;
    return post(db,o,{call:callId,beans,principal,eligible,time,skipped:c.status!=='active'});
  }
  function post(db,o,line) {
    o.eligible+=line.eligible;
    const target=Math.round(o.eligible*3/100);
    const item={...line,id:id(db,'FL'),order:o.id,link:o.link,channel:o.channel,
      wallet:find(db.channels,o.channel).wallet,reward:target-o.returned};
    o.returned=target;
    db.lines.unshift(item);
    return item;
  }
  function reverse(db,lineId,time=stamp()) {
    const orig=find(db.lines,lineId);
    check(!orig.reverse,'冲正记录不能再次冲正');
    const prior=db.lines.find(x=>x.reverse===lineId);
    if(prior) return prior;
    const o=find(db.orders,orig.order);
    o.left+=orig.beans;
    o.unallocated+=orig.principal;
    return post(db,o,{call:orig.call,reverse:lineId,beans:-orig.beans,principal:-orig.principal,
      eligible:-orig.eligible,time,skipped:orig.skipped});
  }
  function net(db,wallet) {
    return sum(db.lines.filter(x=>x.wallet===wallet),'reward')-sum(db.spent.filter(x=>x.wallet===wallet),'beans');
  }
  function balance(db,wallet) { return Math.max(0,net(db,wallet)); }
  function spend(db,wallet,who,beans,call,time=stamp()) {
    const existing=db.spent.find(x=>x.call===call);
    if(existing) return existing;
    check(Number.isSafeInteger(beans) && beans>0 && beans<=balance(db,wallet),'返利彩豆余额不足');
    // 仅接收其他来源扣完后的剩余扣豆量。独立分账，不进入消费返利计算。
    const item={call,wallet,who,beans,time,developerBase:beans};
    db.spent.unshift(item);
    return item;
  }
  function report(db,channel,start='',end=TODAY) {
    find(db.channels,channel);
    const inRange=(x,field='time')=>x.channel===channel && x[field].slice(0,10)>=start && x[field].slice(0,10)<=end;
    const links=db.links.filter(x=>x.status==='bound' && inRange(x,'decidedAt'));
    const orders=db.orders.filter(x=>inRange(x));
    const buyers=[...new Set(orders.map(o=>o.link))].map(key=>find(db.links,key));
    const lines=db.lines.filter(x=>inRange(x) && !x.skipped);
    return {links,buyers,orders,lines,paid:sum(orders,'paid'),reward:sum(lines,'reward')};
  }
  function reportMany(db,channelIds,start='',end=TODAY) {
    const set=new Set(channelIds);
    const inRange=(x,field='time')=>set.has(x.channel) && x[field].slice(0,10)>=start && x[field].slice(0,10)<=end;
    const links=db.links.filter(x=>x.status==='bound' && inRange(x,'decidedAt'));
    const orders=db.orders.filter(x=>inRange(x));
    const buyers=[...new Set(orders.map(o=>o.link))].map(key=>find(db.links,key));
    const lines=db.lines.filter(x=>inRange(x) && !x.skipped);
    return {links,buyers,orders,lines,paid:sum(orders,'paid'),reward:sum(lines,'reward')};
  }
  function seed(fresh=false) {
    const db={seq:86100,channels:[],requests:[],links:[],orders:[],lines:[],spent:[],notes:[]};
    function add(key,day) {
      review(db,apply(db,key,'通过日常业务合作及采购交流活动推广平台服务。',day+' 09:30:00').id,true,'',day+' 10:00:00');
    }
    if(!fresh) add('member','2026-07-01');
    if(!fresh) add('owner','2026-10-01');
    if(!fresh) add('solo','2026-10-15');
    apply(db,'other','通过采购培训活动分享平台服务。','2026-11-17 15:12:00');
    function invite(key,name,day,type='org') {
      const c=find(db.channels,key);
      const link=register(db,c.code,{buyer:id(db,'B'),name,type},day+' 08:23:06');
      return activate(db,link.id,true,'',day+' 09:28:00').id;
    }
    function order(link,product,day,uses=[]) {
      const no=id(db,'DD');
      pay(db,link,product,no,day+' 10:03:18');
      uses.forEach(([at,n],i)=>consume(db,no,n*100,id(db,'XF'),at+' '+(12+i)+':26:10'));
    }
    if(fresh) return db;
    const old=invite('member','华南采购咨询有限公司','2026-07-03');
    order(old,'refill','2026-07-05',[['2026-07-06',440]]);
    spend(db,'org','王晨',200,'XF20260708','2026-07-08 15:40:18');
    order(old,'annual','2026-11-10',[['2026-11-17',130]]);
    {
      const a=invite('owner','广州市新远科技有限公司','2026-10-19');
      const b=invite('owner','周**','2026-11-02','personal');
      const d=invite('owner','广东明信咨询有限公司','2026-11-12');
      const e=invite('owner','陈**','2026-11-15','personal');
      const f=invite('owner','广州汇智供应链有限公司','2026-11-16');
      invite('owner','孙**','2026-11-17','personal');
      invite('owner','广州市华安招标有限公司','2026-11-17');
      order(a,'annual','2026-10-20',[['2026-10-23',1300],['2026-11-14',260]]);
      order(b,'monthly','2026-11-02',[['2026-11-03',329],['2026-11-13',329]]);
      order(d,'monthly','2026-11-12',[['2026-11-15',329]]);
      order(e,'refill','2026-11-15',[['2026-11-17',110]]);
      order(a,'refill','2026-11-16',[['2026-11-17',220]]);
      order(f,'annual','2026-11-17');
      const s1=invite('solo','赵**','2026-11-14','personal');
      const s2=invite('solo','佛山正信工程咨询有限公司','2026-11-16','org');
      order(s1,'refill','2026-11-15',[['2026-11-16',110]]);
      order(s2,'monthly','2026-11-17');
    }
    db.lines.sort((a,b)=>b.time.localeCompare(a.time));
    return db;
  }
  const mine=()=>sessionStorage.getItem('userRole')==='member'?['member','memberMe']:['owner','me'];
  function read() {
    const raw=localStorage.getItem(KEY);
    if(raw) return JSON.parse(raw);
    return reset();
  }
  function reset(fresh=false) {
    const db=seed(fresh);
    localStorage.setItem(KEY,JSON.stringify(db));
    return db;
  }
  function change(fn) {
    const db=read();
    const result=fn(db);
    localStorage.setItem(KEY,JSON.stringify(db));
    return result;
  }
  root.Rewards={KEY,TODAY,mine,subjects,statuses,products,read,change,reset,seed,find,apply,review,toggle,byCode,
    register,activate,pay,consume,reverse,net,balance,spend,report,reportMany,sum,id};
})(typeof window==='undefined'?module.exports:window);
