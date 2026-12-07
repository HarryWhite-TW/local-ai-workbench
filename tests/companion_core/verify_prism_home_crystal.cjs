/* Homepage optical-path evidence. Existing isolated fixture and local Chrome only. */
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {spawn}=require('node:child_process');
const {pathToFileURL}=require('node:url');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE_PATH||'playwright');
const root=path.resolve(__dirname,'../..'),output=path.resolve(process.argv[2]);
assert.ok(output.startsWith(path.join(root,'task-evidence')+path.sep));
assert.ok(!fs.existsSync(output));fs.mkdirSync(output,{recursive:true});
const references=process.argv.includes('--references'),only=process.argv.find(x=>x.startsWith('--only='))?.slice(7);
const fixture=spawn(process.env.PRISM_FIXTURE_PYTHON,['-B',path.join(__dirname,'prism_presentation_fixture.py'),
  path.join(output,'synthetic-state')],{cwd:root,env:{...process.env,PYTHONDONTWRITEBYTECODE:'1'},stdio:['pipe','pipe','pipe']});
let browser,log='',ready;const results=[],errors=[];
fixture.stderr.on('data',part=>log+=part);
const save=()=>fs.writeFileSync(path.join(output,'results.json'),JSON.stringify({results,errors},null,2));
function instrument(){
  window.opticalEvidence={contexts:[],draws:{},compilation:[]};
  const original=HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext=function(type,...args){
    const context=original.call(this,type,...args);
    if(!context||!['webgl','webgl2'].includes(type)||context.opticalMeasured)return context;
    context.opticalMeasured=true;
    const name=this.id||(this.closest('.v4-render')?'v4-home':'other-gl');
    const extension=context.getExtension('WEBGL_debug_renderer_info');
    window.opticalEvidence.contexts.push({name,type,at:performance.now(),renderer:extension?context.getParameter(extension.UNMASKED_RENDERER_WEBGL):context.getParameter(context.RENDERER)});
    for(const method of ['drawArrays','drawElements']){
      const fn=context[method];context[method]=function(...values){
        window.opticalEvidence.draws[name]=(window.opticalEvidence.draws[name]||0)+1;
        return fn.apply(this,values);
      };
    }
    for(const method of ['compileShader','linkProgram','getShaderParameter','getProgramParameter']){
      const fn=context[method];context[method]=function(...values){
        const start=performance.now(),result=fn.apply(this,values),duration=performance.now()-start;
        if(method==='compileShader'||method==='linkProgram'||duration>2)
          window.opticalEvidence.compilation.push({name,method,start,duration,result:typeof result==='boolean'?result:null});
        return result;
      };
    }
    return context;
  };
}
async function state(frame){
  return frame.evaluate(()=>{
    const threshold=document.querySelector('#threshold'),stage=document.querySelector('.prism-stage');
    const visible=element=>!!element&&!!element.getClientRects().length&&getComputedStyle(element).visibility!=='hidden';
    const canvas=stage?.querySelector('.v4-render canvas'),r=canvas?.getBoundingClientRect();
    return {at:performance.now(),threshold:document.body.dataset.threshold,owner:document.body.dataset.crystalOwner||null,
      unified:document.body.dataset.prismUnified||null,persistent:threshold?.classList.contains('threshold-persistent'),
      thresholdVisible:visible(threshold),renderer:threshold?.dataset.renderer||null,reason:threshold?.dataset.reason||null,
      v4Visible:visible(canvas),v4Optical:stage?.dataset.optical||null,rig:window.__prismLive,
      hero:r?{x:r.x,y:r.y,width:r.width,height:r.height}:null,telemetry:window.opticalEvidence};
  });
}
async function sample(page,frame,key){
  const value=await state(frame);await page.screenshot({path:path.join(output,key+'.png')});return value;
}
async function product(name,{welcome=false,reduced=false,normal=false,theme='dark'}={}){
  const context=await browser.newContext({viewport:{width:1280,height:880},reducedMotion:reduced?'reduce':'no-preference'});
  await context.addInitScript(instrument);
  await context.addInitScript(config=>{
    if(window===window.top)localStorage.setItem('nexus-prism-worlds-display-v1',JSON.stringify(config));
  },{welcome,theme,motion:'cinematic',nav:'dock'});
  await context.route('**/*',route=>new URL(route.request().url()).origin===ready.url?route.continue():route.abort());
  const page=await context.newPage();page.setDefaultTimeout(150000);page.on('pageerror',error=>errors.push({name,error:error.stack}));
  const start=Date.now();await page.goto(ready.url+(normal?'':'/#prism'),{timeout:180000});
  await page.locator('iframe.prism-scene:not([inert])').waitFor();
  const frame=page.frames().find(f=>f.url().includes('/prism-scene.html'));
  const row={name,theme,reduced,loadMs:Date.now()-start,ready:await sample(page,frame,name+'-ready')};results.push(row);save();
  console.log(name+' ready '+row.loadMs+'ms '+row.ready.renderer+' / '+row.ready.v4Optical);
  if(normal&&!reduced){
    await frame.locator('#threshold').focus();await page.keyboard.press('Enter');
    const epoch=Date.now();row.transition=[];
    for(const seconds of [0.8,2.5,4.5,6.3]){
      await page.waitForTimeout(Math.max(0,seconds*1000-(Date.now()-epoch)));
      row.transition.push({seconds,...await sample(page,frame,name+'-entry-'+seconds)});save();
    }
  }
  row.samples=[];
  for(let i=0;i<3;i++){
    await page.waitForTimeout(1100);row.samples.push(await sample(page,frame,name+'-home-'+i));save();
  }
  if(!process.argv.includes('--before')){
    for(const sample of row.samples){
      assert.equal(sample.owner,'threshold');assert.equal(sample.unified,'home');
      assert.equal(sample.v4Visible,false);assert.ok(sample.telemetry.draws['threshold-gl']>0);
      assert.ok(!sample.telemetry.contexts.some(context=>context.name==='v4-home'));
    }
    const first=row.samples[0].telemetry.draws['threshold-gl'],last=row.samples[2].telemetry.draws['threshold-gl'];
    if(reduced)assert.equal(first,last,'reduced motion keeps one stable accepted optical pose');
    else assert.ok(last>first,'accepted optical renderer continues home motion');
  }
  if(name==='direct-dark'||name==='normal-dark'){
    await page.evaluate(()=>window.nexusNavigate('chat'));
    assert.equal(await page.locator('iframe').count(),0);
    await page.locator('.pw-brand').click();
    await page.locator('iframe.prism-scene:not([inert])').waitFor();
    const returning=page.frames().find(f=>f.url().includes('/prism-scene.html'));
    await page.waitForTimeout(700);row.return=await sample(page,returning,name+'-return');save();
  }
  if(!process.argv.includes('--before')){
    const current=page.frames().find(f=>f.url().includes('/prism-scene.html'));
    const hit=current.locator('.v4-hit');
    const first=await state(current);
    const light=current.locator('.v3-light');
    row.lightControl={visible:await light.isVisible()};
    if(row.lightControl.visible)await light.click({timeout:5000});
    else await light.evaluate(button=>button.click());
    await page.waitForTimeout(180);
    row.light=await sample(page,current,name+'-light');
    const bounds=await hit.boundingBox();
    await page.mouse.move(bounds.x+bounds.width*.5,bounds.y+bounds.height*.49);
    await page.mouse.down();await page.mouse.move(bounds.x+bounds.width*.58,bounds.y+bounds.height*.53,{steps:8});await page.mouse.up();
    await page.waitForTimeout(200);row.drag=await state(current);
    await hit.click({position:{x:bounds.width*.5,y:bounds.height*.49}});await page.waitForTimeout(450);row.click=await state(current);
    assert.notEqual(row.light.rig[3],first.rig[3]);
    assert.notEqual(row.drag.rig[0],row.light.rig[0]);
    if(!reduced)assert.ok(row.click.rig[7]>=0,'click resonance retains existing rig');
    save();
    if(name==='direct-dark'){
      const sceneResponse=await page.request.get(ready.url+'/prism-scene.html');
      row.sceneCsp=sceneResponse.headers()['content-security-policy'];
      for(const hash of fs.readFileSync(path.join(root,'src/companion_core/static/prism-scene.hashes'),'ascii').trim().split(' '))assert.ok(row.sceneCsp.includes(hash));
      assert.match(row.sceneCsp,/sandbox allow-scripts/);
      assert.equal(await page.locator('iframe').getAttribute('sandbox'),'allow-scripts');
      await page.emulateMedia({reducedMotion:'reduce'});await page.waitForTimeout(600);
      const stopped=await state(current);await page.waitForTimeout(650);row.motionStopped=await state(current);
      assert.equal(stopped.telemetry.draws['threshold-gl'],row.motionStopped.telemetry.draws['threshold-gl']);
      assert.equal(row.motionStopped.owner,'threshold');
      await page.emulateMedia({reducedMotion:'no-preference'});await page.waitForTimeout(400);row.motionResumed=await state(current);
      assert.ok(row.motionResumed.telemetry.draws['threshold-gl']>row.motionStopped.telemetry.draws['threshold-gl']);
      await page.setViewportSize({width:1024,height:768});await page.waitForTimeout(300);
      row.resized=await sample(page,current,name+'-resized');assert.equal(row.resized.owner,'threshold');
      await page.setViewportSize({width:1280,height:880});
      await current.locator('.hero-buttons [data-go="chat"]').click();
      await page.locator('#chat-space').waitFor();assert.equal(await page.locator('iframe').count(),0);
      await page.evaluate(()=>window.nexusNavigate('personal'));
      await page.locator('[data-pw-setting="layout"]').selectOption('conversation');
      await page.evaluate(()=>window.nexusNavigate('chat'));assert.equal(await page.locator('#nexus-sidebar').isVisible(),true);
      await page.evaluate(()=>window.nexusNavigate('personal'));
      await page.locator('[data-pw-setting="layout"]').selectOption('worlds');
      await page.getByRole('button',{name:'重播世界入場',exact:true}).click();
      await page.locator('iframe.prism-scene:not([inert])').waitFor();
      const replay=page.frames().find(f=>f.url().includes('/prism-scene.html'));
      await replay.locator('#threshold-skip').click();
      await replay.waitForFunction(()=>document.body.dataset.crystalOwner==='threshold');
      await page.waitForTimeout(200);row.skip=await sample(page,replay,name+'-skip');
      assert.equal(row.skip.unified,'home');row.fluidAndReplay='pass';save();
    }
  }
  await context.close();
}
async function reference(name,file){
  const context=await browser.newContext({viewport:{width:1280,height:880}});
  await context.addInitScript(instrument);
  await context.addInitScript(()=>{localStorage.setItem('nexus-prism-04',JSON.stringify({welcome:true,theme:'dark',motion:'cinematic',nav:'dock'}));});
  await context.route('**/*',route=>new URL(route.request().url()).protocol==='file:'?route.continue():route.abort());
  const page=await context.newPage();const start=Date.now();await page.goto(pathToFileURL(file).href,{timeout:180000});
  const row={name,loadMs:Date.now()-start,ready:await sample(page,page,name+'-ready')};results.push(row);save();
  await page.locator('#threshold').focus();await page.keyboard.press('Enter');await page.waitForTimeout(6500);
  row.samples=[];for(let i=0;i<3;i++){await page.waitForTimeout(1100);row.samples.push(await sample(page,page,name+'-home-'+i));save();}
  console.log(name+' captured');await context.close();
}
(async()=>{
  ready=await new Promise((resolve,reject)=>{
    let data='';fixture.stdout.on('data',part=>{data+=part;if(data.includes('\n'))resolve(JSON.parse(data.split('\n')[0]));});
    fixture.once('exit',code=>reject(Error('Fixture exited '+code+' '+log)));
  });
  browser=await chromium.launch({channel:'chrome',headless:true});
  const cases=[['direct-dark',{}],['normal-dark',{welcome:true,normal:true}],
    ['reduced-dark',{welcome:true,reduced:true}],['direct-light',{theme:'light'}]];
  for(const [name,options]of cases)if(!only||name===only)await product(name,options);
  if(references){
    await reference('exact-A4',path.resolve(root,'../task-evidence/2026-12-05_Prism-Worlds-Product-Integration/A4-source/A4-Obsidian-Awakening.html'));
    await reference('exact-C1','C:/Users/harry/Documents/NEXUS-Cinematic-RD-683d986d/C1-Wake-Polish/C1-Wake-Polish.html');
  }
})().catch(error=>{errors.push({fatal:error.stack});console.error(error);process.exitCode=1;})
.finally(async()=>{
  save();if(browser)await browser.close();fixture.stdin.end('{"action":"stop"}\n');
  await new Promise(resolve=>fixture.exitCode!==null?resolve():fixture.once('exit',resolve));
  fs.writeFileSync(path.join(output,'fixture.log'),log);
});
