/* Optical fields baked from Nordify/css-liquid-glass, 00cfe6f9b15b72211853f190206bec6493907454.
   MIT, see glass/LICENSE. Only geometric maps are stored. The filters sample the live backdrop. */
(() => {
  if (document.body.dataset.naturalWork !== 'true') return;
  // Utility lenses are small. Only the leading visible reply gets a reading lens.
  const surfaces = document.querySelectorAll('#nexus-navigation, #chat-form, #work-proposal > header, .project-overview');
  const dimensions = new Map();
  const observer = new ResizeObserver(entries => {
    for (const {target, contentRect} of entries) {
      if (contentRect.width && contentRect.height) dimensions.get(target)?.();
    }
  });
  let uid=0;
  const svgNS = 'http://www.w3.org/2000/svg';
  const svg = (parent, name, attrs) => {
    const node = document.createElementNS(svgNS, name);
    for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
    parent.append(node);
    return node;
  };
  function install(card, reading=false) {
    const id = ++uid;
    card.classList.add('desktop-glass');
    const defs = svg(card, 'svg', {width:0,height:0,'aria-hidden':'true',class:'glass-fields'});
    const filter = id => svg(defs,'filter',{id,filterUnits:'userSpaceOnUse','color-interpolation-filters':'sRGB'});
    function opticalField(parent, name) {
      const image = svg(parent,'feImage',{href:'/glass/'+name+'.png',preserveAspectRatio:'none',result:'field'});
      const unpack = svg(parent,'feColorMatrix',{in:'field',type:'matrix',
        values:'1 0 0 0 0  0 0 0 2 -1  0 0 0 0 0  0 0 0 0 1',result:'map'});
      const bend = svg(parent,'feDisplacementMap',{in:'SourceGraphic',in2:'map',xChannelSelector:'R',yChannelSelector:'G',result:'bent'});
      return {image,unpack,bend};
    }
    const pane = filter('workspace-refraction-'+id);
    const mirror = filter('workspace-reflection-'+id);
    card.style.setProperty('--nexus-refraction','url(#'+pane.id+')');
    card.style.setProperty('--nexus-reflection','url(#'+mirror.id+')');
    const transmission = opticalField(pane,'rmapxy');
    const reflection = opticalField(mirror,'fmapxy');
    const soft = svg(mirror,'feGaussianBlur',{in:'bent',result:'soft'});
    const mask = svg(mirror,'feImage',{href:'/glass/fmask.png',preserveAspectRatio:'none',result:'weight'});
    const composite = svg(mirror,'feComposite',{in:'soft',in2:'weight',operator:'in'});
    const layers = ['pane','mirror','lip'].map(name => {
      const layer = document.createElement('i');
      layer.className = 'desktop-glass-layer glass-'+name;
      layer.setAttribute('aria-hidden','true');
      return layer;
    });
    card.prepend(...layers);
    function box(node, x, y, width, height) {
      for (const [key,value] of Object.entries({x,y,width,height})) node.setAttribute(key,value);
    }
    // The reference field is 680 × 232 CSS pixels with a 160px reflection margin.
    // Scale its sample region with the card. Text and controls stay outside the filters.
    dimensions.set(card,()=>{
      const {width:w,height} = card.getBoundingClientRect();
      if (!w || !height) return;
      // Limit the expensive SVG area. A tall reply keeps the softer glass centre.
      const h=reading?Math.min(height,transcript.clientHeight+48,620):height;
      if(reading)card.style.setProperty('--glass-height',h+'px');
      const sx=w/680, sy=h/232;
      const opticalScale=Math.min(sx,Math.max(sy,.57),1.2)*(reading ? 0.64 : 1);
      card.style.setProperty('--glass-radius',getComputedStyle(card).borderTopLeftRadius);
      const px=160*sx, py=160*sy;
      card.style.setProperty('--glass-pad-x',px+'px');
      card.style.setProperty('--glass-pad-y',py+'px');
      box(pane,-2*sx,-2*sy,w+4*sx,h+4*sy);
      box(transmission.image,-2*sx,-2*sy,w+4*sx,h+4*sy);
      transmission.bend.setAttribute('scale',115.09143*opticalScale);
      box(mirror,-2*sx,-2*sy,w+2*px+4*sx,h+2*py+4*sy);
      for (const node of [reflection.image,reflection.unpack,reflection.bend,soft,composite])
        box(node,135*sx,135*sy,730*sx,282*sy);
      reflection.bend.setAttribute('scale',1388.30382*opticalScale);
      soft.setAttribute('stdDeviation',5.9*opticalScale);
      box(mask,px,py,w,h);
    });
    observer.observe(card);
    return () => {
      observer.unobserve(card);
      dimensions.delete(card);
      card.classList.remove('desktop-glass');
      for (const property of ['--nexus-refraction','--nexus-reflection','--glass-radius','--glass-pad-x','--glass-pad-y','--glass-height','--glass-offset'])
        card.style.removeProperty(property);
      defs.remove();
      for (const layer of layers) layer.remove();
    };
  }
  for (const surface of surfaces) install(surface);
  const transcript = document.getElementById('chat-messages');
  let workCard = null;
  let releaseWorkCard;
  function syncWorkMaterial() {
    const visibleCard = [...transcript.querySelectorAll('.chat-work-card[data-work][data-phase="AWAITING_AUTHORIZATION"]')].at(-1);
    if ((visibleCard || null) === workCard) return;
    releaseWorkCard?.();
    workCard = visibleCard || null;
    releaseWorkCard = workCard ? install(workCard) : undefined;
  }
  new MutationObserver(syncWorkMaterial).observe(transcript, {childList:true});
  syncWorkMaterial();

  let leadingReply=null, releaseReply;
  const visibleReplies=new Map();
  const readingObserver=new IntersectionObserver(entries=>{
    for(const entry of entries){
      if(entry.target.isConnected&&entry.isIntersecting)
        visibleReplies.set(entry.target,entry.intersectionRect.height);
      else visibleReplies.delete(entry.target);
    }
    let next=null, height=0;
    for(const [reply,visible] of visibleReplies){
      if(visible>height){next=reply;height=visible;}
    }
    useReadingLens(next);
  },{root:transcript,threshold:[0,.08,.2,.38,.65,1]});
  function useReadingLens(reply){
    if(reply===leadingReply)return;
    releaseReply?.();
    leadingReply=reply;
    releaseReply=reply?install(reply,true):undefined;
    placeReadingLens();
  }
  function placeReadingLens(){
    if(!leadingReply)return;
    const reply=leadingReply.getBoundingClientRect();
    const lensHeight=Math.min(reply.height,transcript.clientHeight+48,620);
    const offset=Math.min(Math.max(0,transcript.getBoundingClientRect().top-reply.top-24),reply.height-lensHeight);
    leadingReply.style.setProperty('--glass-offset',offset+'px');
  }
  let scrollFrame=0;
  transcript.addEventListener('scroll',()=>{
    if(scrollFrame)return;
    scrollFrame=requestAnimationFrame(()=>{
      scrollFrame=0;
      placeReadingLens();
    });
  },{passive:true});
  new ResizeObserver(()=>{
    dimensions.get(leadingReply)?.();
    placeReadingLens();
  }).observe(transcript);
  function observeReplies(){
    readingObserver.disconnect();
    visibleReplies.clear();
    useReadingLens(null);
    for(const reply of transcript.querySelectorAll('.chat-answer'))readingObserver.observe(reply);
  }
  new MutationObserver(observeReplies).observe(transcript,{childList:true});
  observeReplies();
})();
