// Reloj de la partida: horas, días, agenda, encuestas, rivales que actúan solos y calendario electoral.
import { clamp, uid, R, fmtDate, weekday, dom, monthOf, yearOf, sum, fmtTime } from '../util.js';
import { TOPIC } from '../data/topics.js';
import { FIRST } from '../data/content.js';
import { applyFx, normalizePolls, shiftPoll, notify, story, career, playerInGov, playerIsPM, rivalsOf, leaderName } from './model.js';
import { tickSocial, ensureTrend } from './social.js';
import { rollEvent, tickCrises, queueEvent } from './events.js';
import { monthlyEconomy, govPerformance, proposeReform, REFORMS } from './gov.js';
import { tickPhone } from './phone.js';
import { chatTick } from './chat.js';
import { tickPartiesAI } from './parties_ai.js';
import { arcTick } from './arc.js';
import { weekTick } from './week.js';
import { castTick } from './cast.js';
import { rankTick } from './ranks.js';
import { directorTick } from './stories.js';
import { checkPactDue, aiInvestitureStep, randomBill, budgetVote } from './congress.js';

const RIVAL_LINES = [
  '«Seguiremos exigiendo soluciones en {topic}: la gente no puede esperar más.»', '«Presentamos hoy nuestra propuesta sobre {topic}.»', '«{topic} es hoy la prioridad: basta de excusas.»',
  '«Los españoles merecen un debate serio sobre {topic}.»', '«Convocamos a los agentes sociales para hablar de {topic}.»',
];

export function seedWorld(g) {
  const r = new R(g);
  for (let i = 0; i < 4; i++) tickSocial(g, r);
  g.trends = [];
  const hot = Object.entries(g.issues).sort((a, b) => b[1].sal - a[1].sal).slice(0, 3);
  hot.forEach(([t, v], i) => ensureTrend(g, TOPIC[t].tags[0], t, 70 - i * 15));
  g.feed.forEach(f => (f.t = g.t - r.int(0, 1)));
  for (let w = 8; w >= 0; w--) g.pollHist.push({ t: g.t - w * 7, p: Object.fromEntries(Object.keys(g.parties).map(k => [k, +(g.parties[k].poll + (r.norm() * 0.25)).toFixed(2)])) });
  g.pollHist[g.pollHist.length - 1].p = Object.fromEntries(Object.keys(g.parties).map(k => [k, +g.parties[k].poll.toFixed(2)]));
  hot.forEach(([t], i) => story(g, `${TOPIC[t].label[0].toUpperCase() + TOPIC[t].label.slice(1)} domina la agenda política de la semana`, { type: i ? 'event' : 'gov', w: 1.2 - i * 0.2 }));
  story(g, `Encuesta: ${g.defs[Object.keys(g.parties).sort((a, b) => g.parties[b].poll - g.parties[a].poll)[0]].short} lidera la intención de voto`, { type: 'pollUp', w: 1 });
  planAgenda(g, r);
  const nx = g.elections.next[0];
  notify(g, `Empieza la partida. Próximas elecciones: ${nx ? nx.type + ' el ' + fmtDate(nx.t) : 'sin fecha'}.`, 'info');
}

// ---------- Agenda ----------
export function addAgenda(g, item) { const it = { id: uid(), done: false, mand: false, ...item }; g.agenda.push(it); g.agenda.sort((a, b) => a.t - b.t || a.m - b.m); return it; }
export function planAgenda(g, r) {
  const end = g.t + 21;
  for (let t = g.t; t <= end; t++) {
    const m = monthOf(t);
    const hasOpen = type => g.agenda.some(a => a.t === t && a.type === type);
    if (weekday(t) === 3 && m !== 7 && m !== 8 && !hasOpen('control')) addAgenda(g, { t, m: 9 * 60, type: 'control', title: 'Sesión de control al Gobierno', mand: false, soft: true, mins: 90 });
    if (weekday(t) === 4 && m !== 7 && m !== 8 && !hasOpen('votacion')) addAgenda(g, { t, m: 12 * 60, type: 'votacion', title: 'Pleno: votación de iniciativas', mand: false, soft: true, mins: 45, data: { bill: randomBill(g, r) } });
    if (weekday(t) === 1 && !hasOpen('ejecutiva')) addAgenda(g, { t, m: 10 * 60, type: 'ejecutiva', title: 'Comité ejecutivo del partido', mand: false, soft: true, mins: 60 });
  }
}

function trigger(g, item) {
  item.done = true;
  if (['eleccion'].includes(item.type)) g.pending.push({ id: uid(), kind: 'eleccion', etype: item.data.etype, item, t: g.t });
  else g.pending.push({ id: uid(), kind: 'agenda', item, t: g.t });
  notify(g, `Compromiso: ${item.title}`, 'urgent');
}

// ---------- Avance del tiempo ----------
export function advance(g, r, mins, { stop = true } = {}) {
  let left = mins, interrupted = false;
  while (left > 0) {
    if (stop && g.pending.length) { interrupted = true; break; }
    let step = Math.min(left, 60, 1440 - g.m);
    const next = g.agenda.filter(a => !a.done && !a.soft && a.t === g.t && a.m > g.m && a.m <= g.m + step).sort((x, y) => x.m - y.m)[0];
    if (next) step = next.m - g.m;
    g.m += step; left -= step;
    const h = g.m / 60;
    chatTick(g, r);
    g.player.fatigue = clamp(g.player.fatigue + (h < 7 ? -1.6 : 0.1) * (step / 60));
    if (next) { trigger(g, next); if (stop) left = 0; }
    if (g.m >= 1440) { g.m -= 1440; g.t++; dayTick(g, r); }
  }
  return interrupted;
}
/** Avanza hasta que haya un acontecimiento pendiente (máx. days días). */
export function advanceUntilEvent(g, r, days = 60) {
  const limit = g.t + days;
  while (g.t < limit && !g.pending.length) advance(g, r, 360);
  return g.pending.length > 0;
}
/** Duerme hasta la mañana siguiente (08:00). */
export function sleep(g, r) { const mins = g.m < 8 * 60 ? 8 * 60 - g.m : 1440 - g.m + 8 * 60; return advance(g, r, mins, { stop: false }); }

// ---------- Tick diario ----------
export function dayTick(g, r) {
  const P = g.player, S = g.parties[g.pid];
  P.satur *= 0.88; P.press *= 0.95;
  P.cred += (55 - P.cred) * 0.006; P.trust += (50 - P.trust) * 0.006; P.mob += (50 - P.mob) * 0.012; P.rep += (50 - P.rep) * 0.005;
  const popBase = clamp(28 + S.poll * 0.9 + (P.attrs.carisma - 50) * 0.2, 15, 75);
  P.pop += (popBase - P.pop) * 0.012;
  P.fatigue = clamp(P.fatigue);
  for (const k in g.issues) g.issues[k].sal += (0.3 - g.issues[k].sal) * 0.02;
  tickPolls(g, r);
  tickSocial(g, r);
  tickCrises(g, r);
  tickParty(g, r);
  tickPromises(g, r);
  tickRivals(g, r);
  tickPartiesAI(g, r);
  arcTick(g, r);
  weekTick(g, r);
  castTick(g, r);
  rankTick(g, r);
  tickPhone(g, r);
  P.scandal = Math.max(0, (P.scandal ?? 8) - 0.12);
  if (P.scandal > 50 && r.chance((P.scandal - 40) / 400)) { g.flags.hook = 'filtracion'; P.scandal -= 12; notify(g, 'Rumores sobre tu financiación empiezan a circular.', 'warn'); }
  tickAttack(g, r);
  directorTick(g, r);
  tickElectionsCalendar(g, r);
  if (g.congress.phase === 'investidura' && g.t >= g.congress.inv.deadline) {
    const res = aiInvestitureStep(g, r);
    if (res) g.pending.push({ id: uid(), kind: 'noticia', title: res.ok ? 'Investidura resuelta' : 'Investidura fallida', text: `${leaderName(g, res.cand)} ${res.ok ? 'consigue la investidura' : 'no logra la confianza de la Cámara'} (${res.rounds[res.rounds.length - 1].yes} sí / ${res.rounds[res.rounds.length - 1].no} no).`, t: g.t });
    else { g.congress.inv.deadline = g.t + 7; if (g.congress.inv.attempt >= 1 && !g.congress.inv.order.filter(c => !g.congress.inv.tried.includes(c) && c !== g.pid).length) g.congress.inv.attempt = 3; }
  }
  checkPactDue(g, r);
  // eventos aleatorios
  const p = 0.16 + g.gov.wear / 600 + (g.crises.length ? 0.02 : 0);
  if (!g.pending.some(x => x.kind === 'evento') && r.chance(p)) rollEvent(g, r);
  // desafío interno
  if (P.leaderOf && g.party.rival.sup > 55 && !g.pending.some(x => x.ev === 'crisis_interna') && (g.flags.lastLeadChall || 0) < g.t - 200 && r.chance(0.35)) { g.flags.lastLeadChall = g.t; queueEvent(g, r, 'crisis_interna'); }
  // agenda
  for (const a of g.agenda) if (!a.done && a.t < g.t) { a.done = true; a.missed = true; if (a.mand) { applyFx(g, { rep: -2, pop: -1 }); notify(g, `Has faltado a: ${a.title}.`, 'warn'); } }
  g.agenda = g.agenda.filter(a => a.t >= g.t - 6);
  if (g.t % 7 === 1 || g.agenda.filter(a => a.t >= g.t).length < 3) planAgenda(g, r);
  if (r.chance(0.1) && !g.agenda.some(a => a.type === 'entrevista' && a.t >= g.t)) {
    const fmt = r.pick([['tv', 'Entrevista en Nacional TV', 'tv'], ['radio', 'Tertulia en Radio Ágora', 'radio'], ['calle', 'Entrevista callejera de Canal 24', 'calle']]);
    addAgenda(g, { t: g.t + r.int(1, 3), m: r.int(10, 19) * 60, type: 'entrevista', title: fmt[1] + ' (invitación)', mins: 50, soft: true, data: { fmt: fmt[0] } });
  }
  // finanzas y gobierno
  if (g.gov.party) { g.gov.wear = clamp(g.gov.wear + 0.045 + (g.econ.unemp > g.econ.u0 + 1 ? 0.04 : 0) - govPerformance(g) * 0.03); }
  if (dom(g.t) === 1) { monthlyEconomy(g, r); g.party.budget -= 0; reviewBudget(g, r); }
  if (g.t % 7 === 0) { g.pollHist.push({ t: g.t, p: Object.fromEntries(Object.keys(g.parties).map(k => [k, +g.parties[k].poll.toFixed(2)])) }); if (g.pollHist.length > 400) g.pollHist.shift(); tickWeeklyStories(g, r); }
  // AI gov: aprobación de reformas de vez en cuando
  if (!playerInGov(g) && r.chance(0.012)) { const rf = r.pick(REFORMS); proposeReform(g, r, rf.id, g.gov.party); }
  // pactos que caducan
  g.pacts = g.pacts.filter(p => p.until >= g.t - 30);
  g.stories = g.stories.filter(s => g.t - s.t < 12);
  g.notifs = g.notifs.slice(-60);
  if (g.hemeroteca.length > 700) g.hemeroteca.splice(0, 100);
  if (g.campaign.active) g.campaign.dayActs = 0;
}

function tickPolls(g, r) {
  const P = g.player, gp = g.gov.party, perf = govPerformance(g);
  for (const id of Object.keys(g.parties)) {
    const S = g.parties[id];
    let target = S.fund + S.bonus;
    if (id === gp) target += perf * 1.8 - g.gov.wear * 0.035;
    else if (g.gov.partners.includes(id)) target += perf * 0.8 - g.gov.wear * 0.02;
    else if (S.poll > 8) target += g.gov.wear * 0.012;
    if (id === g.pid) {
      const k = P.leaderOf ? 1 : 0.35;
      target += k * ((P.pop - 50) * 0.04 + (P.cred - 55) * 0.022 + (P.trust - 50) * 0.012 + (g.party.coh - 58) * 0.02 - Math.max(0, P.press - 25) * 0.012);
    }
    S.poll += (target - S.poll) * 0.035 + r.norm() * 0.045 * (id === g.pid ? 1 : 1);
    S.poll = Math.max(0.08, S.poll);
    S.bonus *= 0.97; S.heat = Math.max(0, S.heat - 0.5);
    g.rivalry[id] = Math.max(0, (g.rivalry[id] || 0) - 0.4);
  }
  normalizePolls(g);
}

function tickParty(g, r) {
  const P = g.player, par = g.party, S = g.parties[g.pid];
  const trend = S.poll - S.fund;
  par.coh = clamp(par.coh + (60 - par.coh) * 0.01 + (trend > 0.3 ? 0.08 : trend < -0.3 ? -0.15 : 0));
  par.members = Math.max(500, Math.round(par.members * (1 + (P.pop - 50) * 0.00002 + trend * 0.0002)));
  if (P.leaderOf) par.rival.sup = clamp(par.rival.sup + (par.coh < 50 || trend < -0.4 ? 0.35 : par.coh > 65 ? -0.3 : -0.08) + (P.cred < 40 ? 0.1 : 0));
  par.leaderSup = clamp(0.35 * par.coh + 0.2 * P.pop + 0.15 * P.cred + 0.3 * 50 + trend * 4);
  par.factions[1].sup = clamp(par.factions[1].sup + (par.coh < 50 ? 0.1 : -0.05), 5, 60);
  par.factions[0].sup = 100 - par.factions[1].sup - par.factions[2].sup;
  if (r.chance(0.0006) && !g.flags.newParty) queueEvent(g, r, 'nuevo_partido');
}

function tickPromises(g, r) {
  for (const p of g.promises) {
    if (p.status === 'pendiente' && g.t > p.due + 30) {
      p.status = 'incumplida';
      applyFx(g, { cred: -4, press: 3, rep: -1.5 });
      notify(g, `Promesa incumplida: «${p.text.slice(0, 60)}…»`, 'warn');
      story(g, `La hemeroteca recuerda una promesa incumplida de ${g.defs[g.pid].short}`, { type: 'player', tone: -0.6, w: 1.1, party: g.pid });
    }
  }
}

function tickRivals(g, r) {
  if (!r.chance(0.5)) return;
  const rs = rivalsOf(g).slice(0, 6);
  const rid = r.weighted(rs, k => g.parties[k].poll);
  const hot = Object.entries(g.issues).sort((a, b) => b[1].sal - a[1].sal).slice(0, 3).map(x => x[0]);
  const tp = r.pick(hot);
  const d = g.defs[rid];
  g.feed.unshift({ id: uid(), t: g.t, m: r.int(480, 1200), persona: 'rival', name: 'Portavoz de ' + d.short + ' (ficticio)', handle: '@portavoz_' + d.short.toLowerCase().replace(/\W/g, ''), text: r.fresh(RIVAL_LINES, 'rl').replace('{topic}', TOPIC[tp].label), likes: r.int(200, 4000), sentiment: -1, partyId: rid, verified: true, ambient: true });
  g.parties[rid].bonus += r.norm() * 0.1 + (g.rivalry[rid] > 30 ? 0.05 : 0);
  if (g.rivalry[rid] > 40 && r.chance(0.3)) { applyFx(g, { press: 1.5, poll: -0.04 }); notify(g, `${d.short} intensifica su ofensiva contra ti.`, 'warn'); }
}

function tickWeeklyStories(g, r) {
  const h = g.pollHist; if (h.length < 3) return;
  const a = h[h.length - 1].p[g.pid], b = h[h.length - 3].p[g.pid];
  const d = a - b;
  if (Math.abs(d) > 0.5) story(g, d > 0 ? `${g.defs[g.pid].short} sube en las encuestas` : `${g.defs[g.pid].short} baja en las encuestas`, { type: d > 0 ? 'pollUp' : 'pollDown', w: 1.2, party: g.pid, tone: Math.sign(d), x: a.toFixed(1).replace('.', ','), d: Math.abs(d).toFixed(1).replace('.', ',') });
  if (g.gov.wear > 45) story(g, 'El desgaste del Gobierno se nota', { type: 'govWear', w: 0.8, party: g.gov.party });
}

/** Presupuestos anuales: en octubre el Gobierno presenta las cuentas; si es el jugador, decide él en la vista de Gobierno. */
function reviewBudget(g, r) {
  const m = monthOf(g.t), y = yearOf(g.t);
  if (m === 10 && g.gov.lastBudgetYear !== y) {
    if (playerIsPM(g)) { if (!g.pending.some(p => p.kind === 'presupuestos')) g.pending.push({ id: uid(), kind: 'presupuestos', t: g.t }); }
    else { const v = budgetVote(g, r); g.gov.lastBudgetYear = y; g.gov.budgetOK = v.ok; if (!v.ok) { g.gov.wear = clamp(g.gov.wear + 3); notify(g, 'El Congreso rechaza los presupuestos: se prorrogan.', 'info'); } else notify(g, 'El Congreso aprueba los Presupuestos Generales.', 'info'); }
  }
}

// ---------- Calendario electoral ----------
const ETYPE = { generales: 'Elecciones generales', europeas: 'Elecciones europeas', autonomicas: 'Elecciones autonómicas y municipales' };
export const eName = t => ETYPE[t] || t;
function tickElectionsCalendar(g, r) {
  const nx = g.elections.next[0];
  if (!nx) return;
  const days = nx.t - g.t;
  const camp = nx.type === 'generales' ? 15 : 10;
  if (days === camp && !g.campaign.active) {
    g.campaign.active = true; g.campaign.etype = nx.type;
    notify(g, `Arranca la campaña: ${eName(nx.type)} el ${fmtDate(nx.t)}.`, 'urgent');
    story(g, `Arranca la campaña de las ${eName(nx.type).toLowerCase()}`, { type: 'gov', w: 2 });
    if (nx.type === 'generales') {
      addAgenda(g, { t: nx.t - 7, m: 22 * 60, type: 'debate', title: 'Debate electoral a dos', mand: true, mins: 100, data: { format: 'dos' } });
      addAgenda(g, { t: nx.t - 4, m: 22 * 60, type: 'debate', title: 'Debate multipartidista', mand: true, mins: 100, data: { format: 'multi' } });
    }
  }
  if (days === 1) notify(g, 'Jornada de reflexión: mañana votan los españoles.', 'info');
  if (days === 0 && !g.agenda.some(a => a.type === 'eleccion' && a.t === g.t)) addAgenda(g, { t: g.t, m: 20 * 60, type: 'eleccion', title: `Noche electoral: ${eName(nx.type)}`, mand: true, mins: 180, data: { etype: nx.type } });
}

export function lastElectionAdvance(g, type) {
  const prevT = g.elections.next[0].t;
  g.elections.next.shift();
  const gap = type === 'generales' ? 1400 : type === 'europeas' ? 1826 : 1461;
  g.elections.next.push({ type, t: prevT + gap });
  g.elections.next.sort((a, b) => a.t - b.t);
  g.campaign.active = false; g.campaign.prov = {};
}

/** Ataque coordinado en redes: cuentas sospechosas amplifican un ataque. No todo ataque es realmente coordinado (información incompleta). */
function tickAttack(g, r) {
  const rv = rivalsOf(g)[0];
  if (g.flags.attack || !rv || !(g.rivalry[rv] > 30 || g.player.press > 55) || !r.chance(0.05)) return;
  const real = r.chance(0.6), tp = Object.entries(g.issues).sort((a, b) => b[1].sal - a[1].sal)[0][0];
  g.flags.attack = { pid: rv, t: g.t, real, topic: tp, done: false };
  for (let i = 0; i < 6; i++) g.feed.unshift({ id: uid(), t: g.t, m: 700 + i, persona: 'comunidad', name: 'Usuario' + r.int(1000, 9999), handle: '@' + r.pick(['patriota', 'verdad', 'despierta', 'ciudadano']) + r.int(10, 99), text: r.pick(['Esto es una vergüenza, dimisión ya. ' + TOPIC[tp].tags[0], 'Todos lo sabemos y nadie hace nada. ' + TOPIC[tp].tags[0], 'RT si estás harto de sus mentiras ' + TOPIC[tp].tags[0]]), likes: r.int(200, 2500), sentiment: -1, coord: true });
  ensureTrend(g, '#' + TOPIC[tp].label.split(' ')[0] + 'Gate', tp, 70);
  applyFx(g, { press: 3, pop: -0.5, sal: { [tp]: 0.05 } });
  notify(g, 'Una oleada de mensajes hostiles inunda las redes contra ti.', 'warn');
}
