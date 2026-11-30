// GameHUD, TimeController, SideMenu (contraíble) y EventTimeline: todos leen el estado real de la partida.
import { S } from '../state.js';
import { esc, f1, fmtK, fmtDate, fmtTime, weekday, WD, gtitle } from '../util.js';
import { roleLabel, playerIsPM, playerInGov } from '../engine/model.js';
import { postOf, postTitle } from '../engine/ranks.js';
import { LOC } from '../engine/world.js';
import { eName } from '../engine/time.js';
import { ico, portrait, partyLogo } from './art.js';
import { delta } from './components.js';
import { unreadCount } from '../engine/phone.js';
import { objectives } from '../engine/objectives.js';
import { arcOf } from '../engine/arc.js';
import { average } from '../engine/pollsters.js';
import { faceUrl } from '../data/characters.js';

export const LOGO = `<svg class="logo2" viewBox="0 0 48 40" width="40" height="34" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M4 16 24 4l20 12M7 16v18M15 16v18M24 16v18M33 16v18M41 16v18M3 36h42M6 16h36"/></svg>`;
export const cargo = g => gtitle(postOf(g) === 'secretario' && !playerInGov(g) ? 'Líder de la oposición' : postTitle(g), g.player.fem);

export function timeController(g) {
  const paused = S.clock.speed && (g.pending.length || S.scene || S.ui.breaking);
  return `<div class="tctl">${[[0, 'pause', 'Pausa'], [1, 'play', 'Velocidad normal'], [2, 'x2', 'Velocidad x2'], [5, 'x5', 'Velocidad x5'], [20, 'x20', 'Velocidad x20']].map(([s, ic, tt]) => `<button class="sp ${S.clock.speed === s ? 'on' : ''}" data-a="clk" data-s="${s}" title="${tt}">${ic.startsWith('x') ? ic : ico(ic, 15)}</button>`).join('')}<button class="sp wide" data-a="t-event" title="Avanzar hasta el próximo acontecimiento importante">${ico('ff', 15)}<span>Siguiente</span></button><button class="sp" data-a="t-sleep" title="Dormir hasta mañana">${ico('moon', 15)}</button>${paused ? '<em class="paused">en pausa</em>' : ''}</div>`;
}

export function hud(g) {
  const S0 = g.parties[g.pid], d = g.defs[g.pid];
  const hist = g.pollHist, old = hist[Math.max(0, hist.length - 5)]?.p[g.pid] ?? S0.poll, pv = average(g).avg[g.pid] ?? S0.poll, dv = pv - old;
  const notif = g.notifs.filter(n => n.id !== S.ui.notifSeen).length;
  const A = arcOf(g), ch = Math.max(1, A.ch || 1);
  const place = S.scene ? SCN[S.scene.kind] || 'Escena' : S.ui.loc && LOC[S.ui.loc] ? LOC[S.ui.loc].n : 'Despacho';
  const face = faceUrl(g.player.name);
  return `<div class="dsbar"><div class="brand">${ico('moncloa', 30)}<span>MONCLOA</span></div><div class="ctx">${esc(place)}<small>${esc(d.short)}</small></div>
    <div class="kp2"><div class="k" title="Promedio de las encuestadoras"><small>Voto (encuestas)</small><b>${f1(pv).replace('.', ',')}%<em class="${dv >= 0 ? 'up' : 'dn'}">${dv >= 0 ? '▲' : '▼'} ${f1(Math.abs(dv)).replace('.', ',')}</em></b></div>
    <div class="k"><small>Popularidad</small><b>${Math.round(g.player.pop)}%</b></div><div class="k"><small>Presupuesto</small><b class="${g.party.budget < 0 ? 'bad' : ''}">${fmtK(g.party.budget)}</b></div>
    <span class="sep"></span><span class="when">${WD[weekday(g.t)].slice(0, 3)}, ${fmtDate(g.t, true)} · <b>${fmtTime(g.m)}</b></span><span class="sep"></span>
    <div class="role"><span class="av0">${face ? `<img src="${face}" alt="">` : ico('user', 16)}</span><span>${esc(cargo(g))}</span></div>
    <div class="lvl" title="Capítulo ${ch} de 10 del modo historia"><span>Nivel ${ch}</span><i style="--p:${Math.round(ch * 10)}%"></i></div>
    <button class="ib" data-a="nf-toggle" title="Notificaciones y tiempo">${ico('alert', 20)}${notif ? `<b>${Math.min(notif, 9)}</b>` : ''}</button></div></div>${notifPanel(g)}`;
}
const SCN = { press: 'Rueda de prensa', debate: 'Debate electoral', night: 'Noche electoral', control: 'Sesión de control', bill: 'Congreso', ejec: 'Ejecutiva del partido', talk: 'Reunión privada', consejo: 'Consejo de Ministros', tvv: 'Televisión', rally: 'Mitin', crisisroom: 'Gestión de crisis' };

/** Barra inferior: solo el botón de avanzar día. */
export function dock(g) {
  return `<button class="btn primary nextday" data-a="t-day" title="Pasar un día">${ico('ff', 16)} Avanzar día</button>`;
}

function notifPanel(g) {
  if (!S.ui.notifOpen) return '';
  const urgent = g.pending.length + g.crises.length, nx = g.elections.next[0];
  const obj = objectives(g);
  return `<div class="notifp">${obj.length ? `<h4>Objetivos</h4><div class="objs">${obj.map(o => `<button class="obj" data-a="obj-go" data-k="${o.k}"><b>${esc(o.t)}</b><small>${esc(o.sub)}</small>${o.prog !== null ? `<i style="--p:${Math.round(o.prog * 100)}%"></i>` : ''}</button>`).join('')}</div>` : ''}<h4>Notificaciones</h4>${urgent ? `<p class="urgent"><small>Pendiente</small>${urgent} asunto${urgent > 1 ? 's' : ''} requiere${urgent > 1 ? 'n' : ''} tu atención.</p>` : ''}${g.notifs.slice(-6).reverse().map(n => `<p class="${n.kind}"><small>${fmtDate(n.t, true)}</small>${esc(n.text)}</p>`).join('') || '<p class="muted">Sin avisos.</p>'}
  ${nx ? `<p class="muted"><small>Próximas elecciones</small>${esc(eName(nx.type))}: ${fmtDate(nx.t, true)} (${Math.max(0, nx.t - g.t)} días)</p>` : ''}
  <div class="np-t"><span>Tiempo</span>${[[0, 'pause', 'Pausa'], [1, 'play', 'Normal'], [2, 'x2', 'x2'], [5, 'x5', 'x5'], [20, 'x20', 'x20']].map(([sp, ic, tt]) => `<button class="sp ${S.clock.speed === sp ? 'on' : ''}" data-a="clk" data-s="${sp}" title="${tt}">${ic.startsWith('x') ? ic : ico(ic, 14)}</button>`).join('')}<button class="sp" data-a="t-sleep" title="Dormir hasta mañana">${ico('moon', 14)}</button><button class="sp wide" data-a="t-event" title="Avanzar hasta el próximo acontecimiento">${ico('ff', 14)}<span>Hasta evento</span></button></div>
  <div class="row"><button class="mini" data-a="g-menu">${ico('gear', 14)} Ajustes y partida</button><button class="mini" data-a="nf-toggle">Cerrar</button></div></div>`;
}

const MAIN = [['despacho_hub', 'brief', 'Despacho'], ['escena', 'home', 'Panel'], ['actividades', 'pin', 'Actividades'], ['medios', 'news', 'Actualidad'], ['redes', 'chat', 'Redes sociales'], ['partido', 'flag', 'Partido'], ['congreso', 'scale', 'Congreso'], ['campana', 'mega', 'Elecciones'], ['gobierno', 'bld', 'Gobierno']];
const MORE = [['mapa', 'map', 'Mapa electoral'], ['economia', 'chart', 'Economía'], ['encuestas', 'bars', 'Encuestas'], ['negociaciones', 'users', 'Pactos'], ['agenda', 'cal', 'Agenda'], ['equipo', 'brief', 'Equipo'], ['carrera', 'crown', 'Carrera política'], ['despacho', 'user', 'Asesores y legado']];
export function nav(g) {
  const alert = { congreso: g.congress.phase === 'investidura', partido: g.party.coh < 40, negociaciones: g.pending.some(p => p.kind === 'pacto') };
  const cur = S.view === 'escena' ? (S.ui.hubMode === 'act' ? 'actividades' : S.ui.hubMode === 'home' ? 'escena' : 'despacho_hub') : S.view;
  const it = ([id, ic, l]) => `<button class="nv ${cur === id ? 'on' : ''} ${alert[id] ? 'al' : ''}" data-a="${id === 'actividades' ? 'go-act' : id === 'escena' ? 'go-home' : id === 'despacho_hub' ? 'go-desk' : 'go'}" data-v="${id}" title="${l}">${ico(ic, 22)}<em>${l}</em></button>`;
  return `<button class="nvt" data-a="nav-toggle" title="Contraer o expandir el menú"><span>${S.ui.navCollapsed ? '»' : '«'}</span></button>${MAIN.map(it).join('')}<hr>${MORE.map(it).join('')}`;
}

/** Línea de tiempo de la agenda de hoy (como en la referencia). */
export function eventTimeline(g) {
  const items = g.agenda.filter(a => !a.done && a.t === g.t).slice(0, 4).concat(g.agenda.filter(a => !a.done && a.t > g.t).slice(0, Math.max(0, 4 - g.agenda.filter(a => !a.done && a.t === g.t).length)));
  return `<div class="tline">${items.map((a, i) => `<div class="tl-i ${i === 0 ? 'now' : ''}"><time>${a.t === g.t ? fmtTime(a.m) : fmtDate(a.t, true).slice(0, 6)}</time><i></i><div><b>${esc(a.title)}</b><small>${a.t === g.t ? 'Hoy' : WD[weekday(a.t)]}</small></div></div>`).join('') || '<p class="muted">Sin compromisos próximos.</p>'}</div>`;
}
