// Motor electoral: D'Hondt, reparto por circunscripciones, proyecciones y noche electoral. Reproducible por semilla.
import { clamp, sum, hash, R, seeded } from '../util.js';
import { PROVS, REGIONS, BASE2023, NAT2023, provsOf } from '../data/geo.js';

/** Ley D'Hondt con umbral (porcentaje sobre votos válidos de la circunscripción). */
export function dhondt(votes, seats, thr = 3) {
  const total = sum(Object.values(votes));
  const res = {};
  let elig = Object.keys(votes).filter(k => votes[k] > 0 && (votes[k] / total) * 100 >= thr);
  if (!elig.length) elig = Object.keys(votes).filter(k => votes[k] > 0);
  elig.forEach(k => (res[k] = 0));
  for (let i = 0; i < seats; i++) {
    let best = null, bq = -1;
    for (const k of elig) {
      const q = votes[k] / (res[k] + 1);
      if (q > bq || (q === bq && best && votes[k] > votes[best])) { bq = q; best = k; }
    }
    if (best == null) break;
    res[best]++;
  }
  return res;
}

const GEO_POD = reg => (BASE2023[reg]?.SUMAR ?? 10) / 12.3;

/** Cuota de voto de cada partido en una provincia dado el estado nacional. */
export function provShares(g, prov, nat, bonus = 0) {
  const raw = {};
  for (const id of Object.keys(nat)) {
    const d = g.defs[id];
    let v;
    if (NAT2023[id] !== undefined) v = ((BASE2023[prov.reg]?.[id] ?? 0) * nat[id]) / NAT2023[id];
    else if (id === 'PODEMOS') v = nat[id] * GEO_POD(prov.reg);
    else v = nat[id] * (d.scope === 'regional' && d.regions && !d.regions.includes(prov.reg) ? 0 : 1);
    if (v <= 0) { raw[id] = 0; continue; }
    const tex = 1 + ((hash(prov.id + id) % 1000) / 1000 - 0.5) * 0.16;
    const urb = 1 - (prov.urb - 0.5) * d.ideo[0] * 0.3;
    raw[id] = v * tex * urb * (id === g.pid ? 1 + bonus : 1);
  }
  const tot = sum(Object.values(raw)) || 1;
  const out = {};
  for (const id in raw) out[id] = raw[id] / tot;
  return out;
}

/** Elecciones generales: devuelve votos, escaños y participación por provincia. */
export function runGeneral(g, nat, { seed = 1, noise = 0, mob = 0 } = {}) {
  const r = seeded(seed);
  const ids = Object.keys(nat);
  const ns = Object.fromEntries(ids.map(i => [i, 1 + r.norm() * noise * 0.5]));
  const prov = {}, seats = {}, votes = {};
  let totVotes = 0, totEl = 0;
  for (const p of PROVS) {
    const sh = provShares(g, p, nat, g.campaign?.prov?.[p.id] || 0);
    const noisy = {};
    let tot = 0;
    for (const id of ids) { noisy[id] = Math.max(0, sh[id] * ns[id] * (1 + r.norm() * noise * 0.5)); tot += noisy[id]; }
    const turn = clamp(REGIONS[p.reg].turn + mob * 0.04 + r.norm() * noise * 0.02, 0.4, 0.85);
    const el = p.el * 1000;
    const v = {};
    for (const id of ids) v[id] = Math.round((noisy[id] / (tot || 1)) * el * turn * 0.99);
    const st = dhondt(v, p.seats, 3);
    prov[p.id] = { votes: v, seats: st, turnout: turn, valid: sum(Object.values(v)) };
    totVotes += sum(Object.values(v)); totEl += el;
    for (const id of ids) { seats[id] = (seats[id] || 0) + (st[id] || 0); votes[id] = (votes[id] || 0) + v[id]; }
  }
  const natShare = {};
  for (const id of ids) natShare[id] = (votes[id] / totVotes) * 100;
  return { type: 'generales', prov, seats, votes, nat: natShare, turnout: (totVotes / totEl) * 100 };
}

export function natPoll(g) { return Object.fromEntries(Object.keys(g.parties).map(k => [k, g.parties[k].poll])); }
export function projection(g) { return runGeneral(g, natPoll(g), { seed: 7, noise: 0 }); }

/** Europeas: circunscripción única, 61 escaños, sin umbral relevante. */
export function runEuropeas(g, nat, seed) {
  const r = seeded(seed);
  const votes = {};
  for (const id in nat) votes[id] = Math.max(0, nat[id] * (1 + r.norm() * 0.08)) * 1e5;
  const seats = dhondt(votes, 61, 0.1);
  const tot = sum(Object.values(votes));
  return { type: 'europeas', seats, nat: Object.fromEntries(Object.keys(votes).map(k => [k, (votes[k] / tot) * 100])), turnout: 50 + r.norm() * 2 };
}

/** Autonómicas y municipales: reparto por comunidad con su umbral. */
export function runRegional(g, nat, seed) {
  const r = seeded(seed);
  const regions = {};
  for (const [rk, rg] of Object.entries(REGIONS)) {
    const provs = provsOf(rk);
    const v = {};
    for (const p of provs) {
      const sh = provShares(g, p, nat, g.campaign?.prov?.[p.id] || 0);
      for (const id in sh) v[id] = (v[id] || 0) + sh[id] * p.el * (1 + r.norm() * 0.04);
    }
    const seats = dhondt(v, rg.seats, rg.thr);
    const tot = sum(Object.values(v));
    regions[rk] = { seats, shares: Object.fromEntries(Object.keys(v).map(k => [k, (v[k] / tot) * 100])) };
  }
  // alcaldías en capitales de provincia (aprox.)
  const mayors = {};
  for (const p of PROVS) {
    const sh = provShares(g, p, nat, 0);
    let best = null, bv = -1;
    for (const id in sh) { const v = sh[id] * (1 + r.norm() * 0.18); if (v > bv) { bv = v; best = id; } }
    mayors[p.id] = best;
  }
  const mayorCount = {};
  Object.values(mayors).forEach(id => (mayorCount[id] = (mayorCount[id] || 0) + 1));
  return { type: 'autonomicas', regions, mayors, mayorCount, nat, turnout: 62 + r.norm() * 2 };
}

/** Ganador por provincia, para colorear el mapa. */
export function winnerMap(g, nat) {
  const out = {};
  for (const p of PROVS) {
    const sh = provShares(g, p, nat, g.campaign?.prov?.[p.id] || 0);
    const sorted = Object.entries(sh).sort((a, b) => b[1] - a[1]);
    out[p.id] = { win: sorted[0][0], share: sorted[0][1] * 100, second: sorted[1][0], sh };
  }
  return out;
}

// ---------- Noche electoral: escrutinio progresivo ----------
export function nightPlan(res, seed) {
  const r = seeded(seed ^ 0x5bd1e995);
  const plan = {};
  for (const pid in res.prov) {
    plan[pid] = { speed: r.range(0.55, 1.5), noise: Object.fromEntries(Object.keys(res.prov[pid].votes).map(k => [k, r.norm() * 0.14])) };
  }
  return plan;
}

/** Estado parcial del escrutinio cuando se ha contado una fracción f (0..1) del tiempo total. */
export function partialAt(res, plan, f, g) {
  const seats = {}, votes = {};
  let counted = 0, totalValid = 0;
  for (const p of PROVS) {
    const pr = res.prov[p.id], pl = plan[p.id];
    const prog = clamp(f * pl.speed * 1.12, 0, 1);
    const v = {};
    for (const id in pr.votes) v[id] = Math.round(pr.votes[id] * prog * (1 + pl.noise[id] * (1 - prog)));
    const tot = sum(Object.values(v));
    counted += prog * pr.valid; totalValid += pr.valid;
    if (tot > 0) { const st = dhondt(v, p.seats, 3); for (const id in st) seats[id] = (seats[id] || 0) + st[id]; }
    for (const id in v) votes[id] = (votes[id] || 0) + v[id];
  }
  const totVotes = sum(Object.values(votes)) || 1;
  const share = Object.fromEntries(Object.keys(votes).map(k => [k, (votes[k] / totVotes) * 100]));
  return { seats, share, pct: (counted / totalValid) * 100 };
}

/** Sondeo a pie de urna: aproximación con error. */
export function exitPoll(res, seed) {
  const r = seeded(seed ^ 0xabcdef);
  const seats = {};
  for (const id in res.seats) seats[id] = Math.max(0, Math.round(res.seats[id] + r.norm() * (2 + res.seats[id] * 0.04)));
  return seats;
}

/** Ganador provisional de cada provincia con el escrutinio actual (para el mapa de la noche electoral). */
export function partialWinners(res, plan, f) {
  const out = {};
  for (const p of PROVS) {
    const pr = res.prov[p.id], pl = plan[p.id], prog = clamp(f * pl.speed * 1.12, 0, 1);
    if (prog < 0.04) { out[p.id] = null; continue; }
    let best = null, bv = -1;
    for (const id in pr.votes) { const v = pr.votes[id] * prog * (1 + pl.noise[id] * (1 - prog)); if (v > bv) { bv = v; best = id; } }
    out[p.id] = best;
  }
  return out;
}
