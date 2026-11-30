// Congreso de los Diputados: votaciones, investidura, mociones, presupuestos y negociación con memoria.
import { clamp, sum, uid, fmtDate, R } from '../util.js';
import { hemiOrder } from '../data/parties.js';
import { applyFx, ideoDist, notify, story, career, leaderName, playerInGov, rivalsOf, normalizePolls, inGov } from './model.js';

export const MAJORITY = 176;

// ---------- Pactos y relaciones ----------
export function pactBonus(g, pid, cand) {
  let b = 0;
  for (const p of g.pacts) {
    if (p.partyId !== pid || p.until < g.t) continue;
    if (p.with !== cand && !(p.with === g.pid && cand === g.pid)) continue;
    b += p.broken ? -0.55 : p.kind === 'presupuestos' ? 0.35 : p.kind === 'abstencion' ? 0.2 : 0.6;
  }
  return b;
}

/** Disposición de un partido a apoyar a un candidato (> 0.25 sí, < -0.15 no, entre medias abstención). */
export function supportScore(g, pid, cand, ctx = {}) {
  if (pid === cand) return 9;
  const d = ideoDist(g.defs[pid].ideo, g.defs[cand].ideo);
  const P = g.parties[pid], tx = g.defs[pid].tx || 0;
  const playerCand = cand === g.pid;
  let s = 0.75 - 2.2 * d + pactBonus(g, pid, cand);
  if (playerCand) s += (P.rel / 100) * 0.5 + tx * 0.4;
  else s += tx;
  if (cand === g.gov.party) s += 0.08;
  if (pid === g.pid && !ctx.ai) s = 0;
  if (ctx.r) s += ctx.r.norm() * 0.07;
  return s;
}

function splitVote(g, r, pid, stance) {
  const s = g.parties[pid].seats;
  if (!s) return { si: 0, no: 0, abs: 0 };
  const d = g.parties[pid].disc / 100;
  const defect = Math.round(s * (1 - d) * 0.35 * r.next());
  if (stance === 'si') return { si: s - defect, no: 0, abs: defect };
  if (stance === 'no') return { si: 0, no: s - defect, abs: defect };
  return { si: Math.round(defect / 2), no: Math.round(defect / 2), abs: s - 2 * Math.round(defect / 2) };
}
const stanceOf = s => (s > 0.25 ? 'si' : s < -0.15 ? 'no' : 'abs');

function tally(by) {
  const t = { yes: 0, no: 0, abs: 0 };
  for (const v of Object.values(by)) { t.yes += v.si; t.no += v.no; t.abs += v.abs; }
  return t;
}

/** Votación de investidura de un candidato. playerVote: 'si'|'no'|'abs' si el jugador no es el candidato. */
export function voteInvestiture(g, r, cand, playerVote = null) {
  const by = {};
  for (const pid of Object.keys(g.parties)) {
    if (pid === cand) { by[pid] = { si: g.parties[pid].seats, no: 0, abs: 0, stance: 'si' }; continue; }
    let st;
    if (pid === g.pid) st = playerVote || g.congress.inv?.myVote || 'abs';
    else st = stanceOf(supportScore(g, pid, cand, { r, ai: true }));
    by[pid] = { ...splitVote(g, r, pid, st), stance: st };
  }
  return { by, ...tally(by) };
}

export function lawScore(g, pid, law, r) {
  const d = ideoDist(g.defs[pid].ideo, law.ideo);
  const P = g.parties[pid], tx = g.defs[pid].tx || 0;
  let s = 0.7 - 2.1 * d;
  if (law.proposer === pid) return 9;
  if (law.proposer === g.pid) s += (P.rel / 100) * 0.5 + pactBonus(g, pid, g.pid) * 0.7 + tx * 0.4;
  else if (law.proposer === g.gov.party) s += pactBonus(g, pid, g.gov.party) * 0.7 + tx * 0.6 + 0.05;
  else s += tx * 0.4;
  s += (law.amend?.[pid] || 0);
  return s + r.norm() * 0.1;
}

export function lawVote(g, r, law, playerVote = null) {
  const by = {};
  for (const pid of Object.keys(g.parties)) {
    let st = stanceOf(lawScore(g, pid, law, r));
    if (pid === g.pid && playerVote && law.proposer !== g.pid) st = playerVote;
    by[pid] = { ...splitVote(g, r, pid, st), stance: st };
  }
  return { by, ...tally(by) };
}

// ---------- Fases de gobierno ----------
export function applyGeneralResult(g, res, r) {
  const prev = Object.fromEntries(Object.keys(g.parties).map(k => [k, g.parties[k].poll]));
  for (const k of Object.keys(g.parties)) {
    g.parties[k].seats = res.seats[k] || 0;
    g.parties[k].fund = 0.5 * g.parties[k].fund + 0.5 * (res.nat[k] ?? g.parties[k].poll);
    g.parties[k].poll = res.nat[k] ?? 0.1; g.parties[k].bonus = 0;
  }
  normalizePolls(g);
  g.elections.history.push({ type: 'generales', t: g.t, nat: res.nat, seats: res.seats, turnout: res.turnout });
  g.campaign.prov = {};
  const mine = res.seats[g.pid] || 0;
  career(g, `Elecciones generales: ${mine} escaños (${res.nat[g.pid].toFixed(1).replace('.', ',')}% de los votos).`, 'elecciones');
  const lost = prev[g.pid] - g.parties[g.pid].poll;
  if (lost > 3) applyFx(g, { coh: -12, rep: -4 });
  // los partidos con mal resultado pueden cambiar de dirigente
  for (const k of Object.keys(g.parties)) if (k !== g.pid && prev[k] - g.parties[k].poll > 4 && r.chance(0.5)) { const alt = g.defs[k].alt.filter(n => n !== g.defs[k].leader); if (alt.length) { notify(g, `${g.defs[k].leader} dimite como líder de ${g.defs[k].short} tras el resultado.`, 'info'); g.defs[k].leader = alt[0]; } }
  startInvestiture(g, r);
}

export function startInvestiture(g, r) {
  const order = Object.keys(g.parties).filter(k => g.parties[k].seats > 0).sort((a, b) => g.parties[b].seats - g.parties[a].seats).slice(0, 5);
  g.congress.phase = 'investidura';
  g.congress.inv = { attempt: 0, start: g.t, deadline: g.t + 14, order, tried: [], log: [], rondaConsultas: true };
  g.agenda = g.agenda.filter(a => a.type !== 'investidura');
  notify(g, 'Comienza la ronda de consultas: abre la investidura. Negocia apoyos o presenta tu candidatura.', 'urgent');
  story(g, 'Ronda de consultas en la Zarzuela: se abre la investidura', { type: 'gov', w: 1.5 });
}

function installGovernment(g, r, cand, vote) {
  const prevParty = g.gov.party;
  const partners = [];
  if (cand === g.pid) {
    g.pacts.filter(p => p.kind === 'coalicion' && p.until >= g.t && !p.broken).forEach(p => partners.push(p.partyId));
  } else {
    const f = Object.keys(vote.by).filter(k => k !== cand && vote.by[k].stance === 'si' && g.defs[k].scope === 'nacional' && ideoDist(g.defs[cand].ideo, g.defs[k].ideo) < 0.26);
    if (f[0]) partners.push(f[0]);
  }
  g.gov.party = cand; g.gov.partners = partners; g.gov.pm = leaderName(g, cand); g.gov.since = g.t; g.gov.wear = 8;
  g.gov.supporters = Object.keys(vote.by).filter(k => k !== cand && vote.by[k].stance === 'si' && !partners.includes(k));
  g.pacts = g.pacts.filter(p => !p.ai);
  for (const s of g.gov.supporters) if (cand !== g.pid) g.pacts.push({ id: uid(), partyId: s, with: cand, kind: 'legislatura', label: 'Apoyo parlamentario', since: g.t, until: g.t + 1460, items: [], broken: false, ai: true });
  g.congress.phase = 'normal'; g.congress.inv = null;
  g.player.role = g.pid === cand && g.player.leaderOf ? 'presidente' : g.player.role === 'presidente' ? 'oposicion' : g.player.role;
  if (cand === g.pid && g.player.leaderOf) { g.gov.pm = g.player.name; g.player.role = 'presidente'; }
  career(g, `${leaderName(g, cand)} (${g.defs[cand].short}) es investido presidente del Gobierno.`, 'gobierno');
  story(g, `${leaderName(g, cand)} es investido presidente con ${vote.yes} votos`, { type: 'gov', w: 2, party: cand });
  notify(g, `Nuevo Gobierno de ${g.defs[cand].short}${partners.length ? ' en coalición con ' + partners.map(p => g.defs[p].short).join(', ') : ''}.`, 'urgent');
  for (const k of Object.keys(g.parties)) { /* resetea desgaste del nuevo gobierno */ }
}

/** Intento de investidura (jugador o IA). Devuelve el relato de las dos votaciones. */
export function attemptInvestiture(g, r, cand, playerVote = null) {
  const inv = g.congress.inv;
  const v1 = voteInvestiture(g, r, cand, playerVote);
  const out = { cand, rounds: [{ n: 1, need: MAJORITY, ...v1, ok: v1.yes >= MAJORITY }] };
  let ok = v1.yes >= MAJORITY, last = v1;
  if (!ok) {
    const v2 = voteInvestiture(g, r, cand, playerVote);
    out.rounds.push({ n: 2, need: 'mayoría simple', ...v2, ok: v2.yes > v2.no });
    ok = v2.yes > v2.no; last = v2;
  }
  out.ok = ok;
  inv.tried.push(cand); inv.attempt++;
  if (ok) installGovernment(g, r, cand, last);
  else {
    notify(g, `La investidura de ${leaderName(g, cand)} fracasa.`, 'warn');
    if (cand === g.pid) applyFx(g, { rep: -3, pop: -1.5, press: 4, cred: -2 });
    inv.deadline = g.t + 14;
    if (inv.attempt >= 3) {
      g.congress.phase = 'normal'; g.congress.inv = null;
      const t = g.t + 54;
      g.elections.next = g.elections.next.filter(e => e.type !== 'generales'); g.elections.next.push({ type: 'generales', t }); g.elections.next.sort((a, b) => a.t - b.t);
      out.repeticion = t;
      notify(g, `Sin investidura posible: repetición electoral el ${fmtDate(t)}.`, 'urgent');
      story(g, 'Repetición electoral: las Cortes se disuelven', { type: 'gov', w: 2 });
    }
  }
  return out;
}

/** La IA resuelve la investidura cuando se agota el plazo. */
export function aiInvestitureStep(g, r) {
  const inv = g.congress.inv;
  if (!inv) return null;
  const cands = inv.order.filter(c => !inv.tried.includes(c) && c !== g.pid);
  if (!cands.length) return null;
  // el primer candidato con opciones razonables
  const cand = cands[0];
  return attemptInvestiture(g, r, cand);
}

export function motionOfCensure(g, r, cand) {
  const by = {};
  const incumbent = g.gov.party;
  for (const pid of Object.keys(g.parties)) {
    let st;
    if (pid === cand) st = 'si';
    else if (inGov(g, pid)) st = 'no';
    else {
      const sc = supportScore(g, pid, cand, { r, ai: true }) - 0.15 * (pid === g.pid ? 0 : 1);
      st = sc > 0.35 ? 'si' : sc < -0.05 ? 'no' : 'abs';
      if (pid === g.pid) st = cand === g.pid ? 'si' : 'no';
    }
    by[pid] = { ...splitVote(g, r, pid, st), stance: st };
  }
  const t = tally(by);
  const ok = t.yes >= MAJORITY;
  if (ok) {
    g.gov.party = cand; g.gov.partners = []; g.gov.pm = leaderName(g, cand); g.gov.since = g.t; g.gov.wear = 8;
    if (cand === g.pid && g.player.leaderOf) { g.player.role = 'presidente'; }
    else if (g.player.role === 'presidente') g.player.role = 'oposicion';
    career(g, `Moción de censura triunfante: ${leaderName(g, cand)} presidente.`, 'gobierno');
  } else { if (cand === g.pid) applyFx(g, { rep: -2, pop: -1.2, press: 3, cred: -1 }); }
  return { by, ...t, ok, incumbent };
}

export function confidenceVote(g, r) {
  const cand = g.gov.party;
  const by = {};
  for (const pid of Object.keys(g.parties)) {
    const st = inGov(g, pid) ? 'si' : stanceOf(supportScore(g, pid, cand, { r, ai: true }) + 0.05);
    by[pid] = { ...splitVote(g, r, pid, st), stance: st };
  }
  const t = tally(by);
  return { by, ...t, ok: t.yes > t.no };
}

export function budgetVote(g, r) {
  const prop = g.gov.party;
  const by = {};
  for (const pid of Object.keys(g.parties)) {
    let sc = inGov(g, pid) ? 9 : 0.55 - 2.0 * ideoDist(g.defs[pid].ideo, g.defs[prop].ideo) + pactBonus(g, pid, prop) + (g.defs[pid].tx || 0) * 0.7 + (pid === g.pid ? g.parties[pid].rel / 200 : 0);
    if (prop === g.pid) sc += (g.parties[pid].rel / 100) * 0.4;
    by[pid] = { ...splitVote(g, r, pid, stanceOf(sc + r.norm() * 0.1)), stance: stanceOf(sc) };
  }
  const t = tally(by);
  return { by, ...t, ok: t.yes > t.no };
}

// ---------- Negociación ----------
export const OFFERS = [
  { id: 'ministerio', label: 'Ministerio', icon: '🏛️', desc: 'Cedes una cartera ministerial.', coh: -1.2 },
  { id: 'legislativo', label: 'Acuerdo legislativo', icon: '📜', desc: 'Una ley a su medida.', coh: -0.4 },
  { id: 'presupuesto', label: 'Compromiso presupuestario', icon: '💶', desc: 'Inversiones para su territorio o colectivo.', coh: -0.2 },
  { id: 'reforma', label: 'Reforma de su interés', icon: '🔧', desc: 'Te comprometes a impulsar una reforma.', coh: -0.6 },
  { id: 'apoyo', label: 'Apoyo recíproco', icon: '🤝', desc: 'Votarás con ellos en sus iniciativas.', coh: -0.3 },
  { id: 'territorial', label: 'Acuerdo territorial', icon: '🗺️', desc: 'Financiación o competencias.', coh: -2.0 },
];
export const ASKS = [
  { id: 'si', label: 'Voto a favor', cost: 2.2 }, { id: 'abstencion', label: 'Abstención', cost: 1.1 }, { id: 'presupuestos', label: 'Apoyo a los presupuestos', cost: 1.5 },
  { id: 'legislatura', label: 'Apoyo de legislatura', cost: 2.6 }, { id: 'coalicion', label: 'Entrar en coalición de gobierno', cost: 3.4 },
];
const WANT = {
  PSOE: { ministerio: 1, legislativo: .7, presupuesto: .6, reforma: .6, apoyo: .5, territorial: .3 }, PP: { ministerio: 1, legislativo: .6, presupuesto: .5, reforma: .8, apoyo: .5, territorial: .2 },
  VOX: { ministerio: .9, legislativo: .8, presupuesto: .3, reforma: 1, apoyo: .5, territorial: .1 }, SUMAR: { ministerio: 1, legislativo: .9, presupuesto: .6, reforma: 1, apoyo: .4, territorial: .3 },
  PODEMOS: { ministerio: .8, legislativo: .9, presupuesto: .5, reforma: 1, apoyo: .4, territorial: .3 }, SALF: { ministerio: .5, legislativo: .6, presupuesto: .2, reforma: .9, apoyo: .5, territorial: .1 },
  CS: { ministerio: .8, legislativo: .8, presupuesto: .4, reforma: .9, apoyo: .5, territorial: .2 }, ERC: { ministerio: .2, legislativo: .7, presupuesto: .8, reforma: .5, apoyo: .4, territorial: 1 },
  JUNTS: { ministerio: .1, legislativo: .8, presupuesto: .7, reforma: .5, apoyo: .3, territorial: 1 }, PNV: { ministerio: .2, legislativo: .6, presupuesto: 1, reforma: .5, apoyo: .5, territorial: .9 },
  BILDU: { ministerio: .2, legislativo: .8, presupuesto: .8, reforma: .7, apoyo: .4, territorial: .9 }, BNG: { ministerio: .2, legislativo: .6, presupuesto: .9, reforma: .6, apoyo: .4, territorial: .9 },
  CC: { ministerio: .3, legislativo: .5, presupuesto: 1, reforma: .6, apoyo: .5, territorial: .8 }, OTROS: { ministerio: .3, legislativo: .5, presupuesto: .9, reforma: .5, apoyo: .5, territorial: .6 },
};
export const DEMAND_TXT = {
  PSOE: 'estabilidad de legislatura y peso en el Gobierno', PP: 'una agenda de bajadas fiscales y unidad de mercado', VOX: 'control de fronteras y seguridad', SUMAR: 'reforma laboral, vivienda y derechos sociales',
  PODEMOS: 'subida del salario mínimo y vivienda pública', SALF: 'recortes del gasto político y menos impuestos', CS: 'regeneración institucional y medidas fiscales', ERC: 'financiación singular y traspaso de servicios',
  JUNTS: 'competencias propias y reconocimiento nacional', PNV: 'transferencias, cupo e inversiones para Euskadi', BILDU: 'políticas sociales y autogobierno', BNG: 'infraestructuras y ferrocarril para Galicia',
  CC: 'fondos para Canarias y agenda migratoria', OTROS: 'foralidad y plan de inversiones territoriales', MIO: 'tu programa',
};
// Líneas rojas: lo que cada partido NO acepta pedir u ofrecer. Cruzarlas hace fracasar la ronda y enfría la relación.
export const RED = {
  VOX: { offers: ['territorial'], ally: ['ERC', 'JUNTS', 'BILDU', 'BNG', 'PODEMOS'], txt: 'Nada que suponga ceder competencias o financiación singular a las comunidades.' },
  PP: { offers: [], maxTerr: 1, ally: ['BILDU'], txt: 'Ningún acuerdo territorial de calado ni con Bildu en la ecuación.' },
  PSOE: { offers: [], ally: ['VOX'], txt: 'No gobernará con apoyos de VOX.' },
  SUMAR: { offers: [], ally: ['VOX'], txt: 'Cualquier acuerdo que dependa de VOX queda descartado.' },
  PODEMOS: { offers: [], ally: ['VOX', 'PP'], txt: 'Ni con el PP ni con VOX.' },
  ERC: { offers: [], ally: ['VOX'], txt: 'Sin financiación singular no hay nada que hablar; con VOX, jamás.', need: 'territorial' },
  JUNTS: { offers: [], ally: ['VOX'], txt: 'Exige competencias propias en cualquier acuerdo; con VOX, jamás.', need: 'territorial' },
  BILDU: { offers: [], ally: ['VOX', 'PP'], txt: 'Nunca con PP ni VOX en el Gobierno.' },
  BNG: { offers: [], ally: ['VOX', 'PP'], txt: 'Nunca con PP ni VOX en el Gobierno.' },
  PNV: { offers: [], ally: ['VOX'], txt: 'Inversiones para Euskadi siempre en la mesa; con VOX, no.', need: 'presupuesto' },
  CC: { offers: [], ally: [], txt: 'Fondos para Canarias por delante de cualquier otra cosa.', need: 'presupuesto' },
};
/** ¿Cruza la oferta alguna línea roja? Devuelve el motivo o null. */
export function crossesRed(g, neg) {
  const R = RED[neg.pid]; if (!R) return null;
  for (const k of R.offers || []) if (neg.offer[k]) return `¿${OFFERS.find(o => o.id === k).label}? Eso es inaceptable para nosotros.`;
  if (R.maxTerr !== undefined && (neg.offer.territorial || 0) > R.maxTerr) return 'Un acuerdo territorial de ese calado cruza nuestra línea roja.';
  const allies = [g.pid, ...(g.gov.party === g.pid ? g.gov.partners : [])];
  const bad = (R.ally || []).find(a => allies.includes(a));
  if (bad && ['si', 'coalicion', 'legislatura'].includes(neg.ask)) return `No apoyaremos nada que dependa de ${g.defs[bad]?.short || bad}.`;
  if (R.need && !neg.offer[R.need] && ['si', 'coalicion', 'legislatura', 'presupuestos'].includes(neg.ask)) return `Sin ${OFFERS.find(o => o.id === R.need).label.toLowerCase()} no firmamos nada.`;
  return null;
}
export const wantOf = pid => WANT[pid] || { ministerio: .5, legislativo: .6, presupuesto: .6, reforma: .6, apoyo: .5, territorial: .5 };

export function newNegotiation(g, pid, ask) {
  return { pid, ask, round: 0, offer: {}, log: [], closed: false, result: null, lockedUntil: 0 };
}

/** Evalúa la oferta del jugador. Devuelve respuesta del interlocutor: acepta, contraoferta, rechaza o rompe. */
export function evaluateOffer(g, r, neg) {
  const pid = neg.pid, D = g.defs[pid], P = g.parties[pid];
  const w = wantOf(pid);
  const value = sum(Object.entries(neg.offer).map(([k, lvl]) => lvl * (w[k] ?? 0.5) * 0.95));
  const ask = ASKS.find(a => a.id === neg.ask);
  const d = ideoDist(g.defs[g.pid].ideo, D.ideo);
  const broken = g.pacts.filter(p => p.partyId === pid && p.broken).length;
  let cost = ask.cost * (1 + d * 2.0) * (1 - (D.tx || 0) * 0.35);
  cost -= (P.rel / 100) * 0.9; cost += broken * 0.8;
  cost += neg.round * -0.15; // el cansancio ablanda
  const seatsF = Math.max(0.6, 1.2 - g.parties[g.pid].seats / 300);
  cost *= seatsF;
  const red = crossesRed(g, neg), redLine = !!red || (d > 0.5 && ['si', 'coalicion'].includes(neg.ask));
  const margin = value - cost + r.norm() * 0.25;
  neg.round++;
  let res;
  if (redLine) res = { kind: 'rechazo', red: true, text: `${leaderName(g, pid)} lo descarta: «${red || 'Estamos demasiado lejos: eso cruza nuestras líneas rojas.'}»`, margin };
  else if (margin >= 0) res = { kind: 'acepta', text: `${leaderName(g, pid)} acepta: «Tenemos un acuerdo.»`, margin };
  else if (margin > -1.4 && neg.round < 4) {
    const ask2 = Object.keys(w).filter(k => (neg.offer[k] || 0) < 3).sort((a, b) => w[b] * (3 - (neg.offer[b] || 0)) - w[a] * (3 - (neg.offer[a] || 0)))[0];
    const lbl = OFFERS.find(o => o.id === ask2)?.label || ask2;
    res = { kind: 'contraoferta', text: `${leaderName(g, pid)} responde con una contraoferta: «Nos falta algo: más en ${lbl.toLowerCase()}. Hablamos de ${DEMAND_TXT[pid] || 'nuestras prioridades'}.»`, want: ask2, margin };
  } else if (margin < -2.4) res = { kind: 'rompe', text: `${leaderName(g, pid)} da por rota la negociación: «Así no.»`, margin };
  else res = { kind: 'rechazo', text: `${leaderName(g, pid)} rechaza la propuesta: «Insuficiente para lo que se pide.»`, margin };
  neg.log.push({ round: neg.round, offer: { ...neg.offer }, res });
  return res;
}

/** Cierra un pacto: registra compromisos con vencimiento (memoria de promesas entre partidos). */
export function closeDeal(g, r, neg) {
  const pid = neg.pid;
  const kind = { si: 'investidura', abstencion: 'abstencion', presupuestos: 'presupuestos', legislatura: 'legislatura', coalicion: 'coalicion' }[neg.ask];
  const items = Object.entries(neg.offer).map(([k, lvl]) => ({ type: k, lvl, due: g.t + 90 + lvl * 60, done: false, text: OFFERS.find(o => o.id === k).label }));
  g.pacts.push({ id: uid(), partyId: pid, with: g.pid, kind, label: ASKS.find(a => a.id === neg.ask).label, since: g.t, until: g.t + (kind === 'coalicion' ? 1460 : kind === 'legislatura' ? 900 : kind === 'presupuestos' ? 420 : 200), items, broken: false });
  let coh = 0; for (const [k] of Object.entries(neg.offer)) coh += OFFERS.find(o => o.id === k).coh;
  applyFx(g, { coh, rel: { [pid]: 12 }, rep: 0.5 });
  if (neg.ask === 'coalicion') { if (!g.gov.partners.includes(pid) && g.gov.party === g.pid) g.gov.partners.push(pid); }
  career(g, `Pacto con ${g.defs[pid].short}: ${ASKS.find(a => a.id === neg.ask).label.toLowerCase()}.`, 'pacto');
  story(g, `${g.defs[g.pid].short} y ${g.defs[pid].short} sellan un acuerdo`, { type: 'gov', tone: 0.3, w: 1.2, party: g.pid });
  neg.closed = true; neg.result = 'acuerdo';
}

/** Comprueba compromisos vencidos de los pactos (se invoca a diario). */
export function checkPactDue(g, r) {
  for (const p of g.pacts) {
    if (p.broken || p.until < g.t) continue;
    for (const it of p.items || []) {
      if (!it.done && !it.asked && it.due <= g.t) {
        it.asked = true;
        g.pending.push({ id: uid(), kind: 'pacto', pactId: p.id, item: it.type, text: it.text, party: p.partyId, t: g.t });
      }
    }
  }
}
export function resolvePactItem(g, pactId, itemType, choice) {
  const p = g.pacts.find(x => x.id === pactId); if (!p) return;
  const it = p.items.find(i => i.type === itemType); if (!it) return;
  const pid = p.partyId;
  if (choice === 'cumplir') { it.done = true; applyFx(g, { rel: { [pid]: 8 }, cred: 2, rep: 1, budget: -20 - it.lvl * 15, coh: -0.5 }); }
  else if (choice === 'aplazar') { it.due = g.t + 45; it.asked = false; applyFx(g, { rel: { [pid]: -4 } }); }
  else { it.done = true; p.broken = true; g.flags.hook = 'filtracion'; applyFx(g, { rel: { [pid]: -22 }, cred: -5, rep: -3, press: 4 }); g.parties[pid].heat = 30; story(g, `${g.defs[pid].short} acusa a ${g.defs[g.pid].short} de incumplir lo pactado`, { type: 'gov', tone: -0.7, w: 1.3, party: g.pid }); }
}

// ---------- Proyectos de ley de la IA y votaciones ordinarias ----------
const BILLS = [
  { title: 'Ley de reducción de listas de espera sanitarias', topic: 'sanidad', ideo: [-.3, -.1, 0] }, { title: 'Ley de protección del alquiler de vivienda habitual', topic: 'vivienda', ideo: [-.6, -.3, 0] },
  { title: 'Reforma fiscal para pymes y autónomos', topic: 'impuestos', ideo: [.4, 0, 0] }, { title: 'Ley de seguridad ciudadana', topic: 'seguridad', ideo: [.3, .5, .4] },
  { title: 'Ley de financiación autonómica singular', topic: 'territorial', ideo: [0, -.2, -.7] }, { title: 'Ley de calidad educativa', topic: 'educacion', ideo: [.1, .2, .2] },
  { title: 'Ley del sistema eléctrico y renovables', topic: 'energia', ideo: [-.2, -.2, 0] }, { title: 'Ley de integridad y transparencia', topic: 'corrupcion', ideo: [-.1, -.3, 0] },
  { title: 'Ley de extranjería y migración ordenada', topic: 'inmigracion', ideo: [.2, .4, .3] }, { title: 'Ley de agricultura y mundo rural', topic: 'agricultura', ideo: [.2, .2, .1] },
];
export function randomBill(g, r) {
  const b = r.pick(BILLS);
  const proposer = r.chance(0.6) ? g.gov.party : r.pick(rivalsOf(g).slice(0, 4));
  return { id: uid(), ...b, proposer, amend: {} };
}
export function playerVoteOnBill(g, r, bill, vote) {
  const res = lawVote(g, r, { ideo: bill.ideo, proposer: bill.proposer, title: bill.title, amend: bill.amend }, vote);
  res.ok = res.yes > res.no;
  const align = ideoDist(g.defs[g.pid].ideo, bill.ideo) < 0.3;
  const sm = g.stance[bill.topic];
  const prop = bill.proposer;
  const fx = { rel: {} };
  if (vote === 'si') { fx.rel[prop] = 3; fx.coh = align ? 0.4 : -1.5; fx.cred = align ? 0.3 : -0.8; fx.pop = 0.1; }
  else if (vote === 'no') { fx.rel[prop] = -3; fx.coh = align ? -1.2 : 0.5; fx.mob = 0.3; fx.press = 0.5; }
  else { fx.coh = -0.2; fx.cred = -0.3; }
  if (sm && ((sm.s > 0 && vote === 'no') || (sm.s < 0 && vote === 'si')) && bill.topic) { fx.cred = (fx.cred || 0) - 3; g.contr.push({ id: uid(), t: g.t, topic: bill.topic, old: sm.text, now: `Voto ${vote} a «${bill.title}»`, resolved: false }); notify(g, 'Tu voto choca con una declaración anterior.', 'warn'); }
  applyFx(g, fx);
  g.stats.votes++;
  g.congress.history.unshift({ t: g.t, title: bill.title, yes: res.yes, no: res.no, abs: res.abs, ok: res.ok, mine: vote });
  g.congress.history.length = Math.min(g.congress.history.length, 30);
  return res;
}

export const hemiParties = g => hemiOrder(g.defs);
