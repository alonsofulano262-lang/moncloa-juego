// Estado global de la interfaz y utilidades de acción.
import { R, uid } from './util.js';
import { putSave, loadSettings, saveSettings } from './storage.js';

export const S = {
  screen: 'menu', g: null, view: 'despacho', scene: null,
  ui: { f: {}, tab: {}, result: null, vote: null, enter: true, seenN: null, sel: {}, busy: false },
  settings: loadSettings(), saves: [], menu: { step: 'home', cfg: null }, clock: { speed: 0 },
};
let renderer = () => {};
export const setRenderer = f => (renderer = f);
export const rerender = () => renderer();

let saveT = null;
export function autosave() {
  if (!S.g) return;
  clearTimeout(saveT);
  saveT = setTimeout(() => putSave(S.g).catch(e => console.warn('autoguardado falló', e)), 700);
}
export const saveNow = () => (S.g ? putSave(S.g) : Promise.resolve());
export const setSetting = (k, v) => { S.settings[k] = v; saveSettings(S.settings); };

/** Ejecuta una acción sobre la partida, guarda y vuelve a pintar. Cualquier error se muestra al jugador. */
export function act(fn) {
  if (!S.g) return;
  try {
    const out = fn(S.g, new R(S.g));
    autosave(); rerender();
    return out;
  } catch (e) { reportError(e); }
}
let lastErrT = 0;
export function reportError(e) {
  console.error(e);
  const now = Date.now();
  if (now - lastErrT > 1500) { lastErrT = now; toast('⚠ Error interno: ' + (e.message || e) + ' — la partida sigue guardada.', 'bad'); }
}
export function toast(text, kind = 'info') {
  const box = document.getElementById('toasts');
  if (!box) return;
  const el = document.createElement('div');
  el.className = 'toast ' + kind; el.textContent = String(text).replace(/^[☀-➿\u{1F300}-\u{1FAFF}]️?\s*/u, '');
  box.append(el);
  setTimeout(() => el.classList.add('out'), 4200);
  setTimeout(() => el.remove(), 4800);
  beep(kind);
}
/** Efectos de sonido reutilizables (assets/audio). Solo suenan si el jugador activa el sonido. */
const cache = {};
export function sfx(name, vol = 0.5) {
  if (!S.settings.sound) return;
  try { const a = (cache[name] ||= new Audio(`assets/audio/${name}.wav`)); a.volume = Math.min(1, vol * (S.settings.volFx ?? 0.8) / 0.8); a.currentTime = 0; a.play().catch(() => {}); } catch (e) { /* sin audio */ }
}
let actx = null;
export function beep(kind = 'info') {
  if (!S.settings.sound) return;
  if (kind === 'urgent' || kind === 'good') { sfx('notify', 0.4); return; }
  try {
    actx ||= new (window.AudioContext || window.webkitAudioContext)();
    const o = actx.createOscillator(), gn = actx.createGain();
    o.type = 'sine'; o.frequency.value = { urgent: 880, warn: 330, bad: 220, good: 660, info: 520 }[kind] || 520;
    gn.gain.value = 0.04; o.connect(gn); gn.connect(actx.destination);
    o.start(); gn.gain.exponentialRampToValueAtTime(0.0001, actx.currentTime + 0.25); o.stop(actx.currentTime + 0.26);
  } catch (e) { /* sin audio */ }
}
export const field = (k, d = '') => S.ui.f[k] ?? d;
export const tab = (k, d) => S.ui.tab[k] ?? d;
