// DESPACHO: escenario permanente del juego. Los objetos (ordenador, móvil, televisión, documentos, calendario, puerta, asesores)
// son zonas interactivas sobre la foto; al pulsarlos se abre su interfaz integrada (ver ui/office.js). Todo lee el estado real.
import { RANKS, postOf } from '../../engine/ranks.js';
import { S, act, rerender, toast, sfx } from '../../state.js';
import { H, go } from '../core.js';
import { esc, f1, fmtK, fmtTime, clamp, trunc } from '../../util.js';
import { playerIsPM, leaderName } from '../../engine/model.js';
import { focus } from '../../engine/world.js';
import { ph, unreadCount } from '../../engine/phone.js';
import { photoBg, bar } from '../components.js';
import { ico, portrait } from '../art.js';
import { ASSETS } from '../../data/assets.js';
import { cargo } from '../hud.js';
import { openTalkScene } from '../scenes/talk.js';
import { ADVISOR_LINES } from '../../data/content.js';
import { TOPIC } from '../../data/topics.js';
import { challengeNow } from '../../engine/week.js';
import { dossierView } from '../castui.js';

// Cada despacho: imagen y posición del centro (%) y tamaño (% de ancho, alto) de cada objeto sobre la foto.
const OFFICES = {
  moncloa: { key: 'despacho_presidencial', n: 'Despacho presidencial · Moncloa', hs: { pc: [30, 58, 13, 18], phone: [43, 63, 6, 11], tv: [83, 34, 12, 24], docs: [22, 64, 11, 12], agenda: [55, 52, 8, 16], staff: [72, 72, 15, 26], door: [95, 55, 7, 44] } },
  lider: { key: 'despacho_biblioteca', n: 'Despacho del líder', hs: { pc: [16, 76, 13, 18], phone: [28, 72, 6, 11], tv: [20, 36, 12, 24], docs: [46, 70, 11, 12], agenda: [66, 40, 8, 16], staff: [62, 74, 15, 26], door: [95, 60, 7, 44] } },
  sede: { key: 'sede_interior', n: 'Sede del partido', hs: { pc: [66, 62, 13, 18], phone: [80, 70, 6, 11], tv: [60, 22, 12, 24], docs: [48, 62, 11, 12], agenda: [14, 38, 8, 16], staff: [18, 76, 15, 26], door: [95, 55, 7, 44] } },
};
export const officeOf = g => (playerIsPM(g) ? 'moncloa' : g.player.leaderOf && g.parties[g.pid].seats > 8 ? 'lider' : RANKS[postOf(g)]?.office || 'sede');
export const hotPos = (g, id) => OFFICES[officeOf(g)].hs[id];
const TIPS = {
  pc: ['Ordenador', 'Partido, economía, marketing y campañas'], phone: ['Teléfono móvil', 'Redes sociales, mensajes, llamadas y negociaciones'], tv: ['Televisión', 'Noticias, encuestas y acontecimientos nacionales'],
  docs: ['Documentos', 'Leyes, propuestas, informes y decisiones políticas'], agenda: ['Calendario', 'Agenda, mítines, debates y elecciones'], door: ['Puerta del despacho', 'Reuniones, desplazamientos y actos públicos'], staff: ['Asesores', 'Conversaciones, recomendaciones e información'],
};

export function meters(g) {
  const P = g.player; P.lobby ??= 50; P.scandal ??= 8;
  const media = Object.values(g.outlets).reduce((a, o) => a + o.favor, 0) / Object.keys(g.outlets).length;
  return [
    ['Imagen pública', P.rep, 'var(--ok)'], ['Relación con medios', clamp(50 + media / 1.2), '#e0457b'], ['Empresarios y lobbies', P.lobby, '#c9a24b'], ['Militancia', clamp(g.party.coh * 0.6 + P.mob * 0.4), '#7aa2ff'],
    ['Lealtad interna', g.party.leaderSup, '#b86bff'], ['Riesgo de escándalo', P.scandal, 'var(--bad)'], ['Credibilidad', P.cred, '#35c46f'], ['Confianza ciudadana', P.trust, '#16a085'],
  ];
}

const threadName = (g, id) => (id.startsWith('p:') ? leaderName(g, id.slice(2)) : id.startsWith('adv:') ? (g.team.find(x => 'adv:' + x.id === id)?.name || 'Asesor') : g.party.exec[0].who);
/** Luz del despacho según la hora del día. */
export const lightOf = g => { const h = g.m / 60; return h < 6.5 || h >= 21 ? 'night' : h < 8.5 ? 'dawn' : h < 17.5 ? 'day' : h < 20 ? 'dusk' : 'eve'; };

export function deskView(g) {
  const O0 = OFFICES[officeOf(g)];
  if (S.ui.intro && !S.ui.introT) S.ui.introT = setTimeout(() => { S.ui.intro = false; S.ui.introT = null; rerender(); }, 1700);
  const back = S.ui.pcMenu ? `<button class="stg-back" data-a="ob-close">${ico('home', 15)} Volver al despacho</button>` : '';
  const wk = S.ui.pcMenu ? null : challengeNow(g);
  const chip = wk ? `<div class="wkchip"><small>RETO DE LA SEMANA</small>${esc(wk.t)} <em>· ${wk.left > 1 ? `quedan ${wk.left} días` : 'último día'}</em><i style="--p:${Math.round(wk.p * 100)}%"></i></div>` : '';
  return `<div class="desk three">${S.ui.intro ? `<div class="deskintro"><small>${esc(cargo(g))}</small><h1>${esc(O0.n)}</h1></div>` : ''}${back}${chip}</div>`;
}

/** Informes (documentos sobre la mesa): indicadores de imagen y reputación. */
export function informesView(g) {
  return `<div class="panel"><div class="pb"><h3>Informes del gabinete</h3><div class="meters">${meters(g).map(([l, v, c]) => `<div class="mt"><span>${l}</span>${bar(v, { color: c })}<b>${Math.round(v)}</b></div>`).join('')}</div><small class="muted">Financiación del partido: ${fmtK(g.party.budget)} · Intención de voto ${f1(g.parties[g.pid].poll)}%</small></div></div>`;
}
/** Asesores: recomendaciones e información. */
export function asesoresView(g) {
  const adv = g.team.filter(t => t.hired); const topic = Object.entries(g.issues).sort((a, b) => b[1].sal - a[1].sal)[0][0];
  return `<div class="panel"><div class="pb"><h3>Tu entorno</h3>${dossierView(g)}</div></div><div class="panel"><div class="pb"><h3>Asesores</h3><p class="muted">Asunto del momento: <b>${esc(TOPIC[topic].label)}</b>. No coinciden entre sí y pueden equivocarse.</p>${adv.map(a => `<div class="advr">${portrait(a.name, '#2f7bbf', { size: 54 })}<div><b>${esc(a.name)}</b> <small>${esc(a.role)} · ${esc(a.style)}</small><p>«${esc(ADVISOR_LINES[a.style][(g.t + a.id.charCodeAt(1)) % 2].replace('{topic}', TOPIC[topic].label))}»</p></div><button class="btn" data-a="dk-adv" data-id="${a.id}">Hablar</button></div>`).join('') || '<p class="muted">Sin asesores: contrátalos en la pestaña Equipo.</p>'}<div class="row"><button class="btn primary" data-a="it-open">${ico('spark', 16)} ¿Qué quieres hacer? (acción libre)</button></div></div></div>`;
}

export function deskPanel(g) {
  const p = S.ui.deskPanel; if (p !== 'urgent') return '';
  const F = focus(g);
  const body = `<h2>Urgente</h2><p class="lead">${esc(F.title)}</p><p>${esc(F.text)}</p>${g.crises.map(c => `<div class="mt"><span>${esc(c.title)}</span>${bar(c.sev, { color: 'var(--bad)' })}<b>${Math.round(c.sev)}</b></div>`).join('')}<div class="row">${F.acts.map(a => `<button class="btn primary" data-a="dk-loc" data-id="${a.go}">${esc(a.t)}</button>`).join('')}</div>`;
  return `<div class="mdl"><div class="card deskp"><button class="mini x" data-a="dk-close">Cerrar</button>${body}</div></div>`;
}

const OPEN = { pc: () => go('partido'), tv: () => { S.view = 'escena'; S.ui.hubMode = 'home'; S.ui.enter = true; rerender(); }, docs: () => go('decisiones'), agenda: () => go('agenda'), staff: () => go('asesores'), door: () => { S.view = 'escena'; S.ui.hubMode = 'act'; S.ui.mapOpen = false; S.ui.enter = true; rerender(); } };
Object.assign(H, {
  'pc-tile': d => { S.ui.pcMenu = false; sfx('notify', 0.2); go(d.v); },
  'go-desk': () => { S.ui.pcMenu = false; S.view = 'escena'; S.ui.hubMode = 'desk'; S.ui.enter = true; rerender(); },
  dk: d => {
    sfx(d.id === 'phone' ? 'ring' : 'whoosh', 0.3);
    if (d.id === 'phone') { S.ui.phoneOpen = true; S.ui.phone = S.ui.phone || { app: null, thread: null }; rerender(); }
    else if (d.id === 'urgent') { S.ui.deskPanel = 'urgent'; rerender(); }
    else if (d.id === 'pc') { S.ui.pcMenu = true; rerender(); }
    else OPEN[d.id]();
  },
  'dk-close': () => { S.ui.deskPanel = null; rerender(); },
  'dk-go': d => { S.ui.deskPanel = null; go(d.v); },
  'dk-loc': d => { S.ui.deskPanel = null; H['sc-go']({ id: d.id }); },
  'dk-adv': d => act((g, r) => { const a = g.team.find(t => t.id === d.id); openTalkScene(g, r, { id: 'adv:' + a.id, name: a.name, role: a.role, color: '#2f7bbf', kind: 'adv' }, 'consejo'); }),
});
