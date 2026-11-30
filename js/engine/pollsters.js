// ENCUESTADORAS ficticias. La intención de voto «real» de la simulación (g.parties[x].poll) no se ve directamente:
// cada casa publica una estimación con su sesgo ideológico, su tamaño de muestra (margen de error), sus indecisos y su
// fecha de campo. Por eso las encuestas discrepan entre sí y no siempre aciertan. Deterministas por semana: no cambian al redibujar.
import { hash } from '../util.js';

export const POLLSTERS = [
  { id: 'cis', n: 'Centro de Estudios Sociales', short: 'CES', n0: 3900, lean: -0.6, und: 1.3, note: 'Muestra grande, pero tiende a favorecer a la izquierda' },
  { id: 'sig', n: 'Sigma Opinión', short: 'Sigma', n0: 1200, lean: 0.15, und: 0.8, note: 'Casa veterana, sesgo leve' },
  { id: 'iba', n: 'Ibérica Datos', short: 'Ibérica', n0: 1000, lean: 0.55, und: 0.7, note: 'Suele inflar a la derecha' },
  { id: 'net', n: 'NetPanel', short: 'NetPanel', n0: 2500, lean: 0, und: 0.6, note: 'Panel en línea: rápida y volátil' },
  { id: 'cal', n: 'Calle 40dB', short: 'Calle', n0: 800, lean: -0.2, und: 1.0, note: 'Muestra pequeña: márgenes amplios' },
];
// ruido normal determinista
function gauss(seed) { let x = hash(seed) / 4294967296, y = hash(seed + 'b') / 4294967296; x = Math.max(1e-6, x); return Math.sqrt(-2 * Math.log(x)) * Math.cos(2 * Math.PI * y); }

/** Encuesta publicada esta semana por una casa. */
export function pollOf(g, P, wk = Math.floor(g.t / 7)) {
  const ids = Object.keys(g.parties).filter(k => k !== 'OTROS' && g.parties[k].poll > 0.3);
  const n = Math.round(P.n0 * (0.85 + (hash(P.id + wk) % 30) / 100));
  const est = {};
  for (const k of ids) {
    const p = g.parties[k].poll / 100, ideo = g.defs[k].ideo?.[0] ?? 0;
    const se = Math.sqrt((p * (1 - p)) / n) * 100;
    est[k] = Math.max(0.1, g.parties[k].poll + P.lean * ideo * 1.6 + gauss(`${P.id}|${k}|${wk}`) * se * 1.15);
  }
  const tot = Object.values(est).reduce((a, b) => a + b, 0), keep = 100 - (g.parties.OTROS?.poll ?? 2);
  for (const k of ids) est[k] = (est[k] / tot) * keep;
  const elec = g.elections.next.find(e => e.type === 'generales'), days = elec ? elec.t - g.t : 400;
  const und = Math.max(6, Math.min(28, (8 + Math.min(18, days / 30)) * P.und));
  return { P, n, est, moe: 1.96 * Math.sqrt(0.25 / n) * 100, und, field: g.t - 3 - (hash(P.id + wk) % 4) };
}
export const allPolls = g => POLLSTERS.map(P => pollOf(g, P));
/** Promedio ponderado por tamaño de muestra. */
export function average(g) {
  const L = allPolls(g), W = L.reduce((a, x) => a + Math.sqrt(x.n), 0), out = {};
  for (const x of L) for (const [k, v] of Object.entries(x.est)) out[k] = (out[k] || 0) + (v * Math.sqrt(x.n)) / W;
  const spread = k => { const vs = L.map(x => x.est[k] ?? 0); return [Math.min(...vs), Math.max(...vs)]; };
  return { avg: out, spread, polls: L };
}
