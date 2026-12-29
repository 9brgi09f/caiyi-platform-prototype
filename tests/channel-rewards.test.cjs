const {test}=require('node:test');
const assert=require('node:assert/strict');
const {runInNewContext}=require('node:vm');
const {readFileSync}=require('node:fs');
const R=require('../channel/rewards.js').Rewards;
const open=(d,k)=>R.review(d,R.apply(d,k,'面向合作采购单位推广平台服务。').id,true);
function bind(d,c,id='a',type='personal') {
  const r=R.register(d,c.code,{buyer:id,name:'用户'+id,type});
  return R.activate(d,r.id,true).id;
}
function sample(product='refill') {
  const d=R.seed(true),c=open(d,'owner'),l=bind(d,c);
  const o=R.pay(d,l,product,'order');
  return {d,c,l,o};
}
test('主账号、子账号、个人各自经审核开通，邀请码独立，驳回可重申且旧申请失效',()=>{
  const d=R.seed(true);
  assert.throws(()=>R.apply(d,'member','   '),/申请说明/);
  const r=R.apply(d,'member','面向合作供应商与采购人开展推广。');
  assert.throws(()=>R.apply(d,'member','重复提交说明'),/重复/);
  assert.throws(()=>R.review(d,r.id,false,'  '),/原因/);
  R.review(d,r.id,false,'未提交说明');
  assert.equal(d.notes[0].text.includes('未提交说明'),true);
  const cs=['member','owner','me','memberMe'].map(k=>open(d,k));
  assert.throws(()=>R.review(d,r.id,true),/已经处理/);
  assert.equal(new Set(cs.map(c=>c.code)).size,4);
  assert.equal(cs[0].wallet,cs[1].wallet);
  assert.notEqual(cs[2].wallet,cs[1].wallet);
  assert.notEqual(cs[2].wallet,cs[3].wallet);
  assert.throws(()=>R.apply(d,'guest','访客测试'));
});
test('注册通过才绑定，拒绝自邀和补绑，同一个人和单位分别归因',()=>{
  const d=R.seed(true),a=open(d,'owner'),b=open(d,'me');
  const user={buyer:'a',name:'乙',type:'personal'};
  assert.throws(()=>R.register(d,'BAD',user));
  assert.throws(()=>R.register(d,a.code,{...user,buyer:'org',type:'org'}));
  const l=R.register(d,a.code,user);
  assert.throws(()=>R.pay(d,l.id,'annual','order'));
  assert.throws(()=>R.register(d,b.code,user));
  R.activate(d,l.id,false,'驳回');
  assert.equal(R.report(d,a.id).links.length,0);
  bind(d,b,'a'); bind(d,a,'a','org');
  assert.throws(()=>R.register(d,a.code,user));
  assert.equal(R.report(d,a.id).links.length,1);
  assert.equal(R.report(d,b.id).links.length,1);
});
test('实付 400 获 440，付款零收益，110 返 3，重复回调不重复发放，用完共返 12',()=>{
  const {d,c,l,o}=sample();
  R.pay(d,l,'refill',o.id);
  assert.equal(d.orders.length,1); assert.equal(R.balance(d,c.wallet),0);
  assert.throws(()=>R.pay(d,l,'annual',o.id));
  const first=R.consume(d,o.id,11000,'a');
  assert.equal(first.principal,10000);assert.equal(first.reward,300);
  assert.equal(R.consume(d,o.id,11000,'a'),first);
  assert.throws(()=>R.consume(d,o.id,1,'a'));
  assert.throws(()=>R.consume(d,o.id,33001,'c'));
  assert.throws(()=>R.consume(d,o.id,0,'c'));
  R.consume(d,o.id,33000,'b');
  assert.equal(R.balance(d,c.wallet),1200);
  assert.equal(o.unallocated,0);
});
test('同一消费可跨订单，月、年、续费、加油包均按订单累计，零碎扣减无尾差',()=>{
  const {d,c,l}=sample();
  for(const p of ['monthly','annual','renew']) R.pay(d,l,p,p);
  for(const o of d.orders){
    for(let j=0;o.left>0;j++) R.consume(d,o.id,Math.min(o.left,j<30?1:643),'XF'+j);
    assert.equal(o.returned,Math.round(o.paid*3/100));
    assert.equal(o.unallocated,0);
  }
  const report=R.report(d,c.id);
  assert.equal(report.buyers.length,1);assert.equal(report.orders.length,4);
  assert.equal(report.paid,757600);assert.equal(report.reward,22728);
});
test('停用阻断新邀请，原绑定存续，旧订单停用期消费不补发，冲正仍按原单',()=>{
  const {d,c,o}=sample();
  const l=R.register(d,c.code,{buyer:'new',name:'丙',type:'org'});
  const x=R.consume(d,o.id,11000,'a');
  R.toggle(d,c.id,false,'停用');
  assert.equal(R.activate(d,l.id,true).status,'unbound');
  assert.throws(()=>bind(d,c,'other'));
  assert.equal(R.consume(d,o.id,11000,'b').reward,0);
  assert.equal(R.balance(d,'org'),300);
  R.toggle(d,c.id,true);
  assert.equal(R.consume(d,o.id,22000,'c').reward,600);
  const back=R.reverse(d,x.id);
  assert.equal(R.reverse(d,x.id),back);
  assert.equal(back.reward,-300);
  assert.equal(R.report(d,c.id).reward,600);
  assert.equal(R.report(d,c.id).lines.length,3);
});
test('按注册、支付和实际返利发生时间分别过滤，跨月冲正计负值',()=>{
  const d=R.seed(true),c=open(d,'owner');
  const l=R.register(d,c.code,{buyer:'q',name:'张**',type:'personal'},'2026-12-15');
  R.activate(d,l.id,true,'','2026-12-16');
  R.pay(d,l.id,'refill','O','2026-12-31');
  const line=R.consume(d,'O',11000,'A','2027-01-01');
  R.reverse(d,line.id,'2027-02-01');
  const a=R.report(d,c.id,'2026-12-01','2026-12-31');
  const b=R.report(d,c.id,'2027-01-01','2027-01-31');
  assert.deepEqual([a.links.length,a.paid,a.reward],[1,40000,0]);
  assert.deepEqual([b.links.length,b.buyers.length,b.paid,b.reward],[0,0,0,300]);
  assert.equal(R.report(d,c.id,'2027-02-01','2027-02-01').reward,-300);
});
function beans(d,ws,role='owner'){
  const window={Rewards:{read:()=>d}},localStorage={getItem:()=>null,setItem:()=>{}};
  runInNewContext(readFileSync(require.resolve('../user/bean-plan.js'),'utf8'),{window,URLSearchParams,localStorage,
    sessionStorage:{getItem:key=>key==='userRole'?role:ws,setItem:()=>{}}, location:{search:'?ws='+ws},document:{readyState:'loading',addEventListener(){}}});
  return window.BeanPlan;
}
test('两人推广归同一单位，个人独立；扣减返利正常分账，平台承担成本，不再返利或开票',()=>{
  const {d,o}=sample(),m=open(d,'member'),p=open(d,'me');
  const B=beans(d,'org'),wallet=B.buckets().total,invoiceCount=B.acct().orders.length;
  R.consume(d,o.id,11000,'a');
  [m,p].forEach((c,i)=>R.consume(d,R.pay(d,bind(d,c,'u'+i),'refill','o'+i).id,22000,'b'+i));
  assert.equal(B.buckets().reward,9);assert.equal(beans(d,'personal').buckets().reward,6);
  assert.equal(beans(d,'personal','member').buckets().reward,0);
  assert.deepEqual(Array.from(B.ledger().filter(x=>x.flow.kind==='reward'),x=>x.flow.who).sort(),['张敏','王晨']);
  R.spend(d,'org','王晨',200,'spent');
  const fl=B.consumptions().find(x=>x.flow.orderNo==='spent').flow;
  assert.equal(B.principalBase(fl),2);assert.equal(B.principalLines(fl)[0].platform,true);
  assert.equal(B.buckets().total,wallet+7);assert.equal(d.lines.length,3);
  assert.equal(B.acct().orders.length,invoiceCount);
  assert.throws(()=>R.spend(d,'org','王晨',701,'extra'));
});
test('已消费返利发生冲正仅抵扣将来返利，不影响套餐及加油包',()=>{
  const {d,o}=sample(),B=beans(d,'org'),initial=B.buckets().total;
  const line=R.consume(d,o.id,11000,'x');
  R.spend(d,'org','王晨',200,'use');
  R.reverse(d,line.id);
  assert.equal(B.buckets().total,initial);assert.equal(B.buckets().debt,2);
  R.consume(d,o.id,11000,'y');
  assert.equal(B.buckets().total,initial+1);assert.equal(B.buckets().debt,0);
  assert.equal(B.ledger()[0].after,B.buckets().total);
});
test('主账号汇总单位全部推广成员业绩，跨成员统计注册、付费与收益准确',()=>{
  const d=R.seed(false);
  const o1=R.report(d,'owner','2026-07-01','2026-11-18');
  const m1=R.report(d,'member','2026-07-01','2026-11-18');
  const all=R.reportMany(d,['owner','member'],'2026-07-01','2026-11-18');
  assert.equal(all.links.length, o1.links.length+m1.links.length);
  assert.equal(all.orders.length, o1.orders.length+m1.orders.length);
  assert.equal(all.paid, o1.paid+m1.paid);
  assert.equal(all.reward, o1.reward+m1.reward);
});
