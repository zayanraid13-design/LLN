import {
  createSimulation, INTEGRANDS
}
from './montecarlo-math.js';
import {
  AudioFX
}
from './audio.js';
import {
  Stats
}
from './stats.js';
import { Settings, getColorblindMode, getPalette } from './settings.js';
import { Modals } from './modals.js';
import { clamp, store, esc, rgba, MONO, reduced, isDyscalculia, fmtDec, fmtNum, numIso } from './util.js';
import { decorateMathDom } from './dyscalculia-dom.js';
import { initEmojiPicker } from './emoji-picker.js';
import { t, applyTranslations, getLang } from './i18n.js';
initEmojiPicker();
window.__llnBootedCount = (window.__llnBootedCount || 0) + 1;
const $ = s => document.querySelector(s);
function applyMcCopy(){
  const set=(s,key)=>{const e=$(s);if(e)e.textContent=t(key)};
  set('.card-title','mc.setup');
  const options={dartboard:'mc.dartboard',integral:'mc.integration',buffon:'mc.buffon',walk:'mc.walk'};
  for(const [value,key] of Object.entries(options)){const o=ui.mode.querySelector(`[value="${value}"]`);if(o)o.textContent=t(key)}
  const labels=[['#mcRunBtn','mc.run','S'],['#mcResetBtn','mc.reset','R'],['#mcStreamBtn','mc.stream','P']];
  for(const [s,key,kbd] of labels){const b=$(s);if(b){const label=b.querySelector('.mc-btn-label');if(label)label.textContent=t(key);else b.innerHTML=t(key)+' <kbd>'+kbd+'</kbd>'}}
  const reads=[['.mc-readouts > div:nth-child(1) > span','mc.estimate'],['.mc-readouts > div:nth-child(2) > span','mc.theory'],['.mc-readouts > div:nth-child(3) > span','mc.error'],['.mc-readouts > div:nth-child(4) > span','mc.guide'],['.mc-readouts > div:nth-child(5) > span','mc.samples']];
  for(const [s,key] of reads)set(s,key);
  if(ui.scale)ui.scale.setAttribute('aria-label', t('help.mc.scale'));
  const skipBtn=$('#mcSkipAllBtn');if(skipBtn)skipBtn.textContent=t(skipAll?'mc.skipAllOn':'mc.skipAllOff');
  const scLabel=$('#mcScaleBtn .mc-btn-label');if(scLabel)scLabel.textContent=t(scale==='log'?'mc.logX':'mc.linearX');
  const og=$('#mcSavedIntegrands');if(og)og.label=t('mc.savedPresets');
  const streamLabel=$('#mcStreamBtn .mc-btn-label');if(streamLabel)streamLabel.textContent=t(streaming?'mc.pause':'mc.stream');
}
const ui = {
  mode:$('#mcMode'), integrand:$('#mcIntegrand'), integrandDesc:$('#mcIntegrandDesc'), estimator:$('#mcEstimator'), seed:$('#mcSeedInput'), count:$('#mcCustomN'), steps:$('#mcWalkSteps'), walkValue:$('#mcWalkValue'), canvas:$('#mcCanvas'), chart:$('#mcConvCanvas'), tip:$('#mcTooltip'), estimate:$('#mcEstimate'), truth:$('#mcTrueValue'), error:$('#mcError'), band:$('#mcBand'), n:$('#mcTotalN'), hits:$('#mcHits'), hitsLabel:$('#mcHitsLabel'), methodNote:$('#mcMethodNote'), scale:$('#mcScaleBtn'), customPanel:$('#mcCustomIntegrandPanel'), formulaRow:$('#mcFormulaRow'), nameWrap:$('#mcPresetNameWrap'), descWrap:$('#mcPresetDescWrap'), formula:$('#mcFormulaInput'), formulaError:$('#mcFormulaError'), presets:$('#mcSavedIntegrands'), presetName:$('#mcPresetName'), presetDesc:$('#mcPresetDesc'), savePreset:$('#mcSavePresetBtn'), editPreset:$('#mcEditPresetBtn'), confirmPreset:$('#mcConfirmPresetBtn'), cancelPreset:$('#mcCancelPresetBtn'), deletePreset:$('#mcDeletePresetBtn'), symbolBtn:$('#mcSymbolBtn'), symbolPopover:$('#mcSymbolPopover'), rmsCallout:$('#mcRmsCallout')
};
function compileFormula(source){
  source=String(source??'').replace(/\u2212/g,'-').trim();
  const tokens=[]; const re=/\s*(?:(\d+(?:\.\d*)?|\.\d+)|([a-zA-Z]+)|([π√()+\-*/^]))/gy; let pos=0;
  while(pos<source.length){re.lastIndex=pos;const m=re.exec(source);if(!m)throw Error(t('mc.err.unexpected',{char:source[pos]}));pos=re.lastIndex;tokens.push(m[1]?{type:'number',value:+m[1]}:m[2]?{type:'name',value:m[2].toLowerCase()}:{type:m[3],value:m[3]})}
  let i=0;const peek=()=>tokens[i],take=()=>tokens[i++];const starts=t=>t&&(t.type==='number'||t.type==='name'||t.type==='π'||t.type==='√'||t.type==='(');
  function atom(){const tok=take();if(!tok)throw Error(t('mc.err.expectedValue'));if(tok.type==='number')return()=>tok.value;if(tok.type==='π')return()=>Math.PI;if(tok.type==='('){const n=expr();if(!peek()||take().type!==')')throw Error(t('mc.err.closingParen'));return n}
    if(tok.type==='+'||tok.type==='-'){const n=atom();return x=>tok.type==='-'?-n(x):n(x)}
    if(tok.type==='name'||tok.type==='√'){const name=tok.value;if(name==='x')return x=>x;const constants={pi:Math.PI,e:Math.E};if(name in constants)return()=>constants[name];const funcs={sqrt:Math.sqrt, '√':Math.sqrt,sin:Math.sin,cos:Math.cos,tan:Math.tan,abs:Math.abs,ln:Math.log,log:Math.log,exp:Math.exp};const fn=funcs[name];if(!fn)throw Error(t('mc.err.badSymbol',{name}));let arg;if(peek()?.type==='('){take();arg=expr();if(!peek()||take().type!==')')throw Error(t('mc.err.closingParen'))}else arg=atom();return x=>fn(arg(x))}
    throw Error(t('mc.err.expectedAtom'))}
  function power(){const a=atom();if(peek()?.type!=='^')return a;take();const b=power();return x=>Math.pow(a(x),b(x))}
  function unary(){if(peek()?.type==='+'||peek()?.type==='-'){const t=take(),n=unary();return x=>t.type==='-'?-n(x):n(x)}return power()}
  function product(){let a=unary();while(peek()&&(['*','/'].includes(peek().type)||starts(peek()))){const op=['*','/'].includes(peek().type)?take().type:'*',b=unary(),left=a;a=x=>op==='*'?left(x)*b(x):left(x)/b(x)}return a}
  function expr(){let a=product();while(peek()&&['+','-'].includes(peek().type)){const op=take().type,b=product(),left=a;a=x=>op==='+'?left(x)+b(x):left(x)-b(x)}return a}
  if(!tokens.length)throw Error(t('mc.err.enterFormula'));const fn=expr();if(i!==tokens.length)throw Error(t('mc.err.syntax'));return fn;
}
let presetList=[], editingSavedPreset=false;
const formulaKey='lln-mc-custom-formula', presetsKey='lln-mc-custom-presets';
ui.formula.value=store.get(formulaKey)||'x^2 + 0.2';
try{
  const raw=JSON.parse(store.get(presetsKey)||'[]'),ids=new Set(),names=new Set();
  if(Array.isArray(raw))for(const p of raw){
    if(!p||typeof p.id!=='string'||!p.id.trim()||typeof p.name!=='string'||!p.name.trim()||p.name.trim().length>32||typeof p.expr!=='string')continue;
    const id=p.id.trim(),name=p.name.trim(),key=name.toLowerCase();
    if(ids.has(id)||names.has(key))continue;
    ids.add(id);names.add(key);presetList.push({id,name,expr:p.expr,description:typeof p.description==='string'?p.description:''});
  }
}catch{}
function renderPresets(){const current=ui.integrand.value;ui.presets.label=t('mc.savedPresets');ui.presets.innerHTML=presetList.map(p=>`<option value="saved:${esc(p.id)}">${esc(p.name)}</option>`).join('');ui.presets.hidden=!presetList.length;if(current&&[...ui.integrand.options].some(o=>o.value===current))ui.integrand.value=current}
function selectedPreset(){return ui.integrand.value.startsWith('saved:')?presetList.find(p=>p.id===ui.integrand.value.slice(6)):null}
function customIntegral(expr=ui.formula.value){
  const fn=compileFormula(expr),values=new Array(1001);let peak=0;
  const evaluate=x=>{
    let y;try{y=fn(x)}catch{throw Error(t('mc.err.eval'))}
    if(!Number.isFinite(y))throw Error(t('mc.err.finite'));
    if(y < -1e-12)throw Error(t('mc.err.nonNeg'));
    return y<0?0:y;
  };
  for(let k=0;k<=1000;k++){const y=evaluate(k/1000);values[k]=y;peak=Math.max(peak,y)}
  let weighted=0;
  if(peak>0)for(let k=0;k<=1000;k++)weighted+=(k===0||k===1000?1:k%2?4:2)*(values[k]/peak);
  const truth=peak?peak*(weighted/3000):0,maxY=peak?peak*1.05:1;
  if(!Number.isFinite(truth)||!Number.isFinite(maxY))throw Error(t('mc.err.tooLarge'));
  return{label:t('mc.customFx'),fn:evaluate,truth,maxY};
}
function activeIntegrand(){if(ui.integrand.value==='custom'||selectedPreset())return customIntegral();return INTEGRANDS[ui.integrand.value]||INTEGRANDS.x2}
function setFormulaError(message='',invalid=false){formulaInvalid=invalid&&ui.mode.value==='integral'&&(ui.integrand.value==='custom'||!!selectedPreset());ui.formulaError.textContent=message;ui.formulaError.hidden=!message;ui.formula.setAttribute('aria-invalid',formulaInvalid?'true':'false');const blocked=formulaInvalid||!!animation||streaming;['#mcRunBtn','#mcStreamBtn','#mcSavePresetBtn','#mcConfirmPresetBtn',...[...document.querySelectorAll('[data-add]')]].forEach(x=>{const b=typeof x==='string'?$(x):x;if(b)b.disabled=blocked});if(formulaInvalid&&!ui.customPanel.contains(document.activeElement)){try{ui.formula.focus()}catch(e){}}if(formulaInvalid)drawInvalidFormula()}
function syncIntegrandDescription(){if(ui.mode.value!=='integral'){ui.integrandDesc.textContent='';ui.integrandDesc.hidden=true;decorateMathDom(ui.integrandDesc);return}const preset=selectedPreset(),key=ui.integrand.value;const text=preset?(preset.description.trim()||t('mc.customSaved')):INTEGRANDS[key]?t('mc.desc.'+key):key==='custom'?t('mc.desc.custom'):'';ui.integrandDesc.textContent=text;ui.integrandDesc.hidden=!text;decorateMathDom(ui.integrandDesc)}
function syncCustomUI(){
  const isIntegral=ui.mode.value==='integral';
  const preset=selectedPreset();
  const isSaved=isIntegral&&!!preset;
  const isNewCustom=isIntegral&&ui.integrand.value==='custom';
  if(!isIntegral||!isSaved)editingSavedPreset=false;
  ui.customPanel.hidden=!(isNewCustom||isSaved);
  if(!ui.customPanel.hidden){const adv=ui.customPanel.closest&&ui.customPanel.closest('details.advanced-panel');if(adv)adv.open=true}
  const showInputs=isNewCustom||(isSaved&&editingSavedPreset);
  ui.formulaRow.hidden=!showInputs;
  ui.nameWrap.hidden=!showInputs;
  ui.descWrap.hidden=!showInputs;
  if(!showInputs){ui.symbolPopover.hidden=true;ui.symbolBtn.setAttribute('aria-expanded','false');document.dispatchEvent(new CustomEvent('emoji-picker:close-within',{detail:{root:ui.customPanel}}))}
  ui.savePreset.hidden=!isNewCustom;
  ui.editPreset.hidden=!(isSaved&&!editingSavedPreset);
  ui.confirmPreset.hidden=!(isSaved&&editingSavedPreset);
  ui.cancelPreset.hidden=!(isSaved&&editingSavedPreset);
  ui.deletePreset.hidden=!(isSaved&&!editingSavedPreset);
  if(!(isNewCustom||isSaved)){setFormulaError('');if(!INTEGRANDS[ui.integrand.value]&&ui.integrand.value!=='custom'&&!isSaved)ui.integrand.value='x2';syncIntegrandDescription();return true}
  syncIntegrandDescription();try{activeIntegrand();setFormulaError('');return true}catch(e){setFormulaError(e.message,true);return false}
}
renderPresets();
let sim, streaming = false, scale = 'log', hover = null, raf = 0, streamRaf = 0, animation = null, bulk = null, visiblePoints = null, skipAll = false, formulaInvalid = false;
function fmt(n){
  if(!Number.isFinite(n)) return '—';
  if(isDyscalculia()){
    const v=Object.is(n,-0)?0:n;
    return Number.isInteger(v)?fmtNum(v,0):fmtDec(v,3);
  }
  return n.toLocaleString(getLang(),{
    maximumFractionDigits:6, useGrouping:true
  });
}
function setDomNum(el,text){
  if(isDyscalculia()) el.innerHTML=numIso(esc(text));
  else el.textContent=text;
}
function stampNewPoints(before, now=performance.now()) {
  const points=sim.snapshot().points;
  for(let i=before;i<points.length;i++){
    points[i].bornAt=now;
    points[i].flyFrom=now;
  }
}
function options(){
  return {
    seed:ui.seed.value || '0', integrand:ui.integrand.value, method:ui.estimator.value, walkSteps:+ui.steps.value, customIntegrand:ui.mode.value==='integral'&&(ui.integrand.value==='custom'||selectedPreset())?activeIntegrand():undefined
  };
}
function reset(){
  if(animation) finishAnimation();
  if(bulk){bulk=null;setLocked(false)}
  stopStream();
  try{sim=createSimulation(ui.mode.value,options())}catch(e){setFormulaError(e.message,true);return}
  update();
  draw();
}
function fit(canvas){
  const box=canvas.getBoundingClientRect();
  if(!(box.width>0&&box.height>0)) return null;
  const dpr=Math.min(2,devicePixelRatio||1), w=Math.max(1,Math.round(box.width*dpr)), h=Math.max(1,Math.round(box.height*dpr));
  if(canvas.width!==w||canvas.height!==h){
    canvas.width=w;
    canvas.height=h;
  }
  const c=canvas.getContext('2d');
  c.setTransform(dpr,0,0,dpr,0,0);
  return {
    c,w:box.width,h:box.height
  };
}
function colors(){
  const s=getComputedStyle(document.documentElement);
  const pal=getPalette(document.documentElement.dataset.theme==='light'?'light':'dark');
  return {
    ink:s.getPropertyValue('--ink').trim(), muted:s.getPropertyValue('--muted').trim(), border:s.getPropertyValue('--border').trim(), gold:s.getPropertyValue('--gold').trim(), cyan:s.getPropertyValue('--cyan').trim(), surface:s.getPropertyValue('--surface').trim(),
    hit:pal.mcHit, miss:pal.mcMiss, curve:pal.mcCurve, bandFill:pal.mcBand, dashes:pal.dashes, cbMode:getColorblindMode()
  };
}
function drawInvalidFormula(){
  const col=colors();
  [[ui.canvas,t('mc.invalidStage')],[ui.chart,t('mc.invalidChart')]].forEach(([canvas,message])=>{
    const f=fit(canvas);if(!f) return;const{c,w,h}=f;c.clearRect(0,0,w,h);c.fillStyle=col.surface;c.fillRect(0,0,w,h);c.fillStyle=col.muted;c.font='12px '+MONO;c.textAlign='center';c.textBaseline='middle';c.fillText(message,w/2,h/2,Math.max(1,w-24));
  });
  setDomNum(ui.estimate,'—');setDomNum(ui.truth,'—');setDomNum(ui.error,'—');ui.band.textContent='—';setDomNum(ui.n,'0');setDomNum(ui.hits,'0');const stageTitleEl=$('#mcStageTitle');stageTitleEl.textContent=t('mc.fixFormula');decorateMathDom(stageTitleEl);
}
function update(){
  const s=sim.snapshot(), mode=ui.mode.value;
  const showHits=mode==='dartboard'||mode==='buffon'||(mode==='integral'&&ui.estimator.value==='hitmiss');
  const hitsCell=ui.hits.closest('div');
  if(hitsCell)hitsCell.hidden=!showHits;
  if(ui.hitsLabel)ui.hitsLabel.textContent=t(mode==='buffon'?'mc.crossingsOnly':'mc.hitsOnly');
  const samplesCell=ui.n.closest('div');
  if(samplesCell)samplesCell.classList.toggle('mc-span-2',!showHits);
  if(ui.methodNote)ui.methodNote.hidden=mode!=='buffon';
  setDomNum(ui.estimate,s.n?fmt(s.estimate):'—');
  setDomNum(ui.truth,fmt(s.truth));
  setDomNum(ui.error,s.n?fmt(Math.abs(s.estimate-s.truth)):'—');
  if(s.n){
    const lo=fmt(s.band[0]),hi=fmt(s.band[1]);
    ui.band.innerHTML=isDyscalculia()?'<span class="num-pill">'+numIso(esc(lo))+'</span> – <span class="num-pill">'+numIso(esc(hi))+'</span>':'<span class="num-pill">'+esc(lo)+'</span> – <span class="num-pill">'+esc(hi)+'</span>';
  }else ui.band.textContent='—';
  setDomNum(ui.n,fmt(s.n));
  setDomNum(ui.hits,fmt(Math.round(s.hits)));
  const mcReset=$('#mcResetBtn');if(mcReset)mcReset.classList.toggle('is-modified',s.n>0);
  const mcStream=$('#mcStreamBtn');if(mcStream)mcStream.classList.toggle('is-streaming',streaming);
  ui.walkValue.value=isDyscalculia()?fmtNum(+ui.steps.value||0,0):ui.steps.value;
  if(ui.rmsCallout)ui.rmsCallout.hidden=mode!=='walk';
  let integralLabel=t('mc.customFx');try{integralLabel=activeIntegrand().label}catch{}
  const stepsText=isDyscalculia()?fmtNum(+ui.steps.value||0,0):ui.steps.value;
  const stageTitleEl=$('#mcStageTitle');
  stageTitleEl.textContent=({
    dartboard:t('mc.stageDart'),integral:t('mc.stageIntegral',{name:integralLabel}),buffon:t('mc.stageBuffon'),walk:t('mc.stageWalk',{steps:stepsText})
  })[mode];
  decorateMathDom(stageTitleEl);
  const readouts=$('.mc-readouts');
  if(readouts){ if(isDyscalculia()) decorateMathDom(readouts); else if(readouts.querySelector('.math-num, .math-op')) decorateMathDom(readouts); }
}
function drawStage(){
  const f=fit(ui.canvas); if(!f) return;
  const {
    c,w,h
  }
  =f, col=colors(), s=sim.snapshot(), mode=ui.mode.value;
  const shapeMode=col.cbMode!=='default';
  c.clearRect(0,0,w,h);
  c.fillStyle=col.surface;
  c.fillRect(0,0,w,h);
  c.strokeStyle=col.border;
  c.lineWidth=1;
  const points=visiblePoints==null?s.points:s.points.slice(0,visiblePoints), now=performance.now();
  if(mode==='dartboard'){
    const size=Math.min(w-28,h-28),x=(w-size)/2,y=(h-size)/2,r=size/2;
    c.strokeRect(x,y,size,size);
    c.beginPath();
    c.arc(w/2,h/2,r,0,Math.PI*2);
    c.strokeStyle=col.curve;
    c.lineWidth=2;
    c.stroke();
    for(const p of points){
      const age=p.bornAt==null?999:now-p.bornAt, t=clamp(age/300,0,1), ex=w/2+p.x*r,ey=h/2-p.y*r, sx=ex-20,sy=ey-22*(1-t), px=sx+(ex-sx)*(1-(1-t)*(1-t)),py=sy+(ey-sy)*(1-(1-t)*(1-t)), pc=p.hit?col.hit:col.miss;
      c.globalAlpha=.72;
      if(shapeMode&&!p.hit){
        const q=2.6;
        c.strokeStyle=col.miss;
        c.lineWidth=1.5;
        c.beginPath();
        c.moveTo(px-q,py-q);
        c.lineTo(px+q,py+q);
        c.moveTo(px+q,py-q);
        c.lineTo(px-q,py+q);
        c.stroke();
      }
      else {
        c.fillStyle=pc;
        c.beginPath();
        c.arc(px,py,shapeMode?2.5:2.2,0,Math.PI*2);
        c.fill();
      }
      c.lineWidth=shapeMode?1:2;
      if(age<300){
        c.globalAlpha=.2*(1-t);
        c.beginPath();
        c.moveTo(sx,sy);
        c.lineTo(px,py);
        c.strokeStyle=pc;
        c.stroke()
      }
      if(age>=300&&age<620){
        const q=(age-300)/320;
        c.globalAlpha=(1-q)*.65;
        c.beginPath();
        c.arc(ex,ey,2+q*10,0,Math.PI*2);
        c.strokeStyle=pc;
        c.stroke()
      }
    }
    c.globalAlpha=1;
  }
  else if(mode==='integral'){
    const left=44,right=w-18,top=20,bottom=h-36,integral=activeIntegrand(),fn=integral.fn,max=Math.max(s.maxY||integral.maxY,...points.map(p=>p.y||0));
    c.strokeRect(left,top,right-left,bottom-top);
    c.beginPath();
    for(let i=0;i<=150;i++){
      const x=i/150,y=fn(x);
      i?c.lineTo(left+x*(right-left),bottom-y/max*(bottom-top)):c.moveTo(left+x*(right-left),bottom-y/max*(bottom-top))
    }
    c.strokeStyle=col.curve;
    c.lineWidth=2;
    c.stroke();
    for(const p of points){
      const px=left+p.x*(right-left),py=bottom-p.y/max*(bottom-top);
      c.globalAlpha=.55;
      if(shapeMode&&!p.hit){
        const q=2.4;
        c.strokeStyle=col.miss;
        c.lineWidth=1.4;
        c.beginPath();
        c.moveTo(px-q,py-q);
        c.lineTo(px+q,py+q);
        c.moveTo(px+q,py-q);
        c.lineTo(px-q,py+q);
        c.stroke();
      }
      else {
        c.fillStyle=p.hit?col.hit:col.miss;
        c.beginPath();
        c.arc(px,py,shapeMode?2.4:2,0,Math.PI*2);
        c.fill();
      }
    }
    c.globalAlpha=1;
    c.lineWidth=shapeMode?1:2;
  }
  else if(mode==='buffon'){
    const left=25,right=w-25,top=30,bottom=h-25;
    c.strokeStyle=col.muted;
    for(let x=left;x<right;x+=(right-left)/5){
      c.beginPath();
      c.moveTo(x,top);
      c.lineTo(x,bottom);
      c.stroke()
    }
    for(const p of points){
      const x=left+p.y*2*(right-left),len=Math.min(24,(right-left)/12), pc=p.hit?col.hit:col.miss;
      c.strokeStyle=pc;
      c.globalAlpha=.75;
      c.setLineDash(shapeMode&&!p.hit?[4,3]:[]);
      c.beginPath();
      c.moveTo(x-len/2*Math.cos(p.theta),h/2-len/2*Math.sin(p.theta));
      c.lineTo(x+len/2*Math.cos(p.theta),h/2+len/2*Math.sin(p.theta));
      c.stroke();
      if(shapeMode&&p.hit){
        c.setLineDash([]);
        c.fillStyle=col.hit;
        c.beginPath();
        c.arc(x,h/2,2.2,0,Math.PI*2);
        c.fill();
      }
    }
    c.setLineDash([]);
    c.globalAlpha=1;
  }
  else {
    const max=Math.max(4,ui.steps.value/2);
    const halfSpan=Math.min(w,h)*0.42;
    const scale=halfSpan/max;
    c.beginPath();
    c.moveTo(w/2-halfSpan,h/2);
    c.lineTo(w/2+halfSpan,h/2);
    c.moveTo(w/2,h/2-halfSpan);
    c.lineTo(w/2,h/2+halfSpan);
    c.strokeStyle=col.border;
    c.stroke();
    for(const p of points){
      const px=w/2+p.x*scale,py=h/2-p.y*scale;
      c.fillStyle=col.hit;
      c.globalAlpha=.35;
      c.beginPath();
      c.arc(clamp(px,1,w-1),clamp(py,1,h-1),2,0,Math.PI*2);
      c.fill()
    }
    c.globalAlpha=1;
    const last=points[points.length-1];
    if(last){
      const lx=clamp(w/2+last.x*scale,1,w-1), ly=clamp(h/2-last.y*scale,1,h-1);
      c.fillStyle=col.hit;
      c.beginPath();
      if(shapeMode)c.rect(lx-3.5,ly-3.5,7,7);else c.arc(lx,ly,3.5,0,Math.PI*2);
      c.fill();
      c.strokeStyle=col.surface;
      c.lineWidth=1.5;
      c.stroke();
      c.lineWidth=1;
    }
    c.fillStyle=col.curve;
    c.beginPath();
    c.arc(w/2,h/2,4,0,Math.PI*2);
    c.fill();
    c.strokeStyle=col.surface;
    c.lineWidth=1.5;
    c.stroke();
    c.lineWidth=1;
  }
}
function drawChart(){
  const f=fit(ui.chart); if(!f) return;
  const {
    c,w,h
  }
  =f,col=colors(),s=sim.snapshot(),compact=w<380,pad={
    l:compact?48:60,r:28,t:18,b:34
  },cw=w-pad.l-pad.r,ch=h-pad.t-pad.b;
  c.clearRect(0,0,w,h);
  c.fillStyle=col.surface;
  c.fillRect(0,0,w,h);
  const hist=s.history;
  const empty=!hist.length;
  const nums=hist.map(p=>p.n),xmin=scale==='log'?0:Math.min(...nums),xmax=scale==='log'?Math.log10(Math.max(2,s.n)):Math.max(2,s.n);
  const x=v=>pad.l+(scale==='log'?Math.log10(Math.max(1,v)):v)/(xmax||1)*cw;
  const target=s.truth, spread=Math.max(Math.abs(target)*.18, .08), lim=spread*3;
  let lo=target-spread, hi=target+spread;
  for(const p of hist){const e=clamp(p.estimate,target-lim,target+lim);if(e<lo)lo=e;if(e>hi)hi=e}
  const yPad=(hi-lo)*.08, ymin=lo-yPad, ymax=hi+yPad, y=v=>pad.t+(ymax-v)/(ymax-ymin)*ch;
  c.strokeStyle=col.border;
  c.fillStyle=col.muted;
  c.font=(compact?'10px ':'11px ')+MONO;
  for(let i=0;i<=4;i++){
    const yy=pad.t+ch*i/4;
    c.beginPath();
    c.moveTo(pad.l,yy);
    c.lineTo(w-pad.r,yy);
    c.stroke();
    c.textAlign='left';
    c.fillText(fmt(ymax-(ymax-ymin)*i/4),3,yy+4)
  }
  c.setLineDash([5,5]);
  c.strokeStyle=col.curve;
  c.beginPath();
  c.moveTo(pad.l,y(target));
  c.lineTo(w-pad.r,y(target));
  c.stroke();
  c.setLineDash([]);
  const tLabel=ui.mode.value==='integral'?'∫':ui.mode.value==='walk'?'0':(ui.mode.value==='dartboard'||ui.mode.value==='buffon')?'π':'';
  if(tLabel){
    const pw=22,ph=22,px0=w-pad.r+4,py0=y(target)-ph/2;
    c.save();
    c.beginPath();
    if(c.roundRect)c.roundRect(px0,py0,pw,ph,8);else c.rect(px0,py0,pw,ph);
    c.fillStyle=col.surface;
    c.fill();
    c.strokeStyle=col.curve;
    c.lineWidth=1;
    c.stroke();
    c.font='bold 14px '+MONO;
    c.fillStyle=col.curve;
    c.textAlign='center';
    c.textBaseline='middle';
    c.fillText(tLabel,px0+pw/2,y(target)+1);
    c.restore()
  }
  const band=hist.map(p=>{
    const i=clamp(Math.round(p.n),1,s.n);let half;
    if(ui.mode.value==='dartboard') half=1.96*Math.sqrt(Math.PI*(4-Math.PI))/Math.sqrt(i);
    else if(ui.mode.value==='buffon'){const est=p.estimate;if(!(est>0)) half=0;else{const ph=2/est;half=1.96*est*Math.sqrt(Math.max(0,1-ph)/(ph*i))}}
    else if(ui.mode.value==='integral'&&ui.estimator.value==='hitmiss') half=1.96*s.maxY*Math.sqrt(Math.max(s.variance,1e-8))/Math.sqrt(i);
    else half=1.96*Math.sqrt(Math.max(s.variance,1e-8))/Math.sqrt(i);
    return {
      x:x(p.n),lo:y(p.estimate-half),hi:y(p.estimate+half)
    }
  });
  c.save();
  c.beginPath();
  c.rect(pad.l,pad.t,cw,ch);
  c.clip();
  c.beginPath();
  band.forEach((p,i)=>i?c.lineTo(p.x,p.hi):c.moveTo(p.x,p.hi));
  for(let i=band.length-1;i>=0;i--)c.lineTo(band[i].x,band[i].lo);
  c.closePath();
  c.fillStyle=rgba(col.bandFill, 0.22);
  c.fill();
  c.beginPath();
  hist.forEach((p,i)=>i?c.lineTo(x(p.n),y(p.estimate)):c.moveTo(x(p.n),y(p.estimate)));
  c.setLineDash(col.cbMode!=='default'?(col.dashes[0]&&col.dashes[0].length?col.dashes[0]:[6,3]):[]);
  c.strokeStyle=col.hit;
  c.lineWidth=2;
  c.stroke();
  c.setLineDash([]);
  c.restore();
  c.fillStyle=col.muted;
  c.textAlign='center';
  if(empty){
    c.textBaseline='middle';
    c.fillText(t('mc.empty'),pad.l+cw/2,Math.max(pad.t+28,y(target)-26));
    c.textBaseline='alphabetic'
  }
  c.fillText(t(scale==='log'?'mc.axisLog':'mc.axisSamples'),w/2,h-5);
  c.textAlign='left';
  if(hover&&!empty){
    const p=hist.reduce((a,b)=>Math.abs(x(a.n)-hover)<Math.abs(x(b.n)-hover)?a:b);
    ui.tip.hidden=false;
    if(isDyscalculia()) ui.tip.innerHTML=t('mc.tooltip',{n:numIso(esc(fmt(p.n))),estimate:numIso(esc(fmt(p.estimate)))});
    else ui.tip.textContent=t('mc.tooltip',{n:fmt(p.n),estimate:fmt(p.estimate)});
    decorateMathDom(ui.tip);
    const tipW=ui.tip.offsetWidth||170;
    ui.tip.style.left=`${clamp(x(p.n)+12,8,Math.max(8,w-tipW-8))}px`;
    ui.tip.style.top='8px';
  }
  else ui.tip.hidden=true;
}
function draw(){
  if(formulaInvalid){drawInvalidFormula();return}
  if(ui.mode.value==='integral'){
    try{const fn=activeIntegrand().fn;for(let i=0;i<=150;i++)fn(i/150)}catch(e){setFormulaError(e.message,true);return}
  }
  drawStage();
  drawChart();
  update();
}
function setLocked(locked){
  ['#mcMode','#mcIntegrand','#mcEstimator','#mcWalkSteps','#mcSeedInput','#mcCustomN','#mcRunBtn','#mcResetBtn','#mcDiceBtn',...Array.from(document.querySelectorAll('[data-add]')).map(b=>`#${b.id}`).filter(x=>x!=='#')].forEach(sel=>{
    const el=$(sel);if(el)el.disabled=locked
  });
  document.querySelectorAll('[data-add]').forEach(b=>b.disabled=locked);
  $('#mcStreamBtn').disabled=!!animation||!!bulk;
  $('#mcSkipBtn').disabled=!animation;
  const invalid=formulaInvalid;
  if(invalid){$('#mcRunBtn').disabled=true;$('#mcStreamBtn').disabled=true;$('#mcSavePresetBtn').disabled=true;$('#mcConfirmPresetBtn').disabled=true;document.querySelectorAll('[data-add]').forEach(b=>b.disabled=true)}
}
function stopStream(){
  streaming=false;
  cancelAnimationFrame(streamRaf);
  streamRaf=0;
  const b=$('#mcStreamBtn');
  b.querySelector('.mc-btn-label').textContent=t('mc.stream');
  b.setAttribute('aria-pressed','false');
  b.classList.remove('is-streaming');
  if(!animation)setLocked(false);
}
/* Heavy runs (samples x steps-per-walk above this many units of work) run in time slices so the page stays responsive. */
const SYNC_WORK_LIMIT=250000;
function runBulk(total){
  const token={};
  bulk=token;
  setLocked(true);
  const steps=ui.mode.value==='walk'?clamp(Math.floor(+ui.steps.value||20),1,200):1;
  const chunk=ui.mode.value==='walk'?Math.max(1,Math.floor(40000/steps)):40000;
  let remaining=total,lastPaint=0;
  const slice=()=>{
    if(bulk!==token)return;
    const start=performance.now();
    try{
      while(remaining>0){
        const take=Math.min(remaining,chunk);
        sim.add(take);
        remaining-=take;
        if(performance.now()-start>=12)break;
      }
    }catch(e){bulk=null;setLocked(false);setFormulaError(e.message,true);return}
    visiblePoints=null;
    const now=performance.now();
    if(remaining<=0||now-lastPaint>100){lastPaint=now;draw()}
    if(remaining>0)setTimeout(slice,0);
    else{bulk=null;setLocked(false);draw();AudioFX.completeTone(true)}
  };
  slice();
}
function finishAnimation(){
  if(!animation)return;
  cancelAnimationFrame(animation.raf);
  const a=animation;
  animation=null;
  sim.add(a.remaining);
  for(const p of sim.snapshot().points){
    delete p.bornAt;
    delete p.flyFrom;
  }
  visiblePoints=null;
  setLocked(false);
  draw();
  AudioFX.completeTone(true);
}
function run(n){
  if(animation||bulk)return;
  stopStream();
  const total=clamp(Math.floor(+n||1),1,1000000);
  const steps=ui.mode.value==='walk'?clamp(Math.floor(+ui.steps.value||20),1,200):1;
  if(total*steps>SYNC_WORK_LIMIT){runBulk(total);return}
  let shadow;
  try{
    shadow=createSimulation(ui.mode.value,options());
    shadow.rng.a=sim.rng.a;
    shadow.add(total);
  }catch(e){setFormulaError(e.message,true);return}
  const target=shadow.snapshot().points.length;
  if(skipAll||reduced){
    try{sim.add(total)}catch(e){setFormulaError(e.message,true);return}
    visiblePoints=null;
    draw();
    AudioFX.completeTone(true);
    return
  }
  animation={
    remaining:total,total,done:0,start:0,raf:0,target,settleAt:0
  };
  visiblePoints=sim.snapshot().points.length;
  setLocked(true);
  const duration=clamp(700+Math.sqrt(total)*28,700,1600);
  const frame=t=>{
    if(!animation)return;
    const a=animation;
    if(!a.start)a.start=t;
    const p=clamp((t-a.start)/duration,0,1), eased=1-(1-p)*(1-p)*(1-p), desired=Math.floor(total*eased), delta=desired-a.done;
    if(delta>0){
      const before=sim.snapshot().points.length;
      sim.add(delta);
      stampNewPoints(before,t);
      a.done=desired;
      a.remaining-=delta;
      visiblePoints=Math.min(target,Math.floor(target*eased));
      draw();
      if(!reduced&&t-(a.tick||0)>75){
        AudioFX.stepTick('spin',.12,55);
        a.tick=t
      }
    }
    if(p>=1){
      visiblePoints=null;
      if(!a.settleAt)a.settleAt=t+620;
      draw();
      if(t>=a.settleAt){
        animation=null;
        setLocked(false);
        AudioFX.completeTone(true);
        return
      }
    }
    a.raf=requestAnimationFrame(frame)
  };
  animation.raf=requestAnimationFrame(frame)
}
function streamFrame(){
  if(!streaming)return;
  const before=sim.snapshot().points.length;
  try{sim.add(1)}catch(e){stopStream();setFormulaError(e.message,true);return}
  stampNewPoints(before);
  draw();
  if(sim.snapshot().n%8===0&&!reduced)AudioFX.stepTick('spin',.25,80);
  streamRaf=requestAnimationFrame(streamFrame);
}
function download(name,data,type){
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([data],{
    type
  }));
  a.download=name;
  a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),1000)
}
function png(canvas,name){
  const a=document.createElement('a');
  a.download=name;
  a.href=canvas.toDataURL('image/png');
  a.click()
}
$('#mcMode').addEventListener('change',()=>{
  $('#mcIntegrandRow').hidden=ui.mode.value!=='integral';$('#mcMethodRow').hidden=ui.mode.value!=='integral';$('#mcWalkRow').hidden=ui.mode.value!=='walk';if(syncCustomUI()){reset();if(ui.mode.value==='integral'&&ui.integrand.value==='custom'&&!ui.formulaRow.hidden)requestAnimationFrame(()=>{try{ui.formula.focus()}catch(e){}})}
});
ui.integrand.addEventListener('change',()=>{editingSavedPreset=false;const preset=selectedPreset();if(preset){ui.formula.value=preset.expr;ui.presetName.value=preset.name;ui.presetDesc.value=preset.description||''}else if(ui.integrand.value==='custom'){ui.formula.value=store.get(formulaKey)||'x^2 + 0.2';ui.presetName.value='';ui.presetDesc.value=''}else{ui.presetName.value='';ui.presetDesc.value=''}if(syncCustomUI())reset();if(!ui.customPanel.hidden)requestAnimationFrame(()=>{if(!ui.formulaRow.hidden){try{ui.formula.focus()}catch(e){}}else{try{ui.customPanel.scrollIntoView({block:'nearest'})}catch(e){}}});});
[ui.estimator,ui.seed].forEach(x=>x.addEventListener('change',reset));
ui.formula.addEventListener('input',()=>{if(ui.integrand.value==='custom')store.set(formulaKey,ui.formula.value);if(ui.integrand.value==='custom'||selectedPreset()){try{activeIntegrand();setFormulaError('');reset()}catch(e){setFormulaError(e.message,true)}}});
ui.symbolBtn.addEventListener('click',()=>{const open=ui.symbolPopover.hidden;ui.symbolPopover.hidden=!open;ui.symbolBtn.setAttribute('aria-expanded',String(open))});
ui.symbolPopover.addEventListener('click',e=>{const b=e.target.closest('[data-insert]');if(!b)return;const input=ui.formula,start=input.selectionStart,end=input.selectionEnd,token=b.dataset.insert,inside=token.endsWith('()'),insert=token;input.setRangeText(insert,start,end,'end');if(inside)input.setSelectionRange(start+insert.length-1,start+insert.length-1);input.dispatchEvent(new Event('input',{bubbles:true}));input.focus();ui.symbolPopover.hidden=true;ui.symbolBtn.setAttribute('aria-expanded','false')});
document.addEventListener('click',e=>{if(!ui.symbolPopover.hidden&&!ui.symbolPopover.contains(e.target)&&!ui.symbolBtn.contains(e.target)){e.preventDefault();e.stopImmediatePropagation();ui.symbolPopover.hidden=true;ui.symbolBtn.setAttribute('aria-expanded','false')}},true);
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!ui.symbolPopover.hidden){e.preventDefault();e.stopImmediatePropagation();ui.symbolPopover.hidden=true;ui.symbolBtn.setAttribute('aria-expanded','false');ui.symbolBtn.focus()}},true);
function savePresetFromForm(){
  try{
    activeIntegrand();
    const name=ui.presetName.value.trim();
    if(!name){setFormulaError(t('mc.err.presetName'));return}
    const normalized=name.toLowerCase(),selected=selectedPreset(),sameName=presetList.find(p=>p.name.trim().toLowerCase()===normalized);
    const id=selected?.id||sameName?.id||globalThis.crypto?.randomUUID?.()||`${Date.now()}-${Math.random().toString(36).slice(2)}`;
    const preset={id,name:name.slice(0,32),expr:ui.formula.value,description:ui.presetDesc.value.trim()};
    if(selected&&presetList.some(p=>p.id===selected.id)){
      const idx=presetList.findIndex(p=>p.id===selected.id);
      presetList=presetList.map(p=>p.id===selected.id?preset:p).filter((p,i)=>i===idx||(p.id!==id&&p.name.trim().toLowerCase()!==normalized));
    }else{
      presetList=presetList.filter(p=>p.id!==id&&p.name.trim().toLowerCase()!==normalized);
      presetList.push(preset);
    }
    store.set(presetsKey,JSON.stringify(presetList));renderPresets();ui.integrand.value=`saved:${id}`;editingSavedPreset=false;setFormulaError('');syncCustomUI();reset();
  }catch(e){setFormulaError(e.message,true)}
}
ui.savePreset.addEventListener('click',savePresetFromForm);
ui.confirmPreset.addEventListener('click',savePresetFromForm);
ui.editPreset.addEventListener('click',()=>{
  const preset=selectedPreset();if(!preset)return;
  ui.formula.value=preset.expr;ui.presetName.value=preset.name;ui.presetDesc.value=preset.description||'';
  editingSavedPreset=true;syncCustomUI();ui.formula.focus();
});
ui.cancelPreset.addEventListener('click',()=>{
  const preset=selectedPreset();
  editingSavedPreset=false;
  if(preset){ui.formula.value=preset.expr;ui.presetName.value=preset.name;ui.presetDesc.value=preset.description||''}
  setFormulaError('');syncCustomUI();reset();
});
ui.deletePreset.addEventListener('click',()=>{const selected=selectedPreset();if(!selected)return;presetList=presetList.filter(p=>p.id!==selected.id);store.set(presetsKey,JSON.stringify(presetList));renderPresets();editingSavedPreset=false;ui.integrand.value='custom';ui.presetName.value='';ui.presetDesc.value='';ui.formula.value=store.get(formulaKey)||'x^2 + 0.2';syncCustomUI();reset()});
ui.steps.addEventListener('input',()=>{
  ui.walkValue.value=ui.steps.value;reset()
});
$('#mcResetBtn').addEventListener('click',reset);
function normalizeCountInput(){
  const total=clamp(Math.floor(+ui.count.value||1),1,1000000);
  ui.count.value=String(total);
  ui.count.setAttribute('aria-invalid','false');
}
ui.count.addEventListener('change',normalizeCountInput);
ui.count.addEventListener('blur',normalizeCountInput);
$('#mcRunBtn').addEventListener('click',()=>run(ui.count.value));
document.querySelectorAll('[data-add]').forEach(b=>b.addEventListener('click',()=>run(+b.dataset.add)));
$('#mcStreamBtn').addEventListener('click',()=>{
  if(animation||bulk)return;if(streaming){
    stopStream();return
  }
  streaming=true;$('#mcStreamBtn').querySelector('.mc-btn-label').textContent=t('mc.pause');$('#mcStreamBtn').setAttribute('aria-pressed','true');$('#mcStreamBtn').classList.add('is-streaming');setLocked(true);streamFrame()
});
$('#mcDiceBtn').addEventListener('click',()=>{
  ui.seed.value=Math.random().toString(36).slice(2,12);reset()
});
ui.scale.addEventListener('click',()=>{
  scale=scale==='log'?'linear':'log';ui.scale.querySelector('.mc-btn-label').textContent=t(scale==='log'?'mc.logX':'mc.linearX');ui.scale.setAttribute('aria-pressed',String(scale==='linear'));drawChart()
});
$('#mcStagePngBtn').addEventListener('click',()=>png(ui.canvas,'monte-carlo-stage.png'));
$('#mcConvPngBtn').addEventListener('click',()=>png(ui.chart,'monte-carlo-convergence.png'));
$('#mcCsvBtn').addEventListener('click',()=>download('monte-carlo-history.csv','n,estimate\n'+sim.snapshot().history.map(p=>`${p.n},${p.estimate}`).join('\n'),'text/csv'));
$('#mcJsonBtn').addEventListener('click',()=>download('monte-carlo-run.json',JSON.stringify(sim.snapshot(),null,2),'application/json'));
$('#mcSkipBtn').addEventListener('click',finishAnimation);
$('#mcSkipAllBtn').addEventListener('click',e=>{
  skipAll=!skipAll;e.currentTarget.setAttribute('aria-pressed',String(skipAll));e.currentTarget.textContent=t(skipAll?'mc.skipAllOn':'mc.skipAllOff');if(skipAll&&animation)finishAnimation()
});
ui.chart.addEventListener('pointermove',e=>{
  const r=ui.chart.getBoundingClientRect();hover=e.clientX-r.left;drawChart()
});
ui.chart.addEventListener('pointerleave',()=>{
  hover=null;drawChart()
});
Settings.setHooks({
  onThemeChange:draw,toast:(m,o={
  })=>{
    const toastEl=document.createElement('div');toastEl.className=`toast ${o.type||'info'}`;
    const message=document.createElement('span');message.className='t-msg';message.textContent=m;
    const close=document.createElement('button');close.type='button';close.className='t-close';close.setAttribute('aria-label',t('common.dismissNotification'));close.textContent='×';
    let timer=0;const dismiss=()=>{clearTimeout(timer);toastEl.remove()};close.addEventListener('click',dismiss);toastEl._dismiss=dismiss;toastEl.append(message,close);const toastBox=$('#toasts');while(toastBox.children.length>=(window.innerWidth<=560?1:2))toastBox.firstChild.remove();toastBox.append(toastEl);timer=setTimeout(dismiss,o.duration||3000)
  }
});
let pendingResetTimer=0;
function flashShortcut(el){
  if(!el||el.disabled)return;
  el.classList.add('kbd-hit');
  setTimeout(()=>el.classList.remove('kbd-hit'),320)
}
document.addEventListener('keydown',e=>{
  if(e.repeat||e.metaKey||e.ctrlKey||e.altKey)return;
  const target=e.target;
  if(e.key==='Escape'&&Modals.openKey()){
    e.preventDefault();Modals.toggle(Modals.openKey(),false);return
  }
  if(target&&target.id==='mcCustomN'&&e.key==='Enter'){
    e.preventDefault();target.blur();$('#mcRunBtn').click();return
  }
  if(target&&(target.isContentEditable||(target.closest&&target.closest('input,textarea,select'))))return;
  if(e.key==='Escape'||e.key==='Backspace'){
    if(!Modals.openKey()){
      const live=Array.from(document.querySelectorAll('#toasts .toast:not(.leaving)'));
      const newest=live[live.length-1];
      if(newest&&newest._dismiss){e.preventDefault();newest._dismiss()}
    }
    return
  }
  if(Modals.openKey())return;
  const quick= e.key>='1'&&e.key<='5' ? $(`[data-add="${[1,10,100,1000,10000][+e.key-1]}"]`) : null;
  if(quick){e.preventDefault();flashShortcut(quick);quick.click();return}
  if(e.key==='6'){e.preventDefault();const adv=ui.count.closest&&ui.count.closest('details.advanced-panel');if(adv)adv.open=true;ui.count.focus();ui.count.select();flashShortcut(ui.count);return}
  const key=e.key.toLowerCase();
  const action={s:$('#mcRunBtn'),p:$('#mcStreamBtn'),k:$('#mcSkipBtn'),x:$('#mcScaleBtn')}[key];
  if(action){if(!action.disabled){e.preventDefault();flashShortcut(action);action.click()}return}
  if(key==='r'){
    e.preventDefault();
    if(sim.snapshot().n>0){
      if(pendingResetTimer){clearTimeout(pendingResetTimer);pendingResetTimer=0;flashShortcut($('#mcResetBtn'));$('#mcResetBtn').click()}
      else{pendingResetTimer=setTimeout(()=>{pendingResetTimer=0},2500);Settings.toast(t('mc.pressRAgain'),{type:'warn'})}
    }else{$('#mcResetBtn').click()}
    return
  }
  if(key==='i'){e.preventDefault();location.href='./montecarlo-guide.html';return}
  if(key==='t'){e.preventDefault();location.href='./questions.html';return}
  if(key==='y'){e.preventDefault();location.href='./index.html'}
});
const p=new URLSearchParams(location.search);
if(['dartboard','integral','buffon','walk'].includes(p.get('mode')))ui.mode.value=p.get('mode');
if(INTEGRANDS[p.get('integrand')])ui.integrand.value=p.get('integrand');
if(+p.get('steps')>=1){
  ui.steps.value=clamp(+p.get('steps'),1,200);
  ui.walkValue.value=ui.steps.value
}
if(p.get('scale')==='linear'){
  scale='linear';
   ui.scale.querySelector('.mc-btn-label').textContent=t('mc.linearX');
  ui.scale.setAttribute('aria-pressed','true')
}
if(p.get('run'))ui.count.value=clamp(+p.get('run'),1,1000000);
$('#mcIntegrandRow').hidden=ui.mode.value!=='integral';
$('#mcMethodRow').hidden=ui.mode.value!=='integral';
$('#mcWalkRow').hidden=ui.mode.value!=='walk';
syncCustomUI();
applyMcCopy();reset();
decorateMathDom(document);
const ro=new ResizeObserver(()=>{
  cancelAnimationFrame(raf);raf=requestAnimationFrame(draw)
});
ro.observe($('#mcStage'));
ro.observe($('.mc-chart'));
if(p.get('stream')==='1')$('#mcStreamBtn').click();
else if(p.get('run'))run(p.get('run'));

window.addEventListener('lln:langchange',()=>{applyTranslations(document);applyMcCopy();syncCustomUI();update();draw();decorateMathDom(document)});
window.addEventListener('lln:colorblindchange',draw);
window.addEventListener('lln:a11ychange',()=>{draw();decorateMathDom(document);});
