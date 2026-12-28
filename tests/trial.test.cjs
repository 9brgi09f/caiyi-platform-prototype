const {test} = require('node:test');
const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const {join} = require('node:path');
const {runInNewContext} = require('node:vm');
const start = Date.parse('2026-12-28T10:00:00+08:00'), day = 86400000;
function env(data = new Map(), agents = [{id:'a',name:'智能体 A',pv:1},{id:'b',name:'智能体 B',pv:5},{id:'separate',pv:null}]) {
  const window={CYMarket:{agents}};
  const localStorage={getItem:k=>data.get(k) ?? null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)};
  runInNewContext(readFileSync(join(__dirname,'../user/trial.js'),'utf8'),{window,localStorage});
  return window.Trial;
}
test('每个智能体独立 3 次，共用 7 天期限，未调用和后上架也到期',()=>{
  const t=env();
  for(let i=0;i<3;i++)assert.ok(t.use('a',start+i));
  assert.equal(t.use('a',start+4),false);
  assert.equal(t.balance('b',t.SELF,start+7*day-1).left,3);
  assert.equal(t.balance('b',t.SELF,start+7*day).left,0);
  assert.equal(t.use('new',start+8*day),false);
});
function exhaust(t,agent) {
  for (let i=0;i<3;i++) assert.ok(t.use(agent,start+i));
}
test('只用完 A 即可申请，B 有余额时不可申请；通过不重置 B、其他成员或初始有效期',()=>{
  const t=env();
  exhaust(t,'a'); t.use('b',start+5);
  t.account('other',start);
  const before=t.balance('b',t.SELF,start+6);
  assert.equal(t.apply('b',start+10),false);
  assert.equal(t.apply('a',start+20),true);
  assert.equal(t.apply('a',start+30),false);
  const r=t.pending()[0];
  assert.equal(r.name,'智能体 A');
  assert.throws(()=>t.reset(t.SELF,3,start+day),/待审核/);
  const a=t.review(t.SELF,'a',r.request,'approved','',3,start+day);
  assert.equal(a.end,start+7*day);
  assert.equal(a.decisions[0].previous.used,3);
  assert.equal(a.decisions[0].end,start+8*day);
  assert.deepEqual(t.balance('b',t.SELF,start+day),before);
  assert.equal(t.balance('a',t.SELF,start+7*day).left,3);
  assert.equal(t.balance('b',t.SELF,start+7*day).left,0);
  assert.equal(t.balance('a','other',start+7*day).left,0);
  assert.equal(t.apply('a',start+7*day),false);
  assert.ok(t.use('a',start+7*day));
  assert.equal(t.balance('a',t.SELF,start+7*day).left,2);
  assert.ok(t.apply('a',start+8*day));
  assert.equal(t.reminders([],start+8*day).find(n=>n.type==='agentTrial').agent,'a');
});
test('次月配置不会重写已获资格的账号，跨年生效，重置按现行配置，防旧弹窗',()=>{
  const t=env(), jan=Date.parse('2027-01-01T00:00:00+08:00');
  t.schedule(100,start);
  const old=t.account(t.SELF,jan);
  assert.equal(old.count,100);
  t.schedule(3,jan+1);
  const feb=t.nextMonth(jan);
  assert.equal(t.rules(feb-1).count,100);
  assert.equal(t.rules(feb).count,3);
  assert.equal(t.account(t.SELF,feb).count,100);
  assert.equal(t.balance('a','new',feb).left,3);
  assert.throws(()=>t.reset(t.SELF,100,feb));
  assert.equal(t.reset(t.SELF,3,feb).count,3);
});
test('关闭新用户免费次数，不接受非法配置',()=>{
  const t=env();
  for (const n of [-1,'',0.5,'xyz']) assert.throws(()=>t.schedule(n,start));
  t.schedule(0,start);
  assert.equal(t.use('a',t.nextMonth(start)),false);
});
test('体验到期仅通知免费用户，月付提前7天、年付提前30天及7天',()=>{
  const t=env();
  t.account(t.SELF,start);
  assert.equal(t.reminders([],start+7*day)[0].type,'trial');
  for(const cycle of ['month','year']){
    const p={cycle,expireAt:'2027-02-01'};
    for(const n of [31,30,8,7,3,0]){
      const rows=t.reminders([p],Date.parse(p.expireAt)-n*day);
      assert.equal(rows.length,Number(n===7||cycle==='year'&&n===30));
      if(rows.length) assert.equal(rows[0].days,n);
    }
  }
});

test('A、B 可同时申请，拒绝串单，审批、驳回和重申互不干扰',()=>{
  const data=new Map(), t=env(data);
  exhaust(t,'a'); exhaust(t,'b');
  assert.ok(t.apply('a',start+50));
  assert.ok(t.apply('b',start+50));
  const {a,b}=t.account().pending;
  assert.notEqual(a.request,b.request);
  assert.equal(t.pending().length,2);
  assert.throws(()=>t.review(t.SELF,'a',b.request,'approved','',3,start+60),/已处理/);
  t.review(t.SELF,'a',a.request,'approved','',3,start+60);
  assert.equal(t.eligibility('b',start+61),'pending');
  assert.throws(()=>t.review(t.SELF,'b',b.request,'rejected','   ',3,start+62),/驳回原因/);
  t.review(t.SELF,'b',b.request,'rejected','  请补充  ',3,start+63);
  assert.equal(t.balance('b',t.SELF,start+64).end,start+7*day);
  assert.equal(t.balance('b',t.SELF,start+64).left,0);
  assert.equal(t.balance('a',t.SELF,start+64).left,3);
  assert.ok(t.apply('b',start+65));
  assert.throws(()=>t.review(t.SELF,'b',b.request,'approved','',3,start+66),/已处理/);
  const saved=env(data).account();
  assert.equal(saved.decisions[0].reason,'请补充');
  assert.equal(saved.decisions[1].agent,'a');
  assert.ok(saved.pending.b);
});
test('过期也可申请；单独计价、目录缺失和未知智能体不可申请',()=>{
  const t=env();
  t.account(t.SELF,start);
  assert.equal(t.apply('a',start+7*day-1),false);
  assert.equal(t.apply('a',start+7*day),true);
  for (const id of ['separate','missing',undefined]) assert.equal(t.apply(id,start+7*day),false);
  assert.equal(env(new Map(),[]).eligibility('a',start),'closed');
});
test('仅重置选中的试用申请，不影响其他待审、已批、账号和配置',()=>{
  const data=new Map([['other','ok']]), t=env(data);
  const other=t.account('other',start);
  t.schedule(5,start);
  t.resetDemo('a',start);
  assert.equal(t.balance('b',t.SELF,start).left,3);
  assert.equal(t.reminders([],start).length,0);
  assert.ok(t.apply('a',start+1));
  const old=t.pending()[0];
  t.resetDemo('b',start+2);t.apply('b',start+3);
  t.resetDemo('a',start+4);
  assert.equal(t.pending().length,1);
  assert.equal(t.pending()[0].agent,'b');
  assert.ok(t.apply('a',start+5));
  assert.throws(()=>t.review(t.SELF,'a',old.request,'approved','',3,start+6),/已处理/);
  const r=t.pending().find(x=>x.agent==='a');
  t.review(t.SELF,'a',r.request,'approved','',3,start+7);
  t.resetDemo('a',start+8);
  assert.ok(t.apply('a',start+9));
  assert.equal(t.account(t.SELF,start+10).decisions[0].time,start+7);
  assert.deepEqual(t.account('other',start+10),other);
  assert.equal(t.rules(start+10).pending.count,5);
  assert.equal(data.get('other'),'ok');
});
test('审核按当时生效配置发放，手动按账号重置仍可覆盖单项批次',()=>{
  const t=env();t.schedule(5,start);
  exhaust(t,'a');t.apply('a',start+30);
  const r=t.pending()[0], jan=t.nextMonth(start);
  assert.throws(()=>t.review(t.SELF,'a',r.request,'approved','',3,jan),/变更/);
  t.review(t.SELF,'a',r.request,'approved','',5,jan);
  assert.equal(t.balance('a',t.SELF,jan).left,5);
  assert.equal(t.balance('b',t.SELF,jan).left,3);
  t.reset(t.SELF,5,jan+day);
  assert.deepEqual(t.balance('a',t.SELF,jan+day),t.balance('b',t.SELF,jan+day));
});
test('停发后禁止申请及通过，可驳回已有申请',()=>{
  const t=env();exhaust(t,'a');t.apply('a',start+30);
  const r=t.pending()[0], now=t.nextMonth(start);
  t.schedule(0,start+31);
  assert.throws(()=>t.resetDemo('a',now),/未开放/);
  assert.throws(()=>t.review(t.SELF,'a',r.request,'approved','',3,now),/关闭/);
  t.review(t.SELF,'a',r.request,'rejected','暂停',0,now);
  assert.equal(t.eligibility('a',now),'closed');
  assert.equal(t.apply('a',now),false);
});
