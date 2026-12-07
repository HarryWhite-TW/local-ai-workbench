const test=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const vm=require('node:vm');

const source=readFileSync(join(__dirname,'../../src/companion_core/static/nexus.js'),'utf8');
const indexCode=source.slice(source.indexOf('  function desktopIndexOwner()'),source.indexOf('  window.nexusOpenWork=openWork;'));

function fixture(){
  function node(){
    return {children:[],textContent:'',append(...items){this.children.push(...items);},replaceChildren(){this.children=[];}};
  }
  const dom=new Map(['desktop-index-list','desktop-index-status','desktop-index-refresh','nexus-execution-notice'].map(id=>[id,node()]));
  const requests=[],opens=[];
  const context=vm.createContext({
    desktop:true,route:'work',navigation:0,current:{offline:false,workspace:'root-a'},
    body:{dataset:{workDetail:'false'}},identity:{account:'owner-a',workspace:'root-a',workIndexReady:true},
    window:{companionProjectStatus:()=>context.identity,openCompanionChat:(...ids)=>opens.push(ids)},
    go:(route)=>opens.push(route),names:{},el:id=>dom.get(id),text:(_,value)=>({...node(),textContent:value}),
    fetch:()=>new Promise(resolve=>requests.push((data)=>resolve({ok:true,json:async()=>data}))),
  });
  vm.runInContext(indexCode,context);
  const update=()=>context.updateDesktopIndexOwner();
  const settle=async(i,account,workspace,title)=>{
    requests[i]({account,workspace,works:[{id:'proposal',chat:account,title,state:'AWAITING_AUTHORIZATION'}]});
    await new Promise(setImmediate);
  };
  const list=()=>dom.get('desktop-index-list').children;
  const switchTo=(account,workspace,ready=true)=>{
    context.identity={account,workspace,workIndexReady:ready};
    context.current.workspace=workspace;
    update();
  };
  return {context,requests,opens,settle,list,switchTo,update};
}

test('account change clears displayed rows and rejects a stale click and the previous account response',async()=>{
  const e=fixture();e.update();
  await e.settle(0,'owner-a','root-a','隔離資料 A');
  const stale=e.list()[0].children[0];
  void e.context.loadDesktopIndex();
  e.switchTo('owner-b','root-a');
  assert.equal(e.list().length,0);
  stale.onclick();
  assert.deepEqual(e.opens,[]);
  await e.settle(1,'owner-a','root-a','延遲資料 A');
  assert.equal(e.list().length,0);
  await e.settle(2,'owner-b','root-a','隔離資料 B');
  e.list()[0].children[0].onclick();
  assert.deepEqual(e.opens,['chat',['owner-b','proposal']]);
});

test('workspace changes, host response mismatch and a same-account re-login never reuse stale rows',async()=>{
  const e=fixture();e.update();
  e.switchTo('owner-a','root-b');
  await e.settle(0,'owner-a','root-a','延遲舊工作區');
  assert.equal(e.list().length,0);
  await e.settle(1,'other-owner','root-b','非預期身分');
  assert.equal(e.list().length,0);
  void e.context.loadDesktopIndex();
  e.switchTo('owner-a','root-b',false);
  assert.equal(e.requests.length,3);
  e.switchTo('owner-a','root-b',true);
  await e.settle(2,'owner-a','root-b','登入前的舊回應');
  assert.equal(e.list().length,0);
  await e.settle(3,'owner-a','root-b','登入後的新回應');
  assert.equal(e.list()[0].children[0].children[1].textContent,'登入後的新回應');
  e.context.current.offline=true;e.update();
  assert.equal(e.list().length,0);
});

test('a stale or mismatched task lookup cannot open the legacy task or a foreign chat',async()=>{
  const e=fixture();e.update();
  const first=e.context.openWork('task');
  e.switchTo('owner-b','root-a');
  await e.settle(1,'owner-a','root-a','延遲任務');
  await first;
  const second=e.context.openWork('task');
  await e.settle(3,'owner-a','root-a','非預期任務');
  await second;
  assert.deepEqual(e.opens,[]);
});
