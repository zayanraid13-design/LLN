/* LLN audio.js - AudioFX (Web Audio SFX; owns the AudioContext). Page-agnostic: imports only util.js, so it also loads on the guide (index.html), where state.js cannot run. */
import { store } from './util.js';
/* ================= WEB AUDIO SFX ================= */
/* ================= MODULE: AudioFX (Web Audio SFX; owns the AudioContext) ================= */
export const AudioFX = (() => {
let audio = null;
let lastStepAt = 0;
let lastUiAt = 0;
let activeVoices = 0;
const MAX_VOICES = 12;
const SFX_VOL_KEY = 'lln-sfx-vol';
const AMB_KEYS = ['brown', 'wind', 'fire', 'rain', 'waves'];
const SFX_BASE = 0.16 / 0.7; /* sfxGain = SFX_BASE * volume, so the default 70% matches the original 0.16 master level */
const clamp01 = v => Math.min(1, Math.max(0, +v || 0));
function getSfxVolume(){
  let x = NaN;
  try { x = parseFloat(store.get(SFX_VOL_KEY)); } catch(e){}
  return Number.isFinite(x) ? clamp01(x) : 0.7;
}
let sfxVolume = getSfxVolume();
const SFX_ON_KEY = 'lln-sfx-on'; /* '1' / '0', default off */
let sfxEnabled = store.get(SFX_ON_KEY) === '1';
let boundState = null; /* optional object whose .sound mirrors sfxEnabled (the playground passes its state) */
const mirrorState = () => { if (boundState) boundState.sound = sfxEnabled; };
const isSfxEnabled = () => sfxEnabled;
function bindState(obj){ boundState = obj && typeof obj === 'object' ? obj : null; mirrorState(); }
/* Re-read the volume another tab saved, without writing it back */
function reloadSfxVolume(){ sfxVolume = getSfxVolume(); applySfxGain(); }
const amb = {}; /* key -> { out, nodes, srcs } for every running ambience channel */
const ambienceActive = () => Object.keys(amb).length > 0;
function sfxTarget(){ return sfxEnabled ? SFX_BASE * sfxVolume : 0; }
function applySfxGain(){
  if (!audio) return;
  try { audio.sfxGain.gain.setTargetAtTime(sfxTarget(), audio.ctx.currentTime, 0.02); } catch(e){}
}
function setSfxVolume(vol01){
  sfxVolume = clamp01(vol01);
  try { store.set(SFX_VOL_KEY, String(sfxVolume)); } catch(e){}
  applySfxGain();
}
/* Only suspend the shared context when SFX is off AND no ambience channel is running */
function maybeSuspend(){
  if (!audio || sfxEnabled || ambienceActive()) return;
  try { audio.ctx.suspend().catch(() => {}); } catch(e){}
}
/* SFX off: mute the SFX bus; the context itself keeps running while ambience plays */
function suspend(){
  if (!audio) return;
  applySfxGain();
  maybeSuspend();
}
function resume(){
  if (!audio) return;
  try { if (audio.ctx.state === 'suspended') audio.ctx.resume().catch(() => {}); } catch(e){}
  applySfxGain();
}
function ensureAudio(){
  if (audio) return audio;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  try {
    const ctx = new AC();
    const sfxGain = ctx.createGain();
    sfxGain.gain.value = sfxTarget();
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = 3200;
    sfxGain.connect(lp); lp.connect(ctx.destination); /* SFX bus */
    const ambMaster = ctx.createGain();
    ambMaster.gain.value = 0.5;
    ambMaster.connect(ctx.destination); /* Ambience bus: independent of state.sound */
    audio = { ctx, sfxGain, ambMaster };
    return audio;
  } catch(e){ return null; }
}
function readyCtx(){
  if (!sfxEnabled || !audio) return null;
  try {
    const ctx = audio.ctx;
    if (ctx.state === 'suspended'){ ctx.resume().catch(() => {}); armGestureResume(); } /* autoplay policy: retry on the first user gesture */
    if (ctx.state === 'closed' || activeVoices >= MAX_VOICES) return null;
    return ctx;
  } catch(e){ return null; }
}
function tone(ctx, freq, endFreq, type, startOffset, dur, peakGain){
  if (activeVoices >= MAX_VOICES) return;
  try {
    const t = ctx.currentTime + startOffset;
    const o = ctx.createOscillator(), gn = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(Math.max(40, freq), t);
    if (endFreq && endFreq !== freq){
      o.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), t + dur);
    }
    gn.gain.setValueAtTime(0.0001, t);
    gn.gain.exponentialRampToValueAtTime(Math.max(0.0002, peakGain), t + Math.min(0.012, dur * 0.25));
    gn.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(gn); gn.connect(audio.sfxGain);
    activeVoices++;
    o.start(t); o.stop(t + dur + 0.02);
    o.onended = () => {
      activeVoices = Math.max(0, activeVoices - 1);
      try { o.disconnect(); gn.disconnect(); } catch(e){}
    };
  } catch(e){}
}
function chime(idx, vol){
  const ctx = readyCtx();
  if (!ctx) return;
  const scale = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.51];
  const f = scale[((idx % scale.length) + scale.length) % scale.length];
  const parts = [[f, 'triangle', 0.5], [f * 1.5, 'sine', 0.2], [f * 2, 'sine', 0.09]];
  for (const [freq, type, g] of parts){
    tone(ctx, freq, freq, type, 0.01, 0.55, g * vol);
  }
}
function uiTick(){
  const now = performance.now();
  if (now - lastUiAt < 40) return;
  const ctx = readyCtx();
  if (!ctx) return;
  lastUiAt = now;
  tone(ctx, 920, 620, 'sine', 0.002, 0.028, 0.14);
}
function presetLoad(){
  const ctx = readyCtx();
  if (!ctx) return;
  tone(ctx, 523.25, 523.25, 'sine', 0.005, 0.08, 0.16);
  tone(ctx, 783.99, 783.99, 'triangle', 0.055, 0.12, 0.18);
}
function stepTick(kind, energy = 0.5, cooldownMs = 52){
  const now = performance.now();
  if (now - lastStepAt < cooldownMs) return;
  const ctx = readyCtx();
  if (!ctx) return;
  lastStepAt = now;
  const e = Math.max(0, Math.min(1, energy));
  if (kind === 'coin'){
    tone(ctx, 1700 + e * 350, 1300, 'sine', 0.002, 0.025, 0.09);
  } else if (kind === 'dice'){
    tone(ctx, 340 + e * 140, 210, 'triangle', 0.002, 0.032, 0.16);
  } else if (kind === 'traffic'){
    tone(ctx, 740 + e * 120, 680, 'triangle', 0.002, 0.026, 0.11);
  } else {
    tone(ctx, 1050 + e * 420, 760, 'triangle', 0.002, 0.022, 0.12);
  }
}
function completeTone(ok = true){
  const ctx = readyCtx();
  if (!ctx) return;
  if (ok){
    tone(ctx, 587.33, 587.33, 'sine', 0.01, 0.16, 0.22);
    tone(ctx, 880, 880, 'triangle', 0.10, 0.28, 0.24);
  } else {
    tone(ctx, 440, 440, 'triangle', 0.01, 0.14, 0.18);
    tone(ctx, 392, 392, 'sine', 0.14, 0.22, 0.16);
  }
}
function updateSoundBtn(){
  const sb = document.getElementById('settingsSfxBtn'), row = document.getElementById('sfxSliderRow');
  if (sb){
    sb.classList.toggle('active', sfxEnabled);
    sb.setAttribute('aria-pressed', String(sfxEnabled));
    sb.textContent = sfxEnabled ? 'On' : 'Off';
  }
  if (row) row.hidden = !sfxEnabled;
}
/* After a page navigation the context starts 'suspended' until a user gesture: resume it on the first pointerdown/keydown while SFX or ambience is wanted */
let gestureArmed = false;
function armGestureResume(){
  if (gestureArmed || !audio || typeof document === 'undefined') return;
  gestureArmed = true;
  const go = () => {
    document.removeEventListener('pointerdown', go, true);
    document.removeEventListener('keydown', go, true);
    gestureArmed = false;
    if (audio && (sfxEnabled || ambienceActive())){
      try { audio.ctx.resume().catch(() => {}); } catch(e){}
      applySfxGain();
    }
  };
  document.addEventListener('pointerdown', go, true);
  document.addEventListener('keydown', go, true);
}
/* Persisted SFX switch. Returns false only when SFX cannot start (no Web Audio). */
function setSfxEnabled(on, persist = true){
  on = !!on;
  if (on && !ensureAudio()) return false;
  sfxEnabled = on;
  if (persist && store.get(SFX_ON_KEY) !== (on ? '1' : '0')) store.set(SFX_ON_KEY, on ? '1' : '0');
  mirrorState();
  if (on){
    resume();
    if (audio && audio.ctx.state === 'suspended') armGestureResume();
  } else {
    suspend();
  }
  updateSoundBtn();
  return true;
}
let lastPreviewAt = 0;
/* Crisp chime at the live SFX volume while dragging the slider (throttled; silent when SFX is off) */
function previewDing(){
  const now = performance.now();
  if (now - lastPreviewAt < 120) return;
  const ctx = readyCtx();
  if (!ctx) return;
  lastPreviewAt = now;
  tone(ctx, 1318.51, 1318.51, 'sine', 0.002, 0.32, 0.5);
  tone(ctx, 659.25, 659.25, 'triangle', 0.002, 0.28, 0.2);
  tone(ctx, 1975.53, 1975.53, 'sine', 0.002, 0.2, 0.16);
}
/* Short decaying band-passed noise burst routed through the SFX bus (crackle / pop body) */
function noiseBurst(ctx, startOffset, dur, peakGain, freq, q){
  try {
    const sr = ctx.sampleRate, len = Math.max(1, Math.floor(dur * sr));
    const buf = ctx.createBuffer(1, len, sr), d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-6 * i / len);
    const t = ctx.currentTime + startOffset;
    const src = ctx.createBufferSource(), bp = ctx.createBiquadFilter(), gn = ctx.createGain();
    src.buffer = buf;
    bp.type = 'bandpass'; bp.frequency.value = freq; bp.Q.value = q || 0.8;
    gn.gain.setValueAtTime(Math.max(0.0002, peakGain), t);
    gn.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(bp); bp.connect(gn); gn.connect(audio.sfxGain);
    src.start(t);
    src.onended = () => { try { src.disconnect(); bp.disconnect(); gn.disconnect(); } catch(e){} };
  } catch(e){}
}
/* Bias question correct: crisp pop, then an ascending sparkle arpeggio */
function confettiSfx(){
  const ctx = readyCtx();
  if (!ctx) return;
  tone(ctx, 300, 900, 'triangle', 0, 0.09, 0.3); /* pop sweep */
  [2400, 2900, 2100].forEach((f, i) => tone(ctx, f, f * 0.9, 'sine', 0.005 + i * 0.012, 0.05, 0.1)); /* brief high burst */
  [523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98].forEach((f, i) => tone(ctx, f, f, 'triangle', 0.14 + i * 0.075, 0.28, 0.2)); /* sparkle arpeggio */
}
/* Preset question correct: rising whistle (0.58 s), low-mid burst + crackle, then shimmering descending chimes */
function fireworkSfx(){
  const ctx = readyCtx();
  if (!ctx) return;
  const b = 0.58;
  tone(ctx, 380, 1900, 'sawtooth', 0, 0.55, 0.12); /* whistle */
  tone(ctx, 140, 50, 'sine', b, 0.22, 0.4); /* low thump */
  tone(ctx, 420, 160, 'triangle', b, 0.16, 0.2);
  noiseBurst(ctx, b, 0.35, 0.5, 1400, 0.7); /* burst */
  noiseBurst(ctx, b + 0.12, 0.25, 0.25, 2200, 1.2); /* crackle tail */
  [2093, 1760, 1568, 1319].forEach((f, i) => {
    const at = b + 0.08 + i * 0.09;
    tone(ctx, f, f * 0.98, 'sine', at, 0.45, 0.13);
    tone(ctx, f * 1.5, f * 1.5, 'sine', at, 0.3, 0.05); /* shimmer partial */
  });
}
/* Short, quiet feedback sounds for the questions page; both use the shared SFX bus. */
function correctTick(){
  const ctx = readyCtx();
  if (!ctx) return;
  tone(ctx, 880, 880, 'sine', 0.002, 0.12, 0.14);
  tone(ctx, 1318.51, 1318.51, 'triangle', 0.075, 0.16, 0.12);
}
function wrongBonk(){
  const ctx = readyCtx();
  if (!ctx) return;
  tone(ctx, 210, 115, 'triangle', 0.002, 0.11, 0.16);
}
/* ================= AMBIENCE (procedural, no files) ================= */
const bufCache = {};
const getBuf = (key, make) => bufCache[key] || (bufCache[key] = make());
const whiteFill = n => { const a = new Float32Array(n); for (let i = 0; i < n; i++) a[i] = Math.random() * 2 - 1; return a; };
const brownFill = n => { const a = new Float32Array(n); let l = 0; for (let i = 0; i < n; i++){ l = (l + 0.02 * (Math.random() * 2 - 1)) / 1.02; a[i] = l * 3.5; } return a; };
const softFill = n => { const a = new Float32Array(n); let l = 0; for (let i = 0; i < n; i++){ l += 0.12 * ((Math.random() * 2 - 1) - l); a[i] = l; } return a; };
/* Loop buffer whose tail is crossfaded into its head (seamless), peak-normalised */
function loopBuffer(ctx, secs, fill){
  const sr = ctx.sampleRate, len = Math.floor(secs * sr), fade = Math.floor(0.5 * sr);
  const raw = fill(len + fade), buf = ctx.createBuffer(1, len, sr), out = buf.getChannelData(0);
  let peak = 0;
  for (let i = 0; i < len; i++){
    out[i] = i < fade ? raw[i] * (i / fade) + raw[len + i] * (1 - i / fade) : raw[i];
    peak = Math.max(peak, Math.abs(out[i]));
  }
  if (peak > 0) for (let i = 0; i < len; i++) out[i] *= 0.9 / peak;
  return buf;
}
/* Sparse decaying noise bursts (crackle pops / droplets); every burst sits fully inside the buffer, so it loops cleanly */
function popBuffer(ctx, secs, perSec, minMs, maxMs, minAmp, maxAmp){
  const sr = ctx.sampleRate, len = Math.floor(secs * sr), buf = ctx.createBuffer(1, len, sr), out = buf.getChannelData(0);
  const n = Math.floor(secs * perSec);
  for (let p = 0; p < n; p++){
    const plen = Math.floor((minMs + Math.random() * (maxMs - minMs)) / 1000 * sr);
    const start = Math.floor(Math.random() * (len - plen - 1));
    const amp = minAmp + (maxAmp - minAmp) * Math.random() * Math.random();
    for (let i = 0; i < plen; i++) out[start + i] += (Math.random() * 2 - 1) * amp * Math.exp(-5 * i / plen);
  }
  for (let i = 0; i < len; i++) out[i] = Math.max(-1, Math.min(1, out[i]));
  return buf;
}
function buildChannel(key, ctx, out){
  const nodes = [], srcs = [];
  const node = x => { nodes.push(x); return x; };
  const src = buf => { const s = ctx.createBufferSource(); s.buffer = buf; s.loop = true; srcs.push(s); return s; };
  const filt = (type, f, q) => { const b = node(ctx.createBiquadFilter()); b.type = type; b.frequency.value = f; if (q) b.Q.value = q; return b; };
  const gain = v => { const g = node(ctx.createGain()); g.gain.value = v; return g; };
  const lfo = hz => { const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = hz; srcs.push(o); return o; };
  const white = () => getBuf('white', () => loopBuffer(ctx, 8, whiteFill));
  if (key === 'brown'){
    src(getBuf('brown', () => loopBuffer(ctx, 8, brownFill))).connect(filt('lowpass', 380)).connect(gain(1)).connect(out);
  } else if (key === 'wind'){
    const bp = filt('bandpass', 320, 1.4), swell = gain(0.7), trim = gain(7);
    src(white()).connect(bp); bp.connect(swell); swell.connect(trim); trim.connect(out);
    const l1 = lfo(0.11), d1 = gain(140); l1.connect(d1); d1.connect(bp.frequency); /* slow filter drift */
    const l2 = lfo(0.07), d2 = gain(0.3); l2.connect(d2); d2.connect(swell.gain); /* gentle swell */
  } else if (key === 'fire'){
    src(white()).connect(filt('lowpass', 180)).connect(gain(4)).connect(out); /* hearth */
    src(getBuf('crackle', () => popBuffer(ctx, 9, 4, 6, 28, 0.35, 1))).connect(filt('bandpass', 1800, 0.9)).connect(filt('highpass', 700)).connect(gain(1.5)).connect(out);
  } else if (key === 'rain'){
    src(white()).connect(filt('highpass', 450)).connect(filt('lowpass', 3200)).connect(gain(1.8)).connect(out);
    src(getBuf('drops', () => popBuffer(ctx, 6, 90, 1, 4, 0.15, 0.6))).connect(filt('highpass', 2500)).connect(gain(0.8)).connect(out); /* droplet texture */
  } else if (key === 'waves'){
    const lp = filt('lowpass', 700), swell = gain(0.55), trim = gain(1.3);
    src(getBuf('soft', () => loopBuffer(ctx, 10, softFill))).connect(lp); lp.connect(swell); swell.connect(trim); trim.connect(out);
    const l = lfo(0.09), df = gain(450), dg = gain(0.45); /* one LFO drives both filter and gain: the swell stays in sync */
    l.connect(df); df.connect(lp.frequency); l.connect(dg); dg.connect(swell.gain);
  }
  const t = ctx.currentTime;
  srcs.forEach(s => { if (s.buffer) s.start(t, Math.random() * s.buffer.duration); else s.start(t); });
  return { out, nodes, srcs };
}
const ambAmp = v => v * v;
function stopChannel(key){
  const ch = amb[key];
  if (!ch || !audio) return;
  delete amb[key];
  const ctx = audio.ctx;
  const cleanup = () => {
    ch.srcs.concat(ch.nodes, ch.out).forEach(n => { try { n.disconnect(); } catch(e){} });
    maybeSuspend();
  };
  try { ch.out.gain.cancelScheduledValues(ctx.currentTime); ch.out.gain.setTargetAtTime(0, ctx.currentTime, 0.04); } catch(e){}
  if (ch.srcs.length === 0 || ctx.state !== 'running'){ /* onended will not fire: clean up now */
    ch.srcs.forEach(s => { try { s.stop(); } catch(e){} });
    cleanup();
    return;
  }
  const stopAt = ctx.currentTime + 0.25;
  let remaining = ch.srcs.length;
  ch.srcs.forEach(s => {
    s.onended = () => { if (--remaining === 0) cleanup(); };
    try { s.stop(stopAt); } catch(e){ s.onended = null; remaining--; }
  });
  if (remaining <= 0) cleanup();
}
/* Returns false only when the channel cannot start (no Web Audio) */
function setAmbience(key, enabled, vol01){
  if (AMB_KEYS.indexOf(key) < 0) return false;
  if (!enabled){ stopChannel(key); return true; }
  const a = ensureAudio();
  if (!a) return false;
  if (amb[key]){ setAmbienceVolume(key, vol01); return true; }
  try {
    const ctx = a.ctx;
    if (ctx.state === 'suspended'){ ctx.resume().catch(() => {}); armGestureResume(); }
    const out = ctx.createGain();
    out.gain.value = 0;
    out.connect(a.ambMaster);
    amb[key] = buildChannel(key, ctx, out);
    out.gain.setTargetAtTime(ambAmp(clamp01(vol01)), ctx.currentTime, 0.08);
    return true;
  } catch(e){ delete amb[key]; return false; }
}
function setAmbienceVolume(key, vol01){
  const ch = amb[key];
  if (!ch || !audio) return;
  try { ch.out.gain.setTargetAtTime(ambAmp(clamp01(vol01)), audio.ctx.currentTime, 0.03); } catch(e){}
}
return { ensureAudio, chime, uiTick, presetLoad, stepTick, completeTone, confettiSfx, fireworkSfx, correctTick, wrongBonk, updateSoundBtn, suspend, resume, setSfxVolume, getSfxVolume, reloadSfxVolume, isSfxEnabled, setSfxEnabled, bindState, previewDing, setAmbience, setAmbienceVolume, ambienceActive };
})();
export const { ensureAudio, chime, updateSoundBtn } = AudioFX;
