/* Prism Worlds presents the same local Companion, with a sandboxed A4 home. */
(() => {
  const body = document.body;
  if (body.dataset.prismEnabled !== 'true' || body.dataset.workEnabled !== 'true') return;
  const el = id => document.getElementById(id);
  const a4Paths = {"home": "M3 11 12 3l9 8v10h-6v-6H9v6H3z", "chat": "M4 4h16v12H9l-5 5z", "hub": "M3 3h8v8H3z M13 3h8v8h-8z M3 13h8v8H3z M13 13h8v8h-8z", "work": "M3 7h18v13H3z M8 7V4h8v3 M3 12h18 M10 12v3h4v-3", "research": "M10 3a7 7 0 1 0 0 14 7 7 0 0 0 0-14 M15 15l6 6", "studio": "M4 20 20 4 M12 4h8v8 M4 12v8h8", "projects": "M3 5h7l2 3h9v13H3z", "memory": "M12 3c-4-3-9 2-7 6-5 2-3 9 1 9 1 4 5 4 6 1 1 3 5 3 6-1 4 0 6-7 1-9 2-4-3-9-7-6z M12 3v16", "library": "M3 4h6v16H3z M11 4h5v16h-5z M17 5l4-1 3 15-4 1z", "artifacts": "M5 3h10l4 4v14H5z M15 3v5h4 M8 12h8 M8 16h8", "automation": "M12 3v3 M12 18v3 M3 12h3 M18 12h3 M5 5l2 2 M17 17l2 2 M19 5l-2 2 M7 17l-2 2 M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10", "life": "M4 5h16v16H4z M4 10h16 M8 3v4 M16 3v4 M8 14h2 M14 14h2", "voice": "M9 4a3 3 0 0 1 6 0v8a3 3 0 0 1-6 0z M5 11v1a7 7 0 0 0 14 0v-1 M12 19v3", "learning": "M2 7l10-5 10 5-10 5z M5 10v7l7 4 7-4v-7", "core": "M12 2 21 8v8l-9 6-9-6V8z M12 2v20 M3 8l9 5 9-5 M3 16l9-3 9 3", "extensions": "M4 4h6v4a3 3 0 1 0 6 0V4h4v6h-3a3 3 0 1 0 0 6h3v4H4v-6h3a3 3 0 1 0 0-6H4z", "personal": "M4 6h16 M4 12h16 M4 18h16 M8 3v6 M16 9v6 M10 15v6", "observatory": "M3 20h18 M12 20v-5 M5 5l14 8 M6 3l-3 5 14 8 3-5z", "security": "M12 2 3 6v6c0 5 4 8 9 10 5-2 9-5 9-10V6z M8 12l3 3 5-6"};
  const a4Brand = "<svg viewBox=\"0 0 36 44\" aria-hidden=\"true\"><defs><linearGradient id=\"brandv4\" x1=\"0\" y1=\"0\" x2=\"1\" y2=\"1\"><stop stop-color=\"#f5e6ff\"/><stop offset=\".42\" stop-color=\"#a077de\"/><stop offset=\"1\" stop-color=\"#26173e\"/></linearGradient></defs><path d=\"M23 1 5 17 8 36 17 26 31 10Z\" fill=\"url(#brandv4)\" stroke=\"#c7a2ff\" stroke-width=\".8\"/><path d=\"M31 15 20 30 14 43 31 33 34 23Z\" fill=\"url(#brandv4)\" stroke=\"#c7a2ff\" stroke-width=\".8\"/><path d=\"m18 15 4 8-6 9-3-9z\" fill=\"#e8c9ff\"/><path d=\"M23 1 16 21 5 17M31 15 26 27 31 33\" fill=\"none\" stroke=\"#dfc6ff\" stroke-width=\".7\"/></svg>";
  const groups = [
    ['PRESENCE', '智慧與陪伴', 'presence', [
      ['chat', '伴侶', '自然對話、模型與已保存的對話紀錄', 'chat'],
      ['hub', '智慧中樞', '目前工作與可接續的對話', 'overview'],
      ['core', '智慧核心', '互動晶核與光學偏好', 'prism'],
      ['voice', '語音空間', '自然語音與陪伴式互動']
    ]],
    ['CREATION', '創造與執行', 'work', [
      ['work', '工作台', '唯讀工作紀錄、來源與成果審查', 'work'],
      ['studio', '創作室', '作品的編輯與製作空間'],
      ['projects', '專案中心', '目前工作區、專案脈絡與關聯對話', 'project'],
      ['artifacts', '成果庫', '已保存的本機成果與閱讀入口', 'work', 'desktop-open-outputs']
    ]],
    ['DISCOVERY', '理解與成長', 'knowledge', [
      ['research', '研究室', '預覽公開網頁來源；獨立研究空間預覽', 'chat', 'web-open'],
      ['memory', '記憶中心', '管理此專案經核准保存的知識與記憶', 'project', 'project-knowledge-open'],
      ['library', '知識庫', '工作區文件、原文閱讀及來源預覽', 'documents'],
      ['learning', '學習空間', '個人化學習、練習與進展'],
      ['observatory', '觀測站', '查看已回報的工作狀態；系統觀測預覽', 'work']
    ]],
    ['LIFE', '生活與連結', 'life', [
      ['life', '生活中心', '生活事項與日常協作'],
      ['automation', '自動化', '排程、條件與背景協助'],
      ['extensions', '擴充中心', '額外工具、服務與自建元件']
    ]],
    ['CONTROL', '個人與主權', 'control', [
      ['personal', '個人化', '世界、場景、閱讀及導覽偏好', 'preferences'],
      ['security', '權限中心', '帳戶與模型、目前授權，以及使用時的來源預覽', 'chat', 'chat-settings-open']
    ]]
  ];
  const modules = new Map(groups.flatMap(group => group[3].map(row => [row[0], row])));
  const settings = {
    theme: ['主題世界', [['dark', '曜域 Obsidian'], ['light', '晶域 Crystal']]],
    home: ['首頁', [['world', '沉浸式世界'], ['core', '晶核空間']]],
    layout: ['啟動入口', [['worlds', 'Prism Worlds'], ['conversation', '對話中心']]],
    nav: ['導覽', [['dock', '懸浮 Dock'], ['top', '頂部'], ['side', '伸縮側欄'], ['launcher', '啟動器'], ['command', '全域指令面板']]],
    bg: ['背景', [['mixed', '混合環境'], ['fluid', '流體晶面'], ['mist', '霧化'], ['geometry', '幾何光場'], ['organic', '有機曲面']]],
    material: ['表面', [['mixed', '混合材質'], ['crystal', '晶透'], ['soft', '柔和實色']]],
    accent: ['強調色', [['default', '品牌預設'], ['violet', '紫晶'], ['mint', '生命綠']]],
    density: ['資訊密度', [['comfortable', '舒適'], ['compact', '緊湊']]],
    weight: ['閱讀字重', [[500, '舒適'], [400, '標準'], [700, '粗體']]],
    motion: ['世界動態', [['cinematic', '電影級'], ['calm', '柔和'], ['still', '減少動態']]],
    gem: ['晶核材質', [['obsidian', '黑曜'], ['amethyst', '紫晶'], ['nebula', '星雲'], ['celestial', '天穹']]],
    opacity: ['表面不透明度', 78, 25, 95, 1],
    blur: ['模糊', 24, 0, 32, 1],
    font: ['閱讀字級', 16, 14, 24, 1],
    energy: ['晶核能量', 72, 0, 100, 1],
    coreMotion: ['晶核動態', true],
    welcome: ['啟動時播放入場', true],
    collapse: ['收合側欄', false]
  };
  const storageKey = 'nexus-prism-worlds-display-v1';
  function displayValue(key, value) {
    const [, options, min, max] = settings[key];
    if (Array.isArray(options)) return options.find(([choice]) => choice === value)?.[0] ?? options[0][0];
    if (typeof options === 'boolean') return typeof value === 'boolean' ? value : options;
    return Number.isInteger(value) && value >= min && value <= max ? value : options;
  }
  let saved;
  try { saved = JSON.parse(localStorage.getItem(storageKey)); } catch {}
  const display = Object.fromEntries(Object.keys(settings).map(key => [key, displayValue(key, saved?.[key])]));
  const world = el('prism-world'), nav = el('prism-navigation'), loading = el('prism-loading');
  const dialog = el('prism-dialog'), dialogBody = el('prism-dialog-body');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const destinations = {hub:'overview', projects:'project', library:'documents'};
  const routes = Object.fromEntries([...modules].filter(([id]) =>
    !['chat', 'hub', 'work', 'projects', 'library'].includes(id)).map(([id, entry]) => [id, entry[1]]));
  const english = {
    chat:'COMPANION', hub:'NEXUS HUB', core:'NEXUS CORE', work:'WORKSPACE',
    projects:'PROJECTS', artifacts:'ARTIFACTS', research:'RESEARCH', memory:'MEMORY',
    library:'LIBRARY', observatory:'OBSERVATORY', personal:'PERSONALIZATION',
    security:'SECURITY', voice:'VOICE', studio:'STUDIO', learning:'LEARNING',
    life:'LIFE', automation:'AUTOMATION', extensions:'EXTENSIONS'
  };
  const node = (tag, text = '', className = '') => {
    const item = document.createElement(tag);
    item.textContent = text;
    if (className) item.className = className;
    return item;
  };
  const action = (label, run, className = 'secondary-button') => {
    const button = node('button', label, className);
    button.type = 'button';
    button.onclick = run;
    return button;
  };
  // These paths and the brand are copied from the accepted A4 source at build time.
  const icon = id => {
    const span = node('span', '', 'pw-icon');
    span.setAttribute('aria-hidden', 'true');
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    const path = document.createElementNS(svg.namespaceURI, 'path');
    path.setAttribute('d', a4Paths[id] || a4Paths.hub);
    svg.append(path);
    span.append(svg);
    return span;
  };
  let frame, timer, retry, startup = !location.hash, replay = false, route = '', opener;
  let mounted = false;
  const shell = node('div', '', 'pw-shell');
  shell.id = 'prism-shell';
  const header = node('header', '', 'pw-top');
  const brand = action('', () => go('prism'), 'pw-brand');
  brand.setAttribute('aria-label', 'NEXUS 首頁');
  brand.innerHTML = a4Brand + '<span>NEXUS<small>PRISM WORLDS</small></span>';
  const topNav = node('nav', '', 'pw-topnav');
  topNav.setAttribute('aria-label', '頂部模組導覽');
  const topActions = node('div', '', 'pw-top-actions');
  const collapse = action('☷', () => setDisplay('collapse', !display.collapse), 'pw-collapse');
  collapse.setAttribute('aria-label', '伸縮側欄');
  const switchWorld = action('', () => setDisplay('theme', display.theme === 'dark' ? 'light' : 'dark'));
  const command = action('搜尋', () => launcher(true));
  command.append(node('small', ' Ctrl K'));
  topActions.append(collapse, switchWorld, command, action('全部模組', () => launcher()));
  header.append(brand, topNav, topActions);
  const layout = node('div', '', 'pw-layout');
  const sidebar = node('nav', '', 'pw-sidebar');
  sidebar.setAttribute('aria-label', 'Prism 側邊模組');
  const stage = node('div', '', 'pw-stage');
  const breadcrumb = node('div', '', 'pw-breadcrumb');
  const locationLabel = node('span');
  const realmLabel = node('span');
  breadcrumb.append(locationLabel, realmLabel);
  const heading = node('header', '', 'pw-pagehead');
  const headingCopy = node('div');
  const eyebrow = node('div', '', 'pw-eyebrow');
  const title = node('h2');
  const description = node('p');
  headingCopy.append(eyebrow, title, description);
  const pageIcon = node('div', '', 'pw-pageicon');
  heading.append(headingCopy, pageIcon);
  const content = node('div', '', 'pw-content');
  content.id = 'prism-content';
  const auxiliary = node('aside', '', 'pw-related');
  auxiliary.id = 'prism-related';
  const nativeSpace = node('main', '', 'pw-native-space');
  nativeSpace.id = 'prism-space';
  nativeSpace.hidden = true;
  const nativeTitle = node('h1', '', 'pw-visually-hidden');
  nativeTitle.id = 'prism-space-title';
  nativeTitle.tabIndex = -1;
  const nativeContent = node('div');
  nativeContent.id = 'prism-space-content';
  nativeSpace.append(nativeTitle, nativeContent);
  stage.append(breadcrumb, heading, content);
  layout.append(sidebar, stage);
  const dock = node('nav', '', 'pw-dock');
  dock.setAttribute('aria-label', 'Prism 懸浮 Dock');
  shell.append(header, layout, dock);
  const atmosphere = document.createElement('canvas');
  atmosphere.id = 'pw-environment';
  atmosphere.className = 'pw-background';
  atmosphere.setAttribute('aria-hidden','true');
  shell.prepend(atmosphere);
  const metalSurface = document.createElement('canvas');
  metalSurface.id = 'pw-metal';
  metalSurface.className = 'pw-background';
  metalSurface.setAttribute('aria-hidden','true');
  shell.prepend(metalSurface);
  body.append(shell, nativeSpace);

  function moduleId(next) {
    return ({overview:'hub', project:'projects', documents:'library', execute:'work',
      links:'research', monitor:'observatory', navigator:'hub', prism:'home'})[next] || next;
  }
  function sceneDisplay(welcome) {
    return {...display, welcome: welcome ?? display.welcome,
      home: route === 'core' ? 'core' : display.home,
      motion: reduce.matches || body.dataset.motion === 'reduced' ? 'still' : display.motion};
  }
  function updateDisplay() {
    Object.assign(body.dataset, {
      prismWorld:display.theme, prismLayout:display.layout, prismNav:display.nav,
      prismCollapse:String(display.collapse), prismMaterial:display.material,
      prismEnvironment:display.bg, prismDensity:display.density,
      prismMotion:sceneDisplay().motion, prismAccent:display.accent
    });
    const values = {read:display.font+'px', weight:display.weight, opacity:display.opacity/100,
      blur:display.blur+'px'};
    for (const [key, value] of Object.entries(values)) body.style.setProperty('--pw-'+key, value);
    if (frame && !frame.inert) frame.contentWindow.postMessage({type:'display', value:sceneDisplay()}, '*');
    switchWorld.textContent = display.theme === 'dark' ? '切換晶域 ☼' : '切換曜域 ◐';
    realmLabel.textContent = display.theme === 'dark' ? 'OBSIDIAN REALM' : 'CRYSTAL REALM';
    collapse.setAttribute('aria-expanded', String(!display.collapse));
    // Display settings own presentation only. Existing source grants remain in their controllers.
    for (const input of document.querySelectorAll('[data-pw-setting]')) {
      const key = input.dataset.pwSetting;
      if (input.type === 'checkbox') input.checked = display[key];
      else input.value = display[key];
      const output = input.parentElement.querySelector('output');
      if (output) output.textContent = String(display[key]);
    }
    renderNav();
    window.dispatchEvent(new Event('nexus-layout'));
  }
  function setDisplay(key, value) {
    display[key] = displayValue(key, value);
    let stored = true;
    try { localStorage.setItem(storageKey, JSON.stringify(display)); } catch { stored = false; }
    updateDisplay();
    const status = el('prism-display-status');
    if (status) status.textContent = stored ? '顯示偏好已保存於此瀏覽器。' : '已套用，瀏覽器目前無法保存顯示偏好。';
  }
  function detach() {
    clearTimeout(timer);
    frame?.remove();
    frame = null;
    if (loading.parentElement !== world) world.prepend(loading);
  }
  function openScene(welcome, target = world) {
    detach();
    retry?.remove();
    loading.hidden = false;
    target.prepend(loading);
    el('prism-load-status').textContent = '正在載入世界。首次開啟可能需要編譯 GPU 著色器。';
    frame = document.createElement('iframe');
    frame.title = 'NEXUS 世界之門與晶核';
    frame.setAttribute('sandbox', 'allow-scripts');
    frame.referrerPolicy = 'no-referrer';
    frame.className = 'prism-scene';
    frame.inert = true;
    frame.src = '/prism-scene.html#' + new URLSearchParams({display:JSON.stringify(sceneDisplay(welcome))});
    target.append(frame);
    timer = setTimeout(() => {
      detach();
      el('prism-load-status').textContent = '暫時無法載入世界。';
      retry = action('重新載入', () => openScene(welcome, target));
      el('prism-load-status').after(retry);
    }, 150000);
  }
  function go(next) { window.nexusNavigate(next); }
  function routeButton(id, className = '') {
    const entry = modules.get(id);
    const label = id === 'home' ? '世界入口' : entry[1];
    const button = action('', () => openModule(id), className);
    button.append(icon(id), node('span', label));
    button.setAttribute('aria-label', label);
    button.dataset.prismModule = id;
    if (moduleId(route) === id) button.setAttribute('aria-current', 'page');
    return button;
  }
  function renderNav() {
    const active = document.activeElement?.dataset.prismModule;
    const shortcuts = ['home','chat','work','projects','artifacts','personal'];
    topNav.replaceChildren(...shortcuts.map(id => routeButton(id)));
    dock.replaceChildren(...shortcuts.map(id => routeButton(id)));
    dock.append(action('全部', () => launcher()));
    sidebar.replaceChildren(routeButton('home'));
    for (const [en, , , entries] of groups) {
      sidebar.append(node('div', en, 'pw-sidegroup'));
      sidebar.append(...entries.map(([id]) => routeButton(id)));
    }
    // Fluid remains selectable with the same live controllers and state.
    nav.hidden = route === 'prism' || display.layout !== 'conversation';
    nav.replaceChildren(
      action('◇ Prism Worlds', () => {setDisplay('layout','worlds'); go('prism');}),
      action('個人化', preferences), action('全部模組', () => launcher())
    );
    if (active) shell.querySelector('[data-prism-module="'+active+'"]')?.focus({preventScroll:true});
  }
  function card(label, text, id, run) {
    const panel = node('section', '', 'pw-card');
    panel.append(icon(id), node('h2', label), node('p', text));
    if (run) panel.append(action('開啟'+label, run));
    return panel;
  }
  function clickControl(id) {
    const control = el(id);
    if (control && !control.disabled) control.click();
  }
  function renderRelated(id) {
    auxiliary.replaceChildren(node('h2','相關空間'));
    const nearby = id === 'work' ? ['artifacts','projects','security'] : ['work','memory','artifacts'];
    for (const key of nearby) {
      const row = routeButton(key, 'pw-related-row');
      const copy = node('small', modules.get(key)[2]);
      row.append(copy);
      auxiliary.append(row);
    }
  }
  function panel(titleText, copy, className = '') {
    const section = node('section', '', 'pw-panel '+className);
    section.append(node('h2', titleText));
    if (copy) section.append(node('p', copy));
    return section;
  }
  function settingsPanel(keys, titleText, id) {
    const section = panel(titleText, '', 'pw-settings-panel');
    section.prepend(icon(id));
    for (const key of keys) {
      const [label, options, min, max, step] = settings[key];
      const row = node('label', '', 'pw-setting');
      row.append(node('span', label));
      let input;
      if (Array.isArray(options)) {
        input = document.createElement('select');
        for (const [value, text] of options) input.add(new Option(text, value));
        input.value = display[key];
        input.onchange = () => setDisplay(key, options.find(([value]) => String(value) === input.value)[0]);
      } else {
        input = document.createElement('input');
        if (typeof options === 'boolean') {
          input.type = 'checkbox';
          input.checked = display[key];
          input.onchange = () => setDisplay(key, input.checked);
        } else {
          input.type = 'range';
          Object.assign(input, {min, max, step, value:display[key]});
          row.append(node('output', String(display[key])));
          input.oninput = () => setDisplay(key, input.valueAsNumber);
        }
      }
      input.dataset.pwSetting = key;
      input.setAttribute('aria-label', label);
      row.append(input);
      section.append(row);
    }
    return section;
  }
  function personalization(target) {
    const grid = node('div', '', 'pw-grid2 pw-settings');
    grid.append(
      settingsPanel(['theme','home','layout','nav','bg','material','accent'],'世界與空間','personal'),
      settingsPanel(['font','weight','density','opacity','blur','motion'],'閱讀與動態','library'),
      settingsPanel(['gem','energy','coreMotion','welcome'],'晶核與入場','core')
    );
    const preview = panel('閱讀面', '讓思考、創造與陪伴自然流動。', 'pw-reading-preview');
    const status = node('p', '顯示偏好僅保存於此瀏覽器。', 'pw-note');
    status.id = 'prism-display-status';
    preview.append(status, action('重播世界入場', () => {close(); replay = true; go('prism');}),
      action('Fluid 顯示與操作偏好', () => {close(); clickControl('desktop-settings-open');}));
    grid.append(preview);
    target.append(grid);
  }
  function renderSpace(id) {
    nativeTitle.textContent = modules.get(id)?.[1] || id;
    nativeContent.replaceChildren();
    if (id === 'personal') {
      personalization(nativeContent);
      return;
    }
    if (id === 'core') {
      const grid = node('div', '', 'pw-grid2 pw-core-layout');
      const chamber = panel('晶稜生命體', '', 'pw-core-chamber');
      const mount = node('div', '', 'pw-core-scene');
      mount.id = 'prism-core-scene';
      chamber.append(mount);
      const controls = settingsPanel(['gem','energy','coreMotion','motion'],'晶核外觀','core');
      controls.append(action('帳戶與模型', () => clickControl('chat-settings-open')));
      grid.append(chamber, controls);
      nativeContent.append(grid);
      openScene(false, mount);
      return;
    }
    const grid = node('div', '', 'pw-grid2');
    if (id === 'artifacts') {
      grid.classList.add('pw-artifacts');
      grid.append(
        card('本機成果','瀏覽已保存的 Markdown，閱讀原文與來源。','artifacts', () => clickControl('desktop-open-outputs')),
        card('工作成果','返回工作紀錄，從原對話閱讀與審查交付。','work', () => go('work')),
        card('專案文件','從文件來源閱讀工作區內可取得的內容。','library', () => go('documents'))
      );
    } else if (id === 'memory') {
      grid.append(
        card('專案記憶','查看、預覽更新或撤回已保存的專案知識。','memory', () => clickControl('project-knowledge-open')),
        card('對話脈絡','回到原對話，核對模型提出的記憶與保存批准。','chat', () => go('chat'))
      );
    } else if (id === 'research') {
      const topic = panel('研究來源','從對話提出問題，依原有流程預覽指定公開網頁。');
      topic.prepend(icon('research'));
      topic.append(action('在伴侶中準備問題', () => go('chat')),
        action('讀取指定網頁', () => clickControl('web-open')));
      const flow = panel('來源與結論','每次分享仍在原有預覽中核對。');
      flow.append(routeButton('library'), routeButton('artifacts'));
      grid.append(topic, flow);
    } else if (id === 'observatory') {
      grid.append(
        card('工作歷程','查看主機已回報的工作、執行狀態與審查。','work', () => go('execute')),
        card('專案脈絡','在專案中核對相關工作與對話。','projects', () => go('project'))
      );
      grid.append(panel('系統觀測預覽','長期系統觀測與主動洞察尚未接入。','pw-observatory'));
    } else if (id === 'security') {
      grid.append(
        card('帳戶與模型','由現有帳戶介面核對登入與方案資訊。','security', () => clickControl('chat-settings-open')),
        card('來源與分享','資料選取、來源預覽及傳送由各項操作確認。','library', () => go('documents')),
        card('記憶管理','預覽保存、可見性與撤回專案知識。','memory', () => clickControl('project-knowledge-open')),
        card('工作授權','在工作原對話核對來源與必要批准。','work', () => go('work'))
      );
    } else {
      renderPreview(id, grid);
    }
    nativeContent.append(grid);
  }
  function renderPreview(id, grid) {
    const specifications = {
      voice:['聲音與陪伴', '自然語音、聲音輸入及播放尚未接入。', 'pw-voice', ['語音對話','聲音輸出','音訊隱私']],
      studio:['創作畫布', '創作工具與作品編輯尚未接入。', 'pw-studio', ['介面與網站','文件與研究','程式與工具']],
      learning:['學習旅程', '課程、練習及學習紀錄尚未接入。', 'pw-learning', ['理解','練習','回顧']],
      life:['生活空間', '行程與生活服務尚未接入。', 'pw-life', ['日程','日常事項','生活協作']],
      automation:['自動化規劃', '排程、觸發條件及背景執行尚未接入。', 'pw-automation', ['觸發條件','資料範圍','停止方式']],
      extensions:['擴充空間', '額外工具、服務及安裝流程尚未接入。', 'pw-extensions', ['本機工具','研究連接器','個人服務']]
    };
    const [name, copy, className, parts] = specifications[id];
    const canvas = panel(name, copy, 'pw-preview-canvas '+className);
    const label = node('span','預覽 · 尚未實作','pw-preview-label');
    canvas.prepend(label);
    const art = node('div', '', 'pw-preview-art');
    art.setAttribute('aria-hidden','true');
    art.append(icon(id));
    for (let index = 0; index < 7; index++) art.append(node('i'));
    canvas.append(art);
    const detail = panel('空間規劃', '');
    for (const part of parts) {
      const line = node('div', '', 'pw-preview-row');
      line.append(icon(id), node('strong',part), node('small','尚未接入'));
      detail.append(line);
    }
    detail.append(routeButton('chat'));
    grid.append(canvas, detail);
  }
  function navigate(next) {
    if (route === next && !(next === 'prism' && replay)) return;
    route = next;
    body.dataset.prismModule = moduleId(next);
    const group = groups.find(group => group[3].some(([id]) => id === moduleId(next)));
    body.dataset.prismSection = group?.[2] || 'home';
    world.hidden = next !== 'prism';
    nativeSpace.hidden = !routes[next];
    heading.hidden = next === 'prism';
    auxiliary.hidden = !['chat','work'].includes(next);
    locationLabel.textContent = 'NEXUS / '+(english[moduleId(next)] || 'WORLD ENTRY');
    const entry = modules.get(moduleId(next));
    eyebrow.textContent = english[moduleId(next)] || 'PRISM WORLDS';
    title.textContent = entry?.[1] || 'Prism Worlds';
    description.textContent = entry?.[2] || '';
    pageIcon.replaceChildren(icon(moduleId(next)));
    renderRelated(moduleId(next));
    renderNav();
    detach();
    if (next === 'prism') {
      openScene(replay || (startup && display.welcome));
      replay = false;
    } else if (routes[next]) renderSpace(next);
    startup = false;
    queueDockPlacement();
    if (mounted) {
      content.classList.toggle('pw-with-related', ['chat','work'].includes(next));
      window.dispatchEvent(new Event('nexus-layout'));
    }
  }
  function openModule(id) {
    close();
    go(id === 'home' ? 'prism' : destinations[id] || id);
  }
  function show(titleText) {
    if (!dialog.open) opener = document.activeElement;
    el('prism-dialog-title').textContent = titleText;
    dialogBody.replaceChildren();
    if (!dialog.open) dialog.showModal();
  }
  function close() { if (dialog.open) dialog.close(); }
  el('prism-dialog-close').onclick = close;
  dialog.addEventListener('close', () => {
    if (opener?.isConnected && opener.getClientRects().length) opener.focus({preventScroll:true});
    opener = null;
  });
  function preferences() { openModule('personal'); }
  function launcher(commandMode = false, filter = '') {
    show(commandMode ? '全域指令面板' : '探索全部模組');
    const search = document.createElement('input');
    search.type = 'search';
    search.placeholder = '搜尋功能名稱…';
    search.setAttribute('aria-label','搜尋模組');
    const list = node('div', '', 'prism-module-list');
    const empty = node('p','沒有符合的模組。');
    empty.hidden = true;
    dialogBody.append(search, list, empty);
    function results() {
      const query = search.value.trim().toLowerCase();
      list.replaceChildren();
      for (const [en, titleText, key, entries] of groups) {
        const matches = entries.filter(row => (!filter || filter === key || query) &&
          (row.slice(0,3).join(' ')+english[row[0]]+en+titleText).toLowerCase().includes(query));
        if (!matches.length) continue;
        const section = node('section');
        section.append(node('h3',titleText,'pw-eyebrow'));
        for (const [id,name,description,destination] of matches) {
          const button = action('', () => openModule(id), 'prism-module-button');
          const copy = node('span');
          copy.append(node('strong',name), node('small',(destination ? '' : '預覽 · ')+description));
          button.append(icon(id),copy);
          section.append(button);
        }
        list.append(section);
      }
      empty.hidden = !!list.childElementCount;
    }
    search.oninput = results;
    search.onkeydown = event => {
      if (event.key === 'Enter') list.querySelector('button')?.click();
      const buttons = [...list.querySelectorAll('button')];
      if (event.key === 'ArrowDown') {event.preventDefault(); buttons[0]?.focus();}
    };
    list.onkeydown = event => {
      if (!['ArrowDown','ArrowUp','Home','End'].includes(event.key)) return;
      const buttons = [...list.querySelectorAll('button')];
      const index = buttons.indexOf(document.activeElement);
      event.preventDefault();
      buttons[event.key === 'Home' ? 0 : event.key === 'End' ? buttons.length-1 :
        (index+(event.key === 'ArrowDown' ? 1 : -1)+buttons.length)%buttons.length]?.focus();
    };
    results();
    search.focus();
  }
  window.addEventListener('message', event => {
    if (!frame || event.source !== frame.contentWindow || event.origin !== 'null') return;
    const {type,value} = event.data || {};
    switch (type) {
      case 'ready':
        clearTimeout(timer);
        loading.hidden = true;
        frame.inert = false;
        frame.contentWindow.postMessage({type:'display',value:sceneDisplay()}, '*');
        if (document.activeElement === el('prism-title') || document.activeElement === body) frame.focus();
        break;
      case 'module': if (modules.has(value)) openModule(value); break;
      case 'launcher': launcher(false, groups.some(group => group[2] === value) ? value : ''); break;
      case 'command': launcher(true); break;
      case 'world-switch': setDisplay('theme',display.theme === 'dark' ? 'light' : 'dark'); break;
      case 'sidebar-toggle': setDisplay('collapse',!display.collapse); break;
    }
  });
  document.addEventListener('keydown', event => {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k' &&
        !document.querySelector('dialog[open]:not(#prism-dialog)')) {
      event.preventDefault();
      launcher(true);
    }
  });
  // Feedback affects trusted presentation only and is disabled by OS/Fluid reduced motion.
  header.addEventListener('pointermove', event => {
    if (sceneDisplay().motion === 'still' || event.pointerType === 'touch') return;
    const button = event.target.closest('button');
    if (!button) return;
    const rect = button.getBoundingClientRect();
    button.style.setProperty('--px', (event.clientX-rect.x)+'px');
    button.style.setProperty('--py', (event.clientY-rect.y)+'px');
  });
  dock.addEventListener('pointermove', event => {
    if (sceneDisplay().motion === 'still' || event.pointerType === 'touch') return;
    for (const button of dock.querySelectorAll('button')) {
      const rect = button.getBoundingClientRect();
      const amount = Math.max(0,1-Math.abs(event.clientX-rect.x-rect.width/2)/110);
      button.style.setProperty('--lift',(amount*8)+'px');
    }
  });
  dock.addEventListener('pointerleave', () => {
    for (const button of dock.querySelectorAll('button')) button.style.removeProperty('--lift');
    queueDockPlacement();
  });
  // Keep the floating navigation clear of ordinary controls at the viewport edge.
  // Its position affects presentation only. The document/window scroll owner stays intact.
  let dockPlacementFrame = 0;
  function queueDockPlacement() {
    if (dockPlacementFrame) return;
    dockPlacementFrame = requestAnimationFrame(placeDock);
  }
  function placeDock() {
    dockPlacementFrame = 0;
    if (display.layout !== 'worlds' || route === 'prism' || !dock.getClientRects().length) return;
    const previous = dock.getBoundingClientRect();
    if ((dock.matches(':hover') || dock.contains(document.activeElement)) && previous.right <= innerWidth) return;
    const controls = [...content.querySelectorAll('button:not(:disabled),input:not(:disabled),select:not(:disabled),textarea:not(:disabled),a[href]')]
      .map(control => control.getBoundingClientRect())
      .filter(rect => rect.width && rect.height && rect.bottom > previous.top - 8 && rect.top < previous.bottom + 8);
    const findSpace = rect => {
      const positions = [(innerWidth - rect.width) / 2, innerWidth - rect.width - 12, 12];
      return positions.find(left => controls.every(control => control.right + 8 <= left || control.left - 8 >= left + rect.width));
    };
    dock.dataset.compact = 'false';
    let rect = dock.getBoundingClientRect();
    let left = findSpace(rect);
    if (left === undefined) {
      // The existing All Modules action retains keyboard and pointer access when
      // a short/narrow viewport has no room for the complete navigation strip.
      dock.dataset.compact = 'true';
      rect = dock.getBoundingClientRect();
      left = findSpace(rect) ?? Math.max(12, innerWidth - rect.width - 12);
    }
    dock.style.setProperty('--pw-dock-left', Math.max(12, left) + 'px');
    dock.style.setProperty('--pw-dock-shift', '0%');
  }
  window.addEventListener('scroll', queueDockPlacement, {passive:true, capture:true});
  window.addEventListener('resize', queueDockPlacement);
  dock.addEventListener('focusout', queueDockPlacement);
  new ResizeObserver(queueDockPlacement).observe(content);
  function mount() {
    for (const id of ['chat-space','work-space','nexus-overview','nexus-project-page',
      'nexus-execute','nexus-documents','nexus-links','nexus-concept','prism-space']) content.append(el(id));
    content.append(auxiliary);
    mounted = true;
    content.classList.toggle('pw-with-related',['chat','work'].includes(route));
  }
  document.addEventListener('DOMContentLoaded', mount, {once:true});
  new MutationObserver(updateDisplay).observe(body,{attributes:true,attributeFilter:['data-motion']});
  reduce.addEventListener('change',updateDisplay);
  updateDisplay();
  // A4 original procedural environment. Only selectors adapt to the trusted shell.

/* Original continuous 2D environmental renderer. Geometry is recalculated every frame, not a moving image. */
(()=>{const c=document.querySelector('#pw-environment'),g=c.getContext('2d',{alpha:false});if(!g)return;const mq=matchMedia('(prefers-reduced-motion: reduce)');let raf=0,last=0,time=0,dirty=true,w=0,h=0,mode='',light=false;
const colors={dark:{base:'#100d19',a:[93,57,152],b:[47,81,129],c:[160,109,201],mist:[89,69,128]},light:{base:'#ded9e9',a:[134,111,192],b:[110,154,185],c:[240,231,255],mist:[150,127,185]}};
const rgba=(rgb,a)=>`rgba(${rgb.join(',')},${a})`;
function resize(){const k=Math.min(1,1280/innerWidth,900/innerHeight);w=Math.max(1,Math.round(innerWidth*k));h=Math.max(1,Math.round(innerHeight*k));c.width=w;c.height=h;dirty=true;kick()}
function current(){let b=document.body.dataset.prismEnvironment;if(b==='mixed'){const s=document.body.dataset.prismSection;b=s==='work'?'geometry':s==='life'?'organic':s==='knowledge'?'mist':'fluid'}return b}
function fog(x,y,rx,ry,rgb,alpha){g.save();g.translate(x,y);g.scale(rx,ry);let grad=g.createRadialGradient(0,0,0,0,0,1);grad.addColorStop(0,rgba(rgb,alpha));grad.addColorStop(.45,rgba(rgb,alpha*.54));grad.addColorStop(1,rgba(rgb,0));g.fillStyle=grad;g.fillRect(-1,-1,2,2);g.restore()}
function ribbon(i,t,p,organic){let points=[],n=58;const bend=organic?1.18:1,center=h*(.12+i*.245),a=h*(organic?.16:.13),wid=h*(organic?.28:.24),phase=t*((organic?.42:.29)+i*.045)+i*1.66;for(let j=0;j<=n;j++){const u=j/n,x=w*(-.13+1.26*u),y=center+a*Math.sin(u*(organic?6.3:5.2)+phase)+h*.075*Math.sin(u*10.2-phase*.72)+h*(organic?.23:.19)*(u-.5);const thickness=wid*(.54+.38*Math.sin(u*4.8+phase*.57+1.2))*bend*(organic?(.9+.12*Math.cos(u*7.2+phase)):.0+1);points.push([x,y,thickness])}const rgb=i%2?p.b:p.a;
// Cross-section falloff built from nested flowing strips, not a hard-edged solid ribbon.
for(let k=0;k<16;k++){const half=.5-k*.027,alpha=(light?.016:.023)*(1+k*.035)*(organic?1.22:1);const grad=g.createLinearGradient(0,center-h*.35,w,center+h*.42);grad.addColorStop(0,rgba(rgb,alpha*.12));grad.addColorStop(.34,rgba(rgb,alpha));grad.addColorStop(.64,rgba(p.c,alpha*.82));grad.addColorStop(1,rgba(rgb,alpha*.18));g.beginPath();points.forEach(([x,y,z],j)=>j?g.lineTo(x,y-z*half):g.moveTo(x,y-z*half));for(let j=n;j>=0;j--){const [x,y,z]=points[j];g.lineTo(x,y+z*half)}g.closePath();g.fillStyle=grad;g.fill()}
for(let k=0;k<6;k++){g.beginPath();points.forEach(([x,y,z],j)=>{const yy=y-z*(.20+k*.025)+Math.sin(j/n*9-phase)*h*.006*(organic?1.6:1);j?g.lineTo(x,yy):g.moveTo(x,yy)});const grad=g.createLinearGradient(0,0,w,0);grad.addColorStop(0,rgba(p.c,0));grad.addColorStop(.40,rgba(p.c,(k===2?.14:.035)*(light?.7:1)*(organic?1.35:1)));grad.addColorStop(.72,rgba(p.c,.025));grad.addColorStop(1,rgba(p.c,0));g.strokeStyle=grad;g.lineWidth=k===2?1.1:(organic?.85:.7);g.stroke()}}
function organicField(t,p){for(let i=0;i<4;i++){const phase=t*.15+i*1.8,cx=w*(.48+.37*Math.cos(phase)),cy=h*(.52+.32*Math.sin(phase*.87)),rx=w*(.30+i%2*.12),ry=h*.43;for(let k=0;k<18;k++){const size=1-k*.045;g.beginPath();for(let j=0;j<=100;j++){const a=j/100*Math.PI*2,r=size*(1+.17*Math.sin(3*a+phase)+.09*Math.cos(5*a-phase*.8));let x=cx+rx*r*Math.cos(a),y=cy+ry*r*Math.sin(a);j?g.lineTo(x,y):g.moveTo(x,y)}g.closePath();g.fillStyle=rgba(i%2?p.a:p.b,light?.017:.022);g.fill()}fog(cx,cy,rx*.65,ry*.8,p.c,light?.15:.09)}}
function metalField(t,p){for(let i=0;i<5;i++){const phase=t*(.22+i*.05)+i*1.47,cx=w*(.16+i*.18+.05*Math.sin(phase*1.4)),cy=h*(.26+(i%2)*.22+.08*Math.cos(phase*.82+i*.6)),rx=w*(.12+(i%3)*.05),ry=h*(.08+(i%2)*.04);for(let k=0;k<14;k++){const size=1-k*.05;g.beginPath();for(let j=0;j<=96;j++){const a=j/96*Math.PI*2,wobble=1+.23*Math.sin(2*a+phase)+.13*Math.cos(5*a-phase*.7)+.06*Math.sin(7*a+t*.9);const x=cx+rx*size*wobble*Math.cos(a),y=cy+ry*size*(1+.15*Math.cos(3*a+phase*.6))*Math.sin(a);j?g.lineTo(x,y):g.moveTo(x,y)}g.closePath();g.fillStyle=rgba(i%2?p.a:p.b,(light?.017:.024)*(1+k*.028));g.fill()}const sheen=g.createLinearGradient(cx-rx,cy-ry*.35,cx+rx,cy+ry*.45);sheen.addColorStop(0,'rgba(255,255,255,0)');sheen.addColorStop(.42,rgba(p.c,light?.18:.22));sheen.addColorStop(.55,rgba(p.a,light?.11:.14));sheen.addColorStop(1,'rgba(255,255,255,0)');g.save();g.translate(cx,cy);g.rotate(.25*Math.sin(phase*.8));g.fillStyle=sheen;g.beginPath();g.ellipse(0,0,rx*.88,ry*.42,0,0,Math.PI*2);g.fill();g.restore();fog(cx,cy,rx*.72,ry*1.3,p.c,light?.16:.12)}}
// Implicit liquid surface: smoothly merged fields, analytic surface slopes and reflected studio lights.
const metalCanvas=document.querySelector('#pw-metal');let metal=null;
try{const gl=metalCanvas.getContext('webgl2',{alpha:false,antialias:false,powerPreference:'low-power'});if(gl){
 const vs=`#version 300 es
 in vec2 p;void main(){gl_Position=vec4(p,0.,1.);}`;
 const fs=`#version 300 es
 precision highp float;uniform vec2 res;uniform float t,day;out vec4 color;
 vec3 field(vec2 p){vec3 f=vec3(0.);for(int i=0;i<9;i++){float k=float(i),a=t*(.17+.018*k)+k*1.74;
 vec2 c=vec2((k-4.)*.43+.31*sin(a)+.13*cos(a*.7+k),.52*sin(a*.87+k*.82)+.17*cos(a*1.1));
 vec2 v=p-c;float ang=.52*sin(a*.5+k);mat2 rot=mat2(cos(ang),sin(ang),-sin(ang),cos(ang));vec2 b=rot*v;
 vec2 scale=vec2(1.05+.38*sin(a),1.85+.38*cos(a*.8));vec2 q=b*scale;
 float w=.86+.20*sin(a*.67+k),e=w*exp(-dot(q,q)*3.4);
 vec2 grad=transpose(rot)*(-6.8*q*scale*e);f+=vec3(e,grad);}return f;}
 vec3 studio(vec3 r){float a=atan(r.y,r.x);float key=exp(-pow((r.y-.43)/.13,2.))*(.45+.55*pow(max(0.,cos(a-.65)),4.));float strip=exp(-pow((r.x+.58)/.105,2.))*(.45+.55*max(r.y,0.));float soft=pow(max(0.,dot(r,normalize(vec3(.38,-.64,.67)))),14.);float edge=exp(-pow((r.y+.48)/.23,2.));return vec3(.035,.024,.065)+key*vec3(.87,.78,1.)+strip*vec3(.45,.36,.83)+soft*vec3(.30,.49,.78)+edge*vec3(.13,.07,.24);}
 void main(){vec2 p=(gl_FragCoord.xy-.5*res)/res.y*2.15;vec2 v=p;v.x+=.16*sin(p.y*2.7+t*.19);v.y+=.11*sin(p.x*2.8-t*.21);vec3 f=field(v);float surface=f.x-.68;float mask=smoothstep(-.014,.025,surface);float h=sqrt(max(.001,surface));vec3 n=normalize(vec3(-f.yz*.30/max(.12,h),1.));vec3 r=reflect(vec3(0.,0.,-1.),n);float fres=pow(1.-max(0.,n.z),3.);vec3 reflection=studio(r);vec3 metalCol=vec3(.035,.022,.075)+reflection*(.45+.45*fres)+fres*vec3(.075,.042,.16);metalCol*=.76+.24*smoothstep(.0,.6,h);float ridge=exp(-abs(surface)*22.);metalCol+=ridge*vec3(.075,.048,.13);float vign=1.-.27*smoothstep(.25,2.0,length(p));vec3 base=vec3(.047,.038,.079)+vec3(.028,.016,.047)*exp(-dot(p-vec2(.65,.05),p-vec2(.65,.05))*.65);vec3 dark=mix(base,metalCol*.84,mask)*vign;vec3 pale=mix(vec3(.80,.77,.86),vec3(.64,.61,.76)+reflection*.22,mask);color=vec4(mix(dark,pale,day),1.);}`;
 const compile=(type,src)=>{const x=gl.createShader(type);gl.shaderSource(x,src);gl.compileShader(x);if(!gl.getShaderParameter(x,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(x));return x};const pr=gl.createProgram();gl.attachShader(pr,compile(gl.VERTEX_SHADER,vs));gl.attachShader(pr,compile(gl.FRAGMENT_SHADER,fs));gl.linkProgram(pr);if(!gl.getProgramParameter(pr,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(pr));gl.useProgram(pr);const buf=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);const loc=gl.getAttribLocation(pr,'p');gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,2,gl.FLOAT,false,0,0);metal={gl,res:gl.getUniformLocation(pr,'res'),t:gl.getUniformLocation(pr,'t'),day:gl.getUniformLocation(pr,'day')};
 }}catch(e){metalCanvas.dataset.reason=String(e);metal=null;}
metalCanvas.addEventListener('webglcontextlost',e=>{e.preventDefault();metal=null;metalCanvas.parentElement.dataset.metal='fallback';dirty=true;kick()});
function paintMetal(){const host=metalCanvas.parentElement;if(mode!=='fluid'||!metal){host.dataset.metal=mode==='fluid'?'fallback':'off';return false}const {gl}=metal;const k=Math.min(1,1152/innerWidth,720/innerHeight),mw=Math.max(1,Math.round(innerWidth*k)),mh=Math.max(1,Math.round(innerHeight*k));if(metalCanvas.width!==mw||metalCanvas.height!==mh){metalCanvas.width=mw;metalCanvas.height=mh}gl.viewport(0,0,mw,mh);gl.uniform2f(metal.res,mw,mh);gl.uniform1f(metal.t,time);gl.uniform1f(metal.day,light?1:0);gl.drawArrays(gl.TRIANGLES,0,3);if(gl.getError()!==gl.NO_ERROR){metal=null;host.dataset.metal='fallback';return false}host.dataset.metal='live';return true;}
function paint(){if(paintMetal())return;const p=colors[light?'light':'dark'],t=time;g.fillStyle=p.base;g.fillRect(0,0,w,h);fog(w*(.72+.11*Math.sin(t*.19)),h*(.34+.12*Math.cos(t*.16)),w*.68,h*.72,p.a,light?.32:.39);fog(w*(.19+.13*Math.sin(t*.23+2)),h*(.76+.11*Math.sin(t*.17)),w*.63,h*.55,p.b,light?.27:.28);
if(mode==='organic'){organicField(t,p)}else if(mode==='fluid'){metalField(t,p);for(let i=0;i<5;i++)ribbon(i,t*1.08,p,true);fog(w*(.52+.20*Math.sin(t*.28)),h*.46,w*.47,h*.37,p.c,light?.19:.12);fog(w*(.61+.13*Math.cos(t*.18)),h*(.34+.07*Math.sin(t*.22)),w*.36,h*.28,p.a,light?.13:.11);fog(w*(.32+.17*Math.sin(t*.16+1.3)),h*(.68+.05*Math.cos(t*.21)),w*.33,h*.24,p.b,light?.12:.10)}else if(mode==='mist'){for(let i=0;i<8;i++){let phase=i*1.93+t*(.12+i*.008);fog(w*(.5+.52*Math.cos(phase)),h*(.53+.36*Math.sin(phase*.74+i)),w*(.25+(i%3)*.13),h*(.18+(i%4)*.09),i%2?p.mist:p.b,light?.24:.17)}}else if(mode==='geometry'){const horizon=h*.27,offset=(t*.13)%1;g.lineWidth=.8;for(let i=-12;i<=12;i++){g.beginPath();g.moveTo(w*.53+i*w*.026,horizon);g.lineTo(w*.53+i*w*.19,h*1.15);g.strokeStyle=rgba(p.c,.10);g.stroke()}for(let i=0;i<13;i++){let u=(i+offset)/13,y=horizon+(h-horizon)*u*u;g.beginPath();g.moveTo(0,y);g.lineTo(w,y);g.strokeStyle=rgba(p.c,.025+u*.15);g.stroke()}fog(w*(.5+.35*Math.sin(t*.14)),h*.56,w*.25,h*.44,p.a,.23)}
// Distant dust, separate from the crystal state. Low contrast on reading surfaces.
for(let i=0;i<38;i++){let x=((Math.sin(i*91.1)*.5+.5)*w+t*(3+i%4))%w,y=(Math.cos(i*31.7)*.5+.5)*h+Math.sin(t*.2+i)*7;g.fillStyle=rgba(p.c,(i%5===0?.26:.10)*(light?.7:1));g.beginPath();g.arc(x,y,i%5===0?1.2:.6,0,Math.PI*2);g.fill()}}
function moving(){return !mq.matches&&document.body.dataset.prismMotion!=='still'&&!document.hidden}function kick(){if(!raf&&!document.hidden)raf=requestAnimationFrame(loop)}function loop(now){raf=0;if(document.hidden||(document.body.dataset.prismLayout!=='worlds'||document.body.dataset.route==='prism'))return;const next=current(),nl=document.body.dataset.prismWorld==='light';if(next!==mode||nl!==light){mode=next;light=nl;dirty=true}const running=moving();if(dirty||running&&now-last>=32){if(running&&last)time+=Math.min(.075,(now-last)/1000)*(document.body.dataset.prismMotion==='calm'?.34:1);last=now;paint();dirty=false}if(running)kick()}
new MutationObserver(()=>{dirty=true;last=0;kick()}).observe(document.body,{attributes:true,attributeFilter:['data-prism-environment','data-prism-world','data-prism-section','data-prism-motion','data-prism-layout','data-route']});window.addEventListener('resize',resize);mq.addEventListener('change',()=>{dirty=true;last=0;kick()});document.addEventListener('visibilitychange',()=>{last=0;if(document.hidden){cancelAnimationFrame(raf);raf=0}else{dirty=true;kick()}});resize();})();

  window.PrismWorlds = {routes, entry:() => display.layout === 'conversation' ? 'chat' : 'prism', navigate};
})();
