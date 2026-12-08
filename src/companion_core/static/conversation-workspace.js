/* Conversation layout only. Existing controllers own all data and authority. */
(() => {
  if(document.body.dataset.workEnabled!=='true')return;
  const el=id=>document.getElementById(id),body=document.body;
  const node=(tag,value='',className='')=>{const n=document.createElement(tag);n.textContent=value;if(className)n.className=className;return n;};
  const button=(label,run,className='secondary-button')=>{const b=node('button',label,className);b.type='button';b.onclick=run;return b;};
  if(body.dataset.naturalWork==='true'){
    body.dataset.desktopExperience='true';
    el('work-proposal').querySelector('.desktop-work-body').tabIndex=0;
    const nav=el('nexus-navigation');
    const destinations=new Set(['chat','work','project','documents']);
    for(const item of nav.querySelectorAll('button')){
      if(!destinations.has(item.dataset.route))item.hidden=true;
    }
    const header=el('chat-space').querySelector('.chat-heading');
    const history=el('chat-history');
    const historyBar=history.closest('.chat-history-bar');
    const projectStrip=el('project-chat-strip');
    function topTray(label,contents){
      const tray=node('details','','desktop-top-tray');
      const summary=node('summary',label);
      const panel=node('div','','desktop-top-tray-body');
      panel.append(...contents);
      tray.append(summary,panel);
      return tray;
    }
    const historyTray=topTray('對話紀錄',[history]);
    const projectTray=topTray('專案關聯',[projectStrip]);
    historyBar.prepend(historyTray,projectTray);
    const form=el('chat-form');
    const picker=form.querySelector('.desktop-model-picker');
    const tools=form.querySelector('.chat-compose-tools');
    const trays=[historyTray,projectTray,picker,tools];
    function foldTray(tray,restoreFocus=false){
      tray.open=false;
      tray.lastElementChild.inert=true;
      if(restoreFocus)tray.querySelector('summary').focus({preventScroll:true});
    }
    for(const tray of trays){
      foldTray(tray);
      tray.addEventListener('toggle',()=>{
        tray.lastElementChild.inert=!tray.open;
        if(tray.open)for(const other of trays)if(other!==tray)foldTray(other);
      });
      tray.addEventListener('keydown',event=>{
        if(event.key!=='Escape'||!tray.open)return;
        event.stopPropagation();
        foldTray(tray,true);
      });
    }
    history.addEventListener('change',()=>foldTray(historyTray,true));
    document.addEventListener('pointerdown',event=>{
      if(document.querySelector('dialog:modal'))return;
      for(const tray of trays){
        if(tray.open&&!tray.contains(event.target))foldTray(tray);
      }
    });
    window.addEventListener('companion-space',()=>trays.forEach(tray=>foldTray(tray)));
    const actions=form.querySelector('.chat-compose-actions');
    actions.prepend(picker);
    actions.prepend(el('chat-image-controls'));
    el('chat-compose-tools').append(el('web-open'));
    const knowledgeButton=el('desktop-project-knowledge');
    knowledgeButton.hidden=false;
    knowledgeButton.onclick=()=>el('project-knowledge-open').click();
    const chatKnowledge=el('desktop-chat-knowledge');
    chatKnowledge.hidden=false;
    chatKnowledge.onclick=()=>el('project-knowledge-open').click();
    el('project-knowledge-panel').addEventListener('close',()=>{
      if(body.dataset.route==='chat' && tools.open && document.activeElement===document.body)
        chatKnowledge.focus({preventScroll:true});
    });
    const activity=el('desktop-work-anchor');
    let activeWork=null, observedCard=null;
    const transcript=el('chat-messages');
    const locationObserver=new IntersectionObserver(entries=>{
      const current=entries.find(entry=>entry.target===observedCard);
      if(!current||!activeWork||observedCard.dataset.work!==activeWork)return;
      activity.hidden=current.intersectionRatio>=.55 && document.activeElement!==activity;
    },{root:transcript,threshold:[0,.55,1]});
    function observeWorkLocation(){
      const card=activeWork && [...transcript.querySelectorAll('[data-work]')].find(item=>item.dataset.work===activeWork);
      if(card===observedCard)return;
      locationObserver.disconnect();observedCard=card||null;
      if(observedCard)locationObserver.observe(observedCard);
      activity.hidden=!observedCard;
    }
    new MutationObserver(observeWorkLocation).observe(transcript,{childList:true});
    activity.onclick=()=>{
      const card=[...el('chat-messages').querySelectorAll('[data-work]')].find(item=>item.dataset.work===activeWork);
      card?.scrollIntoView({block:'nearest',behavior:'instant'});
      card?.focus({preventScroll:true});
    };
    function clearActivity(){
      activeWork=null;
      locationObserver.disconnect();observedCard=null;
      activity.hidden=true;
      activity.textContent='';
    }
    const preferences=el('desktop-settings');
    const settings=preferences.querySelector('.desktop-settings-body');
    const displayRows=[
      ['motion-setting','動態','減少頁面轉場與展開動畫。'],
      ['quality-setting','光學材質','簡化模式降低即時折射與反射。']
    ];
    for(const [id,title,help] of displayRows){
      const row=el(id).closest('label');
      row.querySelector('strong').textContent=title;
      row.querySelector('small').textContent=help;
      settings.insertBefore(row,el('desktop-appearance'));
    }
    el('desktop-appearance').firstChild.textContent='外觀色調 ';
    el('desktop-settings-open').onclick=()=>preferences.showModal();
    const fromSettings=id=>{
      preferences.close();
      el(id).click();
    };
    el('desktop-account').onclick=()=>fromSettings('chat-settings-open');
    el('desktop-appearance').onclick=()=>fromSettings('preferences');
    el('desktop-settings-close').onclick=()=>preferences.close();
    const reading=el('desktop-reading-size');
    try{reading.value=localStorage.getItem('nexus.desktop.reading')||'18';}catch{}
    function selectReading(){
      if(!['16','18','20','22'].includes(reading.value))reading.value='18';
      body.style.setProperty('--desktop-reading',reading.value+'px');
      try{localStorage.setItem('nexus.desktop.reading',reading.value);}catch{}
    }
    reading.onchange=selectReading;
    selectReading();
    const themeLabels={
      obsidian:['銀弧','銀藍曲面與自然光'],
      umber:['暖弧','柔和暖光與銀藍曲面'],
      porcelain:['霜藍','霜白曲面與冷色高光']
    };
    for(const item of el('settings-dialog').querySelectorAll('[data-theme]')){
      const [name,description]=themeLabels[item.dataset.theme];
      item.querySelector('strong').textContent=name;
      item.querySelector('small').textContent=description;
    }
    // Move the same live editor from the invitation into the conversation.
    // No snapshot of the previous account, draft or response is retained.
    const messages=el('chat-messages');
    const reduced=matchMedia('(prefers-reduced-motion: reduce)');
    let invitationBounds=null, editorMotion=null;
    function endMotion(){editorMotion?.cancel();editorMotion=null;}
    function rememberInvitation(){
      if(body.dataset.route==='chat' && messages.querySelector('.trace-presence')){
        invitationBounds=form.getBoundingClientRect();
      }
    }
    new ResizeObserver(rememberInvitation).observe(form);
    new MutationObserver(()=>{
      if(messages.querySelector('.trace-presence')){rememberInvitation();return;}
      const from=invitationBounds;
      invitationBounds=null;
      if(!from || !from.width || innerWidth<1000 || document.hidden || body.dataset.route!=='chat'
        || body.dataset.motion==='reduced' || reduced.matches)return;
      const to=form.getBoundingClientRect();
      if(!to.width || Math.abs(from.y-to.y)<12)return;
      endMotion();
      editorMotion=form.animate([
        {transform:'translate('+ (from.x-to.x) +'px,'+ (from.y-to.y) +'px)'},
        {transform:'translate(0,0)'}
      ],{duration:300,easing:'cubic-bezier(.2,.76,.22,1)'});
    }).observe(messages,{childList:true});
    reduced.addEventListener('change',endMotion);
    new MutationObserver(()=>{endMotion();invitationBounds=null;rememberInvitation();})
      .observe(body,{attributes:true,attributeFilter:['data-motion','data-route']});
    // The live output dialog grows from the visible portion of its originating answer.
    const outputDialog=el('outputs-panel');
    let outputAnimation=null;
    function cancelOutputAnimation(){
      outputAnimation?.cancel();
      outputAnimation=null;
    }
    function answerBounds(answer){
      if(!answer?.isConnected||!answer.getClientRects().length)return null;
      const rect=answer.getBoundingClientRect(),frame=messages.getBoundingClientRect();
      const left=Math.max(rect.left,frame.left,0),top=Math.max(rect.top,frame.top,0);
      const width=Math.min(rect.right,frame.right,innerWidth)-left;
      const height=Math.min(rect.bottom,frame.bottom,innerHeight)-top;
      return width>=48&&height>=28?{left,top,width,height}:null;
    }
    function outputFrame(rect,end,radius){
      return {transform:`translate(${rect.left-end.left}px,${rect.top-end.top}px) scale(${rect.width/end.width},${rect.height/end.height})`,borderRadius:radius};
    }
    function animateOutput(from,to,duration,done){
      if(document.hidden||body.dataset.motion==='reduced'||reduced.matches||!outputDialog.animate){done();return;}
      const animation=outputDialog.animate([from,to],{
        duration,easing:'cubic-bezier(.22,.82,.23,1)',fill:'both'
      });
      outputAnimation=animation;
      animation.finished.then(()=>{
        if(outputAnimation!==animation)return;
        cancelOutputAnimation();
        done();
      },()=>{});
    }
    const outputReader={
      open(answer){
        const from=answerBounds(answer);
        outputDialog.toggleAttribute('data-fluid-reader',Boolean(from));
        outputDialog.showModal();
        if(!from)return;
        const end=outputDialog.getBoundingClientRect();
        animateOutput(outputFrame(from,end,'18px'),{transform:'none',borderRadius:'26px'},570,()=>{});
      },
      close(answer,done){
        const from=outputDialog.getBoundingClientRect(),to=answerBounds(answer);
        cancelOutputAnimation();
        if(!to||!outputDialog.hasAttribute('data-fluid-reader')){this.discard();done();return;}
        const end=outputDialog.getBoundingClientRect();
        outputDialog.inert=true;
        // A second Escape must not let the browser close the dialog ahead of the reverse motion.
        outputDialog.setAttribute('closedby','none');
        outputDialog.setAttribute('data-fluid-closing','');
        animateOutput(outputFrame(from,end,'26px'),outputFrame(to,end,'18px'),430,()=>{
          this.discard();
          done();
        });
      },
      discard(){
        cancelOutputAnimation();
        if(outputDialog.open)outputDialog.close();
        outputDialog.inert=false;
        outputDialog.removeAttribute('closedby');
        outputDialog.removeAttribute('data-fluid-reader');
        outputDialog.removeAttribute('data-fluid-closing');
      }
    };
    const finishOutput=()=>outputAnimation?.finish();
    outputDialog.addEventListener('close',()=>{
      if(!outputDialog.open&&outputDialog.hasAttribute('data-fluid-closing'))finishOutput();
    });
    window.addEventListener('resize',finishOutput);
    document.addEventListener('visibilitychange',()=>{if(document.hidden)finishOutput();});
    reduced.addEventListener('change',finishOutput);
    new MutationObserver(()=>{if(body.dataset.motion==='reduced')finishOutput();})
      .observe(body,{attributes:true,attributeFilter:['data-motion']});
    const composer=el('chat-question');
    const phases={
      AWAITING_AUTHORIZATION:'等待你的批准', CREATED:'準備中', STARTING:'連接原生 Codex',
      RUNNING:'唯讀診斷執行中', RECEIVING:'正在接收模型內容', SAVING:'主機正在保存成果',
      CANCEL_REQUESTED:'已請求停止，等待終態', CANCELLED:'已確認停止', FAILED:'執行失敗',
      UNKNOWN:'終態未確認', RESULT_PENDING_REVIEW:'成果已保存 · 待獨立審查',
      DECLINED:'已拒絕 · 未執行', SUPERSEDED:'提案已失效'
    };
    const workPhase=p=>phases[p.phase||p.state]||window.CompanionReading.states[p.state]||'狀態未確認';
    window.NexusConversation={
      integrated:true,
      workPhase,
      resetContext:clearActivity,
      outputReader,
      fitInput(){
        composer.style.height='0px';
        composer.style.height=Math.min(Math.max(47,composer.scrollHeight),Math.max(72,innerHeight*.18))+'px';
        return true;
      },
      workMonitor(items,id){
        const work=items.filter(p=>p.chat===id&&p.natural_offer).at(-1);
        if(!work){clearActivity();return;}
        activeWork=work.id;
        activity.textContent=workPhase(work)+' ↘';
        activity.dataset.phase=work.phase||work.state;
        observeWorkLocation();
      }
    };
    window.addEventListener('resize',window.NexusConversation.fitInput);
    window.addEventListener('companion-chat-selected',event=>{
      header.dataset.hasConversation=String(Boolean(event.detail.id));
      el('chat-title').textContent=event.detail.id?'對話':'Companion';
    });
    const knowledgeForm=el('project-knowledge-form');
    const knowledgeReader=el('desktop-knowledge-reader');
    const knowledgeManage=el('desktop-knowledge-manage');
    let managingKnowledge=false;
    const syncKnowledge=()=>{
      const list=el('project-knowledge-list');
      knowledgeReader.textContent=el('project-knowledge-summary').value;
      knowledgeReader.hidden=managingKnowledge||!list.value;
      knowledgeManage.hidden=!list.value;
      knowledgeManage.setAttribute('aria-expanded',String(managingKnowledge));
      knowledgeManage.textContent=managingKnowledge?'返回閱讀':'管理這份摘要';
      knowledgeForm.classList.toggle('desktop-knowledge-browse',Boolean(list.value)&&!managingKnowledge);
    };
    el('project-knowledge-open').addEventListener('click',()=>{
      managingKnowledge=false;
      syncKnowledge();
    });
    new MutationObserver(syncKnowledge).observe(el('project-knowledge-list'),{childList:true});
    el('project-knowledge-list').addEventListener('change',()=>{managingKnowledge=false;syncKnowledge();});
    knowledgeManage.onclick=()=>{managingKnowledge=!managingKnowledge;syncKnowledge();};
    if(!location.hash&&!window.PrismWorlds)el('open-chat').click();
    return;
  }
  if(window.nexusComparisonLayout){
    const mark=()=>{if(!location.hash.startsWith('#chat'))return;const [route,query]=location.hash.split('?'),p=new URLSearchParams(query);p.set('layout','ux02');history.replaceState(history.state,'',route+'?'+p);};
    window.addEventListener('companion-chat-selected',()=>queueMicrotask(mark));mark();return;
  }
  body.dataset.conversationLayout='true';
  const preferenceKey='nexus.conversation.reading.v1';let prefs={font:'18',width:'comfortable'};
  try{const saved=JSON.parse(localStorage.getItem(preferenceKey)||'null');if(['18','20','22'].includes(saved?.font))prefs.font=saved.font;if(['comfortable','wide'].includes(saved?.width))prefs.width=saved.width;}catch{}
  function applyPreferences(){body.style.setProperty('--conversation-font',prefs.font+'px');body.dataset.readingWidth=prefs.width;try{localStorage.setItem(preferenceKey,JSON.stringify(prefs));}catch{}}
  applyPreferences();
  const heading=el('chat-space').querySelector('.chat-heading');el('chat-title').textContent='Companion';
  heading.append(el('chat-history').parentElement);el('chat-history').setAttribute('aria-label','切換保存的對話');
  const tools=node('div','','conversation-tools');
  const options=node('div','','conversation-options');options.id='conversation-options';options.hidden=true;
  const settings=button('閱讀設定',()=>{options.hidden=!options.hidden;settings.setAttribute('aria-expanded',String(!options.hidden));});
  settings.setAttribute('aria-expanded','false');settings.setAttribute('aria-controls',options.id);
  function choice(label,values,selected,change){const wrap=node('label',label),select=node('select');select.setAttribute('aria-label',label);for(const [value,name]of values){const o=node('option',name);o.value=value;select.append(o);}select.value=selected;select.onchange=()=>change(select.value);wrap.append(select);return wrap;}
  options.append(choice('閱讀字級',[['18','舒適 · 18'],['20','大字 · 20'],['22','特大 · 22']],prefs.font,value=>{prefs.font=value;applyPreferences();fitInput();}),
    choice('閱讀寬度',[['comfortable','自然行長'],['wide','寬敞閱讀']],prefs.width,value=>{prefs.width=value;applyPreferences();}),
    button('收合／展開側欄',()=>el('nexus-sidebar-toggle').click()));
  const compare=node('a','比較 UX-02 版面');compare.target='_blank';compare.rel='noopener';
  function comparisonLink(){const id=window.companionChatSelection?.()||'';compare.href='/#chat?'+new URLSearchParams({...(id?{chat:id}:{}),layout:'ux02'});}
  comparisonLink();window.addEventListener('companion-chat-selected',comparisonLink);options.append(compare);
  const parking=node('div');parking.hidden=true;parking.id='conversation-parking';parking.append(el('project-chat-strip'));
  const layout=node('div','','conversation-body');layout.id='conversation-body';
  el('chat-reading').before(layout);
  const column=node('div','','conversation-column');
  column.append(el('chat-reading'),el('document-chat-context'),el('work-chat-context'),el('chat-form'));layout.append(column);
  const pane=node('aside','','conversation-reader');pane.id='conversation-reader';pane.hidden=true;pane.setAttribute('aria-label','情境閱讀區');
  const monitor=node('aside','','conversation-work-monitor');monitor.id='conversation-work-monitor';monitor.hidden=true;
  monitor.setAttribute('aria-labelledby','conversation-monitor-title');
  const monitorTitle=node('h2','工作進度');monitorTitle.id='conversation-monitor-title';
  const monitorList=node('ul');monitorList.setAttribute('aria-live','polite');
  monitor.append(monitorTitle,monitorList);layout.append(monitor);
  const monitorToggle=button('工作進度',()=>{if(!current)showMonitor(monitor.hidden);});
  monitorToggle.hidden=true;monitorToggle.setAttribute('aria-controls',monitor.id);monitorToggle.setAttribute('aria-expanded','false');
  function showMonitor(show){monitor.hidden=!show;monitorToggle.setAttribute('aria-expanded',String(show));}
  function clearMonitor(){showMonitor(false);monitorToggle.hidden=true;monitorList.replaceChildren();}
  const readerHeader=node('header'),readerTitle=node('h2'),readerSelect=node('select');readerSelect.setAttribute('aria-label','閱讀內容');
  const focus=button('專注閱讀',()=>{body.dataset.readerFocus=body.dataset.readerFocus==='true'?'false':'true';focus.setAttribute('aria-pressed',body.dataset.readerFocus);});focus.setAttribute('aria-pressed','false');
  const close=button('關閉閱讀',()=>closeReader(true),'text-button');close.setAttribute('aria-label','關閉情境閱讀區');
  readerHeader.append(readerTitle,focus,close);
  const readerBody=node('div','','conversation-reader-body'),readerFooter=node('footer');readerBody.tabIndex=0;
  pane.append(readerHeader,readerSelect,readerBody,readerFooter);layout.append(pane);
  tools.append(button('專案情境',()=>openReader('專案情境',[{label:'目前對話的專案',mount:[el('project-chat-strip')]}],'project')),monitorToggle,settings);
  heading.append(tools);heading.after(options);el('chat-space').append(parking);
  let current=null,mounted=[],lastFocus=null;
  function restoreMounted(){for(const {element,placeholder}of mounted){if(placeholder.parentNode)placeholder.replaceWith(element);}mounted=[];}
  function mount(element,parent){const placeholder=document.createComment('conversation reading position');element.before(placeholder);mounted.push({element,placeholder});parent.append(element);}
  function closeReader(cancel=false){
    const mode=current?.mode;restoreMounted();current=null;pane.hidden=true;body.dataset.readerOpen='false';body.dataset.readerFocus='false';focus.setAttribute('aria-pressed','false');
    monitorToggle.disabled=false;
    readerBody.replaceChildren();readerFooter.replaceChildren();
    if(cancel&&mode==='proposal')el('work-close').click();
    if(cancel&&mode==='organize')el('organize-close').click();
    if(lastFocus?.isConnected)lastFocus.focus({preventScroll:true});
  }
  function showSection(index){
    restoreMounted();readerBody.replaceChildren();readerFooter.replaceChildren();
    const section=current.sections[index];readerSelect.value=String(index);
    for(const element of section.mount||[])mount(element,readerBody);
    for(const element of section.footer||[])mount(element,readerFooter);
    if(section.text!==undefined){
      const content=node(section.kind==='code'?'pre':'div','','conversation-reading-content');
      if(section.kind==='code')content.textContent=section.text;else window.CompanionReading.markdown(content,section.text);
      readerBody.append(content);
    }
    readerBody.scrollTop=0;
  }
  function openReader(title,sections,mode='read'){
    if(current)closeReader(current.mode==='proposal'||current.mode==='organize');lastFocus=document.activeElement;current={title,sections,mode};
    showMonitor(false);monitorToggle.disabled=true;
    readerTitle.textContent=title;readerSelect.replaceChildren(...sections.map((s,i)=>{const o=node('option',s.label);o.value=String(i);return o;}));readerSelect.hidden=sections.length===1;
    pane.classList.toggle('trace-result-reader',mode==='diagnosis');
    pane.hidden=false;body.dataset.readerOpen='true';showSection(0);
    if(innerWidth<1100){body.dataset.readerFocus='true';focus.setAttribute('aria-pressed','true');}
    readerBody.focus({preventScroll:true});
  }
  readerSelect.onchange=()=>showSection(Number(readerSelect.value));
  pane.addEventListener('click',event=>{if(event.target.closest('[data-close]')){event.preventDefault();event.stopImmediatePropagation();closeReader(false);}},true);
  pane.addEventListener('keydown',event=>{if(event.key==='Escape'){event.stopPropagation();closeReader(true);}});
  // Secondary spaces stay available without making engineering navigation dominant.
  const nav=el('nexus-navigation'),more=node('details','','conversation-more');more.append(node('summary','更多空間'));
  for(const b of [...nav.querySelectorAll('button')])if(!['chat','project','documents','work'].includes(b.dataset.route))more.append(b);
  nav.prepend(el('open-chat'));nav.append(more);
  const composeToggle=button('展開輸入',()=>{body.dataset.composeExpanded=body.dataset.composeExpanded==='true'?'false':'true';composeToggle.textContent=body.dataset.composeExpanded==='true'?'縮小輸入':'展開輸入';fitInput();el('chat-question').focus();},'text-button');
  el('chat-send').before(composeToggle);el('chat-question').placeholder='寫下想法，或一起處理一件事…';
  function fitInput(){const input=el('chat-question');input.style.height='auto';const expanded=body.dataset.composeExpanded==='true';input.style.height=Math.min(Math.max(input.scrollHeight,expanded?220:58),innerHeight*(expanded ? .46 : .26))+'px';return true;}
  function attachment(id,contentId,label){const b=button(label,()=>openReader(label,[{label:'下則訊息將分享的內容',text:el(contentId).textContent,kind:'code'}],'consent'),'text-button');el(id).append(b);}
  attachment('work-chat-context','work-chat-preview','閱讀待分享的診斷');attachment('document-chat-context','document-chat-content','閱讀本次文件節錄');
  function resetForSelection(){const id=window.companionChatSelection?.()||'';if(resetForSelection.id!==id){clearMonitor();if(current)closeReader(false);}resetForSelection.id=id;}
  window.addEventListener('companion-chat-selected',resetForSelection);
  window.addEventListener('resize',()=>{
    if(current?.mode==='organize'){
      const needsInput=innerWidth<1100,hasInput=current.sections[0].mount.includes(el('chat-question'));
      if(needsInput!==hasInput){current.sections[0].mount=[...(needsInput?[el('chat-question')]:[]),el('organize-panel')];showSection(0);}
    }
    fitInput();
  });
  window.NexusConversation={
    fitInput,
    resetContext(){clearMonitor();if(current)closeReader(true);},
    clearConsent(){if(current?.mode==='consent')closeReader(false);},
    openExisting(id){
      if(!['chat-knowledge','chat-source-dialog'].includes(id))return false;
      const dialog=el(id);openReader(id==='chat-knowledge'?'加入這則訊息的資料':'這一輪的來源快照',[{label:'核對分享範圍',mount:[dialog.querySelector('.chat-aux-body')],footer:[dialog.querySelector('.chat-aux-footer')]}],'consent');return true;
    },
    proposalOpened(){openReader('這次唯讀診斷',[{label:'來源與授權確認',mount:[el('work-proposal')],footer:[el('work-confirm')]}],'proposal');return true;},
    proposalClosed(){if(current?.mode==='proposal')closeReader(false);},
    workPhase(p){
      return ({AWAITING_AUTHORIZATION:'等待你的批准',CREATED:'準備中',STARTING:'連接原生 Codex',
        RUNNING:'原生診斷執行中',RECEIVING:'正在收到模型內容',SAVING:'主機正在保存成果',
        CANCEL_REQUESTED:'已請求停止，等待終態',CANCELLED:'已確認停止',FAILED:'執行失敗',
        UNKNOWN:'終態未確認',RESULT_PENDING_REVIEW:'成果已保存 · 待技術審查',
        DECLINED:'已拒絕 · 未執行',SUPERSEDED:'已有新訊息 · 舊提案已失效'})[p.phase||p.state];
    },
    workMonitor(items,id){
      const rows=items.filter(p=>p.chat===id&&p.natural_offer&&p.kind==='native_codex');
      if(!rows.length){clearMonitor();return;}
      monitorToggle.hidden=false;
      const previousFocus=monitorList.contains(document.activeElement)?document.activeElement.dataset.traceWork:null;
      monitorList.replaceChildren(...rows.map(p=>{
        const item=node('li'),label=node('strong',p.contract?.title||'唯讀診斷');
        const view=button('查看工單',()=>{
          const card=[...el('chat-messages').querySelectorAll('[data-work]')].find(row=>row.dataset.work===p.id);
          const folded=card?.closest('details.guided-turn-details');
          if(folded)folded.open=true;
          card?.focus({preventScroll:true});card?.scrollIntoView({block:'nearest'});
        },'text-button');
        view.dataset.traceWork=p.id;
        item.append(label,node('p',p.goal,'trace-goal'),
          node('p',window.NexusConversation.workPhase(p)||'狀態未確認','trace-state'));
        if(p.contract)item.append(node('small','授權範圍 · '+p.contract.authority+' · '+p.contract.title));
        if(p.result_id)item.append(node('small','主機已保存收據 · 待獨立技術審查'));
        if(p.failure_summary)item.append(node('small',p.failure_summary));
        const events=window.NexusTrace?.timeline(p.events);
        if(events)item.append(events);
        item.append(view);
        return item;
      }));
      if(previousFocus)[...monitorList.querySelectorAll('[data-trace-work]')]
        .find(button=>button.dataset.traceWork===previousFocus)?.focus({preventScroll:true});
    },
    organizeOpened(){openReader('整理選定文件',[{label:'選檔與分享確認',mount:[...(innerWidth<1100?[el('chat-question')]:[]),el('organize-panel')],footer:[el('organize-start')]}],'organize');},
    organizeClosed(){if(current?.mode==='organize')closeReader(false);},
    diagnosis(card,result){
      const summary=node('div','','native-result-summary conversation-diagnosis');
      for(const [key,label]of [['overview','診斷結論'],['next_steps','接下來可以做什麼']]){
        const value=result.presentation?.[key]||(key==='overview'?result.result.slice(0,600):'');if(!value)continue;
        const section=node('section'),content=node('div');section.append(node('h4',label));window.CompanionReading.markdown(content,value);section.append(content);summary.append(section);
      }
      card.append(summary);
      summary.prepend(node('p','保存成果 · 待獨立技術審查','trace-work-meta'));
      const full=result.result.startsWith('Codex 唯讀工程診斷（模型輸出，未經獨立技術審查）\n')?result.result.split('\n\n').slice(1).join('\n\n'):result.result;
      const sections=[{label:'完整診斷',text:full},{label:'程式碼依據',text:result.presentation?.evidence||'請在完整診斷內核對來源引用。'},{label:'原始保存紀錄',text:result.result,kind:'code'}];
      card.append(button('閱讀依據與完整診斷',()=>openReader('診斷成果 · 待審查',sections,'diagnosis')));
      return true;
    },
    workCard(card,p){
      if(p.kind!=='native_codex')return;
      const details=[...card.children].filter(n=>n.tagName==='DETAILS'&&['技術與驗收資訊','工作身分與實際事件'].includes(n.querySelector('summary')?.textContent));
      for(const d of details)d.classList.add('conversation-technical');
      if(details.length)card.append(button('工作紀錄',()=>{for(const d of details)d.open=true;openReader('執行與審查紀錄',[{label:'工作身分與事件',mount:details}]);},'text-button'));
      for(const b of card.querySelectorAll('button'))if(b.textContent==='用這份診斷接著聊')b.className='primary-button conversation-followup';
    },
    organizationCard(card,job){
      if(!job.plan)return;
      const sections=job.plan.map(p=>({label:p.name+' · '+p.category,text:'分類：'+p.category+'\n\n'+p.reason+'\n\n> '+p.evidence.replace(/\n/g,'\n> ')+'\n\n副本位置：'+p.destination}));
      card.append(button('閱讀分類依據',()=>openReader('文件分類與原文',sections),'text-button'));
    }
  };
  fitInput();if(!location.hash&&!window.PrismWorlds)el('open-chat').click();
})();
