/* LLN settings.js - shared Settings modal logic for playground.html and index.html (the guide).
   Owns every persisted setting: theme ('lln-theme'), SFX switch ('lln-sfx-on') + volume ('lln-sfx-vol'),
   the five ambience channels ('lln-amb-state') and saved ambience presets ('lln-amb-presets'),
   and keeps open tabs in sync through the window 'storage' event.
   Page-agnostic: imports only util.js, audio.js and modals.js (never state.js), so it runs on the guide too.
   app.js registers optional hooks through Settings.setHooks({ onThemeChange, toast }). */
import { $, clamp, esc, store } from './util.js';
import { AudioFX } from './audio.js';
import { LANGUAGES, t, setLang, getLang, applyTranslations } from './i18n.js';
import { Modals, toggleSettingsModal, initModals } from './modals.js';
import { decorateMathDom } from './dyscalculia-dom.js';
import { bindCurriculumUi } from './curriculum.js';
window.__llnBootedCount = (window.__llnBootedCount || 0) + 1;
/* Embedded shared markup keeps HTTP, Cloudflare Pages, and file:// compatible without fetch(). */
const SHARED_SPRITE = "<svg hidden aria-hidden=\"true\" xmlns=\"http://www.w3.org/2000/svg\"><symbol id=\"ico-logo\" viewBox=\"0 0 40 40\"><g transform=\"rotate(-90 20 20)\"><circle cx=\"20\" cy=\"20\" r=\"13\" fill=\"none\" stroke=\"#de6b35\" stroke-width=\"7\" stroke-dasharray=\"20.42 61.26\"/><circle cx=\"20\" cy=\"20\" r=\"13\" fill=\"none\" stroke=\"#6fa8dc\" stroke-width=\"7\" stroke-dasharray=\"20.42 61.26\" stroke-dashoffset=\"-20.42\"/><circle cx=\"20\" cy=\"20\" r=\"13\" fill=\"none\" stroke=\"#c982a0\" stroke-width=\"7\" stroke-dasharray=\"20.42 61.26\" stroke-dashoffset=\"-40.84\"/><circle cx=\"20\" cy=\"20\" r=\"13\" fill=\"none\" stroke=\"#9bbf6a\" stroke-width=\"7\" stroke-dasharray=\"20.42 61.26\" stroke-dashoffset=\"-61.26\"/></g><circle cx=\"20\" cy=\"20\" r=\"5.5\" class=\"sprite-hub\"/><path d=\"M20 1.5 L24 8 L16 8 Z\" class=\"sprite-arrow\"/></symbol>\n<symbol id=\"ico-settings\" viewBox=\"0 0 24 24\"><circle cx=\"12\" cy=\"12\" r=\"3\"/><path d=\"M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a2 2 0 0 0-1.51 1z\"/></symbol>\n<symbol id=\"ico-share\" viewBox=\"0 0 24 24\"><path d=\"M10 13a5 5 0 0 0 7.07 0l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71\"/><path d=\"M14 11a5 5 0 0 0-7.07 0l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71\"/></symbol>\n<symbol id=\"ico-arrow\" viewBox=\"0 0 24 24\"><line x1=\"5\" y1=\"12\" x2=\"19\" y2=\"12\"/><polyline points=\"12 5 19 12 12 19\"/></symbol>\n<symbol id=\"ico-spin\" viewBox=\"0 0 24 24\"><path d=\"M20 12a8 8 0 1 1-2.34-5.66\"/><path d=\"M20 4v4h-4\"/></symbol>\n<symbol id=\"ico-die\" viewBox=\"0 0 24 24\"><rect x=\"3\" y=\"3\" width=\"18\" height=\"18\" rx=\"4\"/><circle cx=\"8.5\" cy=\"8.5\" r=\"1.3\" fill=\"currentColor\" stroke=\"none\"/><circle cx=\"15.5\" cy=\"8.5\" r=\"1.3\" fill=\"currentColor\" stroke=\"none\"/><circle cx=\"12\" cy=\"12\" r=\"1.3\" fill=\"currentColor\" stroke=\"none\"/><circle cx=\"8.5\" cy=\"15.5\" r=\"1.3\" fill=\"currentColor\" stroke=\"none\"/><circle cx=\"15.5\" cy=\"15.5\" r=\"1.3\" fill=\"currentColor\" stroke=\"none\"/></symbol>\n<symbol id=\"ico-wheel\" viewBox=\"0 0 24 24\"><circle cx=\"12\" cy=\"12\" r=\"9\"/><path d=\"M12 12V3M12 12l7.8 4.5\"/></symbol><symbol id=\"ico-coin\" viewBox=\"0 0 24 24\"><circle cx=\"12\" cy=\"12\" r=\"9\"/><circle cx=\"12\" cy=\"12\" r=\"5\"/></symbol>\n<symbol id=\"ico-traffic\" viewBox=\"0 0 24 24\"><rect x=\"8\" y=\"2\" width=\"8\" height=\"20\" rx=\"3\"/><circle cx=\"12\" cy=\"7\" r=\"1.4\" fill=\"currentColor\" stroke=\"none\"/><circle cx=\"12\" cy=\"12\" r=\"1.4\" fill=\"currentColor\" stroke=\"none\"/><circle cx=\"12\" cy=\"17\" r=\"1.4\" fill=\"currentColor\" stroke=\"none\"/></symbol>\n<symbol id=\"ico-success\" viewBox=\"0 0 24 24\"><circle cx=\"12\" cy=\"12\" r=\"9\"/><polyline points=\"8.5 12.5 11 15 15.5 9.5\"/></symbol><symbol id=\"ico-info\" viewBox=\"0 0 24 24\"><circle cx=\"12\" cy=\"12\" r=\"9\"/><line x1=\"12\" y1=\"11\" x2=\"12\" y2=\"16\"/><circle cx=\"12\" cy=\"8\" r=\"0.5\" fill=\"currentColor\"/></symbol><symbol id=\"ico-warn\" viewBox=\"0 0 24 24\"><path d=\"M12 3 22 20H2z\"/><line x1=\"12\" y1=\"9.5\" x2=\"12\" y2=\"14\"/><circle cx=\"12\" cy=\"17\" r=\"0.5\" fill=\"currentColor\"/></symbol><symbol id=\"ico-danger\" viewBox=\"0 0 24 24\"><circle cx=\"12\" cy=\"12\" r=\"9\"/><line x1=\"9\" y1=\"9\" x2=\"15\" y2=\"15\"/><line x1=\"15\" y1=\"9\" x2=\"9\" y2=\"15\"/></symbol><symbol id=\"ico-export\" viewBox=\"0 0 24 24\"><path d=\"M12 3v12\"/><polyline points=\"7 10 12 15 17 10\"/><path d=\"M5 21h14\"/></symbol></svg>";
const SETTINGS_MODAL = `<div class="modal-backdrop" id="settingsModal" hidden role="dialog" aria-modal="true" aria-labelledby="settingsTitle">
  <div class="modal-card settings-card">
    <div class="modal-head"><h2 id="settingsTitle" data-i18n="settings.title">Settings</h2><button type="button" class="modal-close" id="settingsClose" aria-label="Close settings" data-i18n-aria="settings.close">&times;</button></div>
    <div class="settings-tabs" role="tablist" aria-label="Settings sections" data-i18n-aria="settings.sectionsAria">
      <button type="button" id="settingsTabDisplay" role="tab" aria-selected="true" aria-controls="settingsPanelDisplay" tabindex="0" data-i18n="settings.tab.display">Display</button>
      <button type="button" id="settingsTabAudio" role="tab" aria-selected="false" aria-controls="settingsPanelAudio" tabindex="-1" data-i18n="settings.tab.audio">Audio</button>
    </div>
    <section id="settingsPanelDisplay" role="tabpanel" aria-labelledby="settingsTabDisplay" class="settings-panel">
      <section class="settings-section"><h3 data-i18n="settings.language">Language</h3><label class="sr-only" for="settingsLanguageSearch" data-i18n="settings.language">Language</label><input class="field" id="settingsLanguageSearch" type="search" placeholder="Search languages" data-i18n-placeholder="settings.languageSearch" autocomplete="off"><div class="language-list" id="settingsLanguageList" role="listbox" aria-label="Languages" data-i18n-aria="settings.languagesAria"></div></section>
      <section class="settings-section" id="settingsCurriculumSection" lang="en" dir="ltr"><h3>Curriculum</h3><div id="curriculumPicker"></div><p class="note">Choose the level used by LLN lessons, the diagnostic test and playground hints on every page. KS3 is the default. The Central Limit Theorem is taught in A-Level Further Stats, not A-Level Maths.</p></section>
      <section class="settings-section"><h3 data-i18n="settings.theme">Theme</h3><div class="seg" role="group" aria-label="Color theme" data-i18n-aria="settings.colorThemeGroup">
        <button type="button" id="settingsThemeLight" aria-pressed="false" aria-label="Light theme" title="Light theme" data-i18n-aria="settings.light" data-i18n-title="settings.light"><span class="seg-label" data-i18n="settings.light">Light</span></button>
        <button type="button" id="settingsThemeDark" aria-pressed="true" aria-label="Dark theme" title="Dark theme" data-i18n-aria="settings.dark" data-i18n-title="settings.dark"><span class="seg-label" data-i18n="settings.dark">Dark</span></button>
      </div></section>
      <section class="settings-section"><div class="settings-row"><span class="settings-label" data-i18n="settings.focus">Focus mode</span><button type="button" class="btn ghost settings-toggle" id="settingsFocusBtn" aria-pressed="false" aria-label="Toggle focus mode" data-i18n-aria="settings.focusToggleAria">Off</button></div><p class="note" data-i18n="settings.focus.note">Shows a simpler beginner view in the Playground by hiding advanced controls and extra results. Turn Focus mode off to use the full set of standard and A-Level features.</p></section>
      <section class="settings-section"><div class="settings-row"><span class="settings-label" data-i18n="settings.highContrast">High Contrast</span><button type="button" class="btn ghost settings-toggle" id="settingsHighContrastBtn" aria-pressed="false">Off</button></div><div class="settings-row setting-choice-row"><label class="settings-label" for="settingsColorblind" data-i18n="settings.colorblind">Colour Vision</label><select class="field" id="settingsColorblind" aria-label="Colour Vision" data-i18n-aria="settings.colorblind"><option value="default" data-i18n="settings.colorblind.default">Standard</option><option value="deuteranopia" data-i18n="settings.colorblind.deuteranopia">Red-Green (Deuteranopia / Protanopia)</option><option value="tritanopia" data-i18n="settings.colorblind.tritanopia">Blue-Yellow (Tritanopia)</option><option value="monochrome" data-i18n="settings.colorblind.monochrome">High-Contrast Monochrome</option></select></div>
        <div class="settings-row setting-choice-row"><span class="settings-label" data-i18n="settings.reducedMotion">Reduced Motion</span><div class="seg setting-choice" role="group" aria-label="Reduced Motion" data-i18n-aria="settings.motionGroup"><button data-setting-choice="rm" data-value="auto" data-i18n="settings.auto">Auto</button><button data-setting-choice="rm" data-value="on" data-i18n="settings.on">On</button><button data-setting-choice="rm" data-value="off" data-i18n="settings.off">Off</button></div></div>
        <div class="settings-row setting-choice-row"><span class="settings-label" data-i18n="settings.cursor">Custom Cursor</span><div class="seg setting-choice" role="group" aria-label="Custom Cursor" data-i18n-aria="settings.cursor"><button data-setting-choice="cursor" data-value="on" data-i18n="settings.on">On</button><button data-setting-choice="cursor" data-value="off" data-i18n="settings.off">Off</button></div></div>
        <div class="settings-row setting-choice-row"><span class="settings-label" data-i18n="settings.keyboardShortcuts">Keyboard Shortcuts</span><div class="seg setting-choice" role="group" aria-label="Keyboard Shortcuts" data-i18n-aria="settings.keyboardGroup"><button data-setting-choice="kbd" data-value="auto" data-i18n="settings.auto">Auto</button><button data-setting-choice="kbd" data-value="show" data-i18n="settings.show">Show</button><button data-setting-choice="kbd" data-value="hide" data-i18n="settings.hide">Hide</button></div></div>
        <div class="settings-row setting-choice-row"><span class="settings-label" data-i18n="settings.dyslexia">Dyslexia-Friendly Typography</span><div class="seg setting-choice" role="group" aria-label="Dyslexia-Friendly Typography" data-i18n-aria="settings.dyslexia" title="Wider letter spacing, taller lines and a plain sans-serif font for easier reading." data-i18n-title="settings.dyslexia.tip"><button data-setting-choice="dyslexia" data-value="on" data-i18n="settings.on">On</button><button data-setting-choice="dyslexia" data-value="off" data-i18n="settings.off">Off</button></div></div>
        <div class="settings-row setting-choice-row"><span class="settings-label" data-i18n="settings.dyscalculia">Dyscalculia-Friendly Numbers</span><div class="seg setting-choice" role="group" aria-label="Dyscalculia-Friendly Numbers" data-i18n-aria="settings.dyscalculia" title="Aligned digits, thousand separators and clearer separation between fractions, percentages and counts." data-i18n-title="settings.dyscalculia.tip"><button data-setting-choice="dyscalculia" data-value="on" data-i18n="settings.on">On</button><button data-setting-choice="dyscalculia" data-value="off" data-i18n="settings.off">Off</button></div></div>
        <p id="a11yDisclaimer" class="note settings-a11y-note" data-i18n="settings.a11yDisclaimer">Note: Dyslexia and dyscalculia friendly modes apply general visual adjustments and may not suit every individual's reading or number processing needs.</p>
      </section>
    </section>
    <section id="settingsPanelAudio" role="tabpanel" aria-labelledby="settingsTabAudio" class="settings-panel" hidden>
      <section class="settings-section"><h3 data-i18n="settings.sfx">Sound effects</h3><div class="settings-row"><span class="settings-label" data-i18n="settings.sfxShort">SFX</span><button type="button" class="btn ghost settings-toggle" id="settingsSfxBtn" aria-pressed="false" aria-label="Toggle sound effects" data-i18n-aria="settings.sfx.toggle">Off</button></div><div class="slider-row" id="sfxSliderRow" hidden><input type="range" id="sfxVol" min="0" max="100" step="1" value="70" aria-label="SFX volume" data-i18n-aria="settings.sfx.volume"><span class="mono" id="sfxVolVal">70%</span></div></section>
      <section class="settings-section"><h3 data-i18n="settings.ambience">Ambience</h3><div class="amb-list">
        <div class="amb-ch"><div class="settings-row"><span class="settings-label" data-i18n="settings.brown">Brown noise</span><button type="button" class="btn ghost settings-toggle" data-amb-toggle="brown" aria-pressed="false" aria-label="Toggle Brown noise" data-i18n-aria="settings.toggle.brown">Off</button></div><div class="slider-row" data-amb-slider-row="brown" hidden><input type="range" data-amb-vol="brown" min="0" max="100" value="50" aria-label="Brown noise volume" data-i18n-aria="settings.volume.brown"><span class="mono" data-amb-val="brown">50%</span></div></div>
        <div class="amb-ch"><div class="settings-row"><span class="settings-label" data-i18n="settings.wind">Gentle wind</span><button type="button" class="btn ghost settings-toggle" data-amb-toggle="wind" aria-pressed="false" aria-label="Toggle Gentle wind" data-i18n-aria="settings.toggle.wind">Off</button></div><div class="slider-row" data-amb-slider-row="wind" hidden><input type="range" data-amb-vol="wind" min="0" max="100" value="50" aria-label="Gentle wind volume" data-i18n-aria="settings.volume.wind"><span class="mono" data-amb-val="wind">50%</span></div></div>
        <div class="amb-ch"><div class="settings-row"><span class="settings-label" data-i18n="settings.fire">Fire crackling</span><button type="button" class="btn ghost settings-toggle" data-amb-toggle="fire" aria-pressed="false" aria-label="Toggle Fire crackling" data-i18n-aria="settings.toggle.fire">Off</button></div><div class="slider-row" data-amb-slider-row="fire" hidden><input type="range" data-amb-vol="fire" min="0" max="100" value="50" aria-label="Fire crackling volume" data-i18n-aria="settings.volume.fire"><span class="mono" data-amb-val="fire">50%</span></div></div>
        <div class="amb-ch"><div class="settings-row"><span class="settings-label" data-i18n="settings.rain">Rain</span><button type="button" class="btn ghost settings-toggle" data-amb-toggle="rain" aria-pressed="false" aria-label="Toggle Rain" data-i18n-aria="settings.toggle.rain">Off</button></div><div class="slider-row" data-amb-slider-row="rain" hidden><input type="range" data-amb-vol="rain" min="0" max="100" value="50" aria-label="Rain volume" data-i18n-aria="settings.volume.rain"><span class="mono" data-amb-val="rain">50%</span></div></div>
        <div class="amb-ch"><div class="settings-row"><span class="settings-label" data-i18n="settings.waves">Gentle ocean waves</span><button type="button" class="btn ghost settings-toggle" data-amb-toggle="waves" aria-pressed="false" aria-label="Toggle Gentle ocean waves" data-i18n-aria="settings.toggle.waves">Off</button></div><div class="slider-row" data-amb-slider-row="waves" hidden><input type="range" data-amb-vol="waves" min="0" max="100" value="50" aria-label="Gentle ocean waves volume" data-i18n-aria="settings.volume.waves"><span class="mono" data-amb-val="waves">50%</span></div></div>
      </div></section>
      <section class="settings-section"><h3 data-i18n="settings.presets">Ambience presets</h3><div class="amb-preset-row"><input class="field" id="ambPresetName" type="text" maxlength="24" placeholder="Ambience preset name" data-i18n-placeholder="settings.presetName" autocomplete="off" spellcheck="false" aria-label="Ambience preset name" data-i18n-aria="settings.presetName"><button type="button" class="btn" id="ambPresetSave" data-i18n="settings.savePreset">Save preset</button></div><div class="amb-preset-grid" id="ambPresetList"></div></section>
    </section>
  </div>
</div>`;

function injectSharedMarkup(){
  if (!document.getElementById("ico-logo")) document.body.insertAdjacentHTML("afterbegin", SHARED_SPRITE);
  if (!document.getElementById("settingsModal")) document.body.insertAdjacentHTML("beforeend", SETTINGS_MODAL);
  if (!document.getElementById("helpModal")) document.body.insertAdjacentHTML("beforeend", `<div class="modal-backdrop" id="helpModal" hidden role="dialog" aria-modal="true" aria-labelledby="helpTitle"><div class="modal-card"><div class="modal-head"><h2 id="helpTitle" data-i18n="help.title">Keyboard shortcuts</h2><button type="button" class="modal-close" id="helpClose" aria-label="Close keyboard shortcuts" data-i18n-aria="help.close">&times;</button></div><div class="modal-body"><p data-i18n-html="help.settings"><kbd>#</kbd> / <kbd>Shift+3</kbd> Settings</p><p data-i18n-html="help.keys"><kbd>?</kbd> Keyboard shortcuts</p><p data-i18n-html="help.escape"><kbd>Esc</kbd> Close dialog</p></div></div></div>`);
}
injectSharedMarkup();
initModals();


const THEME_KEY = 'lln-theme';
const COLORBLIND_KEY = 'lln-colorblind';
const LEGACY_CB_KEY = 'lln-cb';
export const COLORBLIND_MODES = ['default', 'deuteranopia', 'tritanopia', 'monochrome'];
const CB_DASHES = [[], [8,4], [2,3], [10,4,2,4], [6,3,2,3,2,3], [14,4], [4,4], [12,3,2,3]];
const PALETTES = {
  dark: {
    default: {
      series: ['#de6b35','#6fa8dc','#c982a0','#9bbf6a','#9d8cc9','#d98a8a','#6fb7b0','#b0b7c3'],
      coin: ['#de6b35','#6fa8dc'], traffic: ['#d96570','#d9a441','#3fa97a'], dice: null,
      band: '#5d7f9e', bandEdge: '#6f9bbd', ciBand: '#9d8cc9', ciEdge: '#9d8cc9',
      theo: '#e8eaed', pointer: '#de6b35', good: '#3fa97a', warn: '#d9a441',
      mcHit: '#6fa8dc', mcMiss: '#d9a441', mcCurve: '#de6b35', mcBand: '#5d7f9e'
    },
    deuteranopia: {
      series: ['#56B4E9','#E69F00','#D55E00','#009E73','#CC79A7','#0072B2','#00A6A6','#C7C7D9'],
      coin: ['#56B4E9','#E69F00'], traffic: ['#D55E00','#E69F00','#56B4E9'],
      dice: { a:'#0072B2', b:'#00406B', edge:'#00243D', rim:'#56B4E9', pip:'#FFFFFF' },
      band: '#56B4E9', bandEdge: '#56B4E9', ciBand: '#CC79A7', ciEdge: '#CC79A7',
      theo: '#e8eaed', pointer: '#E69F00', good: '#56B4E9', warn: '#E69F00',
      mcHit: '#56B4E9', mcMiss: '#E69F00', mcCurve: '#CC79A7', mcBand: '#56B4E9'
    },
    tritanopia: {
      series: ['#FF4D6D','#00C2A8','#00AEEF','#E040FB','#FF9FB2','#5EEAD4','#94A3B8','#F472B6'],
      coin: ['#FF4D6D','#00C2A8'], traffic: ['#FF4D6D','#E040FB','#00C2A8'],
      dice: { a:'#0F766E', b:'#0B4F4A', edge:'#063330', rim:'#5EEAD4', pip:'#FFFFFF' },
      band: '#00AEEF', bandEdge: '#00AEEF', ciBand: '#E040FB', ciEdge: '#E040FB',
      theo: '#e8eaed', pointer: '#FF4D6D', good: '#00C2A8', warn: '#E040FB',
      mcHit: '#00C2A8', mcMiss: '#FF4D6D', mcCurve: '#E040FB', mcBand: '#00AEEF'
    },
    monochrome: {
      series: ['#FFFFFF','#E8E8E8','#D2D2D2','#BCBCBC','#A6A6A6','#929292','#808080','#707070'],
      coin: ['#F0F0F0','#8A8A8A'], traffic: ['#FFFFFF','#BDBDBD','#7A7A7A'],
      dice: { a:'#DEDEDE', b:'#8A8A8A', edge:'#555555', rim:'#FFFFFF', pip:'#111111' },
      band: '#BFBFBF', bandEdge: '#BFBFBF', ciBand: '#D9D9D9', ciEdge: '#D9D9D9',
      theo: '#F5F5F5', pointer: '#FFFFFF', good: '#F2F2F2', warn: '#C8C8C8',
      mcHit: '#F2F2F2', mcMiss: '#9A9A9A', mcCurve: '#FFFFFF', mcBand: '#BFBFBF'
    }
  },
  light: {
    default: {
      series: ['#b84a1f','#2563a6','#b04a6a','#4d7a2f','#6b5aa8','#9a5a5a','#1f7a73','#5c6672'],
      coin: ['#b84a1f','#5c6672'], traffic: ['#b8323c','#8a5e00','#0f7a53'], dice: null,
      band: '#5b7fa3', bandEdge: '#5b7fa3', ciBand: '#6b5aa8', ciEdge: '#6b5aa8',
      theo: '#1b1e22', pointer: '#b84a1f', good: '#0f7a53', warn: '#8a5e00',
      mcHit: '#2563a6', mcMiss: '#8a5e00', mcCurve: '#b84a1f', mcBand: '#5b7fa3'
    },
    deuteranopia: {
      series: ['#0072B2','#9A5B00','#B33E00','#006B4F','#8E3F6F','#004C7A','#0A6E6A','#333333'],
      coin: ['#0072B2','#9A5B00'], traffic: ['#B33E00','#9A5B00','#0072B2'],
      dice: { a:'#0072B2', b:'#004C7A', edge:'#00334F', rim:'#004C7A', pip:'#FFFFFF' },
      band: '#0072B2', bandEdge: '#0072B2', ciBand: '#8E3F6F', ciEdge: '#8E3F6F',
      theo: '#1b1e22', pointer: '#9A5B00', good: '#0072B2', warn: '#9A5B00',
      mcHit: '#0072B2', mcMiss: '#9A5B00', mcCurve: '#8E3F6F', mcBand: '#0072B2'
    },
    tritanopia: {
      series: ['#BE123C','#0F766E','#0E7490','#A21CAF','#9F1239','#115E59','#475569','#C026D3'],
      coin: ['#BE123C','#0F766E'], traffic: ['#BE123C','#A21CAF','#0F766E'],
      dice: { a:'#0F766E', b:'#115E59', edge:'#0B3F3B', rim:'#0F766E', pip:'#FFFFFF' },
      band: '#0E7490', bandEdge: '#0E7490', ciBand: '#A21CAF', ciEdge: '#A21CAF',
      theo: '#1b1e22', pointer: '#BE123C', good: '#0F766E', warn: '#A21CAF',
      mcHit: '#0F766E', mcMiss: '#BE123C', mcCurve: '#A21CAF', mcBand: '#0E7490'
    },
    monochrome: {
      series: ['#000000','#141414','#292929','#3D3D3D','#525252','#666666','#7A7A7A','#8F8F8F'],
      coin: ['#111111','#666666'], traffic: ['#000000','#555555','#999999'],
      dice: { a:'#3A3A3A', b:'#111111', edge:'#000000', rim:'#000000', pip:'#FFFFFF' },
      band: '#666666', bandEdge: '#666666', ciBand: '#333333', ciEdge: '#333333',
      theo: '#111111', pointer: '#111111', good: '#111111', warn: '#555555',
      mcHit: '#111111', mcMiss: '#777777', mcCurve: '#000000', mcBand: '#666666'
    }
  }
};
export function getColorblindMode(){
  const ds = typeof document !== 'undefined' && document.documentElement ? document.documentElement.dataset.colorblind : null;
  if (COLORBLIND_MODES.includes(ds)) return ds;
  const stored = store.get(COLORBLIND_KEY);
  if (COLORBLIND_MODES.includes(stored)) return stored;
  return store.get(LEGACY_CB_KEY) === 'on' ? 'deuteranopia' : 'default';
}
export function getPalette(theme = 'dark', mode = getColorblindMode()){
  const th = theme === 'light' ? 'light' : 'dark';
  const md = COLORBLIND_MODES.includes(mode) ? mode : 'default';
  const p = PALETTES[th][md];
  return { ...p, series: p.series.slice(), coin: p.coin.slice(), traffic: p.traffic.slice(), dice: p.dice ? { ...p.dice } : null, dashes: md === 'default' ? CB_DASHES.map(() => []) : CB_DASHES.map(a => a.slice()) };
}
const VIEW_MODE_KEY = 'lln-view-mode';
const SFX_ON_KEY = 'lln-sfx-on';
const SFX_VOL_KEY = 'lln-sfx-vol';
const AMB_STATE_KEY = 'lln-amb-state';
const AMB_PRESETS_KEY = 'lln-amb-presets';
const AMB_KEYS = ['brown', 'wind', 'fire', 'rain', 'waves'];
const ambState = {};
AMB_KEYS.forEach(k => { ambState[k] = { on: false, vol: 50 }; });
const hooks = { onThemeChange: null, toast: null };

/* ================= TOAST (hook -> global toast -> minimal #toasts fallback) ================= */
function toast(msg, opts = {}){
  if (typeof hooks.toast === 'function') return hooks.toast(msg, opts);
  if (typeof window.toast === 'function') return window.toast(msg, opts);
  const box = document.getElementById('toasts');
  if (!box) return;
  const cap = window.innerWidth <= 560 ? 1 : 2;
  while (box.children.length >= cap) box.firstElementChild.remove();
  const el = document.createElement('div');
  el.className = 'toast ' + (opts.type || 'info');
  el.innerHTML = '<span class="t-msg">' + esc(msg) + '</span><button type="button" class="t-close" aria-label="Dismiss" data-i18n-aria="settings.dismiss">×</button>';
  let timer = 0;
  const dismiss = () => {
    clearTimeout(timer);
    el.classList.add('leaving');
    setTimeout(() => el.remove(), 220);
  };
  el._dismiss = dismiss;
  el.querySelector('.t-close').addEventListener('click', dismiss);
  box.appendChild(el);
  timer = setTimeout(dismiss, opts.duration || 3200);
}

/* ================= THEME ================= */
const currentTheme = () => document.documentElement.dataset.theme === 'light' ? 'light' : 'dark';
function syncThemeUi(t){
  const sl = $('#settingsThemeLight'), sd = $('#settingsThemeDark');
  if (!sl || !sd) return;
  sl.classList.toggle('active', t === 'light'); sd.classList.toggle('active', t === 'dark');
  sl.setAttribute('aria-pressed', String(t === 'light')); sd.setAttribute('aria-pressed', String(t === 'dark'));
}
function applyTheme(t, persist = true){
  t = t === 'light' ? 'light' : 'dark';
  document.documentElement.dataset.theme = t;
  if (persist) store.set(THEME_KEY, t);
  syncThemeUi(t);
  if (typeof hooks.onThemeChange === 'function') hooks.onThemeChange(t); /* playground: re-render canvases / charts */
}

/* ================= COLOUR VISION MODES ================= */
function syncColorblindUi(mode){
  const sel = $('#settingsColorblind');
  if (sel && sel.value !== mode) sel.value = mode;
}
function readStoredColorblind(){
  const stored = store.get(COLORBLIND_KEY);
  if (COLORBLIND_MODES.includes(stored)) return stored;
  if (store.get(LEGACY_CB_KEY) === 'on'){
    store.set(COLORBLIND_KEY, 'deuteranopia');
    return 'deuteranopia';
  }
  return 'default';
}
function applyColorblindMode(mode, persist = true){
  if (!COLORBLIND_MODES.includes(mode)) mode = 'default';
  document.documentElement.dataset.colorblind = mode;
  if (persist) store.set(COLORBLIND_KEY, mode);
  syncColorblindUi(mode);
  if (typeof CustomEvent !== 'undefined'){
    window.dispatchEvent(new CustomEvent('lln:colorblindchange', { detail: { mode } }));
    document.dispatchEvent(new CustomEvent('lln:colorblindchange', { detail: { mode } }));
  }
  if (typeof hooks.onThemeChange === 'function') hooks.onThemeChange(currentTheme());
}
function initColorblind(){
  const mode = readStoredColorblind();
  document.documentElement.dataset.colorblind = mode;
  syncColorblindUi(mode);
}

/* ================= FOCUS MODE ================= */
function syncFocusUi(focus = document.body.classList.contains('focus-mode')){
  const isFocus = !!focus;
  const sb = $('#settingsFocusBtn');
  if (sb){
    sb.classList.toggle('active', isFocus);
    sb.setAttribute('aria-pressed', String(isFocus));
    sb.textContent = isFocus ? t('settings.on') : t('settings.off');
  }
}
function applyFocusMode(focus, persist = true){
  const isFocus = !!focus;
  document.body.classList.toggle('focus-mode', isFocus);
  if (persist) store.set(VIEW_MODE_KEY, isFocus ? 'focus' : 'standard');
  syncFocusUi(isFocus);
}

/* ================= SFX ================= */
function syncSfxUi(){
  const v = Math.round(AudioFX.getSfxVolume() * 100), sl = $('#sfxVol'), out = $('#sfxVolVal');
  if (sl) sl.value = v;
  if (out) out.textContent = v + '%';
  AudioFX.updateSoundBtn(); /* #settingsSfxBtn + #sfxSliderRow.hidden */
  const sfx=$('#settingsSfxBtn');if(sfx)sfx.textContent=AudioFX.isSfxEnabled()?t('settings.on'):t('settings.off');
}
function toggleSfx(){
  const on = !AudioFX.isSfxEnabled();
  if (!AudioFX.setSfxEnabled(on)){
    const sb = $('#settingsSfxBtn');
    if (sb){ sb.disabled = true; sb.title = t('settings.webAudioUnsupported'); }
    toast(t('settings.webAudioWarning'), { type: 'warn' });
    return;
  }
  syncSfxUi();
  if (on) AudioFX.chime(0, 0.55);
}

/* ================= AMBIENCE (5 channels) ================= */
function loadAmbState(){
  let o = null;
  try { o = JSON.parse(store.get(AMB_STATE_KEY) || 'null'); } catch(e){}
  AMB_KEYS.forEach(k => {
    const c = o && typeof o === 'object' ? o[k] : null;
    ambState[k].on = !!(c && c.on);
    ambState[k].vol = c && Number.isFinite(+c.vol) ? clamp(Math.round(+c.vol), 0, 100) : 50;
  });
}
function saveAmbState(){
  const o = {};
  AMB_KEYS.forEach(k => { o[k] = { on: ambState[k].on, vol: ambState[k].vol }; });
  store.set(AMB_STATE_KEY, JSON.stringify(o));
}
function syncAmbRow(k){
  const s = ambState[k];
  const b = $('[data-amb-toggle="' + k + '"]'), row = $('[data-amb-slider-row="' + k + '"]');
  const rng = $('[data-amb-vol="' + k + '"]'), val = $('[data-amb-val="' + k + '"]');
  if (b){ b.classList.toggle('active', s.on); b.setAttribute('aria-pressed', String(s.on)); b.textContent = s.on ? t('settings.on') : t('settings.off'); }
  if (row) row.hidden = !s.on;
  if (rng) rng.value = s.vol;
  if (val) val.textContent = s.vol + '%';
}
/* Push ambState to the audio engine (restore on load, cross-tab sync, preset load); a channel that cannot start stays off */
function applyAmbChannel(k){
  const s = ambState[k];
  if (!AudioFX.setAmbience(k, s.on, s.vol / 100)) s.on = false;
  syncAmbRow(k);
}

/* ================= AMBIENCE PRESETS ================= */
function loadAmbPresets(){
  try {
    const a = JSON.parse(store.get(AMB_PRESETS_KEY) || '[]');
    return (Array.isArray(a) ? a : []).filter(p => p && typeof p.name === 'string' && p.channels && typeof p.channels === 'object');
  } catch(e){ return []; }
}
function saveAmbPresets(list){ store.set(AMB_PRESETS_KEY, JSON.stringify(list)); }
function renderAmbPresets(){
  const box = $('#ambPresetList');
  if (!box) return;
  const list = loadAmbPresets();
  box.innerHTML = list.length ? list.map((p, i) => {
    const n = AMB_KEYS.filter(k => p.channels[k] && p.channels[k].on).length;
    return '<div class="preset-wrap">' +
      '<button type="button" class="preset" data-amb-preset="' + i + '" title="' + esc(t('settings.preset.load',{name:p.name})) + '"><span class="p-top"><span class="p-ico" aria-hidden="true">🎧</span><span class="p-name">' + esc(p.name) + '</span></span><span class="p-desc">' + n + (' '+t(n===1?'settings.channel.one':'settings.channel.many')) + '</span></button>' +
      '<button type="button" class="preset-del" data-amb-del="' + i + '" title="' + esc(t('settings.preset.delete',{name:p.name})) + '" aria-label="' + esc(t('settings.preset.delete',{name:p.name})) + '">×</button></div>';
  }).join('') : '<p class="note">'+esc(t('settings.preset.none'))+'</p>';
}
function saveAmbPreset(){
  if (!AMB_KEYS.some(k => ambState[k].on)){ toast(t('settings.needChannel'), { type: 'warn' }); return; }
  const input = $('#ambPresetName'), list = loadAmbPresets(), channels = {};
  if (list.length >= 50){ toast(t('settings.maxPresets'), { type: 'warn' }); return; }
  AMB_KEYS.forEach(k => { channels[k] = { on: ambState[k].on, vol: ambState[k].vol }; });
  const name = (input && input.value.trim()) || t('settings.preset.default',{number:list.length+1});
  list.push({ name, channels });
  if (!store.set(AMB_PRESETS_KEY, JSON.stringify(list))){ toast(t('settings.storageFull'), { type: 'warn' }); return; }
  if (input) input.value = '';
  renderAmbPresets();
  toast(t('settings.saved',{name}), { type: 'success' });
}
function loadAmbPreset(p){
  AMB_KEYS.forEach(k => {
    const c = p.channels[k] || {}, s = ambState[k];
    s.on = !!c.on;
    s.vol = Number.isFinite(+c.vol) ? clamp(Math.round(+c.vol), 0, 100) : 50;
    applyAmbChannel(k);
  });
  saveAmbState();
}

const SETTING_KEYS = { hc:'lln-hc', rm:'lln-rm', kbd:'lln-kbd', cursor:'lln-cursor', dyslexia:'lln-dyslexia', dyscalculia:'lln-dyscalculia' };
const readSetting = (key, fallback) => { try { return localStorage.getItem(key) || fallback; } catch (_) { return fallback; } };
function normalizeCursorValue(v){ return (v === '0' || v === 'off' || v === false) ? 'off' : 'on'; }
function setRootSetting(attr, key, value, persist=true){ const allowed={hc:['on','off'],rm:['auto','on','off'],kbd:['auto','show','hide'],cursor:['on','off'],dyslexia:['on','off'],dyscalculia:['on','off']}[attr]; if(attr==='cursor') value=normalizeCursorValue(value); if(!allowed?.includes(value)) value=attr==='rm'||attr==='kbd'?'auto':attr==='cursor'?'on':'off'; document.documentElement.dataset[attr]=value; if(persist) store.set(SETTING_KEYS[attr],value); syncDisplayOptions(); if((attr==='dyslexia'||attr==='dyscalculia') && typeof CustomEvent!=='undefined'){
  const detail={dyslexia:document.documentElement.dataset.dyslexia||'off',dyscalculia:document.documentElement.dataset.dyscalculia||'off'};
  window.dispatchEvent(new CustomEvent('lln:a11ychange',{detail}));
  document.dispatchEvent(new CustomEvent('lln:a11ychange',{detail}));
} }
function syncDisplayOptions(){ const root=document.documentElement; const hb=$('#settingsHighContrastBtn'); if(hb){const on=root.dataset.hc==='on';hb.textContent=on?t('settings.on'):t('settings.off');hb.classList.toggle('active',on);hb.setAttribute('aria-pressed',String(on));} const sel=$('#settingsColorblind'); if(sel){const mode=COLORBLIND_MODES.includes(root.dataset.colorblind)?root.dataset.colorblind:'default';if(sel.value!==mode)sel.value=mode;} for(const b of document.querySelectorAll('[data-setting-choice]')){const active=root.dataset[b.dataset.settingChoice]===b.dataset.value;b.classList.toggle('active',active);b.setAttribute('aria-pressed',String(active));} }
function ensureNavLangSelect(){
  const controls = $('.top-controls');
  if (!controls) return null;
  let sel = $('#navLangSelect');
  if (!sel){
    sel = document.createElement('select');
    sel.id = 'navLangSelect';
    sel.className = 'field nav-lang-select';
    sel.setAttribute('aria-label', t('settings.language'));
    sel.setAttribute('data-i18n-aria', 'settings.language');
    const btn = $('#settingsBtn');
    if (btn && btn.parentNode === controls) controls.insertBefore(sel, btn);
    else controls.appendChild(sel);
  }
  sel.innerHTML = LANGUAGES.map(x => '<option value="' + esc(x.code) + '">' + esc(x.flag + ' ' + x.native) + '</option>').join('');
  if (!sel.dataset.langWired){
    sel.dataset.langWired = '1';
    sel.addEventListener('change', () => {
      setLang(sel.value);
      renderLanguageList($('#settingsLanguageSearch')?.value || '');
    });
  }
  syncNavLangSelect();
  return sel;
}
function syncNavLangSelect(){ const sel = $('#navLangSelect'); if (sel && sel.value !== getLang()) sel.value = getLang(); }
function renderLanguageList(query=''){const box=$('#settingsLanguageList');if(!box)return;const qv=query.trim().toLocaleLowerCase();box.innerHTML=LANGUAGES.filter(x=>[x.flag,x.native,x.english,x.code].some(v=>String(v).toLocaleLowerCase().includes(qv))).map(x=>'<button type="button" role="option" class="language-option'+(getLang()===x.code?' active':'')+'" data-language="'+esc(x.code)+'" aria-selected="'+(getLang()===x.code)+'"><span>'+esc(x.flag)+'</span><span>'+esc(x.native)+'</span><span class="language-english">'+esc(x.english)+'</span><span class="language-code">'+esc(x.code)+'</span></button>').join('')||'<p class="note">'+esc(t('settings.preset.noMatch'))+'</p>';}
function switchSettingsTab(tab){const display=tab==='display', d=$('#settingsTabDisplay'),a=$('#settingsTabAudio'),dp=$('#settingsPanelDisplay'),ap=$('#settingsPanelAudio');if(!d||!a||!dp||!ap)return;d.setAttribute('aria-selected',String(display));a.setAttribute('aria-selected',String(!display));d.tabIndex=display?0:-1;a.tabIndex=display?-1:0;dp.hidden=!display;ap.hidden=display;}
function initDeviceTailoring(){const mq=window.matchMedia('(pointer: coarse)');const update=()=>{document.documentElement.dataset.device=(mq.matches||window.innerWidth<768)?'mobile':'desktop';};update();window.addEventListener('resize',update,{passive:true});if(mq.addEventListener)mq.addEventListener('change',update);else mq.addListener(update);}
function initDisplayOptions(){initColorblind();for(const attr of ['hc','rm','kbd','dyslexia','dyscalculia'])setRootSetting(attr,SETTING_KEYS[attr],readSetting(SETTING_KEYS[attr],attr==='rm'||attr==='kbd'?'auto':'off'),false);setRootSetting('cursor',SETTING_KEYS.cursor,readSetting(SETTING_KEYS.cursor,'on'),false);ensureNavLangSelect();renderLanguageList();applyTranslations(document);decorateSharedPage();}
/* Home and Privacy have no page module that decorates math; expose a small
   shared hook for them (other pages decorate from their own page scripts). */
const OWNS_MATH_DECORATION = !!(document.body && document.body.hasAttribute('data-mathdom'));
function decorateSharedPage(){ if (OWNS_MATH_DECORATION) decorateMathDom(document); }
window.addEventListener('lln:langchange',()=>{applyTranslations(document);renderLanguageList($('#settingsLanguageSearch')?.value||'');syncSettingsUi();decorateSharedPage();});
window.addEventListener('lln:a11ychange',decorateSharedPage);

/* ================= SYNC UI + STORAGE ================= */
function syncSettingsUi(){
  syncThemeUi(currentTheme());
  syncFocusUi();
  syncDisplayOptions();
  syncNavLangSelect();
  syncSfxUi();
  AMB_KEYS.forEach(syncAmbRow);
  renderAmbPresets();
}
/* Another tab changed a setting: mirror it here without writing it back */
function onStorage(e){
  if (e.key === null){ /* storage cleared */
    setLang('en',false);
    applyFocusMode(false, false);
    applyColorblindMode('default', false);
    for(const attr of ['hc','rm','kbd','dyslexia','dyscalculia']) setRootSetting(attr,SETTING_KEYS[attr],attr==='rm'||attr==='kbd'?'auto':'off',false);
    setRootSetting('cursor',SETTING_KEYS.cursor,'on',false);
    loadAmbState();
    AMB_KEYS.forEach(applyAmbChannel);
    AudioFX.setSfxEnabled(false, false);
    AudioFX.reloadSfxVolume();
    syncSettingsUi();
    return;
  }
  switch (e.key){
    case THEME_KEY:
      if (e.newValue === 'light' || e.newValue === 'dark') applyTheme(e.newValue, false);
      break;
    case VIEW_MODE_KEY:
      applyFocusMode(e.newValue === 'focus', false);
      break;
    case 'lln-hc': setRootSetting('hc','lln-hc',e.newValue||'off',false); break;
    case 'lln-colorblind': applyColorblindMode(COLORBLIND_MODES.includes(e.newValue)?e.newValue:'default', false); break;
    case 'lln-cb': if(store.get(COLORBLIND_KEY) == null) applyColorblindMode(e.newValue === 'on' ? 'deuteranopia' : 'default', false); break;
    case 'lln-rm': setRootSetting('rm','lln-rm',e.newValue||'auto',false); break;
    case 'lln-kbd': setRootSetting('kbd','lln-kbd',e.newValue||'auto',false); break;
    case 'lln-dyslexia': setRootSetting('dyslexia','lln-dyslexia',e.newValue||'off',false); break;
    case 'lln-dyscalculia': setRootSetting('dyscalculia','lln-dyscalculia',e.newValue||'off',false); break;
    case 'lln-cursor': setRootSetting('cursor','lln-cursor',e.newValue||'on',false); break;
    case 'lln_lang':
    case 'lln-lang': setLang(e.newValue||'en',false); break;
    case SFX_ON_KEY:
      AudioFX.setSfxEnabled(e.newValue === '1');
      syncSfxUi();
      break;
    case SFX_VOL_KEY:
      AudioFX.reloadSfxVolume();
      syncSfxUi();
      break;
    case AMB_STATE_KEY:
      loadAmbState();
      AMB_KEYS.forEach(applyAmbChannel);
      break;
    case AMB_PRESETS_KEY:
      renderAmbPresets();
      break;
  }
}

/* ================= WIRING (single set of delegated listeners for both pages) ================= */
function wire(){
  document.addEventListener('keydown', e => {
    const tab=e.target?.closest?.('[role=tab][aria-controls^="settingsPanel"]');if(tab&&['ArrowLeft','ArrowRight','Home','End'].includes(e.key)){e.preventDefault();const next=e.key==='Home'?'display':e.key==='End'?'audio':tab.id==='settingsTabDisplay'?'audio':'display';switchSettingsTab(next);$('#settingsTab'+(next==='display'?'Display':'Audio'))?.focus();return;}
    if (e.key === 'Escape' || e.key === 'Backspace'){
      const t = e.target;
      if (t && (t.isContentEditable || (t.closest && t.closest('input,textarea,select')))) return;
      if (Modals.openKey()) return;
      const live = document.querySelectorAll('#toasts .toast:not(.leaving)');
      const top = live[live.length - 1];
      if (top && top._dismiss){ e.preventDefault(); top._dismiss(); }
      return;
    }
    if (e.key !== '?') return;
    if (e.target && (e.target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName))) return;
    if (!document.getElementById('helpModal')) return;
    e.preventDefault();
    Modals.toggle('help');
  });
  document.addEventListener('click', e => {
    const t = e.target;
    if (!t || !t.closest) return;
    const openCurr=t.closest('[data-open-curriculum]');
    if(openCurr){ e.preventDefault(); toggleSettingsModal(true); switchSettingsTab('display'); const trig=document.getElementById('curriculumTrigger'); if(trig&&typeof trig.focus==='function') trig.focus(); return; }
    const tab=t.closest('[role=tab][aria-controls^="settingsPanel"]'); if(tab){switchSettingsTab(tab.id==='settingsTabAudio'?'audio':'display');tab.focus();return;}
    const choice=t.closest('[data-setting-choice]');if(choice){setRootSetting(choice.dataset.settingChoice,SETTING_KEYS[choice.dataset.settingChoice],choice.dataset.value);return;}
    if(t.closest('#settingsHighContrastBtn')){setRootSetting('hc','lln-hc',document.documentElement.dataset.hc==='on'?'off':'on');return;}

    const language=t.closest('[data-language]');if(language){setLang(language.dataset.language);renderLanguageList($('#settingsLanguageSearch')?.value||'');return;}
    if (t.closest('#settingsBtn')){ toggleSettingsModal(); return; }
    if (t.closest('#settingsClose') || t.id === 'settingsModal'){ toggleSettingsModal(false); return; }
    if (t.closest('#settingsThemeLight')){ applyTheme('light'); AudioFX.uiTick(); return; }
    if (t.closest('#settingsThemeDark')){ applyTheme('dark'); AudioFX.uiTick(); return; }
    if (t.closest('#settingsFocusBtn')){ applyFocusMode(!document.body.classList.contains('focus-mode')); AudioFX.uiTick(); return; }
    if (t.closest('#settingsSfxBtn')){ toggleSfx(); return; }
    const tg = t.closest('[data-amb-toggle]');
    if (tg){
      const k = tg.dataset.ambToggle, s = ambState[k];
      if (!s) return;
      if (!AudioFX.setAmbience(k, !s.on, s.vol / 100)){ toast(t('settings.webAudioWarning'), { type: 'warn' }); return; }
      s.on = !s.on;
      syncAmbRow(k);
      saveAmbState();
      return;
    }
    if (t.closest('#ambPresetSave')){ saveAmbPreset(); return; }
    const del = t.closest('[data-amb-del]');
    if (del){
      const list = loadAmbPresets(), gone = list.splice(+del.dataset.ambDel, 1)[0];
      saveAmbPresets(list);
      renderAmbPresets();
      if (gone) toast(t('settings.deleted',{name:gone.name}), { type: 'info' });
      return;
    }
    const chip = t.closest('[data-amb-preset]');
    if (chip){
      const p = loadAmbPresets()[+chip.dataset.ambPreset];
      if (p) loadAmbPreset(p);
    }
  });
  document.addEventListener('change', e => {
    const t = e.target;
    if (t && t.id === 'settingsColorblind'){ applyColorblindMode(t.value); AudioFX.uiTick(); }
  });
  document.addEventListener('input', e => {
    const t = e.target;
    if(t?.id==='settingsLanguageSearch'){renderLanguageList(t.value);return;}
    if (!t || !t.matches) return;
    if (t.matches('#sfxVol')){
      const v = clamp(Math.round(+t.value) || 0, 0, 100);
      const out = $('#sfxVolVal'); if (out) out.textContent = v + '%';
      AudioFX.setSfxVolume(v / 100);
      AudioFX.previewDing();
    } else if (t.matches('[data-amb-vol]')){
      const k = t.dataset.ambVol, s = ambState[k];
      if (!s) return;
      s.vol = clamp(Math.round(+t.value) || 0, 0, 100);
      const out = $('[data-amb-val="' + k + '"]'); if (out) out.textContent = s.vol + '%';
      AudioFX.setAmbienceVolume(k, s.vol / 100);
      saveAmbState();
    }
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Enter' && e.target && e.target.id === 'ambPresetName'){ e.preventDefault(); saveAmbPreset(); return; }
    if (e.key !== '#' || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    const t = e.target;
    if (t && t.closest && t.closest('#mcSymbolBtn, #mcSymbolPopover')) return;
    if (t && (t.isContentEditable || (t.closest && t.closest('input,textarea,select')))) return; /* never steal # while typing */
    e.preventDefault();
    toggleSettingsModal();
  });
  /* Escape: window-level (bubbles after document), so on the playground app.js has already handled it (defaultPrevented) and on the guide this is the only handler */
  window.addEventListener('keydown', e => {
    const k = Modals.openKey();
    if (e.key === 'Escape' && !e.defaultPrevented && k){
      e.preventDefault();
      Modals.toggle(k, false);
    }
  });
  window.addEventListener('storage', onStorage);
}

function init(){
  initDeviceTailoring();
  initDisplayOptions();
  bindCurriculumUi();
  switchSettingsTab('display');
  loadAmbState();
  const stored = store.get(THEME_KEY);
  if ((stored === 'light' || stored === 'dark') && stored !== currentTheme()) applyTheme(stored, false);
  applyFocusMode(store.get(VIEW_MODE_KEY) === 'focus', false);
  /* restore SFX + ambience; an AudioContext that starts suspended is resumed by audio.js on the first pointerdown/keydown */
  if (AudioFX.isSfxEnabled()) AudioFX.setSfxEnabled(true);
  AMB_KEYS.forEach(k => { if (ambState[k].on) applyAmbChannel(k); });
  syncSettingsUi();
}

wire();
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();

export const Settings = {
  setHooks(h){ Object.assign(hooks, h); },
  applyTheme,
  setFocusMode: applyFocusMode,
  syncUi: syncSettingsUi,
  toast
};
export { syncSettingsUi };
