/* 仅原型总控台加载。 */
(() => {
  const R=window.Rewards, $=id=>document.getElementById(id);
  const form=$('channelLab'), link=$('labBuyer'), order=$('labOrder'), result=$('labResult');
  function select(el,items){
    const prior=el.value;
    el.replaceChildren(...items.map(([name,id])=>new Option(name,id)));
    if(items.some(x=>x[1]===prior)) el.value=prior;
  }
  function refresh() {
    const db=R.read();
    const desc=l=>l.name+' · '+R.find(db.channels,l.channel).name;
    const list=db.links.filter(l=>l.status==='bound');
    select(link,list.map(l=>[desc(l),l.id]));
    select(order,db.orders.map(o=>[o.id+' '+R.find(db.links,o.link).name+' · 剩 '+o.left/100,o.id]));
    select($('labLine'),db.lines.filter(l=>!l.reverse&&!db.lines.some(x=>x.reverse===l.id)).map(l=>[l.call+' · '+l.order+' · 返 '+l.reward/100,l.id]));
    for(const id of ['labBuyer','labOrder','labLine']) $(id).disabled=!$(id).options.length;
  }
  select($('labProduct'),Object.keys(R.products).map(id=>[R.products[id][0],id]));
  $('labProduct').value='refill';
  form.addEventListener('click',e=>{
    const action=e.target.dataset.op;
    if(!action)return;
    try{
      if(action==='reset'||action==='fresh'){
        if(!confirm('恢复渠道样例，将清除本轮渠道申请、绑定和返利流水。其他业务数据不受影响。'))return;
        R.reset(action==='fresh');result.textContent='渠道数据已重置';refresh();return;
      }
      const row=R.change(db=>{
        if(action==='pay')return R.pay(db,link.value,$('labProduct').value,R.id(db,'DD'));
        if(action==='reverse')return R.reverse(db,$('labLine').value);
        const n=$('labAmount').value;
        if(!/^\d+(\.\d{1,2})?$/.test(n))throw new Error('请输入最多两位小数的彩豆数量');
        return R.consume(db,order.value,Math.round(Number(n)*100),R.id(db,'XF'));
      });
      refresh();
      if(action==='pay'){
        order.value=row.id;
        result.textContent=row.id+' 支付成功，到账 '+row.granted/100+' 彩豆，尚未返利';
      }else{
        result.textContent=row.id+' 分摊 ¥'+(row.principal/100).toFixed(2)+'，返利变动 '+(row.reward/100).toFixed(2)+' 彩豆';
        if(!row.reverse)$('labLine').value=row.id;
      }
    } catch(err){result.textContent=err.message;}
  });
  window.addEventListener('pageshow',refresh);
  window.addEventListener('storage',e=>{if(e.key===R.KEY)refresh();});
})();
