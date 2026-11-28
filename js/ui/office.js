// Interfaz diegética: cada objeto del despacho abre su propia interfaz integrada (monitor, televisión, dossier, agenda, puerta, asesores)
// sobre el escenario, con zoom de cámara. Las vistas existentes se reutilizan dentro de estos marcos: no se pierde ninguna funcionalidad.
import { S, act, rerender, sfx } from '../state.js';
import { H } from './core.js';
import { esc } from '../util.js';
import { ico } from './art.js';
import { startTVViewer } from './scenes/extra.js';

export const OBJ = {
  pc: { n: 'Ordenador', sub: 'Situación del partido', ic: 'chart', tabs: [['partido', 'Partido', 'flag'], ['economia', 'Economía', 'chart'], ['campana', 'Campaña', 'mega'], ['mapa', 'Mapa electoral', 'map'], ['equipo', 'Equipo', 'user'], ['despacho', 'Asesores y legado', 'brief'], ['carrera', 'Carrera', 'crown']] },
  phone: { n: 'Teléfono', sub: 'Redes y negociaciones', ic: 'phone', tabs: [['redes', 'Redes sociales', 'chat'], ['negociaciones', 'Negociaciones', 'users'], ['@phone', 'Mensajes y llamadas', 'mail']] },
  tv: { n: 'Televisión', sub: 'Noticias, encuestas y actualidad', ic: 'tv', tabs: [['@home', 'Última hora', 'home'], ['medios', 'Actualidad', 'news'], ['encuestas', 'Encuestas', 'bars'], ['@tvv', 'Ver informativo', 'play']] },
  docs: { n: 'Documentos', sub: 'Objetivos y decisiones pendientes', ic: 'book', tabs: [['decisiones', 'Decisiones', 'book'], ['congreso', 'Congreso y leyes', 'scale'], ['gobierno', 'Gobierno', 'bld'], ['informes', 'Informes', 'bars']] },
  agenda: { n: 'Calendario', sub: 'Próximo acontecimiento', ic: 'cal', tabs: [['agenda', 'Calendario', 'cal'], ['@act', 'Lugares', 'pin']] },
  door: { n: 'Puerta del despacho', sub: 'Reuniones, desplazamientos y actos', ic: 'pin', tabs: [['@act', 'Salir del despacho', 'pin']] },
  staff: { n: 'Asesores', sub: 'Conversaciones y recomendaciones', ic: 'users', tabs: [['asesores', 'Asesores', 'users'], ['equipo', 'Equipo', 'user'], ['despacho', 'Legado', 'brief']] },
};

/** Objeto abierto ahora mismo (o null si se ve el despacho). */
export function panelOf() {
  if (S.view === 'escena') return S.ui.hubMode === 'act' ? { obj: 'door', tab: '@act' } : S.ui.hubMode === 'home' ? { obj: 'tv', tab: '@home' } : null;
  for (const [o, d] of Object.entries(OBJ)) if (d.tabs.some(t => t[0] === S.view)) return { obj: o, tab: S.view };
  return null;
}

/** Envuelve el contenido de una vista en el marco del objeto. */
export function officePanel(inner, { obj, tab }, fresh, alerts = {}) {
  const O = OBJ[obj];
  const tabs = O.tabs.length > 1 ? `<nav class="otabs">${O.tabs.map(([id, l, ic]) => `<button class="otab ${id === tab ? 'on' : ''} ${alerts[id] ? 'al' : ''}" data-a="ob-tab" data-t="${id}">${ico(ic, 15)}<span>${l}</span></button>`).join('')}</nav>` : '';
  return `<div class="obk" data-a="ob-close"></div><section class="opanel obj-${obj} ${fresh ? 'zin' : ''}"><header class="oh"><div class="ot"><span class="oi">${ico(O.ic, 20)}</span><div><b>${esc(O.n)}</b><small>${esc(O.sub)}</small></div></div>${tabs}<button class="oclose" data-a="ob-close" title="Volver al despacho (Esc)">${ico('home', 15)} Volver al despacho</button></header><div class="obody view" data-v="${tab}">${inner}</div><div class="ofoot"></div></section>`;
}

Object.assign(H, {
  'obj-go': d => { S.ui.notifOpen = false; const [k, v] = d.k.split(':'); if (k === 'view') { import('./core.js').then(m => m.go(v)); } else if (k === 'loc') { H['sc-go']({ id: v }); } else if (k === 'phone') { S.ui.phone = S.ui.phone || { app: null, thread: null }; S.ui.phone.app = 'msg'; S.ui.phone.thread = null; S.ui.phoneOpen = true; rerender(); } else if (k === 'sleep') H['t-sleep'](); },
  'ob-close': () => { S.ui.pcMenu = false; S.ui.phoneOpen = false; S.ui.phoneDown = false; sfx('whoosh', 0.25); S.view = 'escena'; S.ui.hubMode = 'desk'; S.ui.mapOpen = false; S.ui.enter = false; rerender(); },
  'ob-tab': d => {
    sfx('notify', 0.15); const t = d.t;
    if (t === '@phone') { S.ui.phoneOpen = true; S.ui.phone = S.ui.phone || { app: null, thread: null }; S.view = 'escena'; S.ui.hubMode = 'desk'; }
    else if (t === '@home') { S.view = 'escena'; S.ui.hubMode = 'home'; }
    else if (t === '@act') { S.view = 'escena'; S.ui.hubMode = 'act'; }
    else if (t === '@tvv') { act((g, r) => { S.view = 'escena'; S.ui.hubMode = 'desk'; startTVViewer(g, r); }); return; }
    else { S.view = t; }
    S.ui.enter = false; rerender();
  },
  'go-home': () => { S.view = 'escena'; S.ui.hubMode = 'home'; rerender(); },
  'go-act': () => { S.view = 'escena'; S.ui.hubMode = 'act'; rerender(); },
});
document.addEventListener('keydown', e => { if (e.key === 'Escape' && S.screen === 'game' && !S.scene && (panelOf() || S.ui.pcMenu || S.ui.phoneOpen)) { if (S.ui.phoneOpen) H['ph-close'](); else H['ob-close'](); } });

// Atajos: Espacio = avanzar día; 1-4 = elegir opción visible (conversación, entrevista, discurso, acontecimientos).
document.addEventListener('keydown', e => {
  if (S.screen !== 'game' || e.ctrlKey || e.metaKey || e.altKey) return; const t = e.target, tag = t && t.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
  if (/^[1-4]$/.test(e.key)) { for (const sel of ['.cn-chips button', '.tx-dlg .rsp', '.resp .rsp', '.opts .opt', '.react .opt']) { const b = [...document.querySelectorAll(sel)].filter(x => !x.disabled && x.offsetParent !== null); if (b.length) { const n = b[+e.key - 1]; if (n) { e.preventDefault(); n.click(); } return; } } }
  else if (e.key === ' ' && !S.scene && !S.ui.phoneOpen && !S.ui.result && !S.g.pending.length && !panelOf() && !S.ui.pcMenu && !S.ui.notifOpen) { const b = document.querySelector('.ctxbtn'); if (b) { e.preventDefault(); b.click(); } }
});
