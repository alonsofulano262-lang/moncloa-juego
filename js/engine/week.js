// Ritmo semanal: cada lunes, balance de la semana anterior, el reto de la semana (con premio o coste reales)
// y un avance de lo que viene, construido SOLO con hechos de la partida (agenda, elecciones, crisis, promesas, consecuencias pendientes).
import { uid, f1, fmtDate, weekday, WD } from '../util.js';
import { applyFx, story, leaderName, rivalsOf } from './model.js';
import { TOPIC } from '../data/topics.js';

const P_ = g => g.parties[g.pid];
const n1 = v => f1(v).replace('.', ',');
const rivalOf = g => rivalsOf(g)[0];

/** Instantánea con la que se mide el reto. */
const snap = g => ({ t: g.t, poll: P_(g).poll, pop: g.player.pop, coh: g.party.coh, press: g.player.press, cred: g.player.cred, rallies: g.stats.rallies, debates: g.stats.debates, press_n: g.stats.press, rel: rivalOf(g) ? g.parties[rivalOf(g)].rel : 0, rid: rivalOf(g) });

export const CHALLENGES = {
  encuesta: { t: () => 'Sube al menos medio punto en la encuesta', prog: (g, s) => (P_(g).poll - s.poll) / 0.5, win: { mob: 2.5, coh: 1.5 }, winTxt: 'La militancia se viene arriba', lose: { coh: -1 }, loseTxt: 'En la ejecutiva hay caras largas' },
  popular: { t: () => 'Gana dos puntos de popularidad', prog: (g, s) => (g.player.pop - s.pop) / 2, win: { cred: 1.5, rep: 1 }, winTxt: 'Los columnistas hablan de «efecto líder»', lose: { rep: -0.8 }, loseTxt: 'Se habla de desgaste' },
  unidad: { t: () => 'Termina la semana con el partido más unido que al empezar', prog: (g, s) => (g.party.coh - s.coh) / 2 + 0.01, win: { pop: 1.2 }, winTxt: 'Imagen de partido unido', lose: { press: 1.5 }, loseTxt: 'La prensa huele división' },
  calma: { t: () => 'Rebaja la presión mediática sobre ti', prog: (g, s) => (s.press - g.player.press) / 3, win: { trust: 1.5 }, winTxt: 'Una semana sin sobresaltos da confianza', lose: { cred: -0.8 }, loseTxt: 'El ruido sigue persiguiéndote' },
  rival: { t: g => `Mejora tu relación con ${g.defs[rivalOf(g)]?.short || 'tu principal rival'}`, ok: g => !!rivalOf(g), prog: (g, s) => (s.rid ? (g.parties[s.rid].rel - s.rel) / 4 : 0), win: { cred: 1, trust: 1 }, winTxt: 'Se abre una vía de diálogo', lose: {}, loseTxt: 'Las trincheras siguen donde estaban' },
  calle: { t: () => 'Da la cara: un mitin, un debate o una entrevista', prog: (g, s) => (g.stats.rallies - s.rallies) + (g.stats.debates - s.debates) + (g.stats.press - s.press_n), win: { mob: 2, pop: 0.8 }, winTxt: 'Te ven en la calle y en los platós', lose: { mob: -1.2 }, loseTxt: 'Se nota que no has salido del despacho' },
};

function pickChallenge(g, r, prev) {
  const ids = Object.keys(CHALLENGES).filter(id => id !== prev && (!CHALLENGES[id].ok || CHALLENGES[id].ok(g)));
  // favorece el reto que más necesita la partida
  const w = id => 1 + (id === 'unidad' && g.party.coh < 50 ? 2 : 0) + (id === 'calma' && g.player.press > 55 ? 2 : 0) + (id === 'calle' && g.player.mob < 45 ? 1.5 : 0) + (id === 'encuesta' ? 1 : 0);
  let tot = ids.reduce((a, id) => a + w(id), 0), x = r.next() * tot;
  for (const id of ids) { x -= w(id); if (x <= 0) return id; }
  return ids[0];
}

/** Lo que viene: solo cosas que existen en la partida. */
export function teasers(g) {
  const out = [];
  const ag = g.agenda.filter(a => !a.done && a.t > g.t && a.t <= g.t + 7).sort((a, b) => a.t - b.t || a.m - b.m);
  for (const a of ag.slice(0, 2)) out.push({ k: a.type === 'debate' ? 'mic' : a.type === 'votacion' || a.type === 'control' ? 'scale' : 'cal', t: `${WD[weekday(a.t)][0].toUpperCase() + WD[weekday(a.t)].slice(1)}: ${a.title}` });
  const el = g.elections.next[0];
  if (el && el.t - g.t <= 60) out.push({ k: 'flag', t: `Elecciones en ${el.t - g.t} días` });
  const cr = g.crises.slice().sort((a, b) => b.sev - a.sev)[0];
  if (cr) out.push({ k: 'alert', t: `Sigue abierta: ${cr.title}` });
  const pr = g.promises.filter(p => p.status === 'pendiente' && p.due - g.t <= 14 && p.due >= g.t)[0];
  if (pr) out.push({ k: 'pen', t: `Vence tu promesa: «${pr.text.slice(0, 70)}${pr.text.length > 70 ? '…' : ''}»` });
  const A = g.arc;
  if (A && A.due && A.due.some(d => d.t <= g.t + 7)) out.push({ k: 'eye', t: 'Algo que decidiste hace unos días está a punto de volver' });
  const rid = rivalOf(g);
  if (rid && g.parties[rid].rel < -25) out.push({ k: 'users', t: `${leaderName(g, rid)} prepara su ofensiva contra ti` });
  const hot = Object.entries(g.issues).sort((a, b) => b[1].sal - a[1].sal)[0];
  if (hot && out.length < 4) out.push({ k: 'news', t: `El tema que domina: ${TOPIC[hot[0]].label}` });
  return out.slice(0, 4);
}

/** Llamar una vez al día (tras el tick). Los lunes abre la tarjeta de la semana. */
export function weekTick(g, r) {
  const W = (g.week ||= { n: 0, last: null, ch: null, s: null, hist: [] });
  if (!W.ch) { W.ch = pickChallenge(g, r); W.s = snap(g); }
  if (weekday(g.t) !== 1 || W.lastT === g.t) return;
  if (g.t - W.s.t < 4) { W.lastT = g.t; return; }
  W.lastT = g.t; W.n++;
  // resolver el reto anterior
  let res = null;
  if (W.ch && W.s) {
    const C = CHALLENGES[W.ch], p = C.prog(g, W.s), ok = p >= 1;
    applyFx(g, ok ? C.win : C.lose);
    res = { id: W.ch, t: C.t(g), ok, txt: ok ? C.winTxt : C.loseTxt, fx: ok ? C.win : C.lose };
    story(g, ok ? `Semana redonda: ${C.winTxt.toLowerCase()}` : `Semana gris: ${C.loseTxt.toLowerCase()}`, { type: 'player', tone: ok ? 0.4 : -0.3, w: 1, party: g.pid });
  }
  const s0 = W.s || snap(g);
  const sum = { dPoll: P_(g).poll - s0.poll, dPop: g.player.pop - s0.pop, poll: P_(g).poll, head: (g.stories.slice(-12).sort((a, b) => b.w - a.w)[0] || {}).title || null };
  W.ch = pickChallenge(g, r, W.ch); W.s = snap(g);
  W.hist.push({ n: W.n, t: g.t, ok: res ? res.ok : null });
  g.pending.unshift({ id: uid(), kind: 'semana', n: W.n, res, sum, ch: W.ch, tz: teasers(g) });
}

/** Progreso del reto en curso (0..1) para el HUD. */
export function challengeNow(g) {
  const W = g.week; if (!W || !W.ch || !W.s) return null;
  const C = CHALLENGES[W.ch]; return { t: C.t(g), p: Math.max(0, Math.min(1, C.prog(g, W.s))), left: 7 - ((weekday(g.t) + 6) % 7) };
}
