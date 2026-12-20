/* LLN export.js - Exporter: CSV, JSON, and PNG downloads. */
import { r4 } from './util.js';
import { state, batchState, totalWeight, themeColors, toast, displayVarName } from './state.js';
import { t } from './i18n.js';

export const Exporter = (() => {
function buildExport(){
  const ts = new Date().toISOString();
  const tw = totalWeight();
  const rows = state.variables.map((v, i) => ({
    name: state.mysteryActive ? displayVarName(v, i, true) : (v.name || ('Var ' + (i + 1))),
    weight: v.weight,
    theoretical_pct: r4(tw > 0 ? v.weight / tw * 100 : 0),
    count: state.counts[i],
    experimental_pct: r4(state.total > 0 ? state.counts[i] / state.total * 100 : 0)
  }));
  return { ts, rows };
}
function csvCell(s){
  s = String(s);
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
  if (/[",\n\r]/.test(s)) s = '"' + s.replace(/"/g, '""') + '"';
  return s;
}
function download(filename, text, mime){
  const blob = new Blob([text], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}
function exportCSV(){
  if (state.total === 0 || state.spinning) return;
  const { ts, rows } = buildExport();
  const header = 'timestamp,total_spins,name,weight,theoretical_pct,count,experimental_pct';
  const lines = rows.map(r => [ts, state.total, csvCell(r.name), r.weight, r.theoretical_pct, r.count, r.experimental_pct].join(','));
  const fname = 'lln_snapshot_n' + state.total + '.csv';
  download(fname, '\uFEFF' + header + '\r\n' + lines.join('\r\n') + '\r\n', 'text/csv;charset=utf-8');
  toast(t('pg.toast.exported', { filename: fname }), { type: 'success' });
}
function exportJSON(){
  if (state.total === 0 || state.spinning) return;
  const { ts, rows } = buildExport();
  const payload = { timestamp: ts, total_spins: state.total, seed: state.seedInput.trim() || null, variables: rows };
  const fname = 'lln_snapshot_n' + state.total + '.json';
  download(fname, JSON.stringify(payload, null, 2), 'application/json');
  toast(t('pg.toast.exported', { filename: fname }), { type: 'success' });
}
function exportBatchCSV(){
  const batchData = batchState.data;
  if (!batchData || batchState.busy) return;
  const { p, trials, trial_count: M, spins_per_trial: N } = batchData;
  const names = state.mysteryActive ? batchData.names.map((nm, j) => displayVarName(nm, j, true)) : batchData.names;
  const header = 'trial,spins_per_trial,name,theoretical_pct,count,experimental_pct';
  const lines = [];
  trials.forEach((t, i) => {
    const idx = t.index ?? (i + 1);
    for (let j = 0; j < names.length; j++){
      lines.push([idx, N, csvCell(names[j]), r4(p[j] * 100), t.counts[j], r4(t.frequencies[j] * 100)].join(','));
    }
  });
  const fname = 'lln_batch_' + M + 'x' + N + '.csv';
  download(fname, '\uFEFF' + header + '\r\n' + lines.join('\r\n') + '\r\n', 'text/csv;charset=utf-8');
  toast(t('pg.toast.exported', { filename: fname }), { type: 'success' });
}
function exportBatchJSON(){
  const batchData = batchState.data;
  if (!batchData || batchState.busy) return;
  const { p, trials, trial_count: M, spins_per_trial: N } = batchData;
  const names = state.mysteryActive ? batchData.names.map((nm, j) => displayVarName(nm, j, true)) : batchData.names;
  const payload = { timestamp: new Date().toISOString(), trial_count: M, spins_per_trial: N, names, theoretical_pct: p.map(x => r4(x * 100)), trials };
  const fname = 'lln_batch_' + M + 'x' + N + '.json';
  download(fname, JSON.stringify(payload, null, 2), 'application/json');
  toast(t('pg.toast.exported', { filename: fname }), { type: 'success' });
}
function exportCanvasPng(canvas, filename){
  if (!canvas || !canvas.width || !canvas.height) return;
  const off = document.createElement('canvas');
  off.width = canvas.width;
  off.height = canvas.height;
  const ctx = off.getContext('2d');
  ctx.fillStyle = themeColors().surface;
  ctx.fillRect(0, 0, off.width, off.height);
  ctx.drawImage(canvas, 0, 0);
  const trigger = (href, revoke) => {
    const a = document.createElement('a');
    a.href = href; a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    if (revoke) setTimeout(() => URL.revokeObjectURL(href), 1500);
    toast(t('pg.toast.exported', { filename }), { type: 'success' });
  };
  if (off.toBlob){
    off.toBlob(blob => {
      if (blob) trigger(URL.createObjectURL(blob), true);
      else trigger(off.toDataURL('image/png'), false);
    }, 'image/png');
  } else {
    trigger(off.toDataURL('image/png'), false);
  }
}
return { exportCSV, exportJSON, exportBatchCSV, exportBatchJSON, exportCanvasPng };
})();
export const { exportCSV, exportJSON, exportBatchCSV, exportBatchJSON, exportCanvasPng } = Exporter;
