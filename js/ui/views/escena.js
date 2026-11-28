// Pantalla principal: una escena visitable (aventura gráfica). Se adapta al acontecimiento del momento,
// muestra a las personas presentes y ofrece actividades contextuales. El mapa permite viajar entre localizaciones.
import { S, act, toast, rerender } from '../../state.js';
import { H, go, spend } from '../core.js';
import { esc, fmtDate, fmtTime, weekday, WD } from '../../util.js';
import { LOCS, LOC, canEnter, travelMins, people, activities, focus } from '../../engine/world.js';
import { applyFx, playerIsPM, career, leaderName } from '../../engine/model.js';
import { sleep, advance } from '../../engine/time.js';
import { sagaDef } from '../../engine/stories.js';
import { intentsFor, openTalk } from '../../engine/talk.js';
import { interpret } from '../../engine/intent.js';
import { backdrop, btn } from '../components.js';
import { ico, portrait } from '../art.js';
import { startPress } from '../scenes/press.js';
import { startEjecutiva, startControl, startBill } from '../scenes/parl.js';
import { startDebateScene } from '../scenes/debate.js';
import { startConsejo, startTVViewer } from '../scenes/extra.js';
import { inicioView } from './inicio.js';
import { deskView } from './despacho_hub.js';
import { startRally, startCrisisRoom } from '../scenes/rally.js';
import { sfx } from '../../state.js';

export const curLoc = () => S.ui.loc || 'sede';

export const escenaView = g => (S.ui.hubMode === 'act' ? actividadesView(g) : S.ui.hubMode === 'home' ? inicioView(g) : deskView(g));

export function actividadesView(g, overlay = false) {
  const id = curLoc(), L = LOC[id], F = focus(g);
  const ppl = people(g, id), acts = activities(g, id);
  const sagas = (g.sagas || []);
  const mood = p => (p.pid ? g.parties[p.pid].rel / 100 : 0.2);
  const here = ppl.map(p => `<button class="who" data-a="sc-person" data-id="${esc(p.id)}" title="${esc(p.role)}">${portrait(p.name, p.color, { size: 74, mood: mood(p) })}<b>${esc(p.name.split(' ').slice(0, 2).join(' '))}</b><small>${esc(p.role)}</small></button>`).join('');
  const actCards = acts.map(a => `<button class="acard ${a.primary ? 'pri' : ''}" data-a="sc-act" data-id="${a.id}"><span class="ic">${ico(a.ic, 26)}</span><b>${esc(a.t)}</b><small>${esc(a.d)}</small>${a.mins ? `<em>${a.mins} min</em>` : ''}</button>`).join('');
  const focusCard = `<div class="focus ${F.kind}"><span class="fk">${{ crisis: 'CRISIS', invest: 'INVESTIDURA', elec: 'CAMPAÑA', debate: 'DEBATE', saga: 'HISTORIA', calm: 'HOY' }[F.kind]}</span><h2>${esc(F.title)}</h2><p>${esc(F.text)}</p><div class="fa">${F.acts.map(a => `<button class="btn ${a.go === id ? '' : 'primary'}" data-a="sc-go" data-id="${a.go}">${esc(a.t)}${a.go === id ? ' (estás aquí)' : ''}</button>`).join('')}</div></div>`;
  const stories = sagas.length ? `<div class="sagas"><h4>Historias en curso</h4>${sagas.map(s => `<div class="sg"><b>${esc(s.title)}</b><small>Capítulo ${s.phase + 1} · ${esc((s.log[s.log.length - 1] || sagaDef(s.key).intro).slice(0, 70))}</small></div>`).join('')}</div>` : '';
  const map = S.ui.mapOpen ? mapHtml(g, id) : '';
  if (overlay) {
    const chips = ppl.map(p => `<button class="who mini2" data-a="sc-person" data-id="${esc(p.id)}" title="${esc(p.role)}">${portrait(p.name, p.color, { size: 40, mood: mood(p) })}<span><b>${esc(p.name.split(' ').slice(0, 2).join(' '))}</b><small>${esc(p.role)}</small></span></button>`).join('');
    return `<div class="locov"><div class="lo-top"><div class="loc"><small>${WD[weekday(g.t)]} ${fmtDate(g.t, true)} · ${fmtTime(g.m)}</small><h1>${esc(L.n)}</h1><span>${esc(L.tag)}</span></div><div class="lo-btns"><button class="mapbtn" data-a="sc-map">${ico('map', 20)}<b>Mapa</b></button><button class="oclose" data-a="ob-close">${ico('home', 15)} Volver al despacho</button></div></div>
      <div class="lo-left">${focusCard}<div class="lo-acts">${acts.map(a => `<button class="acard ${a.primary ? 'pri' : ''}" data-a="sc-act" data-id="${a.id}"><span class="ic">${ico(a.ic, 22)}</span><b>${esc(a.t)}</b><small>${esc(a.d)}</small>${a.mins ? `<em>${a.mins} min</em>` : ''}</button>`).join('')}</div></div>
      <div class="lo-bot">${chips ? `<span class="lo-h">Presentes · pulsa para hablar</span>${chips}` : '<span class="lo-h">No hay nadie aquí ahora.</span>'}</div>${map}</div>`;
  }
  return `<div class="stage">${backdrop(L.bd, g.defs[g.pid].color)}<div class="stage-shade"></div>
    <div class="stage-top"><div class="loc"><small>${WD[weekday(g.t)]} ${fmtDate(g.t, true)} · ${fmtTime(g.m)}</small><h1>${esc(L.n)}</h1><span>${esc(L.tag)}</span></div><button class="mapbtn" data-a="sc-map">${ico('map', 22)}<b>Mapa</b></button></div>
    <div class="stage-mid">${focusCard}${stories}</div>
    <div class="stage-bot"><div class="here">${here || '<p class="alone">No hay nadie aquí ahora.</p>'}</div><div class="acts2">${actCards}</div></div>${map}</div>`;
}

function mapHtml(g, cur) {
  const nodes = LOCS.map(l => { const lock = canEnter(g, l.id); const m = travelMins(cur, l.id); return `<g class="mn ${cur === l.id ? 'cur' : ''} ${lock ? 'lock' : ''}" data-a="sc-go" data-id="${l.id}" transform="translate(${l.x * 8} ${l.y * 4.6})"><circle r="${cur === l.id ? 16 : 12}"/><text y="30" text-anchor="middle">${esc(l.n.replace('Palacio de la ', '').replace('Palacio de ', '').replace(' de los Diputados', '').replace('Estudios de ', '').replace('Estudio de ', ''))}</text><title>${esc(l.n)}${lock ? ' — ' + esc(lock) : ' — ' + m + ' min'}</title></g>`; }).join('');
  const road = LOCS.map(l => `<line x1="${LOC.sede.x * 8}" y1="${LOC.sede.y * 4.6}" x2="${l.x * 8}" y2="${l.y * 4.6}"/>`).join('');
  return `<div class="mapov"><div class="mapcard"><div class="mh2"><h3>Mapa de localizaciones</h3><button class="mini" data-a="sc-map">Cerrar</button></div><svg viewBox="0 0 760 440" class="citymap"><rect width="760" height="440" rx="14" fill="#0c1430"/><path d="M0 300 Q200 260 380 330 T760 280" stroke="#1d2a55" stroke-width="22" fill="none"/><g class="roads">${road}</g>${nodes}</svg><p class="muted">Viajar cuesta tiempo. Los lugares con candado se desbloquean al progresar en tu carrera.</p></div></div>`;
}

function personMenu(g, tg) {
  const ints = intentsFor(tg);
  return { tg, ints };
}

const RUN = {
  comite: (g, r) => startEjecutiva(g, r),
  preparar: (g, r) => { spend(g, r, 90); g.player.prep = Math.min(100, (g.player.prep || 0) + 25); applyFx(g, { fat: 2 }); toast('Ensayas con tu equipo: llegas mejor preparado a tu próxima intervención.', 'good'); },
  ordenador: () => go('partido'), asesores: () => go('despacho'), descanso: (g, r) => { sleep(g, r); toast('Amanece.', 'info'); },
  consejo: (g, r) => startConsejo(g, r), leyes: () => { S.ui.tab.cg = 'leyes'; go('congreso'); }, economia: () => go('economia'),
  control: (g, r) => { const it = g.agenda.find(a => a.type === 'control' && a.t === g.t && !a.done); if (it) it.done = true; startControl(g, r); },
  votacion: (g, r) => { const it = g.agenda.find(a => a.type === 'votacion' && a.t === g.t && !a.done); if (it) { it.done = true; startBill(g, r, it.data.bill); } },
  iniciativas: () => go('congreso'), pasillos: () => toast('Fíjate en las personas presentes: pulsa sobre una para hablar con ella.', 'info'),
  debate: (g, r) => { const it = g.agenda.find(a => a.type === 'debate' && !a.done); if (it) it.done = true; startDebateScene(g, r, it?.data?.format || 'dos', 30, it?.data?.rival); },
  tv_larga: (g, r) => startPress(g, r, 'larga'), informativo: (g, r) => startTVViewer(g, r),
  entrenar: (g, r) => { spend(g, r, 100); g.player.prep = Math.min(100, (g.player.prep || 0) + 35); applyFx(g, { fat: 3 }); toast('Sesión de entrenamiento: ganas preparación para el próximo debate.', 'good'); },
  radio: (g, r) => startPress(g, r, 'radio'), tertulia: (g, r) => startPress(g, r, 'radio'),
  paseo: (g, r) => startPress(g, r, 'calle'),
  ciudadano: (g, r) => { const p = people(g, 'calle').find(x => x.kind === 'cit'); if (p) S.ui.talkMenu = p; },
  mitin: (g, r) => startRally(g, r),
  rueda: (g, r) => startPress(g, r, 'rueda'), declaracion: () => { S.ui.intentOpen = true; },
  mesa: () => go('negociaciones'), pactos: () => go('negociaciones'), planificar: () => { S.ui.tab.cp = 'marca'; go('campana'); }, seguimiento: () => go('mapa'),
  sala_crisis: (g, r) => startCrisisRoom(g, r),
  audiencia: (g, r) => { const pl = interpret(g, 'Quiero solicitar una audiencia con el rey'); S.ui.result = { title: pl.title, text: pl.run(g, r), fx: { rep: 1 }, bad: false }; },
  viaje: (g, r) => {
    advance(g, r, 2 * 1440, { stop: false });
    const good = r.chance(0.6);
    applyFx(g, good ? { rep: 2, cred: 1, pop: 0.5, press: -0.5, fat: 4 } : { rep: 0.6, press: 1.5, fat: 5 });
    career(g, 'Viaje oficial al extranjero.', 'diplomacia');
    S.ui.result = { title: 'Viaje oficial', text: good ? 'Cumbre fructífera: acuerdos comerciales y buena imagen exterior. (Simulación: los interlocutores son ficticios.)' : 'Cumbre fría: pocos avances y un titular incómodo sobre tus ausencias en el país.', fx: { rep: good ? 2 : 0.6 }, bad: !good };
  },
};

Object.assign(H, {
  'go-home': () => { S.view = 'escena'; S.ui.hubMode = 'home'; S.ui.enter = true; rerender(); },
  'go-act': () => { S.view = 'escena'; S.ui.hubMode = 'act'; S.ui.enter = true; rerender(); },
  'nav-toggle': () => { S.ui.navCollapsed = !S.ui.navCollapsed; rerender(); },
  'nf-toggle': () => { S.ui.notifOpen = !S.ui.notifOpen; if (!S.ui.notifOpen && S.g.notifs.length) S.ui.notifSeen = S.g.notifs[S.g.notifs.length - 1].id; rerender(); },
  'sc-map': () => { S.ui.mapOpen = !S.ui.mapOpen; rerender(); },
  'sc-go': d => act((g, r) => {
    const lock = canEnter(g, d.id);
    if (lock) { toast(lock, 'warn'); return; }
    if (d.id !== curLoc()) {
      const m = travelMins(curLoc(), d.id); advance(g, r, m, { stop: false });
      S.ui.trans = { id: d.id, title: LOC[d.id].n, sub: `${m} min de trayecto`, key: Math.random() }; S.ui.loc = d.id; sfx('whoosh');
      setTimeout(() => { S.ui.trans = null; rerender(); }, 1100);
    }
    S.ui.mapOpen = false; S.view = 'escena'; S.ui.hubMode = 'act';
  }),
  'sc-act': d => act((g, r) => { const f = RUN[d.id]; if (f) f(g, r); }),
  'sc-person': d => act((g, r) => {
    const p = people(g, curLoc()).find(x => x.id === d.id); if (!p) return;
    if (p.kind === 'press') { startPress(g, r, curLoc() === 'tv' ? 'tv' : curLoc() === 'radio' ? 'radio' : 'calle'); return; }
    S.ui.talkMenu = p;
  }),
  'tm-close': () => { S.ui.talkMenu = null; rerender(); },
  'tm-pick': d => act((g, r) => { const tg = S.ui.talkMenu; S.ui.talkMenu = null; openTalkScene(g, r, tg, d.i); }),
});
import { openTalkScene } from '../scenes/talk.js';

export function talkMenuModal(g) {
  const tg = S.ui.talkMenu, ints = intentsFor(tg);
  const rel = tg.pid ? g.parties[tg.pid].rel / 100 : 0.2;
  return `<div class="mdl"><div class="card talkmenu"><button class="mini x" data-a="tm-close">Cerrar</button><div class="tmh">${portrait(tg.name, tg.color, { size: 84, mood: rel })}<div><h2>${esc(tg.name)}</h2><p class="muted">${esc(tg.role)}</p></div></div><h4>¿Qué quieres hacer?</h4><div class="opts">${ints.map(i => `<button class="opt" data-a="tm-pick" data-i="${i.id}"><b>${esc(i.t)}</b> <em>${esc(i.d)}</em></button>`).join('')}</div></div></div>`;
}
