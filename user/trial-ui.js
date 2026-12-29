(function () {
  'use strict';
  const T = window.Trial;
  function dialog(title, who, message, action, commit, review) {
    const el = document.createElement('dialog');
    el.style.cssText = 'position:fixed;margin:auto;border:0;border-radius:18px;padding:24px;width:min(480px,94vw);max-height:92dvh;overflow:auto;box-shadow:0 16px 80px #12337140;color:#182d51;background:white;box-sizing:border-box';
    el.innerHTML = '<style>dialog::backdrop{background:#11284d52}</style><h3 style="font-size:19px;margin:0"></h3><strong style="display:block;color:#245dec;margin:18px 0 8px"></strong><p style="font-size:14px;color:#485d7b;line-height:1.85;margin:0"></p><div role="alert" style="color:#b33421"></div><div style="display:flex;justify-content:flex-end;gap:10px;flex-wrap:wrap;margin-top:24px"><button>取消</button><button></button></div>';
    el.querySelector('h3').textContent = title;
    el.querySelector('strong').textContent = who;
    el.querySelector('p').textContent = message;
    const [cancel, ok] = el.querySelectorAll('button');
    cancel.style.cssText = ok.style.cssText = 'border:none;padding:10px 18px;border-radius:10px;color:#395276;background:#f0f5ff;font-size:14px;cursor:pointer';
    ok.style.background = '#285ff4'; ok.style.color = 'white'; ok.textContent = action;
    cancel.onclick = () => el.close();
    ok.onclick = () => {
      try { commit(); el.close(); }
      catch (err) { el.querySelector('[role=alert]').textContent = err.message; }
    };
    if (review) {
      const info=document.createElement('div');
      info.style.cssText='color:#627594;font-size:13px;margin-bottom:12px';
      info.textContent=review.applicant;
      el.querySelector('strong').after(info);
      const reject = document.createElement('button');
      reject.style.cssText = cancel.style.cssText + ';color:#b42318;background:#fff2f0';
      reject.textContent = '驳回';
      ok.before(reject);
      ok.disabled = !review.canApprove;
      if (ok.disabled) ok.style.opacity = '.5';
      reject.onclick = () => {
        if (el.querySelector('textarea')) return;
        const field = document.createElement('label');
        field.style.cssText = 'display:block;margin:16px 0;font-weight:600;font-size:14px';
        field.innerHTML = '驳回原因（必填）<textarea required rows="3" placeholder="请填写原因，用户将在站内信中看到" style="display:block;margin-top:8px;width:100%;padding:10px;border:1px solid #b8caf2;border-radius:10px;resize:vertical;font:inherit;font-weight:400;box-sizing:border-box"></textarea>';
        const input = field.querySelector('textarea');
        input.oninput = () => { el.querySelector('[role=alert]').textContent = ''; };
        el.querySelector('p').textContent = '驳回后，该智能体的剩余次数和有效期保持不变。';
        el.querySelector('[role=alert]').before(field);
        ok.remove();
        reject.textContent = '确认驳回';
        reject.style.background = '#b42318';
        reject.style.color = '#fff';
        reject.onclick = () => {
          try { review.reject(input.value); el.close(); }
          catch (err) { el.querySelector('[role=alert]').textContent = err.message; input.focus(); }
        };
        input.focus();
      };
    }
    el.onclose = () => el.remove();
    document.body.appendChild(el); el.showModal();
  }
  if (document.getElementById('grid') || document.getElementById('freeBenefit')) {
    const notify = () => window.dispatchEvent(new Event('trial:changed'));
    document.addEventListener('click', e => {
      const button = e.target.closest('[data-apply-agent]');
      if (!button || button.disabled) return;
      const agent = button.dataset.applyAgent;
      const login = document.getElementById('loginBtn');
      if (login && login.style.display !== 'none') login.click();
      if (T.eligibility(agent) !== 'eligible') { notify(); return; }
      const item = CYMarket.agents.find(x => x.id === agent);
      const count=T.rules().count;
      dialog('免费试用申请', item.name,
        '审核通过后，预计可免费试用该智能体 '+count+' 次，自通过之日起 7 天内有效。审核结果将通过站内信通知。','提交申请', () => {
          if(T.rules().count!==count) throw Error('试用额度已更新，请关闭弹窗后重新申请。');
          const submitted = T.apply(agent);
          notify();
          CYMarket.toast(submitted ? '申请已提交，请留意站内通知' : '申请状态已变化，请查看当前状态');
        });
    });
  }
  if (document.getElementById('accOrgTbody')) {
    const pop = document.createElement('button');
    pop.type='button'; pop.className='btn btn-outline'; pop.hidden=true;
    pop.style.cssText='position:fixed;z-index:2000;background:#fff;color:#254a8f;border:1px solid #ddecff;box-shadow:0 6px 28px #143d7b26;padding:14px 20px;border-radius:12px';
    pop.textContent='重置免费次数';
    document.body.appendChild(pop);
    function hide(){ pop.hidden=true; pop.style.display='none'; }
    hide();
    function reset(btn, selected) {
      const id = btn.dataset.trial, state = T.rules(), count = state.count;
      const last = state.accounts[id], requests = T.pending(id);
      const row=btn.closest('tr'), name=row.querySelector('strong').textContent;
      const phone=row.querySelector('.code-sub')?.textContent || row.cells[2].textContent;
      if (selected || requests.length) {
        if (!selected && requests.length > 1) {
          const list = document.createElement('dialog');
          list.style.cssText='border:0;border-radius:18px;padding:24px;width:min(480px,94vw);margin:auto;max-height:80vh;overflow:auto;color:#182d51;box-shadow:0 10px 80px #143d7b36';
          list.innerHTML='<style>dialog::backdrop{background:#11284d52}</style><button type="button" style="float:right" class="btn btn-outline btn-sm">关闭</button><h3>待审核的试用申请</h3>';
          list.querySelector('button').onclick=()=>list.close();
          for (const r of requests) {
            const choice = document.createElement('button');
            choice.className='btn btn-outline';
            choice.style.cssText='width:100%;margin-top:12px;white-space:normal;height:auto;padding:12px;justify-content:space-between;gap:12px';
            choice.textContent=r.name;
            const time=document.createElement('small');
            time.style.color='#64748b'; time.textContent=T.stamp(r.time);
            choice.appendChild(time);
            choice.onclick=()=>{list.close(); reset(btn,r);};
            list.appendChild(choice);
          }
          list.onclose=()=>list.remove();
          document.body.appendChild(list); list.showModal();
          return;
        }
        const r = selected || requests[0];
        if (!requests.some(x=>x.request===r.request && x.agent===r.agent)) return window.trialToast('申请已处理或已失效');
        const message = count
          ? '通过后仅为该智能体恢复 '+count+' 次免费体验，重新计算 7 天。其他智能体的次数和有效期保持不变。'
          : '当前配置已关闭免费体验，暂不能通过申请。';
        dialog('审核免费试用申请', r.name, message, '通过申请', () => {
          T.review(id, r.agent, r.request, 'approved', '', count);
          window.trialToast('申请已通过，已发送站内信');
        }, {
          applicant: name+' · '+phone+' · '+T.stamp(r.time),
          canApprove: !!count,
          reject(reason) {
            T.review(id, r.agent, r.request, 'rejected', reason, count);
            window.trialToast('申请已驳回，已发送站内信');
          }
        });
        return;
      }
      if (!count) return window.trialToast('当前未开放免费体验');
      dialog('重置免费次数', name+' · '+phone+(last?.reset?' · 上次重置 '+T.stamp(last.start):''),
        '重置后，该账号的每个智能体恢复 '+count+' 次免费额度，须在 7 天内使用，逾期未用的次数将清零。同一手机号下的全部身份共用此额度，机构其他成员不受影响。历史使用记录保留，确认后立即生效。','确认重置', () => {
          const a=T.reset(btn.dataset.trial,count);
          window.trialToast('已重置，体验有效至 '+T.stamp(a.end));
        });
    }
    document.addEventListener('click',e=>{
      const btn=e.target.closest('[data-trial]');
      if (!btn || (!pop.hidden && pop.anchor===btn)) return hide();
      pop.textContent = T.pending(btn.dataset.trial).length ? '审核试用申请' : '重置免费次数';
      const r=btn.getBoundingClientRect();
      pop.hidden=false; pop.style.display='block'; pop.anchor=btn;
      pop.style.left=Math.max(8,r.right-pop.offsetWidth)+'px';
      pop.style.top=(r.top>80?r.top-pop.offsetHeight-6:r.bottom+6)+'px';
      pop.onclick=()=>reset(btn);
      pop.focus({preventScroll:true});
    });
    document.addEventListener('scroll',hide,true);
    document.addEventListener('keydown',e=>{if(e.key==='Escape')hide();});
    const params = new URLSearchParams(location.search);
    if (params.get('trial') === 'pending') {
      const btn=document.querySelector('[data-trial="'+T.SELF+'"]');
      const pending = T.pending().find(r=>r.agent===params.get('agent') && r.request===params.get('request'));
      if (btn && pending) {
        btn.scrollIntoView({block:'center'}); reset(btn,pending);
      } else window.trialToast('申请已处理或已失效');
    }
  }
})();
