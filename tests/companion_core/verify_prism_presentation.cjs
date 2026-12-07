/* Real product handlers and controllers, isolated synthetic stores, local Chrome only. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {spawn} = require('node:child_process');
const {pathToFileURL} = require('node:url');
const {chromium} = require(process.env.PLAYWRIGHT_MODULE_PATH || 'playwright');
const root = path.resolve(__dirname, '../..');
const output = path.resolve(process.argv[2]);
const remainder = process.argv.includes('--remainder');
const controlsOnly = process.argv.includes('--controls-only');
assert.ok(output.startsWith(path.join(root, 'task-evidence') + path.sep));
fs.mkdirSync(output, {recursive:true});
const fixture = spawn(process.env.PRISM_FIXTURE_PYTHON, ['-B', path.join(__dirname,
  'prism_presentation_fixture.py'), path.join(output, 'synthetic-state')],
  {cwd:root, env:{...process.env, PYTHONDONTWRITEBYTECODE:'1'}, stdio:['pipe','pipe','pipe']});
const errors = [], checks = [], calls = [], findings = [];
let stderr = '', browser, context, ready, recorder, capture, mainPage, frameWrite = Promise.resolve();
fixture.stderr.on('data', data => {stderr += data;});
const fixtureReady = new Promise((resolve, reject) => {
  let buffer = '';
  fixture.stdout.on('data', data => {
    buffer += data;
    if (buffer.includes('\n')) {
      try {resolve(JSON.parse(buffer.split('\n')[0]));} catch (error) {reject(error);}
    }
  });
  fixture.on('exit', code => {if (!ready) reject(Error('Fixture exited '+code+' '+stderr));});
});
const record = name => {checks.push(name); console.log('PASS '+name);};
const observe = (condition, message) => {if(!condition)findings.push(message);};
const worlds = ['dark', 'light'];
const areas = ['chat','overview','core','work','project','artifacts','research','memory','documents',
  'personal','observatory','security','voice','studio','learning','life','automation','extensions'];
const originalAreas = {overview:'hub',project:'projects',documents:'library'};
async function snapshot(page, name) {
  await page.screenshot({path:path.join(output, name+'.png')});
}
async function go(page, route) {
  await page.evaluate(route => window.nexusNavigate(route), route);
  await page.waitForFunction(route => document.body.dataset.route === route, route);
  await page.waitForTimeout(160);
}
async function setting(page, key, value) {
  const input = page.locator('[data-pw-setting="'+key+'"]');
  await input.evaluate((input, value) => {
    if (input.type === 'checkbox') input.checked = value;
    else input.value = String(value);
    input.dispatchEvent(new Event(input.type === 'range' ? 'input' : 'change', {bubbles:true}));
  }, value);
}
const surface = selector => {
  const element = document.querySelector(selector), style = getComputedStyle(element);
  return {background:style.backgroundImage, color:style.backgroundColor, shadow:style.boxShadow,
    blur:style.backdropFilter, font:style.fontSize, weight:style.fontWeight};
};
(async () => {
  ready = await fixtureReady;
  browser = await chromium.launch({channel:'chrome', headless:true});
  context = await browser.newContext({viewport:{width:1280,height:880}});
  await context.addInitScript(remainder => {
    if (window !== window.top) return;
    if (!localStorage.getItem('nexus-prism-worlds-display-v1')) localStorage.setItem(
      'nexus-prism-worlds-display-v1',JSON.stringify({welcome:false,nav:remainder?'dock':'side',motion:'still'}));
    if (location.protocol === 'file:' && !localStorage.getItem('nexus-prism-04')) localStorage.setItem('nexus-prism-04',
      JSON.stringify({welcome:false,motion:'still',theme:'dark',nav:'side'}));
  },remainder);
  await context.route('**/*', route => {
    const url = new URL(route.request().url());
    if (url.origin === ready.url || url.protocol === 'file:' || url.protocol === 'data:') return route.continue();
    errors.push('Unexpected request '+url.origin);
    return route.abort();
  });
  const page = await context.newPage();
  mainPage=page;
  // Chromium's built-in canvas MediaRecorder avoids an ffmpeg installation.
  // CDP frames are drawn as received, so the video retains elapsed wall time.
  recorder = await context.newPage();
  await recorder.evaluate(() => {
    const canvas = document.createElement('canvas');
    canvas.width=1280;canvas.height=880;document.body.append(canvas);
    window.captureCanvas=canvas;window.captureParts=[];
    window.captureRecorder=new MediaRecorder(canvas.captureStream(12),{mimeType:'video/webm;codecs=vp8'});
    window.captureRecorder.ondataavailable=event=>window.captureParts.push(event.data);
    window.captureRecorder.start();
  });
  capture = await context.newCDPSession(page);
  capture.on('Page.screencastFrame', event => {
    capture.send('Page.screencastFrameAck',{sessionId:event.sessionId}).catch(()=>{});
    frameWrite=frameWrite.then(()=>recorder.evaluate(async data=>{
      const image=new Image();image.src='data:image/jpeg;base64,'+data;
      await image.decode();window.captureCanvas.getContext('2d').drawImage(image,0,0,1280,880);
    },event.data)).catch(()=>{});
  });
  await capture.send('Page.startScreencast',{format:'jpeg',quality:80,maxWidth:1280,maxHeight:880,everyNthFrame:3});
  page.on('pageerror', error => errors.push(error.stack));
  page.on('request', request => {if(request.method()==='POST') calls.push(new URL(request.url()).pathname);});
  const response = await page.goto(ready.url+'/#chat?chat='+ready.chat);
  assert.match(response.headers()['content-security-policy'], /frame-src 'self'/);
  await page.locator('#chat-messages .chat-message').waitFor();
  assert.equal(await page.locator('#chat-space').evaluate(e=>e.parentElement.id),'prism-content');
  if(!remainder){
  await page.locator('#chat-question').fill('保留跨頁合成草稿');
  await go(page,'work');
  await page.locator('#desktop-index-list button').waitFor();
  assert.match(await page.locator('#desktop-index-list').innerText(), /合成產品動線/);
  await page.locator('#desktop-index-list button').click();
  await page.locator('.chat-work-card').waitFor();
  assert.equal(await page.locator('#chat-question').inputValue(),'保留跨頁合成草稿');
  record('Companion → real work index → original conversation, draft retained');
  await go(page,'artifacts');
  await page.getByRole('button',{name:'開啟本機成果',exact:true}).click();
  await page.locator('#outputs-content button').click();
  await page.locator('.desktop-output-reading article h2').first().waitFor();
  assert.match(await page.locator('.desktop-output-reading article').innerText(), /Synthetic saved artifact/);
  await page.locator('#outputs-scroll').evaluate(e=>e.scrollTop=400);
  await snapshot(page,'artifact-reader-dark');
  await page.locator('#outputs-close').click();
  await page.locator('#outputs-panel').waitFor({state:'hidden'});
  assert.equal(await page.getByRole('button',{name:'開啟本機成果',exact:true}).evaluate(e=>e===document.activeElement),true);
  record('Actual LocalOutputs disk read → Markdown reader → close and focus return');
  }

  const original = await context.newPage();
  const originalPath = path.resolve(root,
    '../task-evidence/2026-12-05_Prism-Worlds-Product-Integration/A4-source/A4-Obsidian-Awakening.html');
  const measurements = [];
  for (const theme of remainder?[]:worlds) {
    await go(page,'personal');
    await setting(page,'theme',theme);
    await original.goto(pathToFileURL(originalPath).href);
    await original.evaluate(theme => {
      document.body.dataset.theme = theme;
      localStorage.setItem('nexus-prism-04',JSON.stringify({welcome:false,motion:'still',theme,nav:'side'}));
    },theme);
    await original.reload();
    for (const area of areas) {
      await go(page,area);
      assert.equal(await page.locator('.pw-top').isVisible(),true);
      assert.equal(await page.locator('.pw-pagehead h2').isVisible(),true);
      observe(await page.locator('#prism-content').evaluate(e=>e.scrollWidth<=e.clientWidth+2),theme+' '+area+' content overflow');
      const geometry=await page.evaluate(()=>{
        const shape=selector=>{
          const e=document.querySelector(selector),r=e.getBoundingClientRect(),s=getComputedStyle(e);
          return {x:r.x,y:r.y,width:r.width,height:r.height,display:s.display,columns:s.gridTemplateColumns};
        };return {layout:shape('.pw-layout'),sidebar:shape('.pw-sidebar'),heading:shape('.pw-pagehead'),stage:shape('.pw-stage')};
      });
      observe(geometry.heading.y<880,theme+' '+area+' module heading below initial viewport');
      if (['voice','studio','learning','life','automation','extensions'].includes(area))
        assert.match(await page.locator('#prism-space-content').innerText(),/預覽 · 尚未實作/);
      if (area === 'core') assert.equal(await page.locator('iframe').getAttribute('sandbox'),'allow-scripts');
      await snapshot(page,theme+'-'+area+'-Prism');
      await original.locator('#launch').click();
      await original.locator('#launchGrid button[data-go="'+(originalAreas[area]||area)+'"]').click();
      await original.locator('.pagehead h1').waitFor();
      await snapshot(original,theme+'-'+area+'-A4');
      measurements.push({theme,area,title:await page.locator('.pw-pagehead h2').innerText(),
        world:await page.locator('body').getAttribute('data-prism-world'),geometry});
      fs.writeFileSync(path.join(output,'module-survey.json'),JSON.stringify({measurements,findings},null,2));
    }
  }
  if(!remainder){
    console.log('SURVEY 18 modules × both worlds, screenshot pairs and geometry captured');
    checks.push('18 modules × both worlds surveyed, geometry findings remain');
  }
  await original.close();

  const materials = [];
  const materialTargets = controlsOnly ? [] : [['chat','#chat-form'],['work','#desktop-work-index'],
    ['project','.project-protection'],['documents','#document-detail']];
  for (const [area,selector] of materialTargets) {
    const samples = [];
    for (const material of ['crystal','soft']) {
      await go(page,'personal');await setting(page,'material',material);await go(page,area);
      if (area === 'documents') {
        await page.locator('#documents-list button').first().click();
        await page.locator('#document-title').waitFor();
      }
      samples.push(await page.evaluate(surface,selector));
    }
    observe(JSON.stringify(samples[0])!==JSON.stringify(samples[1]),area+' material did not affect live surface');
    materials.push({area,selector,samples});
  }
  if(!controlsOnly)record('Crystal and soft affect actual chat/work/project/document surfaces');
  fs.writeFileSync(path.join(output,'material-survey.json'),JSON.stringify({materials,findings},null,2));
  await go(page,'personal');await setting(page,'font',21);await setting(page,'weight',700);
  await setting(page,'nav','top');
  assert.equal(await page.locator('.pw-topnav').isVisible(),true);
  await setting(page,'nav','dock');assert.equal(await page.locator('.pw-dock').isVisible(),true);
  await setting(page,'nav','side');await page.locator('.pw-collapse').click();
  assert.equal(await page.locator('body').getAttribute('data-prism-collapse'),'true');
  await page.locator('.pw-collapse').click();
  await setting(page,'layout','conversation');await go(page,'chat');
  assert.equal(await page.locator('#chat-space').isVisible(),true);
  assert.equal(await page.locator('#nexus-sidebar').isVisible(),true);
  await go(page,'personal');await setting(page,'layout','worlds');
  await setting(page,'font',16);await setting(page,'weight',500);await setting(page,'material','mixed');
  record('Native settings, navigation modes, collapse and optional Fluid switch');
  await page.keyboard.press('Control+k');
  await page.getByRole('searchbox',{name:'搜尋模組'}).fill('語音');
  assert.equal(await page.locator('.prism-module-button').count(),1);
  await page.keyboard.press('Enter');
  assert.equal(await page.locator('body').getAttribute('data-route'),'voice');
  await page.goBack();await page.waitForTimeout(200);
  assert.equal(await page.locator('body').getAttribute('data-route'),'personal');
  record('Search → keyboard launch → browser back route');
  await go(page,'documents');await page.locator('#documents-search').fill('README');
  await page.locator('#documents-list button').first().click();
  if(await page.locator('#document-content').isVisible())
    assert.match(await page.locator('#document-content').innerText(),/Prism synthetic workspace/);
  else findings.push('Synthetic document source remains unavailable under existing Windows read checks: '+
    await page.locator('#document-notice').innerText());
  await go(page,'memory');await page.getByRole('button',{name:'開啟專案記憶',exact:true}).click();
  await page.locator('#project-knowledge-panel[open]').waitFor();
  await page.locator('#project-knowledge-close').click();
  await go(page,'security');await page.getByRole('button',{name:'開啟帳戶與模型',exact:true}).click();
  await page.locator('#chat-settings[open]').waitFor();
  await page.keyboard.press('Escape');
  record('Document index/availability, actual knowledge manager and account dialog');
  await go(page,'chat');await page.locator('#chat-question').fill('合成串流與跨頁測試');
  await page.locator('#chat-form').evaluate(form=>form.requestSubmit());
  await page.waitForFunction(()=>document.querySelector('#chat-messages').textContent.includes('合成串流回答'));
  await go(page,'work');await go(page,'chat');
  await page.waitForFunction(()=>document.querySelector('#chat-messages').textContent.includes('沒有呼叫真實模型'));
  record('Real chat send/persistence with synthetic partial checkpoints across routes');
  for (const width of [1024,780,390,1280]) {
    await page.setViewportSize({width,height:880});
    observe(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),'horizontal viewport overflow at '+width);
    await snapshot(page,'resize-'+width);
  }
  await page.emulateMedia({reducedMotion:'reduce'});
  assert.equal(await page.locator('body').getAttribute('data-prism-motion'),'still');
  await go(page,'chat');assert.equal(await page.locator('iframe').count(),0);
  record('Window resizing, reduced motion and scene release');
  assert.ok(!calls.some(call=>/work-confirm|work-preview|outputs-locate|login|logout|web-fetch/.test(call)));
  fs.writeFileSync(path.join(output,'results.json'),JSON.stringify({checks,measurements,materials,calls,errors,findings,
    fixture:{...ready,url:'ephemeral localhost (stopped at test end)'},
    limits:['Synthetic model checkpoints only','Human Windows/GPU and real-model journey pending',
      'Existing embedded A4 scene and grants unchanged']},null,2));
  if(findings.length||errors.length)process.exitCode=1;
})().catch(async error=>{
  console.error(error);process.exitCode=1;
  if(mainPage)await snapshot(mainPage,'failure-screen');
  fs.writeFileSync(path.join(output,'failure.json'),JSON.stringify({error:error.stack,checks,errors,calls,findings},null,2));
}).finally(async()=>{
  if(capture){
    await capture.send('Page.stopScreencast');await frameWrite;
    const encoded=await recorder.evaluate(()=>new Promise(resolve=>{
      window.captureRecorder.onstop=()=>{
        const reader=new FileReader();reader.onload=()=>resolve(reader.result.split(',')[1]);
        reader.readAsDataURL(new Blob(window.captureParts,{type:'video/webm'}));
      };window.captureRecorder.stop();
    }));
    fs.writeFileSync(path.join(output,'product-operations.webm'),Buffer.from(encoded,'base64'));
  }
  if(context)await context.close();
  if(browser)await browser.close();
  fixture.stdin.end('{"action":"stop"}\n');
  await new Promise(resolve=>fixture.exitCode!==null?resolve():fixture.once('exit',resolve));
  fs.writeFileSync(path.join(output,'fixture.log'),stderr);
});
