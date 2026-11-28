// Gobierno y economía: presupuesto por áreas, reformas con efectos retardados y secundarios, ministros.
import { clamp, sum, avg, uid, R } from '../util.js';
import { AREAS, applyFx, notify, story, career, playerInGov, leaderName, ideoDist } from './model.js';
import { supportScore, lawVote } from './congress.js';
import { queueEvent } from './events.js';

export const AREA_DEF = {
  sanidad: { n: 'Sanidad', ic: '🏥', topic: 'sanidad', need: 14 }, educacion: { n: 'Educación', ic: '🎓', topic: 'educacion', need: 9 }, vivienda: { n: 'Vivienda', ic: '🏠', topic: 'vivienda', need: 4 },
  seguridad: { n: 'Seguridad', ic: '🛡️', topic: 'seguridad', need: 6 }, defensa: { n: 'Defensa', ic: '🎖️', topic: 'exterior', need: 7 }, inmigracion: { n: 'Inmigración', ic: '🧭', topic: 'inmigracion', need: 3 },
  energia: { n: 'Energía', ic: '⚡', topic: 'energia', need: 5 }, agricultura: { n: 'Agricultura', ic: '🌾', topic: 'agricultura', need: 3 }, pensiones: { n: 'Pensiones', ic: '👵', topic: 'pensiones', need: 30 },
  transporte: { n: 'Transporte', ic: '🚆', topic: 'economia', need: 4 }, empleo: { n: 'Empleo', ic: '🧰', topic: 'empleo', need: 8 }, exterior: { n: 'Política exterior', ic: '🌍', topic: 'exterior', need: 2 },
  infraestructuras: { n: 'Infraestructuras', ic: '🏗️', topic: 'economia', need: 5 },
};

// ap = atractivo popular (−1..1); lag en meses; econ = efecto sobre objetivos de largo plazo; side = efecto secundario incierto
export const REFORMS = [
  { id: 'topes', area: 'vivienda', n: 'Ley de vivienda con topes al alquiler', ideo: [-.75, -.4, 0], lag: 3, ap: .6, econ: { house: -1.6, gdp: -.05 }, sat: { vivienda: 10 }, side: { p: .5, econ: { house: .9 }, msg: 'La oferta de alquiler se contrae y los precios rebotan.' } },
  { id: 'vpublica', area: 'vivienda', n: 'Plan masivo de vivienda pública', ideo: [-.6, -.3, -.1], lag: 18, ap: .5, econ: { house: -2.2, def: .3, gdp: .15, unemp: -.2 }, sat: { vivienda: 16 } },
  { id: 'suelo', area: 'vivienda', n: 'Liberalizar suelo y agilizar licencias', ideo: [.6, .2, .2], lag: 12, ap: .1, econ: { house: -1, gdp: .2 }, sat: { vivienda: 6 }, side: { p: .35, econ: { wages: -.1 }, msg: 'Críticas por la pérdida de protección ambiental.' } },
  { id: 'primaria', area: 'sanidad', n: 'Refuerzo de la atención primaria', ideo: [-.4, -.2, 0], lag: 8, ap: .6, econ: { def: .2 }, sat: { sanidad: 14 } },
  { id: 'concierto', area: 'sanidad', n: 'Conciertos con la privada para reducir listas', ideo: [.5, .2, .2], lag: 4, ap: .1, econ: { def: .1 }, sat: { sanidad: 8 }, side: { p: .4, sat: { sanidad: -5 }, msg: 'Se acusa de debilitar la sanidad pública.' } },
  { id: 'pactoedu', area: 'educacion', n: 'Pacto educativo con ratios más bajas', ideo: [-.2, -.2, 0], lag: 12, ap: .5, econ: { def: .2 }, sat: { educacion: 12 } },
  { id: 'fp', area: 'educacion', n: 'Plan de FP dual y becas', ideo: [0, 0, .1], lag: 10, ap: .4, econ: { unemp: -.4, gdp: .1 }, sat: { educacion: 8, empleo: 4 } },
  { id: 'revaloriza', area: 'pensiones', n: 'Revalorización de pensiones con el IPC', ideo: [-.3, -.1, 0], lag: 1, ap: .9, econ: { def: .4 }, sat: { pensiones: 10 } },
  { id: 'sostenib', area: 'pensiones', n: 'Reforma de sostenibilidad de las pensiones', ideo: [.3, .1, 0], lag: 6, ap: -.7, econ: { def: -.5 }, sat: { pensiones: -10 } },
  { id: 'jornada', area: 'empleo', n: 'Reducción de jornada a 37,5 horas', ideo: [-.6, -.3, 0], lag: 6, ap: .5, econ: { unemp: -.2, gdp: -.15, wages: .2 }, sat: { empleo: 8 }, side: { p: .4, econ: { unemp: .3 }, msg: 'Pymes reducen contrataciones.' } },
  { id: 'smi', area: 'empleo', n: 'Subida del salario mínimo', ideo: [-.5, -.2, 0], lag: 3, ap: .6, econ: { wages: .4, unemp: .1 }, sat: { empleo: 6 } },
  { id: 'flex', area: 'empleo', n: 'Reforma laboral flexibilizadora', ideo: [.7, .2, 0], lag: 6, ap: -.2, econ: { unemp: -.6, wages: -.3 }, sat: { empleo: -4 } },
  { id: 'renov', area: 'energia', n: 'Plan de renovables y redes eléctricas', ideo: [-.2, -.3, 0], lag: 18, ap: .3, econ: { infl: -.2, gdp: .15, def: .2 }, sat: { energia: 12 } },
  { id: 'nuclear', area: 'energia', n: 'Prórroga de las centrales nucleares', ideo: [.4, .1, .1], lag: 6, ap: .1, econ: { infl: -.1 }, sat: { energia: 6 } },
  { id: 'agentes', area: 'seguridad', n: 'Más agentes y policía de proximidad', ideo: [.3, .4, .3], lag: 8, ap: .4, econ: { def: .15 }, sat: { seguridad: 11 } },
  { id: 'prevenc', area: 'seguridad', n: 'Plan de prevención y reinserción', ideo: [-.4, -.2, 0], lag: 14, ap: .2, econ: { def: .1 }, sat: { seguridad: 8 } },
  { id: 'regulariz', area: 'inmigracion', n: 'Regularización extraordinaria de migrantes', ideo: [-.6, -.6, -.1], lag: 6, ap: -.1, econ: { gdp: .1, wages: -.05 }, sat: { inmigracion: 6 }, side: { p: .4, sat: { seguridad: -3 }, msg: 'Polémica y presión sobre servicios locales.' } },
  { id: 'fronteras', area: 'inmigracion', n: 'Refuerzo del control fronterizo y devoluciones', ideo: [.5, .7, .6], lag: 4, ap: .1, econ: {}, sat: { inmigracion: 8 }, side: { p: .35, sat: { exterior: -4 }, msg: 'Fricciones diplomáticas con países vecinos.' } },
  { id: 'ayudasagri', area: 'agricultura', n: 'Ayudas al campo y menos burocracia', ideo: [.1, .1, 0], lag: 4, ap: .5, econ: { def: .1 }, sat: { agricultura: 12 } },
  { id: 'agua', area: 'agricultura', n: 'Plan nacional del agua', ideo: [0, 0, .1], lag: 24, ap: .3, econ: { gdp: .1 }, sat: { agricultura: 8, infraestructuras: 3 } },
  { id: 'trenes', area: 'transporte', n: 'Plan de cercanías y ferrocarril', ideo: [-.2, 0, 0], lag: 20, ap: .4, econ: { gdp: .15, def: .2 }, sat: { transporte: 14 } },
  { id: 'carreteras', area: 'infraestructuras', n: 'Plan de conservación de infraestructuras', ideo: [.1, 0, .1], lag: 14, ap: .3, econ: { gdp: .1, def: .15 }, sat: { infraestructuras: 12 } },
  { id: 'defensa2', area: 'defensa', n: 'Gasto en defensa hasta el 2% del PIB', ideo: [.4, .3, .3], lag: 6, ap: -.1, econ: { def: .3 }, sat: { defensa: 10 } },
  { id: 'diplo', area: 'exterior', n: 'Estrategia exterior y cooperación', ideo: [-.2, -.2, -.2], lag: 6, ap: .1, econ: {}, sat: { exterior: 8 } },
  { id: 'irpf', area: 'fiscal', n: 'Rebaja del IRPF a rentas medias', ideo: [.5, .1, 0], lag: 2, ap: .7, econ: { def: .5, gdp: .1 }, sat: {}, tax: -1.5 },
  { id: 'grandes', area: 'fiscal', n: 'Impuesto a grandes fortunas y banca', ideo: [-.7, -.3, 0], lag: 3, ap: .3, econ: { def: -.4, gdp: -.1 }, sat: {}, tax: 1.5 },
];
export const REFORM = Object.fromEntries(REFORMS.map(r => [r.id, r]));

export const MINISTERS = [
  { id: 'm1', name: 'Soledad Arriaga', skill: 78, risk: 8 }, { id: 'm2', name: 'Adrián Quiroga', skill: 66, risk: 14 }, { id: 'm3', name: 'Beatriz Lanza', skill: 84, risk: 6 },
  { id: 'm4', name: 'Fermín Alcaide', skill: 58, risk: 20 }, { id: 'm5', name: 'Olga Treviño', skill: 72, risk: 10 }, { id: 'm6', name: 'Rodrigo Maldonado', skill: 70, risk: 16 },
  { id: 'm7', name: 'Esther Valcárcel', skill: 80, risk: 7 }, { id: 'm8', name: 'Jon Etxeberria', skill: 74, risk: 9 }, { id: 'm9', name: 'Carmina Luján', skill: 62, risk: 18 },
  { id: 'm10', name: 'Teodoro Basilio', skill: 68, risk: 12 }, { id: 'm11', name: 'Ainhoa Zubiri', skill: 76, risk: 8 }, { id: 'm12', name: 'Mauro Sevilla', skill: 55, risk: 22 },
  { id: 'm13', name: 'Dolores Carrasco', skill: 71, risk: 11 }, { id: 'm14', name: 'Pelayo Bernal', skill: 64, risk: 13 }, { id: 'm15', name: 'Vera Montalbán', skill: 82, risk: 9 },
  { id: 'm16', name: 'Cosme Landa', skill: 60, risk: 17 },
];

export function initGov(g) {
  g.econ.u0 = g.econ.unemp; g.econ.g0 = g.econ.gdp;
  const r = new R(g);
  const pool = r.shuffle(MINISTERS);
  AREAS.forEach((a, i) => {
    g.gov.areas[a] = { alloc: AREA_DEF[a].need, sat: Math.round(48 + r.norm() * 5) };
    g.gov.ministers[a] = { ...pool[i % pool.length] };
  });
}

/** Constituye un gobierno alrededor de un candidato (para el arranque o la investidura de partidos controlados por la IA). */
export function formGovernmentFor(g, pid, force = false) {
  const others = Object.keys(g.parties).filter(k => k !== pid && g.parties[k].seats > 0)
    .sort((a, b) => supportScore(g, b, pid, { ai: true }) - supportScore(g, a, pid, { ai: true }));
  let yes = g.parties[pid].seats;
  const partners = [];
  const supporters = [];
  for (const o of others) {
    const sc = supportScore(g, o, pid, { ai: true });
    if (sc > 0.2) {
      if (!partners.length && g.defs[o].scope === 'nacional' && ideoDist(g.defs[pid].ideo, g.defs[o].ideo) < 0.26 && o !== 'SALF') partners.push(o);
      else supporters.push(o);
      yes += g.parties[o].seats;
    }
  }
  if (force && yes < 176) for (const o of others) { if (yes >= 176) break; if (!partners.includes(o) && !supporters.includes(o)) { supporters.push(o); yes += g.parties[o].seats; } }
  g.gov.party = pid; g.gov.partners = partners; g.gov.pm = leaderName(g, pid); g.gov.since = g.t; g.gov.wear = 10;
  g.pacts = g.pacts.filter(p => !p.ai);
  for (const s of supporters) g.pacts.push({ id: uid(), partyId: s, with: pid, kind: 'legislatura', label: 'Apoyo parlamentario', since: g.t, until: g.t + 1460, items: [], broken: false, ai: true });
  g.gov.supporters = supporters;
  return { partners, supporters, yes };
}

export function budgetSum(g) { return sum(AREAS.map(a => g.gov.areas[a].alloc)); }
export function setAlloc(g, area, v) {
  const A = g.gov.areas;
  const delta = v - A[area].alloc;
  if (!delta) return;
  A[area].alloc = v;
  // compensa en las áreas con mayor margen
  let rest = -delta;
  const order = AREAS.filter(a => a !== area).sort((a, b) => (rest > 0 ? A[a].alloc - A[b].alloc : A[b].alloc - A[a].alloc));
  for (const a of order) {
    if (!rest) break;
    const nv = clamp(A[a].alloc + rest, 0, 60);
    rest -= nv - A[a].alloc; A[a].alloc = nv;
  }
}

export function govPerformance(g) {
  const sats = AREAS.map(a => g.gov.areas[a].sat);
  const E = g.econ;
  return clamp(0.5 * (avg(sats) - 50) / 40 - (E.unemp - E.u0) * 0.12 - (E.infl - 2.5) * 0.12 + (E.gdp - 2) * 0.14 - (E.def - 3.2) * 0.05, -1.5, 1.5);
}

export function monthlyEconomy(g, r) {
  const E = g.econ, G = g.gov;
  E.cycle = clamp(E.cycle * 0.92 + r.norm() * 0.3, -2.4, 2.4);
  const pol = { gdp: 0, infl: 0, unemp: 0, def: 0, house: 0, wages: 0 };
  for (const e of G.effects) {
    const ramp = clamp((g.t - e.start) / 30 / Math.max(1, e.lag), 0, 1);
    for (const k in e.econ) pol[k] += e.econ[k] * ramp;
    const nowFrac = ramp, dFrac = nowFrac - (e.applied || 0);
    if (dFrac > 0) { for (const a in e.sat) G.areas[a].sat = clamp(G.areas[a].sat + e.sat[a] * dFrac); e.applied = nowFrac; }
  }
  const extra = sum(AREAS.map(a => (G.areas[a].alloc - AREA_DEF[a].need) * 0.1));
  const tax = G.tax - 38;
  const infra = G.areas.infraestructuras.alloc - 5;
  const gdpT = 2 + E.cycle * 0.8 + pol.gdp - tax * 0.05 + infra * 0.04 - (E.infl - 2.5) * 0.05;
  E.gdp += (gdpT - E.gdp) * 0.25 + r.norm() * 0.1;
  E.infl += (2.4 + E.cycle * 0.45 + pol.infl - E.infl) * 0.2 + r.norm() * 0.08;
  E.unemp += ((E.u0 - 1.1 * (E.gdp - E.g0)) + pol.unemp - E.unemp) * 0.05 + r.norm() * 0.05;
  E.unemp = clamp(E.unemp, 3, 25);
  E.def += (3.3 - 0.5 * (E.gdp - 2) + extra + pol.def - tax * 0.3 - E.def) * 0.15 + r.norm() * 0.05;
  E.house += (7 + E.cycle * 0.9 + pol.house - (G.areas.vivienda.alloc - 4) * 0.2 - E.house) * 0.1 + r.norm() * 0.15;
  E.wages += (0.8 + 0.3 * (E.gdp - 2) - 0.25 * (E.infl - 2.5) + pol.wages - E.wages) * 0.2 + r.norm() * 0.05;
  E.debt += (E.def - ((E.gdp + E.infl) * E.debt) / 100) / 12;
  E.hist.push({ t: g.t, gdp: +E.gdp.toFixed(2), infl: +E.infl.toFixed(2), unemp: +E.unemp.toFixed(2), def: +E.def.toFixed(2), house: +E.house.toFixed(2), debt: +E.debt.toFixed(1), wages: +E.wages.toFixed(2) });
  if (E.hist.length > 600) E.hist.shift();
  // satisfacción por presupuesto y ministro
  for (const a of AREAS) {
    const A = G.areas[a], m = G.ministers[a];
    A.sat = clamp(A.sat + (A.alloc - AREA_DEF[a].need) * 0.8 * (0.6 + m.skill / 150) + (m.skill - 65) * 0.03 + r.norm() * 1.1 - 0.7);
    if (r.chance(m.risk / 1000) && playerInGov(g)) { // escándalo ficticio de un ministro
      G.ministers[a].scandal = true;
      queueEvent(g, r, 'ministro', { area: a });
    }
  }
  G.effects = G.effects.filter(e => (e.applied || 0) < 1 || g.t - e.start < e.lag * 30 + 400);
  // finanzas del partido
  const team = sum(g.team.filter(t => t.hired).map(t => t.cost));
  g.party.budget += g.party.income - team * 1;
  if (g.party.budget < -300) applyFx(g, { coh: -2, rep: -1 });
}

/** Enacta una reforma: efectos inmediatos, retardados y secundarios inciertos. */
export function enactReform(g, r, id, byPlayer = true) {
  const ref = REFORM[id];
  const side = ref.side && r.chance(ref.side.p) ? ref.side : null;
  g.gov.effects.push({ id: uid(), reform: id, start: g.t, lag: ref.lag, econ: { ...ref.econ, ...(side?.econ || {}) }, sat: { ...ref.sat, ...(side?.sat || {}) }, applied: 0 });
  g.gov.reforms.push({ id, t: g.t, by: byPlayer ? 'jugador' : 'ia', side: side?.msg || null });
  if (ref.tax) g.gov.tax = clamp(g.gov.tax + ref.tax, 28, 48);
  if (byPlayer && playerInGov(g)) {
    applyFx(g, { pop: ref.ap * 1.6, rep: ref.ap * 0.8, mob: Math.abs(ref.ap) * 0.8, wear: -ref.ap * 2, coh: 0.5 });
    g.gov.legacy += Math.round(5 + ref.ap * 3);
  }
  { const tq = ref.area === 'fiscal' ? 'impuestos' : AREA_DEF[ref.area].topic; g.issues[tq].sal = clamp(g.issues[tq].sal + 0.12, 0.05, 1); }
  const tp = ref.area === 'fiscal' ? 'impuestos' : AREA_DEF[ref.area].topic;
  for (const p of g.promises) if (p.status === 'pendiente' && p.topic === tp && byPlayer) { p.status = 'cumplida'; applyFx(g, { cred: 3, rep: 1 }); }
  career(g, `Se aprueba: ${ref.n}.`, 'ley');
  story(g, `El Congreso aprueba: ${ref.n}`, { type: 'gov', tone: ref.ap, w: 1.1, party: g.gov.party });
  return side?.msg || null;
}

/** El jugador (o la IA) presenta una reforma al Congreso. Devuelve el resultado de la votación. */
export function proposeReform(g, r, id, proposer = g.pid, opts = {}) {
  const ref = REFORM[id];
  const v = lawVote(g, r, { ideo: ref.ideo, proposer, title: ref.n, amend: opts.amend || {} });
  v.passed = v.yes > v.no;
  const rec = { id: uid(), t: g.t, reform: id, title: ref.n, ...v, prop: proposer };
  g.laws.push(rec); if (g.laws.length > 60) g.laws.shift();
  let side = null;
  if (v.passed) side = enactReform(g, r, id, proposer === g.pid);
  else if (proposer === g.pid) { applyFx(g, { rep: -1.5, cred: -1, wear: playerInGov(g) ? 3 : 0, press: 2 }); story(g, `El Congreso tumba la propuesta: ${ref.n}`, { type: 'gov', tone: -0.5, w: 1, party: g.pid }); }
  g.stats.votes++;
  return { ...rec, side };
}

export function appointMinister(g, area, mid) {
  const m = MINISTERS.find(x => x.id === mid); if (!m) return;
  const prev = g.gov.ministers[area];
  g.gov.ministers[area] = { ...m };
  applyFx(g, { coh: -0.3, press: 0.5 });
  career(g, `Nombras a ${m.name} al frente de ${AREA_DEF[area].n}.`, 'gobierno');
  return prev;
}
export function dismissMinister(g, area) {
  const pool = MINISTERS.filter(m => !Object.values(g.gov.ministers).some(x => x.id === m.id));
  const m = pool[Math.floor(Math.random() * pool.length)] || MINISTERS[0];
  g.gov.ministers[area] = { ...m };
  applyFx(g, { press: 2, coh: -0.8, rep: -0.4 });
}

export function legacyScore(g) {
  const E = g.econ, yrs = Math.max(0, (g.t - g.player.startT) / 365);
  return Math.round(g.gov.legacy + (g.econ.u0 - E.unemp) * 6 + (E.g0 - 2) * 0 + (g.player.rep - 50) * 0.5 + yrs * 4 + g.stats.votes * 0.5 + (g.gov.reforms.length * 3));
}
