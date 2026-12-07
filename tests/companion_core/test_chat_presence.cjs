/* Exercise the product presenter with controlled local snapshot sequences. */
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const test=require('node:test');
const vm=require('node:vm');

const source=fs.readFileSync(path.join(__dirname,'../../src/companion_core/static/chat-presence.js'),'utf8');
function setup() {
  const root={dataset:{state:'idle'},suspended:true,toggleAttribute(_,value){this.suspended=value;}};
  const label={textContent:'待命'},space={hidden:false};
  const document={
    hidden:false,body:{dataset:{naturalWork:'true',route:'chat'}},
    getElementById(id){return {'chat-presence':root,'chat-presence-label':label,'chat-space':space}[id];},
    addEventListener(_,listen){this.onVisibility=listen;},
    querySelector(){return null;}
  };
  let intersection,routeChanged,timer;
  const window={};
  vm.runInNewContext(source,{
    window,document,
    IntersectionObserver:class { constructor(callback){intersection=callback;} observe(){} },
    MutationObserver:class { constructor(callback){routeChanged=callback;} observe(){} },
    clearTimeout(){timer=null;},
    setTimeout(callback){timer=callback;return 1;}
  });
  intersection([{isIntersecting:true}]);
  return {presence:window.NexusChatPresence,root,label,
    settle(){timer?.();}, activeTimer:()=>Boolean(timer),
    hideTab(){document.hidden=true;document.onVisibility();},
    showTab(){document.hidden=false;document.onVisibility();},
    route(to){document.body.dataset.route=to;space.hidden=to!=='chat';routeChanged();}};
}
const turn=(delivery,id='turn')=>({
  id,delivery_state:delivery,status:delivery==='awaiting_work_share'?'pending':delivery,
  answer:delivery==='complete'?'local answer':''
});
const native=(state,props={})=>({
  id:'proposal',turn:'turn',kind:'native_codex',natural_offer:true,state,phase:state,task_id:'task',...props
});
const persisted=native('RESULT_PENDING_REVIEW',{result_id:'receipt'});

test('pending model answer resolves once, with identity preserved on refresh',()=>{
  const {presence,root,label,settle,activeTimer}=setup();
  presence.update('scope',turn('pending'),[]);
  assert.equal(root.dataset.state,'thinking');
  presence.update('scope',turn('complete'),[]);
  assert.equal(label.textContent,'回答已完成');
  assert.ok(activeTimer());
  settle();
  presence.update('scope',turn('complete'),[]);
  assert.equal(root.dataset.state,'idle');
  assert.equal(activeTimer(),false);
});

test('initial completed history and a different chat never replay prior results',()=>{
  const {presence,root}=setup();
  presence.update('scope',turn('complete'),[persisted]);
  assert.equal(root.dataset.state,'idle');
  presence.update('scope',turn('pending'),[]);
  presence.update('other-account-or-chat',turn('complete'),[persisted]);
  assert.equal(root.dataset.state,'idle');
});

test('a new, acknowledged fast response can complete before the first poll',()=>{
  const {presence,root,settle}=setup();
  presence.trackTurn('scope','turn');
  presence.update('scope',turn('complete'),[]);
  assert.equal(root.dataset.state,'complete');
  settle();
  presence.update('scope',turn('complete'),[]);
  assert.equal(root.dataset.state,'idle');
});

test('waiting for source or receipt approval is calm and clearly labeled',()=>{
  const {presence,root,label}=setup();
  presence.update('scope',turn('pending'),[]);
  presence.update('scope',turn('complete'),[native('AWAITING_AUTHORIZATION',{task_id:null})]);
  assert.equal(root.dataset.state,'idle');
  assert.equal(label.textContent,'等待授權');
  presence.update('scope',turn('awaiting_work_share','next'),[persisted]);
  assert.equal(root.dataset.state,'idle');
  assert.equal(label.textContent,'等待收據分享確認');
});

test('native success follows the same bound task and its persisted result',()=>{
  const {presence,root,label,settle}=setup();
  presence.trackWork('scope','proposal','task');
  presence.update('scope',turn('complete'),[native('RUNNING')]);
  assert.equal(root.dataset.state,'working');
  presence.update('scope',turn('complete'),[persisted]);
  assert.equal(label.textContent,'診斷成果已保存');
  settle();
  presence.update('scope',turn('complete'),[persisted]);
  assert.equal(root.dataset.state,'idle');
});

test('unbound, wrong-task, and wrong-kind states cannot celebrate',()=>{
  const {presence,root}=setup();
  presence.trackWork('scope','proposal','task');
  presence.update('scope',turn('complete'),[native('RESULT_PENDING_REVIEW')]);
  assert.equal(root.dataset.state,'idle');
  presence.update('scope',turn('complete'),[{...persisted,task_id:'other-task'}]);
  assert.equal(root.dataset.state,'idle');
  presence.update('scope',turn('complete'),[{...persisted,kind:'other'}]);
  assert.equal(root.dataset.state,'idle');
});

test('denial, interruption, expiry, failure, cancellation and unknown terminal remain calm',()=>{
  const {presence,root}=setup();
  for(const state of ['failed','cancelled','interrupted','work_share_declined','work_share_expired']){
    presence.update('scope',turn('pending'),[]);
    presence.update('scope',turn(state),[]);
    assert.equal(root.dataset.state,'idle',state);
  }
  for(const state of ['DECLINED','FAILED','CANCEL_REQUESTED','CANCELLED','UNKNOWN','SUPERSEDED']){
    presence.update('scope',turn('complete'),[native('RUNNING')]);
    presence.update('scope',turn('complete'),[native(state)]);
    assert.equal(root.dataset.state,'idle',state);
  }
});

test('a hidden tab or an inactive route cannot queue a celebration for later',()=>{
  const {presence,root,hideTab,showTab,route}=setup();
  presence.update('scope',turn('pending'),[]);
  hideTab();
  assert.equal(root.suspended,true);
  presence.update('scope',turn('complete'),[]);
  showTab();
  presence.update('scope',turn('complete'),[]);
  assert.equal(root.dataset.state,'idle');

  presence.update('scope',turn('pending','next'),[]);
  route('documents');
  assert.equal(root.suspended,true);
  route('chat');
  presence.update('scope',turn('complete','next'),[]);
  assert.equal(root.dataset.state,'idle');
});
