// 门户和工作台使用同一份金额输入、命中档和到账试算。
(function () {
  'use strict';
  window.mountTopUp = function (el, buy) {
    const B = window.BeanPlan;
    const tiers = B.saleBoosters();
    const buttons = [100, 300, 500, 1000, 5000];
    const amount = el.querySelector('input')?.value ?? '500';
    el.innerHTML = `<div class="tu-entry">
      <label for="topUpAmount">充值金额（元）</label>
      <div class="tu-input">¥<input id="topUpAmount" type="text" inputmode="numeric" autocomplete="off" placeholder="请输入正整数" aria-describedby="topUpHint"></div>
      <div class="tu-quick">${buttons.map(n=>`<button type="button" data-amount="${n}">¥${B.fmtInt(n)}</button>`).join('')}</div>
      <div class="tu-scale">${tiers.map(t=>`<div><span>${t.range}</span><b>${t.ratio?'赠 '+t.ratio+'%':'无赠送'}</b></div>`).join('')}</div>
    </div>
    <div class="tu-summary">
      <div aria-live="polite"><span>到账彩豆</span><strong id="boostGet"></strong><div id="topUpHint"></div></div>
      <button id="boostBtn" type="button">立即充值</button>
    </div>`;
    const input = el.querySelector('input'), submit = el.querySelector('#boostBtn');
    const total = el.querySelector('#boostGet'), hint = el.querySelector('#topUpHint');
    input.value=amount;
    function update() {
      const b=B.boosterDef(input.value);
      submit.disabled=!b;
      input.setAttribute('aria-invalid',String(!b));
      el.querySelectorAll('[data-amount]').forEach(x=>x.setAttribute('aria-pressed',String(+x.dataset.amount===b?.price)));
      el.querySelectorAll('.tu-scale div').forEach((x,i)=>x.classList.toggle('matched',tiers[i].code===b?.code));
      total.textContent=b ? B.fmtBeans(b.total) : '—';
      const next=b && tiers.find(t=>t.min>b.price && t.ratio>b.ratio);
      hint.textContent=!b ? '请输入至少 1 元的有效整数金额' :
        b.gift ? '基础 '+B.fmtBeans(b.base)+' + 赠送 '+B.fmtBeans(b.gift)+'（'+b.ratio+'%）' :
        next ? '再充 '+B.money(next.min-b.price,0)+' 可享 '+next.ratio+'% 赠送' : '按实付金额到账';
      return b;
    }
    el.querySelectorAll('[data-amount]').forEach(x=>x.onclick=()=>{input.value=x.dataset.amount;update();});
    input.oninput=update;
    submit.onclick=()=>{const b=update(); if(b)buy(b);};
    update();
  };
})();
