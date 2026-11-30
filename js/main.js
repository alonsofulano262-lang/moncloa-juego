// Arranque, renderizado por regiones, delegación de eventos y tutorial.
import { S, setRenderer, rerender, act, toast, reportError, saveNow, setSetting, autosave } from './state.js';
import { H, LIVE } from './ui/core.js';
import { menuView, refreshSaves, importFile, enterGame } from './ui/menu.js';
import { rail, modal } from './ui/shell.js';
import { hud } from './ui/hud.js';
import { ctxButton, ovKind, decisionesView, calendarioView } from './ui/guide.js';
import { GUIDED } from './engine/arc.js';
import { panelOf, officePanel } from './ui/office.js';
import * as Stage from './ui/stage.js';
import { deskView, informesView, asesoresView, officeOf } from './ui/views/despacho_hub.js';
import { breakingNews, transitionOverlay, checkBreaking } from './ui/overlays.js';
import { rallyView, crisisView } from './ui/scenes/rally.js';
import { phoneFloat } from './ui/phone.js';
import { despachoView } from './ui/views/despacho.js';
import { partidoView } from './ui/views/partido.js';
import { redesView } from './ui/views/redes.js';
import { mediosView } from './ui/views/medios.js';
import { congresoView } from './ui/views/congreso.js';
import { campanaView } from './ui/views/campana.js';
import { mapaView } from './ui/views/mapa.js';
import { economiaView } from './ui/views/economia.js';
import { negociacionesView } from './ui/views/negociaciones.js';
import { agendaView, encuestasView, equipoView, gobiernoView } from './ui/views/resto.js';
import { pressView } from './ui/scenes/press.js';
import { debateView } from './ui/scenes/debate.js';
import { nightView } from './ui/scenes/night.js';
import { controlView, billView, ejecView } from './ui/scenes/parl.js';
import { probeModels, mountModels, initParallax } from './ui/characters.js';
import { exportJSON } from './storage.js';
import { fmtN } from './util.js';
import { esc } from './util.js';
import { iconize } from './ui/icons.js';
import { gtxt } from './util.js';

import { escenaView, actividadesView } from './ui/views/escena.js';
import { inicioView } from './ui/views/inicio.js';
import { talkView } from './ui/scenes/talk.js';
import { consejoView, tvView } from './ui/scenes/extra.js';
import { advance } from './engine/time.js';
import { R } from './util.js';
import { carreraView } from './ui/views/carrera.js';
const VIEWS = { decisiones: decisionesView, informes: informesView, asesores: asesoresView, carrera: carreraView, escena: escenaView, despacho: despachoView, partido: partidoView, redes: redesView, medios: mediosView, congreso: congresoView, campana: campanaView, mapa: mapaView, economia: economiaView, negociaciones: negociacionesView, agenda: calendarioView, encuestas: encuestasView, equipo: equipoView, gobierno: gobiernoView };
const SCENES = { press: pressView, debate: debateView, night: nightView, control: controlView, bill: billView, ejec: ejecView, talk: talkView, consejo: consejoView, tvv: tvView, rally: rallyView, crisisroom: crisisView };
const $ = id => document.getElementById(id);
const cu = new Map();
const twDone = new Set();
function say(t) { try { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(t); u.lang = 'es-ES'; u.rate = 1.05; speechSynthesis.speak(u); } catch (e) { /* sin voz */ } }
function typewriter(root) {
  root.querySelectorAll('.tw[data-full]').forEach(el => {
    const key = el.dataset.key, full = el.dataset.full;
    if (twDone.has(key)) { el.textContent = full; return; }
    twDone.add(key);
    if (S.settings.voice && el.dataset.say) say(full);
    if (!S.settings.anim) { el.textContent = full; return; }
    let i = 0; const iv = setInterval(() => { if (!el.isConnected) { clearInterval(iv); return; } i += 2; el.textContent = full.slice(0, i); if (i >= full.length) clearInterval(iv); }, 16);
  });
}

function setHTML(el, html, keepScroll = false) {
  if (el._h === html) return false;
  const raw = html; html = iconize(html); if (S.g) html = gtxt(html, S.g.player.fem);
  const sc = keepScroll ? el.scrollTop : 0;
  const act0 = document.activeElement, bind = act0?.dataset?.b, selS = act0?.selectionStart, selE = act0?.selectionEnd;
  el.innerHTML = html; el._h = raw;
  if (keepScroll) el.scrollTop = sc;
  if (bind) { const n = el.querySelector(`[data-b="${bind}"]`); if (n) { n.focus(); try { n.setSelectionRange(selS, selE); } catch (e) { /* no aplica */ } } }
  return true;
}

function animateCounts(root) {
  root.querySelectorAll('[data-cu]').forEach(el => {
    const to = +el.dataset.cu, k = el.dataset.k, dec = +el.dataset.dec || 0, suf = el.dataset.suf || '';
    const prev = cu.has(k) ? cu.get(k) : S.settings.anim ? 0 : to;
    cu.set(k, to);
    const fmt = v => (dec ? v.toFixed(dec).replace('.', ',') : fmtN(v)) + suf;
    if (prev === to || !S.settings.anim) { el.textContent = fmt(to); return; }
    const t0 = performance.now(), dur = 900;
    const step = now => {
      if (!el.isConnected) return;
      const p = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - p, 3);
      el.textContent = fmt(prev + (to - prev) * e);
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  });
}

const TUT = [
  ['¡Bienvenido/a a tu despacho! Arriba tienes el partido, la fecha, la intención de voto, el presupuesto y las notificaciones. Con «Avanzar día» pasa el tiempo.', null],
  ['Pasa el ratón por los objetos: el ordenador (partido, economía y campaña), el móvil (mensajes y llamadas), la tele, los documentos, el calendario, la puerta y los asesores.', null],
  ['Pulsa el móvil y abre «Mensajes»: tus asesores te escriben según lo que pasa en la partida. Lo que digas queda en la hemeroteca.', g => (S.ui.phoneOpen && S.ui.phone && S.ui.phone.app) || g.stats.posts > 0],
  ['Ahora pulsa «Avanzar día» un par de veces y observa cómo evolucionan las encuestas y las reacciones.', g => g.t >= g.player.startT + 2],
  ['Listo. Recuerda: no hay una única decisión correcta. Los medios, los rivales y tus socios tienen memoria.', null],
];
function tutorial(g) {
  const i = S.ui.tut;
  if (i === undefined || i < 0 || i >= TUT.length || S.scene) return '';
  if (TUT[i][1] && TUT[i][1](g)) { S.ui.tut++; return tutorial(g); }
  return `<div class="tut"><b>Tutorial ${i + 1}/${TUT.length}</b><p>${TUT[i][0]}</p><div class="row end"><button class="btn" data-a="tut-skip">Saltar</button>${TUT[i][1] ? '' : '<button class="btn primary" data-a="tut-next">Siguiente</button>'}</div></div>`;
}

function gameMenu(g) {
  if (!S.ui.menu) return '';
  return `<div class="gmenu"><button data-a="g-save">💾 Guardar ahora</button><button data-a="g-export">⬇ Exportar partida (.json)</button><button data-a="g-snd">${S.settings.sound ? '🔊' : '🔈'} Sonido: ${S.settings.sound ? 'sí' : 'no'}</button><button data-a="g-anim">✨ Animaciones: ${S.settings.anim ? 'sí' : 'no'}</button><button data-a="g-big">🔠 Texto grande: ${S.settings.big ? 'sí' : 'no'}</button><button data-a="g-voice">${S.settings.voice ? '🔊' : '🔈'} Voz genérica en diálogos: ${S.settings.voice ? 'sí' : 'no'}</button><button data-a="g-ai">🤖 IA narrativa: ${S.settings.ai ? 'activada' : 'local'}</button><button data-a="g-tut">❓ Repetir tutorial</button><button data-a="g-exit">🏠 Salir al menú</button></div>`;
}

export function render() {
  document.body.classList.toggle('big', !!S.settings.big);
  document.body.classList.toggle('noanim', !S.settings.anim);
  const menu = $('menu'), game = $('game');
  if (S.screen === 'menu' || !S.g) {
    menu.hidden = false; game.hidden = true;
    setHTML(menu, menuView(), true);
    return;
  }
  menu.hidden = true; game.hidden = false;
  const g = S.g;
  document.body.classList.add('hub');
  document.body.classList.toggle('navc', !!S.ui.navCollapsed);
  { const c = g.defs[g.pid].color, k = parseInt(c.slice(1), 16), L = ((k >> 16) * 0.299 + ((k >> 8) & 255) * 0.587 + (k & 255) * 0.114); const R = document.documentElement.style; R.setProperty('--gold', c); R.setProperty('--gold2', 'color-mix(in srgb,' + c + ' 62%, #fff)'); R.setProperty('--onpc', L > 150 ? '#10141f' : '#fff'); }
  checkBreaking(g);
  try {
    setHTML($('hud'), hud(g) + gameMenu(g));
    setHTML($('dock'), ctxButton(g));
    const pn = panelOf();
    const loc3 = S.view === 'escena' && S.ui.hubMode === 'act' ? (S.ui.loc || 'sede') : null;
    const fresh = !!pn && S.ui.lastObj !== pn.obj; S.ui.lastObj = pn ? pn.obj : null;
    let inner = '';
    if (pn) { try { inner = pn.tab === '@home' ? inicioView(g) : pn.tab === '@act' ? actividadesView(g, !!loc3) : VIEWS[pn.tab](g); } catch (e) { console.error(e); inner = `<div class="panel"><div class="pb"><h3>Error al mostrar la vista</h3><p>${esc(e.message)}</p></div></div>`; } }
    const main = $('main');
        const html = `<div class="deskroot">${loc3 ? '' : deskView(g)}${pn ? (loc3 ? inner : officePanel(inner, pn, fresh && S.settings.anim, { negociaciones: g.pending.some(p => p.kind === 'pacto'), partido: g.party.coh < 40, congreso: g.congress.phase === 'investidura' })) : ''}</div>`;
    const prevKey = main.dataset.k; const key = pn ? pn.tab : 'desk'; main.dataset.k = key;
    if (setHTML(main, html, prevKey === key) && prevKey !== key) main.scrollTop = 0;
    S.ui.enter = false;
    if (!S.ui.stageOn) { S.ui.stageOn = true; Stage.init($('stage')); }
    const gpn = g.pending[0] && g.pending[0].kind === 'guided' && S.ui.gOpen !== g.pending[0].id ? g.pending[0] : null;
    const gwho = gpn ? GUIDED[gpn.gid].who(g) : null;
    Stage.sync(g, { office: officeOf(g), loc: loc3, guided: gwho ? { id: gpn.id, name: gwho.name, color: gwho.color, say: GUIDED[gpn.gid].title(g) } : null, zoom: pn ? pn.obj : S.ui.pcMenu ? 'pc' : null, pcMenu: S.ui.pcMenu });
    setHTML($('rail'), rail(g), true);
    let ov = '';
    if (S.scene) { const freshSc = S.ui.lastScene !== S.scene; S.ui.lastScene = S.scene; try { ov = `<div class="ov sc ${S.settings.anim && freshSc ? 'in' : 'still'}">${SCENES[S.scene.kind](g)}</div>`; } catch (e) { console.error(e); ov = `<div class="ov"><div class="card"><h2>Error en la escena</h2><p>${esc(e.message)}</p><button class="btn" data-a="sc-abort">Cerrar escena</button></div></div>`; } }
    else { const m = modal(g); if (m) ov = `<div class="ov ${ovKind(g)} ${S.settings.anim ? 'in' : ''}">${m}</div>`; }
    if (S.ui.breaking && !S.scene && !S.ui.phoneOpen) ov += breakingNews(g);
    ov += transitionOverlay();
    if (S.scene && S.ui.phoneOpen) ov += phoneFloat(g);
    ov += tutorial(g);
    const cb0 = document.querySelector('.cbody'), keep0 = cb0 ? { top: cb0.scrollTop, bottom: cb0.scrollHeight - cb0.scrollTop - cb0.clientHeight < 48 } : null;
    setHTML($('overlay'), ov, true);
    { const cb = document.querySelector('.cbody'); if (cb) { const key = cb.dataset.k; if (S.ui.chatKey !== key || !keep0 || keep0.bottom) cb.scrollTop = cb.scrollHeight; else cb.scrollTop = keep0.top; S.ui.chatKey = key; } else S.ui.chatKey = null; }
    animateCounts($('main')); typewriter($('overlay')); mountModels(document.body);
    // avisos nuevos
    const last = g.notifs.length ? g.notifs[g.notifs.length - 1].id : null;
    if (S.ui.seenN !== last) {
      const idx = g.notifs.findIndex(n => n.id === S.ui.seenN);
      const fresh = idx >= 0 ? g.notifs.slice(idx + 1) : g.notifs.slice(-2);
      fresh.slice(-3).forEach(n => toast(n.text, n.kind === 'urgent' ? 'urgent' : n.kind === 'warn' ? 'warn' : 'info'));
      S.ui.seenN = last;
    }
  } catch (e) { reportError(e); }
}
setRenderer(render);

// ---------- Eventos ----------
const setPath = (o, path, v) => { const ks = path.split('.'); let c = o; for (let i = 0; i < ks.length - 1; i++) c = c[ks[i]] ??= {}; c[ks[ks.length - 1]] = v; };
document.addEventListener('click', e => {
  const el = e.target.closest('[data-a]');
  if (!el || el.disabled || ['SELECT', 'INPUT', 'OPTION'].includes(el.tagName) || el.tagName === 'TEXTAREA') return;
  if (el.closest('.gmenu') === null && S.ui.menu && !el.closest('.hs.menu')) S.ui.menu = false;
  const fn = H[el.dataset.a];
  if (fn) { try { fn(el.dataset, el, e); } catch (err) { reportError(err); } }
});
document.addEventListener('change', e => {
  const el = e.target;
  if (el.dataset?.a && (el.tagName === 'SELECT' || el.type === 'range' || el.type === 'color' || el.type === 'checkbox')) { const fn = H[el.dataset.a]; if (fn) { try { fn(el.dataset, el, e); } catch (err) { reportError(err); } } }
  else if (el.dataset?.re) rerender();
  if (el.id === 'imp' && el.files[0]) importFile(el.files[0]);
});
document.addEventListener('input', e => {
  const el = e.target, d = el.dataset || {};
  if (d.b) S.ui.f[d.b] = el.value;
  if (d.m && S.menu.cfg) setPath(S.menu.cfg, d.m, el.type === 'range' || el.type === 'number' ? (el.value === '' ? '' : +el.value) : el.value);
  if (d.out) { const o = document.getElementById(d.out); if (o) o.textContent = el.type === 'range' && o.id.startsWith('o-res') ? Math.round(+el.value) + ' k€' : el.type === 'range' && /^o-al-/.test(o.id) ? el.value + '%' : el.value; }
  if (d.live && LIVE[d.live]) LIVE[d.live](el);
});
document.addEventListener('visibilitychange', () => { if (document.hidden) saveNow().catch(() => {}); });
window.addEventListener('error', e => { console.error(e.error || e.message); });

Object.assign(H, {
  'tut-next': () => { S.ui.tut++; rerender(); },
  'tut-skip': () => { S.ui.tut = -1; rerender(); },
  'g-tut': () => { S.ui.tut = 0; S.ui.menu = false; rerender(); },
  'g-save': () => { saveNow().then(() => toast('Partida guardada.', 'good')); S.ui.menu = false; rerender(); },
  'g-export': () => { exportJSON(S.g); S.ui.menu = false; rerender(); },
  'g-voice': () => { setSetting('voice', !S.settings.voice); rerender(); },
  'g-snd': () => { setSetting('sound', !S.settings.sound); rerender(); },
  'g-anim': () => { setSetting('anim', !S.settings.anim); rerender(); },
  'g-big': () => { setSetting('big', !S.settings.big); rerender(); },
  'g-ai': () => { setSetting('ai', !S.settings.ai); toast(S.settings.ai ? 'IA activada: si el servidor no responde, se usa el modo local.' : 'IA desactivada: modo local.', 'info'); rerender(); },
  'g-exit': async () => { await saveNow(); S.screen = 'menu'; S.g = null; S.scene = null; S.menu = { step: 'home', cfg: null }; S.ui.menu = false; await refreshSaves(); },
  'sc-abort': () => { S.scene = null; rerender(); },
});

// ---------- Reloj en tiempo real: pausa, x1, x2, x5, x20. Se detiene solo ante acontecimientos y escenas ----------
const PER_SEC = { 1: 15, 2: 30, 5: 75, 20: 300 }; // minutos de juego por segundo real
let lastDay = null;
setInterval(() => {
  const g = S.g;
  if (S.screen !== 'game' || !g || !S.clock.speed) return;
  if (S.scene || g.pending.length || S.ui.breaking || S.ui.result || S.ui.intentOpen || S.ui.phoneOpen || S.ui.daily || S.ui.talkMenu || S.ui.pg) return;
  try {
    const t0 = g.t;
    advance(g, new R(g), PER_SEC[S.clock.speed] / 2);
    if (lastDay !== null && g.t !== t0) { const h = g.stories[g.stories.length - 1]; if (h && g.t - h.t <= 1) toast(h.title, 'info'); }
    lastDay = g.t; autosave(); rerender();
  } catch (e) { S.clock.speed = 0; reportError(e); }
}, 500);

// ---------- Arranque ----------
window.SP = { S, H, act, render };
initParallax(); probeModels().then(() => render());
refreshSaves().then(() => render());
render();
{ const sp = document.getElementById('splash'); if (sp) { sp.style.opacity = 0; setTimeout(() => sp.remove(), 600); } }
