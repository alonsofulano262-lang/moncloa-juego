// RallyScene (mitin jugable: preparación → llegada → escenario → discurso → reacción → repercusión) y CrisisOverlay (sala de crisis por fases).
import { homeBonus } from '../../engine/profile.js';
import { S, act, toast, rerender, sfx } from '../../state.js';
import { H, spend, openScene, closeScene } from '../core.js';
import { esc, clamp, fmtN, trunc, uid, f1 } from '../../util.js';
import { PROVS } from '../../data/geo.js';
import { TOPICS, TOPIC } from '../../data/topics.js';
import { applyFx, story, career, teamBonus } from '../../engine/model.js';
import { analyze, evaluate, registerPromises, addHemeroteca, makeReactions, recordStance } from '../../engine/social.js';
import { advance } from '../../engine/time.js';
import { photoBg, btn, bar, sceneHud } from '../components.js';
import { ico, portrait } from '../art.js';
import { figure, hasFigure } from '../characters.js';
import { rallyImg } from '../../data/scenes.js';
import { fxChips } from '../shell.js';
import { startCine, stopCine } from './mitin.js';

export const VENUES = [{ id: 'sala', n: 'Pequeña sala de actos', cap: 400, cost: 8 }, { id: 'auditorio', n: 'Auditorio', cap: 1800, cost: 25 }, { id: 'plaza', n: 'Plaza al aire libre', cap: 4000, cost: 35 }, { id: 'congresos', n: 'Palacio de congresos', cap: 6000, cost: 55 }, { id: 'pabellon', n: 'Pabellón deportivo', cap: 9000, cost: 70 }, { id: 'estadio', n: 'Gran estadio', cap: 32000, cost: 180 }, { id: 'cierre', n: 'Mitin de cierre de campaña', cap: 60000, cost: 240, needsCampaign: true }];
export const GUESTS = [{ id: 'ninguno', n: 'Sin invitados', boost: 0, cost: 0 }, { id: 'local', n: 'Alcalde y cargos locales', boost: 0.12, cost: 5 }, { id: 'musica', n: 'Actuación musical', boost: 0.25, cost: 30 }, { id: 'aliado', n: 'Dirigente aliado', boost: 0.2, cost: 0 }];

/** Aforo esperado: depende de la fuerza real del partido, la ciudad, la movilización y la promoción. */
export function demandOf(g, p) {
  const prov = PROVS.find(x => x.id === p.prov), V = VENUES.find(v => v.id === p.venue), G = GUESTS.find(x => x.id === p.guest);
  const S0 = g.parties[g.pid], P = g.player;
  const dem = prov.el * 1000 * (S0.poll / 100) * 0.012 * (0.5 + P.mob / 100) * (0.6 + prov.urb * 0.6) * (1 + G.boost) * (1 + (p.promo / 100) * 0.5) * (g.campaign.active ? 1.25 : 0.85) * (0.8 + P.pop / 250) * homeBonus(g, prov.reg);
  return { demand: Math.round(dem), cap: V.cap };
}

export function startRally(g, r, opts = {}) {
  const top = PROVS.slice().sort((a, b) => b.seats - a.seats);
  openScene({ kind: 'rally', stage: 'prep', plan: { prov: 'madrid', venue: 'plaza', guest: 'ninguno', theme: Object.entries(g.issues).sort((a, b) => b[1].sal - a[1].sal)[0][0], promo: 30, ...opts }, top: top.map(p => p.id), res: null, speech: '' });
}

export function perform(g, r, sc, speech, emph) {
  const plan = sc.plan, prov = PROVS.find(x => x.id === plan.prov), V = VENUES.find(v => v.id === plan.venue), G = GUESTS.find(x => x.id === plan.guest);
  const cost = V.cost + G.cost + Math.round(plan.promo * 0.6);
  let c = cost; const res0 = Math.min(c, g.campaign.reserve.mitin || 0); g.campaign.reserve.mitin -= res0; c -= res0; g.party.budget -= c;
  const { demand, cap } = demandOf(g, plan), att = Math.min(cap, Math.round(demand * (0.85 + r.next() * 0.3))), fill = att / cap;
  const T = TOPIC[plan.theme];
  const base = { cercano: `Hoy quiero hablaros de ${T.label} con el corazón: conozco a las familias que lo sufren y no os voy a fallar. Gracias por estar aquí.`, propuestas: `Estas son mis propuestas en ${T.label}: datos, plazos y presupuesto. Me comprometo a cumplirlas en los próximos cien días.`, combativo: `Basta de excusas en ${T.label}: quienes llevan años mirando hacia otro lado deben dar explicaciones. Aquí hay alternativa.` }[emph];
  const text = speech && speech.trim().length > 12 ? speech.trim() : base;
  const A = analyze(text); if (!A.topics.length) { A.topics = [plan.theme]; A.stance[plan.theme] = 0; }
  const ev = evaluate(g, A, r, { scale: 0.9 + teamBonus(g, 'Campaña') * 0.2 });
  let incident = null;
  if (r.chance(0.16 + g.player.fatigue / 400)) incident = r.pick([{ k: 'lluvia', text: 'Empieza a llover y parte del público se marcha.', f: 0.85 }, { k: 'protesta', text: 'Un grupo de manifestantes interrumpe el acto con pitos.', f: 0.9 }, { k: 'sonido', text: 'Fallos de megafonía deslucen los primeros minutos.', f: 0.92 }]);
  const finalAtt = Math.round(att * (incident?.f ?? 1)), ff = finalAtt / cap;
  const applause = clamp(0.45 + ev.sentiment * 0.35 + ff * 0.25 + G.boost * 0.3, 0.05, 1);
  const f = clamp(finalAtt / 3000, 0.25, 3) * (0.6 + applause * 0.8);
  const fx = { pop: ev.sentiment * 1.1 * f, mob: 1 + f * 0.8, poll: 0.05 * f * (ev.sentiment >= 0 ? 1 : -0.5), cred: ev.fx.cred, rep: ev.sentiment * 0.5, press: ev.fx.press * 0.7, fat: 5, sat: 3 };
  applyFx(g, fx);
  g.campaign.prov[plan.prov] = clamp((g.campaign.prov[plan.prov] || 0) + 0.008 + 0.025 * ff * (0.5 + applause), 0, 0.18);
  recordStance(g, A, text); registerPromises(g, A, text, 'mitin'); addHemeroteca(g, text, 'Mitin', A, ev.sentiment > 0.2 ? 'bien' : ev.sentiment < -0.2 ? 'mal' : '');
  g.stats.rallies++;
  const posts = makeReactions(g, r, { text, A, sentiment: ev.sentiment, virality: clamp(0.2 + ff * 0.5, 0.1, 0.9), polar: 0.4 }).slice(0, 4); g.feed.unshift(...posts);
  const head = `${g.defs[g.pid].short} ${ff > 0.7 ? 'llena' : ff < 0.25 ? 'no logra llenar' : 'reúne a ' + fmtN(finalAtt) + ' personas en'} ${prov.n}${applause > 0.7 ? ': ovación al candidato' : applause < 0.35 ? ': frialdad en el recinto' : ''}`;
  story(g, head, { type: 'player', tone: ev.sentiment, topic: plan.theme, w: 1 + ff, party: g.pid });
  advance(g, r, 240, { stop: false });
  return { att: finalAtt, cap, fill: ff, applause, incident, fx, head, posts, text, sentiment: ev.sentiment, cost, prov: prov.n };
}

export function rallyView(g) {
  const sc = S.scene, p = sc.plan, prov = PROVS.find(x => x.id === p.prov), V = VENUES.find(v => v.id === p.venue);
  let body = '', bg = 'sala_prensa_azul';
  if (sc.stage === 'prep') {
    const { demand, cap } = demandOf(g, p), pct = Math.min(1, demand / cap);
    const cost = V.cost + GUESTS.find(x => x.id === p.guest).cost + Math.round(p.promo * 0.6);
    bg = rallyImg(pct * 0.5);
    body = `<h3>Preparación del acto</h3><div class="rgrid"><label>Ciudad<select data-a="ry-set" data-k="prov">${sc.top.map(id => `<option value="${id}" ${p.prov === id ? 'selected' : ''}>${esc(PROVS.find(x => x.id === id).n)}</option>`).join('')}</select></label>
      <label>Recinto<select data-a="ry-set" data-k="venue">${VENUES.map(v => `<option value="${v.id}" ${p.venue === v.id ? 'selected' : ''} ${v.needsCampaign && !g.campaign.active ? 'disabled' : ''}>${v.n} · aforo ${fmtN(v.cap)} · ${v.cost} k€</option>`).join('')}</select></label>
      <label>Invitados<select data-a="ry-set" data-k="guest">${GUESTS.map(v => `<option value="${v.id}" ${p.guest === v.id ? 'selected' : ''}>${v.n}${v.cost ? ' · ' + v.cost + ' k€' : ''}</option>`).join('')}</select></label>
      <label>Temática<select data-a="ry-set" data-k="theme">${TOPICS.map(t => `<option value="${t.id}" ${p.theme === t.id ? 'selected' : ''}>${t.label}</option>`).join('')}</select></label>
      <label>Promoción (${p.promo}%)<input type="range" min="0" max="100" value="${p.promo}" data-a="ry-set" data-k="promo"></label></div>
      <div class="forecast"><b>Previsión de asistencia: ${fmtN(demand)} personas de ${fmtN(cap)} de aforo.</b>${bar(pct * 100, { color: pct < 0.3 ? 'var(--bad)' : 'var(--ok)' })}<small>${pct < 0.25 ? 'Peligro de recinto vacío: elige un aforo menor o más promoción.' : pct > 0.95 ? 'Podrías llenar un recinto mayor.' : 'Aforo razonable para tu tirón actual.'} Coste total: ${cost} k€ (presupuesto ${f1(g.party.budget)} k€).</small></div>
      <div class="row end">${btn('Cancelar', 'ry-close')}${btn('Salir hacia el recinto', 'ry-next', {}, { cls: 'primary', dis: g.party.budget + (g.campaign.reserve.mitin || 0) < cost })}</div>`;
  } else if (sc.stage === 'cine') {
    return `<div class="scene rally cinestub"></div>`;
  } else if (sc.stage === 'arrive') {
    bg = 'congreso_exterior'; body = `<h3>Llegada al recinto</h3><p class="lead">Tu coche entra por la puerta trasera de ${esc(V.n.toLowerCase())} en ${esc(prov.n)}. Fuera se oyen cánticos y el equipo de seguridad habla por radio.</p><div class="flashes"></div><div class="row end">${btn('Entrar al escenario', 'ry-next', {}, { cls: 'primary' })}</div>`;
  } else if (sc.stage === 'backstage') {
    bg = 'camerino'; body = `<h3>Antesala</h3><p class="lead">Último repaso del discurso. ${esc(g.party.exec[2].who)} te avisa: «Hay ${fmtN(sc.pre.att)} personas dentro de un aforo de ${fmtN(V.cap)}».</p><div class="row end">${btn('Salir al escenario', 'ry-next', {}, { cls: 'primary' })}</div>`;
  } else if (sc.stage === 'speech') {
    const fill = sc.pre.att / V.cap; bg = rallyImg(fill);
    const mood = Math.round(clamp(0.45 + fill * 0.25 + (g.player.pop - 50) / 250, 0.1, 0.95) * 100);
    sc.hud = sceneHud({ badge: 'MITIN ELECTORAL', kind: 'rally', venue: `${ico('pin', 14)} ${esc(prov.n)}`, right: `Aplausos esperados: ${mood}% · ${fmtN(sc.pre.att)} asistentes (${Math.round(fill * 100)}% del aforo)`, q: '¿Qué mensaje quiere transmitir?', sub: `<small>Tema: ${esc(TOPIC[p.theme].label)}</small>`, opts: [{ a: 'ry-go', d: { e: 'cercano' }, t: 'Un mensaje cercano y emotivo' }, { a: 'ry-go', d: { e: 'propuestas' }, t: 'Propuestas concretas con plazos' }, { a: 'ry-go', d: { e: 'combativo' }, t: 'Un ataque directo a los rivales' }, { a: 'ry-go', d: { e: 'cercano', mine: 1 }, t: 'Mi propio discurso (texto de abajo)' }], free: `<textarea data-b="ry.speech" rows="1" placeholder="Escribe tu discurso con tus palabras…">${esc(S.ui.f['ry.speech'] || '')}</textarea>`, ticker: esc(g.stories[g.stories.length - 1]?.title || '') });
    body = '';
  } else {
    const R = sc.res; bg = rallyImg(R.fill);
    body = `<h3>${esc(R.head)}</h3><div class="cheers"><div><small>Asistencia</small><b>${fmtN(R.att)}</b>${bar(R.fill * 100)}</div><div><small>Aplausos</small>${bar(R.applause * 100, { color: 'var(--ok)' })}</div><div><small>Abucheos</small>${bar((1 - R.applause) * 40, { color: 'var(--bad)' })}</div></div>${R.incident ? `<p class="warnb">${esc(R.incident.text)}</p>` : ''}<div class="fxs">${fxChips(R.fx)}</div>
      <h4>Retransmisión y repercusión</h4><div class="posts">${R.posts.slice(0, 3).map((x, i) => `<div class="mini-post ${x.sentiment > 0 ? 'pos' : x.sentiment < 0 ? 'neg' : ''}" style="animation-delay:${i * 0.2}s"><b>${esc(x.name)}</b> <small>${esc(x.handle)}</small><p>${esc(trunc(x.text, 120))}</p></div>`).join('')}</div><div class="row end">${btn('Terminar el acto', 'ry-close', {}, { cls: 'primary' })}</div>`;
  }
  const rch = (sc.stage === 'speech' || sc.stage === 'res') && hasFigure(g.player.name, 'body') ? `<div class="rchar">${figure(g.player.name, { view: 'body', act: sc.stage === 'speech' ? 'mitin' : 'saludo', expr: sc.stage === 'res' && sc.res.applause < 0.35 ? 'preocupacion' : 'confianza', outfit: 'campana', speaking: sc.stage === 'speech', color: g.defs[g.pid].color, height: 230 })}</div>` : '';
  return `<div class="scene rally">${photoBg(bg)}${rch}<div class="sc-ui"><div class="sc-top"><b>${ico('mega', 20)} Acto electoral</b><span>${['prep', 'arrive', 'backstage', 'speech', 'res'].map((s, i) => `<i class="stp ${s === sc.stage || (s === 'res' && sc.stage === 'res') ? 'on' : ''}">${['Preparación', 'Llegada', 'Antesala', 'Discurso', 'Repercusión'][i]}</i>`).join('')}</span></div>${sc.stage === 'speech' ? sc.hud : `<div class="sc-body">${body}</div>`}${sc.stage === 'speech' || sc.stage === 'res' ? '<div class="flashlayer"></div>' : ''}</div></div>`;
}

// ---------- Sala de crisis ----------
export function startCrisisRoom(g, r) {
  const cr = g.crises.slice().sort((a, b) => b.sev - a.sev)[0];
  spend(g, r, 80);
  openScene({ kind: 'crisisroom', cid: cr?.id || null, title: cr?.title || 'un simulacro de emergencia', topic: cr?.topic || 'economia', round: 0, known: false, sev: cr ? cr.sev : 40, log: [], done: false });
}
const CR_ROUNDS = [
  { name: 'Evaluación inicial', text: (sc, g) => `Las primeras informaciones sobre ${sc.title} son contradictorias. ${sc.known ? `Tras el informe, la gravedad real es ${Math.round(sc.sev)}/100.` : `Los técnicos hablan de una gravedad entre ${Math.max(0, Math.round(sc.sev - 22))} y ${Math.min(100, Math.round(sc.sev + 22))}. No hay datos fiables todavía.`}`, opts: [{ k: 'informe', t: 'Pedir un informe técnico (cuesta tiempo)', d: 0, known: true, log: 'Obtienes datos fiables, aunque se pierde una hora clave.' }, { k: 'movilizar', t: 'Movilizar recursos de inmediato', d: -14, risk: 0.3, log: 'Los recursos llegan rápido.', ko: 'Parte del dispositivo se despliega donde no hacía falta.' }, { k: 'prensa', t: 'Comparecer ante la prensa para tranquilizar', d: -4, press: -1, log: 'Tu mensaje calma a la opinión pública.' }, { k: 'esperar', t: 'Esperar a tener más información', d: 6, press: 1.5, log: 'La falta de reacción se nota.' }] },
  { name: 'Respuesta coordinada', text: (sc, g) => `Aparecen nuevos actores: ${g.crises.length > 1 ? 'otra crisis compite por tus recursos' : 'las administraciones locales piden más medios'}. Un informe filtrado (sin confirmar) habla de «errores de coordinación».`, opts: [{ k: 'coordinar', t: 'Crear un gabinete de coordinación con todas las administraciones', d: -10, risk: 0.25, log: 'El gabinete ordena la respuesta.', ko: 'Las rivalidades políticas lo bloquean.' }, { k: 'plan', t: 'Aprobar un paquete de ayudas urgentes', d: -8, cost: true, log: 'Las ayudas alivian a los afectados.' }, { k: 'visitar', t: 'Visitar la zona afectada', d: -5, rep: 1.5, fat: 3, risk: 0.3, log: 'Tu presencia es muy valorada.', ko: 'La visita entorpece el trabajo de los equipos.' }, { k: 'culpar', t: 'Señalar responsabilidades ajenas', d: 4, press: 2, log: 'Divides la atención y no ayudas a resolverla.' }] },
  { name: 'Cierre y balance', text: sc => `La situación ${sc.sev < 35 ? 'empieza a estabilizarse' : 'sigue siendo delicada'}. Hay que decidir cómo cerrar esta fase.`, opts: [{ k: 'controlada', t: 'Declarar la situación bajo control', d: 0, final: 'declare' }, { k: 'mantener', t: 'Mantener el dispositivo y pedir paciencia', d: -6, final: 'keep' }, { k: 'delegar', t: 'Delegar en un comisionado y volver a tu agenda', d: 3, final: 'deleg' }] },
];
export function crisisView(g) {
  const sc = S.scene, rd = CR_ROUNDS[Math.min(sc.round, 2)];
  const body = sc.done ? `<h3>Balance de la reunión</h3>${sc.log.map(l => `<p>· ${esc(l)}</p>`).join('')}<p class="lead">${esc(sc.final)}</p><div class="row end">${btn('Salir de la sala de crisis', 'cr-close', {}, { cls: 'primary' })}</div>` : `<h3>${esc(rd.name)} <small>(ronda ${sc.round + 1}/3)</small></h3><p class="lead">${esc(rd.text(sc, g))}</p><div class="opts">${rd.opts.map((o, i) => `<button class="opt" data-a="cr-opt" data-i="${i}" ${o.k === 'informe' && sc.known ? 'disabled' : ''}>${esc(o.t)}</button>`).join('')}</div>`;
  return `<div class="scene crisis">${photoBg('sala_crisis')}<div class="sc-ui"><div class="sc-top"><b>${ico('alert', 20)} Sala de crisis</b><span>${esc(sc.title)} · la información es incompleta</span></div><div class="sc-body">${body}</div></div></div>`;
}

Object.assign(H, {
  'ry-set': (d, el) => { const v = d.k === 'promo' ? +el.value : el.value; S.scene.plan[d.k] = v; rerender(); },
  'ry-close': () => { stopCine(); closeScene(); },
  'ry-next': () => act((g, r) => {
    const sc = S.scene;
    if (sc.stage === 'prep') { spend(g, r, 40); const { demand, cap } = demandOf(g, sc.plan); sc.pre = { att: Math.min(cap, Math.round(demand * (0.85 + r.next() * 0.3))) }; sc.stage = 'cine'; startCine(g, sc); }
    else if (sc.stage === 'arrive') sc.stage = 'backstage'; else if (sc.stage === 'backstage') { sc.stage = 'speech'; sfx('applause'); }
  }),
  'ry-go': d => act((g, r) => { const sc = S.scene; const mine = d.mine ? S.ui.f['ry.speech'] : ''; sc.res = perform(g, r, sc, mine, d.e); sc.stage = 'res'; S.ui.f['ry.speech'] = ''; sfx(sc.res.applause > 0.5 ? 'applause' : 'notify'); }),
  'cr-opt': d => act((g, r) => {
    const sc = S.scene, o = CR_ROUNDS[Math.min(sc.round, 2)].opts[+d.i];
    const bad = o.risk && r.chance(o.risk); const dd = bad ? Math.abs(o.d) * 0.3 : o.d;
    if (o.known) sc.known = true; sc.sev = clamp(sc.sev + dd + r.norm() * 2);
    applyFx(g, { press: o.press || 0, rep: bad ? -0.5 : o.rep || 0, fat: o.fat || 1, cred: o.known ? 0.3 : 0, ...(o.cost ? { econ: { def: 0.05 } } : {}) });
    sc.log.push(`${CR_ROUNDS[sc.round].name}: ${o.t} → ${bad ? o.ko : o.log}`);
    if (o.final) { const c = g.crises.find(x => x.id === sc.cid); const ok = sc.sev < 38 || o.final === 'keep'; sc.final = o.final === 'declare' ? (sc.sev < 38 ? 'La crisis se da por controlada y la opinión pública lo agradece.' : 'Declarar el control era prematuro: la crisis rebrota en los medios.') : o.final === 'keep' ? 'Mantienes el dispositivo: más lento pero seguro.' : 'Delegas: la gestión continúa sin tu presencia.'; if (o.final === 'declare' && sc.sev >= 38) { applyFx(g, { cred: -2, press: 2.5 }); sc.sev += 8; } if (c) c.sev = clamp(sc.sev); sc.done = true; career(g, `Sala de crisis (${sc.title}): ${sc.final}`, 'crisis'); }
    else sc.round++;
    const c2 = g.crises.find(x => x.id === sc.cid); if (c2) c2.sev = clamp(sc.sev);
  }),
  'cr-close': () => closeScene(),
});
