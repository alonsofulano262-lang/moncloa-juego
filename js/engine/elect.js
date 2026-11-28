// Ejecución de elecciones: calcula el resultado real y aplica sus consecuencias.
import { clamp, fmtDate, sum, uid } from '../util.js';
import { runGeneral, runEuropeas, runRegional, natPoll } from './elections.js';
import { applyFx, notify, story, career, shiftPoll, normalizePolls, leaderName, rivalsOf } from './model.js';
import { applyGeneralResult } from './congress.js';
import { lastElectionAdvance } from './time.js';

/** Resultado "real" de las elecciones: partiendo de las encuestas añade error sistemático y de movilización. */
export function computeElection(g, r, etype) {
  const nat = natPoll(g);
  const sw = {};
  for (const k in nat) sw[k] = 1 + r.norm() * 0.06;
  const mob = (g.player.mob - 50) / 50;
  const adj = {};
  for (const k in nat) adj[k] = Math.max(0.05, nat[k] * sw[k] * (k === g.pid ? 1 + mob * 0.04 + (g.campaign.active ? 0.01 : 0) : 1));
  const tot = sum(Object.values(adj));
  for (const k in adj) adj[k] = (adj[k] / tot) * 100;
  const seed = g.seed + g.t * 7;
  if (etype === 'generales') return runGeneral(g, adj, { seed, noise: 0.05, mob });
  if (etype === 'europeas') return { ...runEuropeas(g, adj, seed), nat: adj };
  return runRegional(g, adj, seed);
}

export function finishGeneral(g, r, res) {
  lastElectionAdvance(g, 'generales');
  applyGeneralResult(g, res, r);
  const mine = res.seats[g.pid] || 0;
  const rank = Object.keys(res.seats).sort((a, b) => res.seats[b] - res.seats[a]).indexOf(g.pid) + 1;
  applyFx(g, { pop: rank === 1 ? 4 : rank === 2 ? 0 : -3, rep: rank === 1 ? 3 : -1, coh: rank <= 2 ? 3 : -4, mob: 2 });
  if (g.player.role === 'candidato') g.player.role = 'oposicion';
}

export function finishOther(g, r, res, etype) {
  lastElectionAdvance(g, etype);
  const mine = res.nat[g.pid] ?? 0;
  const before = g.parties[g.pid].poll;
  const delta = mine - before;
  g.elections.history.push({ type: etype, t: g.t, nat: res.nat, seats: res.seats || null, turnout: res.turnout });
  for (const k of Object.keys(g.parties)) {
    const v = res.nat[k] ?? g.parties[k].poll;
    g.parties[k].fund += (v - g.parties[k].poll) * 0.45; g.parties[k].poll = g.parties[k].poll * 0.5 + v * 0.5;
  }
  normalizePolls(g);
  applyFx(g, { pop: delta * 0.8, coh: delta * 0.6, rep: delta * 0.4, mob: 1.5 });
  career(g, `${etype === 'europeas' ? 'Elecciones europeas' : 'Autonómicas y municipales'}: ${mine.toFixed(1).replace('.', ',')}% de los votos.`, 'elecciones');
  story(g, `${etype === 'europeas' ? 'Europeas' : 'Autonómicas y municipales'}: ${g.defs[g.pid].short} ${delta >= 0 ? 'mejora' : 'retrocede'}`, { type: 'gov', w: 2, tone: delta, party: g.pid });
  return { delta };
}
