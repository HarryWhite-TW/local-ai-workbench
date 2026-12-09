'use strict';
window.NexusAdaptive=(()=>{
  const relation='nexus-companion-developer';
  const togglePreference=()=>{
    try{return localStorage.getItem(relation)==='1';}catch{return false;}
  };
  function create({text,api,el,changed,active}){
    const toggle=el('nexus-mode-toggle');
    let advanced=togglePreference();
    const sync=()=>{
      toggle?.setAttribute('aria-pressed',String(advanced));
      if(toggle)toggle.textContent=advanced?'開發者模式：開啟':'開發者模式';
    };
    sync();
    if(toggle)toggle.addEventListener('click',()=>{
      advanced=!advanced;
      try{localStorage.setItem(relation,advanced?'1':'0');}catch{}
      sync();void changed();
    });
    function execution(turn){
      const details=text('details','');details.className='adaptive-proof';
      details.append(text('summary','本回合執行資訊'),
        text('p','模型設定：'+(turn.model||'未記錄')+' · 推理：'+(turn.requested_effort||'未記錄')),
        text('p','回答狀態：'+(turn.status||'未記錄')+' · 交付：'+(turn.delivery_state||'未另記錄')));
      if(turn.response_id)details.append(text('p','Provider 回應識別：'+turn.response_id));
      const entries=Array.isArray(turn.sources)?turn.sources:[];
      if(entries.length)details.append(text('p','來源數：'+entries.length+'。全文及授權請使用原來源核對入口。'));
      return details;
    }
    function review(chat,draft){
      const box=text('section','');box.className='adaptive-decision chat-work-card';
      box.setAttribute('aria-label','正式知識待核對');
      box.append(text('h3','核對知識更新'),text('p',draft.record.title+' · 待確認，尚未寫入'));
      const compare=text('div','');compare.className='adaptive-compare';
      for(const [label,record] of [['現行版本',draft.before],['更新後',draft.record]]){
        const column=text('div','');
        column.append(text('strong',label+' · '+record.date),text('p',record.summary));
        compare.append(column);
      }
      box.append(compare,text('p','適用範圍：'+draft.record.scope+'。更新後仍允許模型查找；不取代其他裁決。'));
      const proof=text('details','');proof.className='adaptive-proof';proof.open=advanced;
      proof.append(text('summary','當輪來源摘錄與版本'),text('p','使用者提供的摘錄，仍須核對是否為正式裁決。'),
        text('blockquote',draft.excerpt),text('p',draft.reference+' → v'+draft.version));
      box.append(proof);
      const reviewNote=text('p','確認前請核對新摘要與正式來源；這一步會保存核准的版本。');
      const controls=text('div','');controls.className='chat-toolbar';
      const apply=text('button','確認正式來源並儲存');apply.type='button';apply.className='primary-button';
      const dismiss=text('button','不更新');dismiss.type='button';dismiss.className='secondary-button';
      const status=text('p','');status.setAttribute('role','status');status.tabIndex=-1;
      async function decide(write){
        if(!active(chat)||apply.disabled)return;
        apply.disabled=dismiss.disabled=true;
        try{
          const result=await api('project-knowledge-guided-'+(write?'apply':'dismiss'),{
            chat,proposal:draft.id,...(write?{decision_attested:true}:{})
          });
          if(!active(chat))return;
          status.textContent=write?'已保存知識 v'+result.version+'。':'未更新知識。';
          const receipt=text('p',status.textContent);receipt.className='adaptive-receipt';receipt.setAttribute('role','status');
          await changed();
          if(active(chat)){
            const target=el('chat-messages')?.querySelector('[data-turn="'+CSS.escape(draft.turn)+'"] .chat-answer');
            if(target)target.append(receipt);
          }
        }catch(error){
          if(!active(chat))return;
          status.textContent=error.message;status.focus();
          apply.disabled=dismiss.disabled=false;
        }
      }
      apply.onclick=()=>void decide(true);dismiss.onclick=()=>void decide(false);
      controls.append(apply,dismiss);box.append(reviewNote,controls,status);
      return box;
    }
    function provenance(chat){
      const box=text('section','');box.className='adaptive-decision chat-work-card';
      const open=text('button','核對兩份裁決的來源');open.type='button';open.className='secondary-button';
      const status=text('p','');status.setAttribute('role','status');
      box.append(text('h3','正式知識 · 來源校對'), text('p','現行摘要合併了原主線和後續裁決。校對會保留舊版，並讓兩份來源各自可查。'),open,status);
      open.onclick=async()=>{
        if(!active(chat)||open.disabled)return;
        open.disabled=true;
        try{
          const draft=await api('project-knowledge-provenance-preview',{chat});
          if(!active(chat))return;
          const modal=document.createElement('dialog');
          modal.className='chat-auxiliary';modal.setAttribute('aria-label','核對兩份裁決的來源');
          const heading=text('h2','核對來源拆分');
          const records=text('div','');records.className='adaptive-compare';
          for(const [label,row] of [['原主線 · 新版沿用原始內容',draft.mainline],['First Dogfood · 獨立來源',draft.supplement]]){
            const card=text('div','');
            card.append(text('strong',label),text('p',row.title),text('p',row.scope+' · '+row.date),text('p',row.summary));
            records.append(card);
          }
          const old=text('details','');old.className='adaptive-proof';
          old.append(text('summary','查看保留的舊版混合摘要'),text('p',draft.before.summary));
          const msg=text('p','');msg.setAttribute('role','status');
          const apply=text('button','確認兩份來源並儲存');apply.type='button';apply.className='primary-button';
          const close=text('button','先不變更');close.type='button';close.className='secondary-button';
          const controls=text('div','');controls.className='chat-toolbar';controls.append(apply,close);
          modal.append(heading, records, old, text('p','一次確認將同時保留原主線及新增獨立來源。舊版不會被改寫。'),controls,msg);
          document.body.append(modal);
          modal.addEventListener('close',()=>{modal.remove();open.disabled=false;},{once:true});
          close.onclick=()=>modal.close();
          apply.onclick=async()=>{
            if(!active(chat)||apply.disabled)return;
            apply.disabled=true;
            try{
              const saved=await api('project-knowledge-provenance-apply',{chat,approval:draft.approval,decision_attested:true});
              modal.close();
              await changed();
              if(active(chat)&&saved.updated)el('chat-messages')?.append(text('p','已保存主線 v4 和獨立補充裁決 v1。'));
            }catch(error){msg.textContent=error.message;apply.disabled=false;}
          };
          modal.showModal();
        }catch(error){if(active(chat))status.textContent=error.message;open.disabled=false;}
      };
      return box;
    }
    return {developer:()=>advanced,execution,review,provenance};
  }
  return {create};
})();
