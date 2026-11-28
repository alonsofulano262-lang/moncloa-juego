// Partidos autónomos: cada partido rival mantiene sus propios recursos y cohesión, y actúa cada semana sin esperar al jugador
// (propuestas, declaraciones, crisis internas, congresos, cambios de liderazgo, amenazas de ruptura). Todo el efecto pasa por funciones del motor.
import { uid, hash } from '../util.js';
import { TOPIC } from '../data/topics.js';
import { story, notify, applyFx, rivalsOf } from './model.js';

const SUCC = ['Elena Marín', 'Rubén Calvo', 'Carmen Ledesma', 'Gonzalo Pardo', 'Irene Falcón', 'Tomás Bravo', 'Marta Ibarra', 'Julián Roca', 'Sofía Navas', 'Héctor Prieto', 'Lucía Garrido', 'Álvaro Benítez'];
const DECL = [
  (d, t) => `${d.short} reclama al Gobierno un plan de choque en ${t}`, (d, t) => `${d.short} se desmarca de la política de ${t} y pide un cambio de rumbo`, (d, t) => `${d.short} acusa a sus rivales de «frenar» las reformas en ${t}`,
  (d, t) => `${d.short} asegura que ${t} será el eje de su próxima campaña`, (d, t) => `El portavoz de ${d.short} advierte de que ${t} «no admite más retrasos»`, (d, t) => `${d.short} propone un pacto de Estado en ${t}`, (d, t) => `${d.short} exige explicaciones por la gestión de ${t}`,
];
const CRISIS = ['una filtración sobre las primarias', 'el choque entre dos corrientes', 'un caso de financiación bajo sospecha', 'la dimisión de un dirigente territorial', 'las críticas al liderazgo desde las federaciones', 'el malestar por las listas electorales'];

export function aiOf(g, id) {
  g.ai ||= {}; const P = g.parties[id];
  return (g.ai[id] ||= { coh: 58 + (hash(id) % 14), funds: Math.round(40 + P.seats * 6), tenure: 0, crises: 0, lastCongress: g.t - 200 - (hash(id) % 400), lastDecl: -1, log: [] });
}

function changeLeader(g, r, id, why) {
  const d = g.defs[id], A = aiOf(g, id), old = d.leader; if (!old || A.tenure < 450) return; const used = new Set(Object.values(g.defs).map(x => x.leader));
  const pool = SUCC.filter(n => !used.has(n)); if (!pool.length) return;
  d.leader = r.pick(pool); A.crises = 0; A.coh = 64; A.tenure = 0; g.parties[id].bonus += 0.18;
  const msg = `${d.short} elige a ${d.leader} (ficticio) como nueva dirección tras ${why}; ${old} deja el cargo`;
  story(g, msg, { type: 'event', tone: 0, w: 1.3, party: id }); notify(g, msg, 'info'); A.log.push({ t: g.t, ev: 'lider', text: msg });
}

/** Un tick diario: cada partido actúa una vez por semana (desfasado por partido). */
export function tickPartiesAI(g, r) {
  const ids = Object.keys(g.parties).filter(id => id !== g.pid && g.parties[id].poll > 0.4);
  for (const id of ids) {
    const P = g.parties[id], d = g.defs[id], A = aiOf(g, id); A.tenure++;
    A.coh = Math.max(5, Math.min(95, A.coh + (66 - A.coh) * 0.035 + r.norm() * 0.6)); A.funds = Math.max(0, A.funds + 0.15 + P.seats * 0.01 - 0.08);
    if ((g.t + hash(id)) % 7 !== 0) continue;
    const topic = r.pick(Object.entries(g.issues).sort((a, b) => b[1].sal - a[1].sal).slice(0, 3).map(x => x[0])), tl = TOPIC[topic].label;
    const inGov = g.gov.party === id || g.gov.partners.includes(id);
    const opts = [
      ['propuesta', 3], ['declaracion', 3], ['crisis', Math.max(0.25, (58 - A.coh) / 12)], ['congreso', g.t - A.lastCongress > 720 ? 2.5 : 0], ['ruptura', inGov && g.gov.party !== id && A.coh < 55 ? 2 : 0],
    ];
    const tot = opts.reduce((a, b) => a + b[1], 0); let x = r.next() * tot, ev = 'declaracion'; for (const [k, w] of opts) { if ((x -= w) <= 0) { ev = k; break; } }
    if (ev === 'propuesta' && A.funds > 6) { A.funds -= 5; P.bonus += 0.07; const t = `${d.short} presenta una propuesta de ${tl}: «${r.pick(['medidas con calendario', 'un paquete de ayudas', 'una reforma fiscal', 'un pacto con las comunidades', 'una ley específica'])}»`; story(g, t, { type: 'event', topic, w: 0.9, party: id }); A.log.push({ t: g.t, ev, text: t }); }
    else if (ev === 'crisis') { A.coh -= 9; A.crises++; P.bonus -= 0.14; const t = `Crisis interna en ${d.short} por ${r.pick(CRISIS)}`; story(g, t, { type: 'event', tone: -0.5, w: 1.1, party: id }); A.log.push({ t: g.t, ev, text: t }); if (A.crises >= 3 && A.coh < 36) changeLeader(g, r, id, 'una sucesión de crisis internas'); }
    else if (ev === 'congreso') { A.lastCongress = g.t; A.coh = Math.min(85, A.coh + 10); const t = `${d.short} celebra su congreso y cierra filas en torno a ${d.leader}`; story(g, t, { type: 'event', w: 1, party: id }); A.log.push({ t: g.t, ev, text: t }); if (A.coh < 50 && r.chance(0.4)) changeLeader(g, r, id, 'su congreso'); }
    else if (ev === 'ruptura') { g.gov.wear = Math.min(100, g.gov.wear + 4); const t = `${d.short} amenaza con retirar su apoyo al Gobierno si no hay cambios`; story(g, t, { type: 'govWear', tone: -0.5, w: 1.2, party: id }); notify(g, t, 'warn'); A.log.push({ t: g.t, ev, text: t }); }
    else { let i; do { i = r.int(0, DECL.length - 1); } while (i === A.lastDecl && DECL.length > 1); A.lastDecl = i; const t = DECL[i](d, tl); story(g, t, { type: 'event', topic, w: 0.6, party: id }); }
  }
}
