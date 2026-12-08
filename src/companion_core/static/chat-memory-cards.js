/* Local memory review cards. Tokens stay scoped to the host's current proposal. */
(() => {
  'use strict';
  window.NexusMemoryCards = {
    create({text,api,onDecision}) {
      function expiredMemory(chat, turn){
        const card=text('section','');
        card.className='chat-work-card';
        const hint=text('p','記憶確認已到期，沒有保存。可重新預覽同一份摘要，不會重問模型或重存 Markdown。');
        hint.setAttribute('role','status');
        const button=text('button','重新開啟記憶預覽');
        button.type='button';
        button.className='secondary-button';
        button.onclick=async()=>{
          button.disabled=true;
          try{
            const result=await api('memory-confirm',{chat,turn,action:'refresh'});
            if(!result.refreshed)throw Error('未能重新開啟記憶預覽。');
            await onDecision(chat);
          }catch(error){hint.textContent=error.message;button.disabled=false;}
        };
        card.append(text('h3','工作記憶尚未保存'),hint,button);
        return card;
      }
      function memoryApproval(chat, preview) {
        const card=text('section','');
        card.className='chat-work-card';
        const withdrawing=preview.action==='withdraw';
        const heading={create:'保存工作記憶',update:'更新工作記憶',withdraw:'撤回工作記憶'}[preview.action];
        const explanation=withdrawing
          ? '確認後，其他對話不再查找這份記憶。原始對話與歷史紀錄仍保留。'
          : '確認後，同一帳戶與工作區的後續對話可以查找這份摘要。預覽五分鐘內有效；到期可重新核對。請移除任何敏感內容。';
        card.append(text('h3',heading),text('p',explanation),text('p',preview.kind+' · v'+preview.version));
        const title=document.createElement('input'), summary=document.createElement('textarea');
        if(withdrawing){
          card.append(text('strong',preview.title),text('p',preview.summary));
        }else{
          title.type='text';title.maxLength=80;title.value=preview.title;
          summary.maxLength=680;summary.rows=4;summary.value=preview.summary;
          const titleLabel=text('label','標題'), summaryLabel=text('label','摘要');
          titleLabel.append(title);summaryLabel.append(summary);
          card.append(titleLabel,summaryLabel);
        }
        const approve=text('button',heading), reject=text('button','拒絕');
        approve.type=reject.type='button';
        approve.className='primary-button';reject.className='secondary-button';
        const feedback=text('p','');feedback.setAttribute('role','status');
        async function decide(choice){
          approve.disabled=reject.disabled=true;
          try {
            const body={chat,approval:preview.approval,action:choice};
            if(choice==='apply'&&!withdrawing)Object.assign(body,{title:title.value,summary:summary.value});
            const result=await api('memory-confirm',body);
            if(!result.updated&&!result.cancelled)throw Error('本機未確認記憶狀態。');
            await onDecision(chat,result.cancelled?'已拒絕，記憶未變更。':heading+'已確認 · v'+result.version,{turn:preview.turn,cancelled:result.cancelled===true});
          } catch(error) {
            feedback.textContent=error.message;
            approve.disabled=reject.disabled=false;
          }
        }
        approve.onclick=()=>void decide('apply');
        reject.onclick=()=>void decide('cancel');
        card.append(approve,reject,feedback);
        return card;
      }
      return {approval:memoryApproval,expired:expiredMemory};
    }
  };
})();
