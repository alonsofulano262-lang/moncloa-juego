// Estado de la partida y funciones núcleo: creación, efectos, encuestas.
import { clamp, sum, uid, R, dayNum, avg, gtxt } from '../util.js';
import { PARTIES, PRESETS, SEATS0, ATTRS } from '../data/parties.js';
import { TOPIC_IDS } from '../data/topics.js';
import { OUTLETS } from '../data/content.js';
import { initGov, formGovernmentFor } from './gov.js';

export const AREAS = ['sanidad', 'educacion', 'vivienda', 'seguridad', 'defensa', 'inmigracion', 'energia', 'agricultura', 'pensiones', 'transporte', 'empleo', 'exterior', 'infraestructuras'];

export const TEAM_POOL = [
  { id: 't1', name: 'Marina Cuesta', role: 'Comunicación', style: 'moderado', skill: 72, cost: 12 },
  { id: 't2', name: 'Dídac Roca', role: 'Estrategia', style: 'agresivo', skill: 78, cost: 14 },
  { id: 't3', name: 'Paloma Sanz', role: 'Redes sociales', style: 'populista', skill: 70, cost: 9 },
  { id: 't4', name: 'Julián Arce', role: 'Economía', style: 'tecnocratico', skill: 80, cost: 13 },
  { id: 't5', name: 'Noa Valdés', role: 'Campaña', style: 'populista', skill: 66, cost: 8 },
  { id: 't6', name: 'Ernesto Gil', role: 'Negociación', style: 'moderado', skill: 74, cost: 11 },
];

const MOOD0 = { vivienda: .6, sanidad: .5, educacion: .3, economia: .1, impuestos: -.1, inmigracion: .25, pensiones: .5, empleo: .3, energia: .2, seguridad: .3, territorial: 0, corrupcion: .5, exterior: 0, igualdad: .3, agricultura: .3, clima: .2 };
const POL0 = { territorial: .9, inmigracion: .85, igualdad: .6, seguridad: .5, impuestos: .5, clima: .45, corrupcion: .4 };

export const ideoDist = (a, b) => Math.sqrt(1 * (a[0] - b[0]) ** 2 + 1 * (a[1] - b[1]) ** 2 + 1.2 * (a[2] - b[2]) ** 2) / 3.58;

export function newDefs(cfg, preset) {
  const defs = {};
  for (const [id, p] of Object.entries(PARTIES)) {
    const ld = p.leaders.find(l => l.name === preset.leaders?.[id]) || p.leaders[0];
    defs[id] = { id, name: p.name, short: p.short, color: p.color, ideo: [...p.ideo], scope: p.scope, regions: p.regions || null, tx: p.tx || 0, style: p.style, leader: ld.name, attrs: { ...ld.a }, alt: p.leaders.map(l => l.name) };
  }
  if (cfg.custom) {
    const c = cfg.custom;
    defs.MIO = { id: 'MIO', name: c.name, short: c.short, color: c.color, ideo: c.ideo, scope: 'nacional', regions: null, tx: 0, style: c.style || 'firme', leader: c.leaderName || cfg.playerName, attrs: cfg.attrs, alt: [], custom: true };
  }
  return defs;
}

export function createGame(cfg) {
  const preset = PRESETS.find(p => p.id === cfg.preset) || PRESETS[0];
  const seed = (cfg.seed | 0) || 12345;
  const g = {
    v: 1, id: uid(), name: cfg.name || 'Partida', seed, rng: seed, diff: cfg.diff ?? 1, preset: preset.id, created: Date.now(),
    t: preset.t, m: 9 * 60, defs: newDefs(cfg, preset), parties: {}, epoch: 0,
  };
  // Partidos
  const polls = { ...preset.polls, ...(cfg.polls || {}) };
  if (cfg.custom) polls.MIO = 2.5;
  for (const id of Object.keys(g.defs)) {
    g.parties[id] = { poll: polls[id] ?? 0.3, seats: SEATS0[id] ?? 0, rel: 0, disc: Math.round(avg(Object.values(g.defs[id].attrs).slice(6, 7)) || 75), fund: polls[id] ?? 0.3, bonus: 0, heat: 0 };
  }
  if (cfg.custom) { g.parties.MIO.seats = 0; if (cfg.role === 'diputado') { g.parties.MIO.seats = 1; g.parties.OTROS.seats = Math.max(0, g.parties.OTROS.seats - 1); } }
  normalizePolls(g);
  // Jugador
  const pid = cfg.custom ? 'MIO' : cfg.partyId;
  const def = g.defs[pid];
  const created = cfg.leaderChoice === 'self' || cfg.custom;
  const role = cfg.role || 'oposicion';
  const L = PARTIES[pid]?.leaders.find(l => l.name === cfg.leaderChoice);
  const attrs = created ? { ...(cfg.attrs || {}) } : { ...(L?.a || def.attrs) };
  const leaderOf = role !== 'diputado';
  const name = created ? cfg.playerName || 'Jugador' : cfg.leaderChoice || def.leader;
  if (leaderOf) { def.leader = name; def.attrs = { ...attrs }; }
  const pollP = g.parties[pid].poll;
  g.player = {
    name, partyId: pid, role, leaderOf, attrs, pop: clamp(attrs.popularidad * (role === 'diputado' ? 0.6 : 1)), cred: 55, rep: attrs.reputacion, mob: attrs.movilizacion * 0.85, trust: 50, press: 22, fatigue: 8, satur: 5,
    followers: Math.round((created ? 30000 : 60000 + attrs.popularidad * 9000 + attrs.carisma * 7000) * (0.6 + pollP / 40)), startT: g.t, created,
  };
  g.pid = pid;
  // Partido interno
  const members = Math.round(4000 + pollP * 7000);
  g.party = {
    members, youth: Math.round(members * 0.12), coh: 62, budget: Math.round(500 + pollP * 60), income: Math.round(25 + pollP * 5), hqs: 6 + Math.round(pollP / 2), leaderSup: 70,
    factions: [{ id: 'of', name: 'Oficialistas', sup: 55 }, { id: 'cr', name: 'Críticos', sup: 25 }, { id: 'rn', name: 'Renovadores', sup: 20 }],
    rival: { name: new R(g).pick(['Ramón Casal', 'Berta Olmos', 'Eusebio Vidal', 'Carlota Mena']), sup: 18, since: g.t },
    exec: [
      { n: 'Secretaría de Organización', who: 'Ana Belmonte', loy: 78, skill: 70 }, { n: 'Secretaría de Comunicación', who: 'Víctor Lamas', loy: 66, skill: 72 },
      { n: 'Secretaría de Acción Electoral', who: 'Gloria Pineda', loy: 72, skill: 68 }, { n: 'Secretaría de Política Territorial', who: 'Iker Sarasola', loy: 60, skill: 64 },
    ],
    lastCongress: g.t - 400, primarias: null, congressCount: 0,
  };
  if (!leaderOf) g.party.leaderSup = 80;
  // Equipo
  g.team = TEAM_POOL.map((m, i) => ({ ...m, hired: i < 4 }));
  // Temas
  g.issues = {};
  for (const id of TOPIC_IDS) g.issues[id] = { sal: preset.issues?.[id] ?? 0.3, mood: MOOD0[id] ?? 0, pol: POL0[id] ?? 0.25 };
  // Medios
  g.outlets = Object.fromEntries(OUTLETS.map(o => [o.id, { favor: Math.round(clamp(-(Math.abs(o.ideo - def.ideo[0]) - 0.5) * 60, -60, 40) + (o.id === 'nacionaltv' ? 5 : 0)) }]));
  // Economía y gobierno
  g.econ = { ...preset.econ, cycle: 0, hist: [] };
  const rr = new R(g);
  for (let i = 12; i >= 1; i--) g.econ.hist.push({ t: g.t - i * 30, gdp: +(g.econ.gdp + rr.norm() * 0.2).toFixed(2), infl: +(g.econ.infl + rr.norm() * 0.25).toFixed(2), unemp: +(g.econ.unemp + i * 0.04).toFixed(2), def: +(g.econ.def + rr.norm() * 0.1).toFixed(2), house: +(g.econ.house - i * 0.05).toFixed(2), debt: +(g.econ.debt + rr.norm() * 0.1).toFixed(1), wages: +(g.econ.wages + rr.norm() * 0.1).toFixed(2) });
  g.gov = { party: preset.gov, partners: [...preset.partners], pm: preset.pm, since: g.t - 15, wear: 18, ministers: {}, areas: {}, tax: 38, budgetOK: false, effects: [], reforms: [], laws: [], legacy: 0, lastBudgetYear: 0 };
  initGov(g);
  // Memoria política (debe existir antes de formar gobiernos)
  Object.assign(g, {
    stance: {}, promises: [], hemeroteca: [], posts: [], feed: [], trends: [], pending: [], crises: [], agenda: [], notifs: [], stories: [], career: [], pacts: [], pollHist: [], contr: [],
    used: {}, rivalry: {}, laws: [], news: [], flags: {}, stats: { posts: 0, press: 0, rallies: 0, debates: 0, votes: 0 },
    congress: { phase: 'normal', inv: null, history: [], lastSeatsT: g.t },
    campaign: { active: false, slogan: '', c1: def.color, c2: '#ffffff', program: {}, prov: {}, reserve: { mitin: 0, tv: 0, digital: 0, carteles: 0, afiliados: 0 }, acts: [], dayActs: 0 },
    elections: { next: [], history: [] }, over: null,
  });
  // Gobierno de partida: coalición del escenario + apoyos parlamentarios habituales
  formGovernmentFor(g, preset.gov);
  g.gov.partners = [...preset.partners]; g.gov.pm = preset.pm; g.gov.since = g.t - 15; g.gov.wear = 18;
  g.gov.supporters = (g.gov.supporters || []).filter(s => !preset.partners.includes(s));
  g.pacts = g.pacts.filter(p => !preset.partners.includes(p.partyId));
  // Rol inicial
  const govP = g.gov.party;
  if (role === 'presidente' && govP !== pid) formGovernmentFor(g, pid, true);
  if (role === 'oposicion' && (govP === pid || g.gov.partners.includes(pid))) {
    const alt = Object.keys(g.parties).filter(k => k !== pid && !g.gov.partners.includes(k) && k !== govP).sort((a, b) => g.parties[b].seats - g.parties[a].seats)[0];
    formGovernmentFor(g, alt, true);
  }
  if (role === 'presidente') g.gov.pm = name;
  scheduleElections(g, role);
  g.career.push({ t: g.t, kind: 'inicio', text: `Comienza tu trayectoria como ${roleLabel(role)} de ${def.short}.` });
  return g;
}

export const roleLabel = r => ({ diputado: 'diputado', oposicion: 'líder de la oposición', candidato: 'candidato electoral', presidente: 'presidente del Gobierno' }[r]);

export function scheduleElections(g, role) {
  const e = [];
  const add = (type, t, extra) => { if (t > g.t) e.push({ type, t, ...extra }); };
  if (role === 'candidato') add('generales', g.t + 54);
  else add('generales', dayNum(2027, 9, 12) > g.t ? dayNum(2027, 9, 12) : g.t + 400);
  add('europeas', dayNum(2024, 6, 9)); add('autonomicas', dayNum(2027, 5, 23)); add('europeas', dayNum(2029, 6, 7));
  e.sort((a, b) => a.t - b.t);
  g.elections.next = e;
}

// ---------- Efectos sobre la partida ----------
export function applyFx(g, fx, k = 1, who = 'player') {
  if (!fx) return;
  const P = g.player;
  const dm = [1.15, 1, 0.85][g.diff] ?? 1;
  const eff = (1 - clamp((P.fatigue - 60) / 100, 0, 0.4)) * (1 - clamp(P.satur / 180, 0, 0.5)); // cansancio y saturación mediática recortan lo positivo
  const sc = v => { v *= k; return v > 0 ? v * dm * eff : v / dm; };
  const sc2 = v => (v * k > 0 ? v * k * dm : (v * k) / dm);
  if (fx.pop) P.pop = clamp(P.pop + sc(fx.pop));
  if (fx.cred) P.cred = clamp(P.cred + sc(fx.cred));
  if (fx.rep) P.rep = clamp(P.rep + sc(fx.rep));
  if (fx.mob) P.mob = clamp(P.mob + sc(fx.mob));
  if (fx.trust) P.trust = clamp(P.trust + sc(fx.trust));
  if (fx.press) P.press = clamp(P.press + (fx.press * k > 0 ? fx.press * k / dm : fx.press * k * dm));
  if (fx.fat) P.fatigue = clamp(P.fatigue + fx.fat * k);
  if (fx.sat) P.satur = clamp(P.satur + fx.sat * k);
  if (fx.coh) g.party.coh = clamp(g.party.coh + sc2(fx.coh));
  if (fx.budget) g.party.budget += fx.budget * k;
  if (fx.members) g.party.members = Math.max(100, Math.round(g.party.members + fx.members * k));
  if (fx.poll) { const dp = sc(fx.poll) * (P.leaderOf ? 1 : 0.35); shiftPoll(g, g.pid, dp); g.parties[g.pid].fund = Math.max(0.1, g.parties[g.pid].fund + dp * 0.3); }
  if (fx.bonus) g.parties[g.pid].bonus += sc(fx.bonus);
  if (fx.lobby) P.lobby = clamp((P.lobby ?? 50) + fx.lobby);
  if (fx.scandal) P.scandal = clamp((P.scandal ?? 8) + fx.scandal);
  if (fx.wear) g.gov.wear = clamp(g.gov.wear + fx.wear * k);
  if (fx.rel) for (const [p, d] of Object.entries(fx.rel)) if (g.parties[p]) g.parties[p].rel = clamp(g.parties[p].rel + d * k, -100, 100);
  if (fx.econ) for (const [kk, d] of Object.entries(fx.econ)) g.econ[kk] = +(g.econ[kk] + d * k).toFixed(3);
  if (fx.sal) for (const [tp, d] of Object.entries(fx.sal)) if (g.issues[tp]) g.issues[tp].sal = clamp(g.issues[tp].sal + d * k, 0.05, 1);
  if (fx.mood) for (const [tp, d] of Object.entries(fx.mood)) if (g.issues[tp]) g.issues[tp].mood = clamp(g.issues[tp].mood + d * k, -1, 1);
  if (fx.heat) for (const [p, d] of Object.entries(fx.heat)) g.rivalry[p] = clamp((g.rivalry[p] || 0) + d * k);
}

export function normalizePolls(g) {
  const ids = Object.keys(g.parties);
  const tot = sum(ids.map(i => g.parties[i].poll));
  if (!tot) return;
  for (const i of ids) g.parties[i].poll = Math.max(0.05, (g.parties[i].poll * 100) / tot);
}

/** Mueve la intención de voto de un partido restándosela (o dándosela) a los demás según cercanía ideológica. */
export function shiftPoll(g, pid, d) {
  const ps = g.parties, me = ps[pid];
  if (!me || !d) return;
  d = Math.max(d, 0.08 - me.poll);
  const others = Object.keys(ps).filter(k => k !== pid && ps[k].poll > 0.3);
  const w = others.map(k => ps[k].poll / (0.2 + ideoDist(g.defs[pid].ideo, g.defs[k].ideo)));
  const tw = sum(w);
  me.poll += d;
  others.forEach((k, i) => { ps[k].poll = Math.max(0.1, ps[k].poll - (d * w[i]) / tw); });
  normalizePolls(g);
}

// ---------- Utilidades de estado ----------
export const def = (g, id) => g.defs[id];
export const pdef = g => g.defs[g.pid];
export const pstate = g => g.parties[g.pid];
export const leaderName = (g, id) => (id === g.pid && g.player.leaderOf ? g.player.name : g.defs[id]?.leader || id);
export const inGov = (g, id) => g.gov.party === id || g.gov.partners.includes(id);
export const playerInGov = g => inGov(g, g.pid);
export const playerIsPM = g => g.gov.party === g.pid && g.player.leaderOf;
export const rivalsOf = g => Object.keys(g.parties).filter(k => k !== g.pid && g.parties[k].poll > 0.4).sort((a, b) => g.parties[b].poll - g.parties[a].poll);
export const rankOf = g => Object.keys(g.parties).sort((a, b) => g.parties[b].poll - g.parties[a].poll).indexOf(g.pid) + 1;
export const seatsTotal = g => sum(Object.values(g.parties).map(p => p.seats));
export const teamBonus = (g, role) => { const m = g.team.find(x => x.role === role && x.hired); return m ? m.skill / 100 : 0; };

export function notify(g, text, kind = 'info') {
  text = gtxt(text, g.player?.fem);
  g.notifs.push({ id: uid(), t: g.t, m: g.m, text, kind });
  if (g.notifs.length > 80) g.notifs.shift();
}
export function story(g, title, { type = 'event', tone = 0, topic = null, w = 1, party = null } = {}) {
  g.stories.push({ id: uid(), t: g.t, title, type, tone, topic, w, party });
  if (g.stories.length > 60) g.stories.shift();
}
export function career(g, text, kind = 'hito') {
  g.career.push({ t: g.t, kind, text });
  if (g.career.length > 400) g.career.splice(0, 50);
}
export { ATTRS };
