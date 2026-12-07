/* Bounded layout regression using the existing isolated product fixture. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const {spawn} = require('node:child_process');
const {chromium} = require(process.env.PLAYWRIGHT_MODULE_PATH || 'playwright');
const root = path.resolve(__dirname, '../..');
const output = path.resolve(process.argv[2]);
const before = process.argv.includes('--before');
const wideOnly = process.argv.includes('--wide-only');
assert.ok(output.startsWith(path.join(root, 'task-evidence') + path.sep));
assert.ok(!fs.existsSync(output), 'Evidence folder must be new');
fs.mkdirSync(output, {recursive:true});
const cssPath = path.join(root, 'src/companion_core/static/prism-worlds.css');
fs.copyFileSync(cssPath, path.join(output, 'prism-worlds.css'));
const checks = [], gaps = [], rows = [], errors = [], requests = [];
let fixture, browser, page, fixtureLog = '', ready;
const save = () => fs.writeFileSync(path.join(output, 'results.json'), JSON.stringify({
  phase:before?'before':'after', checks, gaps, rows, errors, requests,
  cssSha256:crypto.createHash('sha256').update(fs.readFileSync(cssPath)).digest('hex'),
  usage:'Real product HTTP handlers and controls with isolated synthetic records. No model or real approval.'
},null,2));
async function check(name, run) {
  try {await run(); checks.push({name,status:'pass'});}
  catch(error) {
    checks.push({name,status:'fail',error:error.message});
    await page.screenshot({path:path.join(output,'failure-'+checks.length+'.png')});
  }
  save();
}
async function navigate(route) {
  await page.evaluate(route=>window.nexusNavigate(route),route);
  await page.waitForFunction(route=>document.body.dataset.route===route,route);
  await page.waitForTimeout(180);
}
async function selectSetting(key,value) {
  await navigate('personal');
  await page.locator('[data-pw-setting="'+key+'"]').selectOption(value);
}
async function measure() {
  return page.evaluate(()=>{
    const box=selector=>{
      const element=document.querySelector(selector),r=element.getBoundingClientRect(),s=getComputedStyle(element);
      return {x:r.x,y:r.y,width:r.width,height:r.height,display:s.display,minWidth:s.minWidth,
        columns:s.gridTemplateColumns,client:element.clientWidth,scroll:element.scrollWidth};
    };
    const outside=[...document.querySelectorAll('#nexus-project-page *')].filter(element=>{
      const r=element.getBoundingClientRect();
      return r.width&&getComputedStyle(element).visibility!=='hidden'&&r.right>innerWidth+1;
    }).map(element=>({tag:element.tagName,id:element.id,class:element.className,
      width:element.getBoundingClientRect().width,right:element.getBoundingClientRect().right,
      minWidth:getComputedStyle(element).minWidth,whiteSpace:getComputedStyle(element).whiteSpace,
      wrap:getComputedStyle(element).overflowWrap,
      paintContained:element.classList.contains('desktop-glass-layer')&&
        element.getAttribute('aria-hidden')==='true'&&
        getComputedStyle(element.closest('.project-overview')||element).contain.includes('paint')}));
    return {world:document.body.dataset.prismWorld,route:document.body.dataset.route,width:innerWidth,
      pageWidth:document.documentElement.scrollWidth,layout:box('.pw-layout'),sidebar:box('.pw-sidebar'),
      stage:box('.pw-stage'),heading:box('.pw-pagehead'),content:box('#prism-content'),
      project:box('#nexus-project-page'),outside};
  });
}
async function shot(name) {await page.screenshot({path:path.join(output,name+'.png')});}
async function clickModule(id) {
  await page.locator('.pw-sidebar [data-prism-module="'+id+'"]').click();
}
async function journey(world) {
  await check(world+' actual sidebar Companion → Work → original conversation and draft',async()=>{
    await clickModule('chat');
    await page.locator('#chat-question').fill('合成版面回歸草稿');
    await clickModule('work');
    await page.locator('#desktop-index-list button').first().click();
    await page.locator('.chat-work-card').first().waitFor();
    assert.equal(await page.locator('#chat-question').inputValue(),'合成版面回歸草稿');
  });
  await check(world+' actual artifact disk read, reader close and focus return',async()=>{
    await clickModule('artifacts');
    const opener=page.getByRole('button',{name:'開啟本機成果',exact:true});
    await opener.click();
    await page.locator('#outputs-content button').first().click();
    await page.locator('.desktop-output-reading article h2').first().waitFor();
    assert.match(await page.locator('.desktop-output-reading article').innerText(),/Synthetic saved artifact/);
    await shot(world+'-artifact-reader');
    await page.locator('#outputs-close').click();
    await page.locator('#outputs-panel').waitFor({state:'hidden'});
    assert.equal(await opener.evaluate(e=>e===document.activeElement),true);
  });
  await check(world+' genuine document click and work button with no sidebar interception',async()=>{
    await clickModule('library');
    const documentButton=page.locator('#documents-list button').first();
    await documentButton.click();
    assert.equal(await documentButton.getAttribute('aria-pressed'),'true');
    await page.waitForTimeout(350);
    const content=page.locator('#document-content');
    gaps.push({world,topic:'document original read and authorization coverage',
      contentVisible:await content.isVisible(),notice:await page.locator('#document-notice').innerText(),
      discussEnabled:await page.locator('#document-discuss').isEnabled()});
    await shot(world+'-document-click');
    await page.locator('#document-detail').getByRole('button',{name:'查看工作',exact:true}).click();
    assert.equal(await page.locator('body').getAttribute('data-route'),'work');
  });
}
(async()=>{
  fixture=spawn(process.env.PRISM_FIXTURE_PYTHON,['-B',path.join(__dirname,'prism_presentation_fixture.py'),
    path.join(output,'synthetic-state')],{cwd:root,env:{...process.env,PYTHONDONTWRITEBYTECODE:'1'},
    stdio:['pipe','pipe','pipe']});
  fixture.stderr.on('data',data=>fixtureLog+=data);
  ready=await new Promise((resolve,reject)=>{
    let buffer='';fixture.stdout.on('data',data=>{buffer+=data;if(buffer.includes('\n'))resolve(JSON.parse(buffer.split('\n')[0]));});
    fixture.once('exit',code=>reject(Error('Fixture exited '+code+' '+fixtureLog)));
  });
  browser=await chromium.launch({channel:'chrome',headless:true});
  const context=await browser.newContext({viewport:{width:1280,height:880},reducedMotion:'reduce'});
  await context.addInitScript(()=>{
    if(window===window.top&&!localStorage.getItem('nexus-prism-worlds-display-v1'))
      localStorage.setItem('nexus-prism-worlds-display-v1',JSON.stringify({welcome:false,motion:'still',nav:'side'}));
  });
  await context.route('**/*',route=>{
    const request=route.request(),url=new URL(request.url());
    if(url.origin!==ready.url)return route.abort();
    if(request.method()==='POST')requests.push({path:url.pathname,body:request.postData()});
    return route.continue();
  });
  page=await context.newPage();
  page.setDefaultTimeout(7000);
  page.on('pageerror',error=>errors.push(error.stack));
  const response=await page.goto(ready.url+'/#chat?chat='+ready.chat);
  const csp=response.headers()['content-security-policy'];
  assert.match(csp,/frame-src 'self'/);
  await page.locator('#chat-messages .chat-message').first().waitFor();
  if(before){
    await navigate('project');await page.locator('#project-workspace').filter({hasText:'synthetic-state'}).waitFor();
    rows.push(await measure());await shot('project');
    await navigate('documents');await page.locator('#documents-list button').first().waitFor();
    await check('before genuine document click',()=>page.locator('#documents-list button').first().click({timeout:1800}));
    save();return;
  }
  for(const world of ['dark','light']){
    await selectSetting('theme',world);
    for(const width of wideOnly?[1920]:[1280,1366,1440,1920,1024]){
      await page.setViewportSize({width,height:880});
      for(const collapsed of [false,true]){
        await selectSetting('nav','side');
        const current=await page.locator('body').getAttribute('data-prism-collapse');
        if(current!==String(collapsed))await page.locator('.pw-collapse').click();
        for(const route of ['chat','work','project','documents']){
          await navigate(route);
          if(route==='project')await page.locator('#project-workspace').filter({hasText:'synthetic-state'}).waitFor();
          const row={mode:collapsed?'collapsed':'side',...await measure()};rows.push(row);
          await check(`${world} ${width} ${row.mode} ${route} geometry`,async()=>{
            assert.equal(Math.round(row.sidebar.width),collapsed?64:width<=1050?175:210);
            const available=width-row.sidebar.width;
            const expectedStageX=row.sidebar.width+Math.max(0,(available-1700)/2);
            assert.ok(Math.abs(row.stage.x-expectedStageX)<2,'stage must occupy the column beside sidebar');
            assert.ok(Math.abs(row.stage.width-Math.min(1700,available))<2,'stage width respects existing 1700px cap');
            assert.ok(row.heading.y<300,'heading must start in initial viewport');
            assert.ok(row.content.scroll<=row.content.client+1,'content intrinsic overflow');
            assert.ok(row.pageWidth<=width+1,'page horizontal overflow');
            assert.equal(row.outside.filter(element=>!element.paintContained).length,0,
              'uncontained project descendants extend beyond viewport');
          });
          if(width===1280)await shot(`${world}-${row.mode}-${route}`);
        }
      }
    }
    if(wideOnly)continue;
    await page.setViewportSize({width:1280,height:880});
    if(await page.locator('body').getAttribute('data-prism-collapse')==='true')await page.locator('.pw-collapse').click();
    await journey(world);
    for(const nav of ['dock','top','launcher','command']){
      await selectSetting('nav',nav);await navigate('project');
      const row={mode:nav,...await measure()};rows.push(row);
      await check(world+' '+nav+' alternative geometry',async()=>{
        assert.equal(row.sidebar.display,'none');assert.equal(row.stage.x,0);
        assert.ok(row.content.scroll<=row.content.client+1);assert.ok(row.pageWidth<=1281);
      });
    }
    await selectSetting('nav','side');
    for(const width of [780,640,390]){
      await page.setViewportSize({width,height:880});await navigate('project');
      const row={mode:'responsive',...await measure()};rows.push(row);
      await check(world+' '+width+' responsive layout',async()=>{
        assert.equal(row.sidebar.display,'none');assert.equal(row.stage.x,0);
        assert.ok(row.pageWidth<=width+1);assert.ok(row.content.scroll<=row.content.client+1);
      });
    }
    await page.setViewportSize({width:1280,height:880});
    const appearances=[];
    for(const material of ['crystal','soft']){
      await selectSetting('material',material);await navigate('project');
      appearances.push(await page.locator('.project-protection').evaluate(e=>{
        const s=getComputedStyle(e);return {background:s.background,shadow:s.boxShadow,blur:s.backdropFilter};
      }));
    }
    await check(world+' appearance controls still affect project',()=>assert.notDeepEqual(appearances[0],appearances[1]));
    await selectSetting('material','mixed');
    await selectSetting('layout','conversation');await navigate('chat');
    await check(world+' Fluid alternative and draft',async()=>{
      assert.equal(await page.locator('#chat-space').isVisible(),true);
      assert.equal(await page.locator('#nexus-sidebar').isVisible(),true);
      assert.equal(await page.locator('#chat-question').inputValue(),'合成版面回歸草稿');
    });
    await selectSetting('layout','worlds');await selectSetting('nav','side');
    await navigate('chat');
    gaps.push({world,topic:'dark/light answer contrast requires independent visual assessment',
      style:await page.locator('.chat-answer').first().evaluate(e=>{
        const s=getComputedStyle(e);return {color:s.color,background:s.background,filter:s.backdropFilter};
      })});
  }
  await check('CSP and iframe sandbox identity',async()=>{
    await navigate('core');
    assert.equal(await page.locator('iframe').getAttribute('sandbox'),'allow-scripts');
    assert.equal((await page.request.get(ready.url)).headers()['content-security-policy'],csp);
    await navigate('chat');assert.equal(await page.locator('iframe').count(),0);
  });
  gaps.push({topic:'640×480 long-answer starting position',status:'previous adjacent failure remains unresolved; no implementation change in this repair'});
  gaps.push({topic:'real user/model/approval and full fidelity acceptance',status:'not exercised; Project and independent Windows review pending'});
  assert.ok(!requests.some(request=>/work-confirm|work-preview|web-fetch|outputs-locate|login|logout/.test(request.path)));
  assert.deepEqual(errors,[]);
  save();
  if(checks.some(check=>check.status==='fail'))process.exitCode=1;
})().catch(error=>{errors.push(error.stack);process.exitCode=1;save();console.error(error);}).finally(async()=>{
  if(browser)await browser.close();
  if(fixture){fixture.stdin.end('{"action":"stop"}\n');await new Promise(resolve=>fixture.exitCode!==null?resolve():fixture.once('exit',resolve));}
  fs.writeFileSync(path.join(output,'fixture.log'),fixtureLog);
  save();console.log(JSON.stringify({checks:checks.length,failures:checks.filter(c=>c.status==='fail'),errors},null,2));
});
