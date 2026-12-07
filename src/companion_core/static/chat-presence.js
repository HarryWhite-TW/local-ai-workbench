/* Presentation only. Chat supplies owner-checked conversation and work snapshots. */
(() => {
  const body=document.body;
  if(body.dataset.naturalWork!=='true'||window.nexusComparisonLayout)return;

  const root=document.getElementById('chat-presence');
  const label=document.getElementById('chat-presence-label');
  const chatSpace=document.getElementById('chat-space');
  const workingPhases=new Set(['STARTING','RUNNING','RECEIVING','SAVING']);
  const idle={state:'idle',label:'待命'};
  let context=null, previousTurn=null, previousWork=null, acceptedTurn=null, acceptedWork=null;
  let base=idle, observed=false, completionTimer=0;

  function render(view) {
    if(root.dataset.state!==view.state)root.dataset.state=view.state;
    if(label.textContent!==view.label)label.textContent=view.label;
  }
  function settle() {
    clearTimeout(completionTimer);
    completionTimer=0;
    render(base);
  }
  function reset() {
    context=previousTurn=previousWork=acceptedTurn=acceptedWork=null;
    base=idle;
    settle();
  }
  function isVisible() {
    return observed&&!document.hidden&&!chatSpace.hidden&&body.dataset.route==='chat';
  }
  function visibility() {
    const visible=isVisible();
    root.toggleAttribute('data-suspended',!visible);
    if(!visible&&completionTimer)settle();
  }
  const observer=new IntersectionObserver(([entry])=>{
    observed=entry.isIntersecting;
    visibility();
  });
  observer.observe(root);
  document.addEventListener('visibilitychange',visibility);
  new MutationObserver(()=>{
    if(chatSpace.hidden||body.dataset.route!=='chat')reset();
    visibility();
  }).observe(body,{attributes:true,attributeFilter:['data-route']});

  function update(scope, turn, proposals) {
    if(scope!==context){
      context=scope;
      previousTurn=previousWork=null;
      base=idle;
      settle();
    }
    const delivery=turn?.delivery_state||turn?.status;
    const waiting=turn?.status==='pending'&&delivery==='pending';
    const sharing=delivery==='awaiting_work_share';
    const works=proposals.filter(p=>p.kind==='native_codex'&&p.natural_offer);
    const active=works.findLast(p=>workingPhases.has(p.phase||p.state)&&p.task_id);
    const stopping=works.some(p=>p.state==='CANCEL_REQUESTED');
    const approval=works.some(p=>p.turn===turn?.id&&p.state==='AWAITING_AUTHORIZATION');
    const marked=(record,item)=>record?.scope===scope&&record.id===item.id;
    const sameWork=(record,item)=>marked(record,item)&&record.task===item.task_id;
    const answerReady=turn?.status==='complete'&&delivery==='complete'&&!!turn.answer&&
      (marked(previousTurn,turn)||marked(acceptedTurn,turn));
    const workReady=works.some(p=>p.state==='RESULT_PENDING_REVIEW'&&p.result_id&&
      (sameWork(previousWork,p)||sameWork(acceptedWork,p)));

    if(turn&&marked(acceptedTurn,turn)&&!waiting&&!sharing)acceptedTurn=null;
    if(acceptedWork&&works.some(p=>sameWork(acceptedWork,p)&&!workingPhases.has(p.phase||p.state)))acceptedWork=null;
    previousTurn=waiting||sharing?{scope,id:turn.id}:null;
    previousWork=active?{scope,id:active.id,task:active.task_id}:null;
    base=active?{state:'working',label:'診斷執行中'}:
      stopping?{state:'idle',label:'停止待確認'}:
      sharing?{state:'idle',label:'等待收據分享確認'}:
      waiting?{state:'thinking',label:'正在回答'}:
      approval?{state:'idle',label:'等待授權'}:idle;

    if(base!==idle){
      settle();
    }else if((workReady||answerReady)&&isVisible()&&!document.querySelector('dialog:modal')){
      render({state:'complete',label:workReady?'診斷成果已保存':'回答已完成'});
      clearTimeout(completionTimer);
      completionTimer=setTimeout(settle,2250);
    }else if(!completionTimer){
      render(base);
    }
  }

  root.hidden=false;
  label.hidden=false;
  window.NexusChatPresence={
    update,reset,
    trackTurn(scope,id){acceptedTurn={scope,id};},
    trackWork(scope,id,task){acceptedWork={scope,id,task};}
  };
})();
