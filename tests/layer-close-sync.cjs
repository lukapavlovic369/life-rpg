const {JSDOM}=require('jsdom');
const fs=require('node:fs');
const assert=require('node:assert/strict');

const source=fs.readFileSync(process.argv[2]||'app/page.tsx','utf8');
const encoded=source.slice(source.indexOf('upgrade.textContent = ')+22).match(/^"(?:[^"\\]|\\.)*"/s)[0];
const js=JSON.parse(encoded);
const controller=js.slice(js.indexOf('function revealNoticeLayers('),js.indexOf('window.__blCloseNoticeLayers='));
const css=js.slice(js.indexOf("const closingNoticeStyle=document.createElement('style');"),js.indexOf('function popupEntrance('));
const observer=js.slice(js.indexOf('const entranceObserver=new MutationObserver('),js.indexOf('entranceObserver.observe('));

function exercise(kind,options={}){
 const markup=kind==='auth'?'<div id="introShell" class="username-mode"><div class="holo-panel" id="card"><div class="username-screen" id="content">Auth</div></div></div>':
  '<div id="card"'+(kind==='local'?' class="bl-dialog-frame"':'')+'><div id="content" class="bl-dialog-scroll">Content</div></div>';
 const dom=new JSDOM('<body>'+markup+'</body>',{runScripts:'outside-only',pretendToBeVisual:true});
 const w=dom.window,d=w.document,card=d.getElementById('card');
 let now=0,id=0,frames=new Map(),callback=0;
 Object.defineProperty(w.performance,'now',{value:()=>now});
 w.matchMedia=()=>({matches:!!options.reduced});
 w.ResizeObserver=class{observe(){}disconnect(){}};
 w.MutationObserver=class{constructor(cb){w.checkMutations=()=>cb([{type:'childList',target:d.body,addedNodes:[]}])}};
 w.requestAnimationFrame=fn=>{frames.set(++id,fn);return id};
 w.cancelAnimationFrame=i=>frames.delete(i);
 card.getClientRects=()=>card.isConnected?[{}]:[];
 card.getBoundingClientRect=()=>({top:100,bottom:400,left:10,width:350,height:300});
 w.eval('const state={settings:{animations:true}};const noticeRuns=new Map();function popupEntrance(){};function activePageEntrance(){};'+controller+css+observer+
  ';window.reveal=revealNoticeLayers;window.closeLayer=(el,fn)=>noticeRuns.get(el).close(fn);window.isActive=el=>noticeRuns.has(el);');
 const step=ms=>{now+=ms;const current=[...frames.values()];frames.clear();current.forEach(f=>f(now));};
 const visible=el=>w.getComputedStyle(el).visibility;
 w.reveal(card);
 step(options.partial?250:490);
 assert(w.isActive(card),'opening controller remains active for close');
 assert.equal(card.hasAttribute('data-bl-rails-folded'),false,'opening remains unchanged');
 w.closeLayer(card,()=>{callback++;card.remove()});
 if(!options.reduced){
  const from=options.partial?250:490;
  step(from-126);
  assert.equal(card.hasAttribute('data-bl-rails-folded'),false,'keep screen unmasked until rails meet');
  step(1);
  assert(card.hasAttribute('data-bl-rails-folded'),'hide real screen at fold point');
  assert.equal(visible(card),'hidden');
  assert.equal(visible(d.getElementById('content')),'hidden');
  const shell=d.querySelector('.bl-entrance-layers');
  assert(shell,'closing rails must still exist');
  assert.equal(visible(shell),'visible','rails remain visible when screen folds');
  assert.equal(visible(shell.querySelector('.bl-notice-edge')),'visible');
  w.checkMutations();
  assert(w.isActive(card),'DOM updates must not prematurely interrupt final rail shrink');
  assert.equal(callback,0);
  step(124);
  assert(card.hasAttribute('data-bl-rails-folded'),'screen cannot flash before close');
  assert.equal(callback,0);
  step(1);
 }
 assert.equal(callback,1);
 assert.equal(card.isConnected,false);
 assert.equal(card.hasAttribute('data-bl-rails-folded'),false,'mask removed for reusable screens');
 assert.equal(d.querySelectorAll('.bl-entrance-layers').length,0);
 assert.equal(w.isActive(card),false);
 dom.window.close();
}
for(const type of ['standard','local','auth'])exercise(type);
exercise('standard',{partial:true});
exercise('local',{reduced:true});
console.log('PASS: standard, local, auth, early close, reduced motion; no early cleanup or leftover mask');
