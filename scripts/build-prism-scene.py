"""Build the local-only Prism world from the accepted A4 document."""
import argparse
import base64
from hashlib import sha256
from pathlib import Path
import re

A4 = "183e3ef90607698b6e20b82be605d37017817e77eb42d0c928e4bd589c09af7d"

# A4 keeps ownership of the optical scene and its layout. Product navigation,
# preferences and data live in the outer Companion surface.
HOME_BRIDGE = """
const sendToNexus = (type, value) => parent.postMessage({type, value}, location.origin);
const initial = JSON.parse(new URLSearchParams(location.hash.slice(1)).get('display') || '{}');
const defaults = {theme:'dark',home:'world',nav:'dock',bg:'mixed',material:'mixed',motion:'cinematic',
  font:16,weight:500,opacity:78,blur:24,density:'comfortable',collapse:false,accent:'default',
  welcome:false,gem:'obsidian',energy:72,coreMotion:true};
let pref = {...defaults, ...initial};
// Home is the only scene route. All module actions run in Companion.
const page = 'home';
const prismState = 'idle';
const cinemaHome = true;
function apply() {
  for (const key of ['theme','nav','motion','bg','material','density','collapse']) document.body.dataset[key]=pref[key];
  for (const [key,value] of Object.entries({read:pref.font+'px',weight:pref.weight,opacity:pref.opacity/100,blur:pref.blur+'px'}))
    document.documentElement.style.setProperty('--'+key,value);
  document.body.style.setProperty('--accent',pref.accent==='default'?'':pref.accent==='violet'?
    (pref.theme==='dark'?'#d4bfff':'#6443a0'):(pref.theme==='dark'?'#9ce8d7':'#176f65'));
  $('#worldSwitch').textContent=pref.theme==='dark'?'切換晶域 ☼':'切換曜域 ◐';
}
function closeOverlay() {}
function render() {
  apply();
  const navButton = id => `<button type="button" data-go="${id}">${icon(id)}<span>${id==='home'?'世界入口':mods[id][0]}</span></button>`;
  $('#sidebar').innerHTML=navButton('home')+groups.map(g=>
    `<div class="sidegroup">${g.en}</div>`+g.ids.map(navButton).join('')).join('');
  $('#dock').innerHTML=['home','chat','work','projects','artifacts','personal'].map(navButton).join('');
  $('#topnav').innerHTML=['home','chat','work','projects','artifacts','personal'].map(navButton).join('');
  $('#main').innerHTML=`<div class="breadcrumb"><span>NEXUS / WORLD ENTRY</span><span>PRISM WORLDS</span></div><div class="scene">${home()}</div>`;
  $('.state-label').closest('.v41-state').remove();
  $('.v3-light').textContent='切換光源';
}
document.addEventListener('click', event => {
  const button=event.target.closest('button');
  if(!button || button.closest('#threshold'))return;
  const {go,domain,open}=button.dataset;
  if(button.id==='worldSwitch')sendToNexus('world-switch');
  else if(button.id==='collapse')sendToNexus('sidebar-toggle');
  else if(button.id==='command')sendToNexus('command');
  else if(button.id==='launch'||open==='launcher'||domain)sendToNexus('launcher',domain);
  else if(go&&go!=='home')sendToNexus('module',go);
  else if(go==='home'||button.id==='home')window.scrollTo(0,0);
});
document.addEventListener('keydown', event => {
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase()==='k' && document.body.dataset.threshold==='closed') {
    event.preventDefault();
    sendToNexus('command');
  }
});
window.addEventListener('message',event=>{
  if(event.source!==parent || event.origin!==location.origin || event.data?.type!=='display')return;
  const {theme,home}=pref;
  Object.assign(pref,event.data.value);
  if(theme!==pref.theme || home!==pref.home)render();
  else apply();
  window.dispatchEvent(new Event('resize'));
});
$('#stars').innerHTML=Array.from({length:46},(_,i)=>`<i class="star" style="left:${(i*37.31)%100}%;top:${(i*19.73)%100}%;--t:${3+i%7}s;--d:-${i%9}s"></i>`).join('');
render();
"""

HOME_CRYSTAL_BRIDGE = """
// The accepted cinema renderer also owns direct and static home presentations.
function queueHomeFrame() {
  if(persisted&&!heroRaf&&!document.hidden)heroRaf=requestAnimationFrame(drawPersistent);
}
function connectHomeCrystal() {
  if(opened||closing||persisted||page!=='home')return;
  root.hidden=false;
  if(first){try{initGL()}catch(e){useFallback(e)}first=false;}
  resize();
  heroMatch=measureHero();
  if(!gl||!heroMatch){
    const stage=document.querySelector('.prism-stage');
    if(stage){stage.dataset.optical='atlas';stage.dataset.reason=root.dataset.reason||'Cinema home unavailable';}
    root.hidden=true;window.dispatchEvent(new Event('resize'));return;
  }
  cinematic=6.;wakeAge=6.;zoom=.57;charge=1;heroPrev=0;persisted=true;
  root.classList.add('threshold-match','threshold-persistent');
  document.body.classList.add('nexus-match-live','nexus-persistent');
  document.body.dataset.crystalOwner='threshold';
  document.body.dataset.threshold='closed';
  setInert(false);
  queueHomeFrame();
}
const finishEntry=finish;
finish=function(){finishEntry();connectHomeCrystal();};
document.addEventListener('prism-rig-frame',()=>{
  if(!persisted&&gl)connectHomeCrystal();
  queueHomeFrame();
});
window.addEventListener('resize',()=>{if(persisted){resize();queueHomeFrame();}});
"""

def replace_once(source, anchor, value):
    if source.count(anchor) != 1:
        raise ValueError(f"Expected a unique A4 anchor: {anchor[:90]}")
    return source.replace(anchor, value, 1)


def build(source):
    if sha256(source).hexdigest() != A4:
        raise ValueError("The input must match the accepted A4 SHA-256")
    lines = source.decode("utf-8").replace("\r\n", "\n").splitlines(keepends=True)
    # Read exact source ranges from the hash-pinned original. Keep the logo, icons,
    # groups, home/prism markup, optical scripts and all baked data byte-equivalent.
    html = "".join(lines[:221]) + HOME_BRIDGE
    html += lines[222] + lines[224] + "".join(lines[237:])
    html = replace_once(html, '<span class="preview-tag">設計預覽</span>', '')
    html = replace_once(html, 'if(pref.welcome)open();else{root.hidden=true;',
                        'if(pref.welcome&&!still())open();else{root.hidden=true;')
    html = replace_once(html, "root.addEventListener('pointerleave',()=>{tx=ty=targetHover=0;",
                        "root.addEventListener('pointerleave',()=>{hold=0;pointerId=null;tx=ty=targetHover=0;")
    html = replace_once(html, "if(!persisted)return;\n if(!gl",
                        "if(!persisted||document.hidden)return;\n if(!gl")
    html = replace_once(html, "function drawPersistent(now){\n", "function drawPersistent(now){\n heroRaf=0;\n")
    html = replace_once(html, "try{drawGL();awakeningFX()}catch(e){releasePersistent();return;}\n heroRaf=requestAnimationFrame(drawPersistent);",
                        "try{drawGL();awakeningFX()}catch(e){releasePersistent();return;}\n if(!still()&&window.__prismLive?.[10])heroRaf=requestAnimationFrame(drawPersistent);")
    # Keep A4's interaction rig. Its old optical program remains available in the
    # original reference, while the product home uses the existing cinema canvas.
    mount_start = html.index("try{const gl=c.getContext('webgl2'")
    mount_end = html.index("catch(e){fallback(a,String(e))}", mount_start) + len("catch(e){fallback(a,String(e))}")
    old_mount = html[mount_start:mount_end]
    html = replace_once(html, old_mount,
                        "if(cinemaHome){stage.dataset.optical='webgl';stage.dataset.coreRenderer='cinema';stage.querySelector('.v3-hud span:last-child').textContent='LIVE / A4 cinema';}else{" + old_mount + "}")
    html = replace_once(html, "else if(a.gl)a.pitch=", "else if(a.gl||cinemaHome)a.pitch=")
    # The old CSS-matching Obsidian grade subtracts black before clamping. On
    # home this removes faint refracted violet detail. Reuse the accepted violet
    # optical grade at a quieter exposure. Leave every entrance rig value intact.
    html = replace_once(html, "window.__prismLive=Object.freeze([",
                        "const homeObsidian=cinemaHome&&document.body.dataset.threshold==='closed'&&pref.gem==='obsidian';"
                        "window.__prismLive=Object.freeze([")
    rig_end = "['obsidian','amethyst','nebula','celestial'].indexOf(pref.gem),.83+.28*energy,move]);"
    html = replace_once(html, rig_end,
                        "homeObsidian?1:['obsidian','amethyst','nebula','celestial'].indexOf(pref.gem),"
                        "(.83+.28*energy)*(homeObsidian?.88:1),move]);"
                        "document.dispatchEvent(new Event('prism-rig-frame'));")
    html = replace_once(html, "cancelAnimationFrame(raf);raf=0}else kick()});canvas.addEventListener",
                        "cancelAnimationFrame(raf);raf=0;cancelAnimationFrame(heroRaf);heroRaf=0;heroPrev=0}"
                        "else{kick();if(persisted&&!heroRaf)heroRaf=requestAnimationFrame(drawPersistent)}});canvas.addEventListener")
    html = replace_once(html, "if(pref.welcome&&!still())open();else{root.hidden=true;document.body.dataset.threshold='closed';window.dispatchEvent(new Event('resize'))}",
                        HOME_CRYSTAL_BRIDGE + "if(pref.welcome&&!still())open();else{root.hidden=true;document.body.dataset.threshold='closed';connectHomeCrystal();}"
                        "sendToNexus('ready');")
    html = html.replace("\r\n", "\n")
    scripts = re.findall(r"<script>(.*?)</script>", html, flags=re.S)
    if len(scripts) != 4:
        raise ValueError("Unexpected A4 script count")
    script_sources = ["'sha256-" + base64.b64encode(sha256(s.encode()).digest()).decode() + "'" for s in scripts]
    return html.encode("utf-8"), " ".join(script_sources) + "\n"


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("a4", type=Path)
    args = parser.parse_args()
    output = Path(__file__).resolve().parents[1] / "src/companion_core/static"
    html, hashes = build(args.a4.read_bytes())
    (output / "prism-scene.html").write_bytes(html)
    (output / "prism-scene.hashes").write_bytes(hashes.encode("ascii"))

