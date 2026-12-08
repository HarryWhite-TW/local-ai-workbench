/* One presentation surface for the current chat, never an authorization store. */
((root) => {
  'use strict';
  const DOC_REVIEW = ['READY','AWAITING_SAVE','EXPIRED','PREVIEW_FAILED'];
  function relation(snapshot, turn) {
    if(snapshot?.markdown_invalid?.includes(turn))return 'invalid';
    if(snapshot?.export_before_memory===turn)return 'recommended';
    return 'independent';
  }
  function daily(work, invalid) {
    if(invalid&&DOC_REVIEW.includes(work.step))return ['blocked','來源已變更'];
    return ({
      READY:['action','可準備預覽'], AWAITING_SAVE:['action','待核對與保存'],
      EXPIRED:['action','預覽已到期，尚未寫入'], PREVIEW_FAILED:['action','無法準備預覽'],
      SAVED:['done','已保存'], CANCELLED:['closed','已取消'],
      UNKNOWN:['blocked','寫入結果未確認'], FAILED:['closed','保存未完成'],
      INTERRUPTED:['closed','已中斷'], AWAITING_ANSWER:['running','等待回答'],
      RUNNING:['running','處理中'], SAVING:['running','核對寫入結果中'],
    })[work.step]||['closed','狀態未確認'];
  }

  let legacy=false;
  const legacyView=()=>legacy;
  function delivery(entries) {
    const saved=entries.filter(e=>e.mode==='done').length, total=entries.length;
    if(!total)return null;
    if(saved===total)return {key:'settled',title:'成果已全部交付',detail:saved+' 項已完成'};
    if(saved)return {key:'partial',title:'成果部分交付',detail:'已完成 '+saved+' / '+total+' 項'};
    if(entries.some(e=>e.mode==='action'))return {key:'review',title:'成果尚未交付',detail:'有成果待核對'};
    if(entries.some(e=>e.mode==='running'))return {key:'running',title:'成果準備中',detail:'準備完成後仍需核對'};
    return {key:'blocked',title:'成果未交付',detail:'請查看未完成原因'};
  }
  function outcomePresentation(text) {
    const workspace=text('section',''), top=text('header',''), heading=text('h2',''),
      intro=text('p',''), choices=text('div',''), reader=text('div',''), hint=text('p','');
    workspace.id='outcome-workspace';heading.id='outcome-title';heading.tabIndex=-1;
    workspace.setAttribute('aria-labelledby',heading.id);
    intro.setAttribute('role','status');choices.className='outcome-choices';
    reader.className='outcome-reader';hint.className='outcome-hint';
    top.append(text('small','PRISM / 交付工作區'),heading,intro);
    workspace.append(top,hint,choices,reader);
    let key, selection, revision, rendering=[];
    function clear(){
      const related=workspace.closest('#prism-related');
      workspace.remove();if(related)delete related.dataset.outcomes;
      reader.replaceChildren();choices.replaceChildren();delete choices.dataset.signature;selection=null;revision=null;key=null;rendering=[];
    }
    function show(scope,entries,snapshot){
      const related=document.getElementById('prism-related');
      if(legacyView()||!related||document.body.dataset.prismLayout!=='worlds'||
        !document.getElementById('prism-content')?.contains(document.getElementById('chat-space'))){clear();return [];}
      const last=entries.findLast(e=>['markdown','memory'].includes(e.kind))?.turn;
      const items=entries.filter(e=>e.turn===last&&['markdown','memory'].includes(e.kind));
      if(!items.length){clear();return [];}
      if(key!==scope+':'+last){clear();key=scope+':'+last;}
      if(workspace.parentNode!==related)related.prepend(workspace);
      related.dataset.outcomes='true';
      const state=delivery(items);workspace.dataset.phase=state.key;
      if(heading.textContent!==state.title)heading.textContent=state.title;
      if(intro.textContent!==state.detail)intro.textContent=state.detail;
      const recommended=items.length>1&&relation(snapshot,last)==='recommended'&&items.every(e=>e.mode==='action');
      const actions=items.filter(e=>e.mode==='action');
      const notice=recommended?'建議先寫入文件：它引用目前的記憶版本。仍可分別核對或拒絕。':
        actions.length>1?'兩項可分別核對，不限順序。':'';
      hint.hidden=!notice;if(hint.textContent!==notice)hint.textContent=notice;
      rendering=items;
      function select(item,explicit=false){
        if(!item)return;
        const next=item.key+':'+item.version+':'+item.mode;
        if(next===revision&&!explicit)return;
        const previous=selection, focused=reader.contains(document.activeElement);
        selection=item.key;revision=next;
        for(const b of choices.querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.dataset.outcomeKey===selection));
        if(previous!==selection)reader.scrollTop=0;
        const card=item.build?.();
        if(card){
          // Never show paths or saved content until the existing reader is invoked.
          reader.replaceChildren(card);
        }else reader.replaceChildren(text('p',item.label+'：'+item.status));
        if(focused||explicit)reader.querySelector('button:enabled')?.focus({preventScroll:true});
      }
      const chosen=items.find(e=>e.key===selection);
      const preferred=actions.find(e=>e.kind==='markdown')||actions[0]||
        items.find(e=>e.mode==='blocked')||items.find(e=>e.kind==='markdown')||items[0];
      const oldMode=choices.querySelector('button[aria-pressed="true"]')?.dataset.state;
      const item=chosen&&(!actions.length||chosen.mode==='action'||oldMode===chosen.mode)?chosen:preferred;
      const signature=JSON.stringify(items.map(e=>[e.key,e.label,e.mode,e.status]));
      if(choices.dataset.signature!==signature){
        const prior=document.activeElement?.dataset?.outcomeKey;
        choices.replaceChildren(...items.map(e=>{
          const b=text('button','');b.type='button';b.dataset.outcomeKey=e.key;
          b.dataset.state=e.mode;b.setAttribute('aria-pressed',String(e.key===item.key));
          b.append(text('strong',e.label),text('small',e.status));
          b.onclick=()=>select(rendering.find(x=>x.key===e.key),true);
          return b;
        }));
        choices.dataset.signature=signature;
        if(prior)[...choices.children].find(b=>b.dataset.outcomeKey===prior)?.focus({preventScroll:true});
      }
      select(item);
      return items;
    }
    return {show,clear};
  }

  function create({text,el,rerender}) {
    const box=el('guided-dock'), dialog=el('guided-review'), body=el('guided-body'),
      summary=el('guided-summary'), actions=el('guided-actions'), history=el('guided-history'),
      historyList=el('guided-records'), title=el('guided-title'), close=el('guided-close');
    const outcomes=outcomePresentation(text);
    const compare=text('button','比較舊版工作引導');compare.type='button';compare.className='text-button outcome-compare';compare.hidden=true;box.before(compare);
    compare.onclick=()=>{legacy=!legacy;rerender();};
    let scope, active, records=[], dismissedHistory=false;
    const focus=(id)=>(([...box.querySelectorAll('button[data-guide-key]')].find(b=>b.dataset.guideKey===id&&!b.closest('details:not([open])')))||summary).focus({preventScroll:true});
    const makeButton=(label)=>{
      const b=text('button',label);b.type='button';b.className='secondary-button';return b;
    };
    function hide(restore=false){
      const id=active?.key;
      active=null;
      if(dialog.open)dialog.close();
      body.replaceChildren();
      if(restore&&id)focus(id);
    }
    close.onclick=()=>hide(true);
    dialog.addEventListener('cancel',event=>{event.preventDefault();hide(true);});
    function bind(entry, action){
      const b=makeButton(action);
      b.dataset.guideKey=entry.key;
      b.setAttribute('aria-label',action+'：'+entry.label);
      b.onclick=()=>{
        if(!records.includes(entry))return;
        if(entry.open){entry.open(b);return;}
        active={key:entry.key,version:entry.version};
        title.textContent=entry.label;
        body.replaceChildren(entry.build());
        dialog.showModal(); title.focus({preventScroll:true});body.scrollTop=0;
      };
      return b;
    }
    function row(entry, emphasized=false){
      const item=text('li','');item.dataset.guideState=entry.mode;
      const details=text('div','');details.append(text('strong',entry.label),text('small',entry.status));
      item.append(details);
      if(entry.build||entry.open){
        const b=bind(entry,entry.button||'核對');
        if(emphasized)b.className='primary-button';
        item.append(b);
      }
      return item;
    }
    function clear(){
      compare.hidden=true;outcomes.clear();hide(); scope=null; records=[]; box.hidden=true; history.open=false;
      dismissedHistory=false; summary.textContent='';
      actions.replaceChildren();historyList.replaceChildren();
    }
    function display(key, entries, snapshot, status, latest){
      if(scope!==key){clear();scope=key;}
      compare.hidden=document.body.dataset.prismLayout!=='worlds'||!entries.some(e=>e.kind==='markdown');
      compare.textContent=legacy?'回到成果工作區':'比較舊版工作引導';
      const mounted=outcomes.show(key,entries,snapshot);
      entries=entries.filter(e=>!mounted.includes(e));
      const selected=active&&entries.find(e=>e.key===active.key);
      const closedKey=active?.key;
      if(active&&(!selected||!selected.build))hide();
      else if(active&&selected.version!==active.version){
        const inside=body.contains(document.activeElement);
        const y=body.scrollTop;
        active.version=selected.version;
        body.replaceChildren(selected.build());body.scrollTop=y;
        if(inside)title.focus({preventScroll:true});
      }
      const prior=document.activeElement?.dataset?.guideKey;
      records=entries;
      const waiting=entries.filter(e=>e.mode==='action');
      const activeWork=entries.filter(e=>e.mode==='running');
      const archive=entries.filter(e=>!['action','running'].includes(e.mode));
      const activeDoc=waiting.find(e=>e.turn===snapshot?.export_before_memory&&e.kind==='markdown');
      const activeMemory=waiting.find(e=>e.turn===snapshot?.export_before_memory&&e.kind==='memory');
      const recommended=activeDoc&&activeMemory&&relation(snapshot,activeDoc.turn)==='recommended';
      const pair=new Set(recommended?[activeDoc.key,activeMemory.key]:[]);
      const plain=waiting.filter(e=>!pair.has(e.key));
      const groups=[];
      if(recommended){
        const group=text('section','');group.className='guided-recommended';
        group.append(text('h3','建議先保存文件'),
          text('p','這份 Markdown 引用了即將變更的記憶版本。如果先更新或撤回記憶，舊草稿就不能保存。你仍可分別核對或拒絕。'));
        const list=text('ul','');
        list.append(row(activeDoc,true),row(activeMemory));group.append(list);groups.push(group);
      }
      if(plain.length){
        const group=text('section','');group.className='guided-independent';
        if(plain.length>1||recommended)group.append(text('h3',recommended?'其他獨立操作':'獨立操作 · 不限順序'));
        const list=text('ul','');list.append(...plain.map(e=>row(e,waiting.length===1)));group.append(list);groups.push(group);
      }
      actions.replaceChildren(...groups);
      const archived=[...archive].reverse();
      historyList.replaceChildren(...archived.map(e=>row(e)));
      history.hidden=!archived.length;
      if(archived.some(e=>e.mode==='blocked')&&!waiting.length&&!dismissedHistory)history.open=true;
      history.ontoggle=()=>{if(!history.open&&historyList.childElementCount)dismissedHistory=true;};
      const displayStatus=waiting.length?'待處理 · '+waiting.length+' 項':activeWork.length?activeWork[0].status:
        (archive.findLast(e=>e.turn===latest&&e.mode==='blocked')?.status||
         (['pending','awaiting_work_share'].includes(status)?(status==='pending'?'正在整理回答':'等待分享決定'):
          ['failed','interrupted','cancelled'].includes(status)?'回答未完成':
          archive.findLast(e=>e.turn===latest&&e.mode==='done')?'本輪有已保存成果':'工作紀錄'));
      if(summary.textContent!==displayStatus)summary.textContent=displayStatus;
      box.dataset.guideState=waiting.length?'action':activeWork.length||status==='pending'?'running':
        archive.some(e=>e.turn===latest&&e.mode==='blocked')?'blocked':'settled';
      box.hidden=!entries.length&&status!=='pending';
      if(!dialog.open&&!box.hidden&&(prior||closedKey))focus(prior||closedKey);
    }
    return {display,clear};
  }
  
  function collect(conversation, deps) {
    const entries=[], snapshot=conversation.guidance;
    const add=(turn,kind,label,mode,status,button,build,version='',open)=>{
      entries.push({turn:turn.id,key:kind+':'+turn.id,kind,label,mode,status,button,build,version,open});
    };
    return {entries, turn(answer,turn) {
      const m=conversation.memory_preview, expired=conversation.memory_refresh_turn===turn.id;
      if(m?.turn===turn.id||expired){
        const title=expired?'工作記憶':({create:'保存工作記憶',update:'更新工作記憶',withdraw:'撤回工作記憶'}[m.action]||'工作記憶');
        add(turn,'memory',title,'action',expired?'預覽到期，尚未保存':'待核對摘要',
          expired?'重新核對':'核對記憶',
          ()=>expired?deps.memory().expired(conversation.id,turn.id):deps.memory().approval(conversation.id,m),
          expired?'expired':m.approval);
      }else if(snapshot?.memory_confirmed?.includes(turn.id)){
        add(turn,'memory','工作記憶','done','變更已確認');
      }else if(deps.choice(turn.id)){
        add(turn,'memory','工作記憶','closed','已拒絕，原記憶未變更');
      }
      if(turn.work_share){
        add(turn,'source','本輪工作收據','action','待決定是否分享','核對分享',
          ()=>deps.receipt(conversation.id,turn),turn.work_share.sha256);
      }
      const job=turn.daily_work;
      if(!job?.generated)return false;
      const invalid=relation(snapshot,turn.id)==='invalid';
      const [mode,status]=daily(job,invalid);
      const build=invalid?()=>deps.text('p','這份草稿的來源或記憶版本已改變，不能沿用舊確認。請用目前有效的來源重新整理文件，已保存原件不會被改寫。'):
        (mode==='running'?undefined:()=>deps.document(conversation.id,turn,legacyView()?true:"outcome"));
      add(turn,'markdown','Markdown 文件',mode,status,invalid?'查看原因':
        (job.step==='SAVED'?'開啟成果':job.step==='AWAITING_SAVE'?'核對文件':job.step==='EXPIRED'?'前往重新預覽':'查看狀態'),
        build,JSON.stringify(job));
      if(job.step==='SAVED')answer.append(deps.text('small','Markdown 已保存，原件可從工作紀錄讀回。'));
      return true;
    }, work(p,turn,card) {
      if(!p.natural_offer||p.kind!=='native_codex'||p.draft_hidden||p.task_id||p.state!=='AWAITING_AUTHORIZATION')return card;
      const label=p.contract?.title||'唯讀診斷', key='work:'+p.id;
      const group=deps.text('details','');group.className='guided-turn-details';
      group.append(deps.text('summary','唯讀診斷技術資訊'),card);
      const open=()=>{group.open=true;card.querySelector('[data-work-preview]')?.click();};
      entries.push({turn:turn.id,key,kind:'work',label,mode:'action',status:'先核對來源，再決定是否授權',button:'核對診斷',open});
      return group;
    }};
  }
  const api={create,relation,daily,collect,delivery,legacyView};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
  else root.NexusGuidedWork=api;
})(globalThis);

