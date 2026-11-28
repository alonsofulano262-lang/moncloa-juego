// Redes sociales simuladas: interpretación del texto libre, viralidad, reacciones y tendencias. Todo ficticio.
import { clamp, sum, uid, normTxt, trunc, fmtDate, hash } from '../util.js';
import { TOPICS, TOPIC, UP, DOWN, KW } from '../data/topics.js';
import * as C from '../data/content.js';
import { applyFx, rivalsOf, leaderName, teamBonus, story, notify } from './model.js';

const count = (txt, list) => list.reduce((n, w) => n + (txt.includes(w) ? 1 : 0), 0);

/** Interpreta un texto libre: temas, postura, tono, promesas. */
export function analyze(text) {
  const n = normTxt(text);
  const topics = TOPICS.filter(t => t.kw.some(k => n.includes(k))).map(t => t.id);
  const up = count(n, UP), down = count(n, DOWN);
  const s = up > down ? 1 : down > up ? -1 : 0;
  const stance = {};
  topics.forEach(t => (stance[t] = s));
  const letters = text.replace(/[^A-Za-zÁÉÍÓÚÑáéíóúñ]/g, '');
  const caps = letters.length > 8 ? (text.replace(/[^A-ZÁÉÍÓÚÑ]/g, '').length / letters.length) : 0;
  const A = {
    topics, stance, up, down,
    insult: clamp(count(n, KW.insult) / 2, 0, 1), aggr: clamp(count(n, KW.aggr) / 2, 0, 1), emp: clamp(count(n, KW.emp) / 2, 0, 1),
    data: clamp(count(n, KW.data) / 2 + (/\d/.test(text) ? 0.3 : 0), 0, 1), humor: clamp(count(n, KW.humor) / 1.5, 0, 1),
    prom: clamp(count(n, KW.prom) / 1.5, 0, 1), evas: clamp(count(n, KW.evas) / 1, 0, 1), caps: clamp(caps * 2, 0, 1),
    excl: clamp((text.match(/!/g) || []).length / 4, 0, 1), len: text.length,
  };
  return A;
}

/** Evalúa la recepción de un mensaje en el contexto actual. Devuelve sentimiento, viralidad y efectos. */
export function evaluate(g, A, r, ctx = {}) {
  const P = g.player;
  const mainT = A.topics.length ? A.topics : [];
  const rel = mainT.length ? Math.max(...mainT.map(t => g.issues[t].sal)) : 0.25;
  const align = mainT.length ? sum(mainT.map(t => (A.stance[t] || 0) * g.issues[t].mood)) / mainT.length : 0;
  const polTopic = mainT.length ? Math.max(...mainT.map(t => g.issues[t].pol)) : 0.2;
  const hot = ctx.trendMatch || (mainT.length && g.trends.some(tr => tr.topic && mainT.includes(tr.topic) && tr.vol > 30));
  const toneSent = 0.28 * A.emp + 0.22 * A.data + 0.1 * A.humor - 0.45 * A.insult - 0.2 * A.aggr + 0.08 * A.prom - 0.25 * A.evas - 0.12 * A.caps;
  const credF = (P.cred - 50) / 100;
  const contradictions = ctx.contradictions || [];
  const polar = clamp(0.4 * A.aggr + 0.8 * A.insult + 0.35 * Math.abs(align) + 0.3 * polTopic + 0.25 * A.caps + 0.1 * A.excl, 0, 1);
  const hostile = ctx.hostile || 0;
  let sentiment = clamp(0.6 * align * (0.5 + rel) + toneSent + 0.45 * credF - 0.5 * contradictions.length - 0.18 * hostile + r.norm() * 0.14, -1, 1);
  const satF = 1 - clamp(P.satur / 160, 0, 0.6);
  let virality = clamp((0.14 + 0.5 * polar + 0.35 * A.humor + 0.35 * rel + (hot ? 0.18 : 0) + contradictions.length * 0.12 + r.norm() * 0.1) * satF + (ctx.kindBonus || 0), 0.02, 1);
  if (A.len < 20) virality *= 0.7;
  const S = (0.4 + virality * 1.6) * (ctx.scale ?? 1);
  const neg = sentiment < 0 && virality > 0.55 ? 1.35 : 1; // viral negativo: el daño se amplifica
  const fx = {
    pop: sentiment * S * 1.15 * neg, rep: sentiment * S * 0.6 - A.insult * S * 0.8, mob: (sentiment * 0.35 + polar * 0.75) * S, trust: sentiment * S * 0.7 - polar * S * 0.45,
    press: (polar * 2.2 + contradictions.length * 3 + (sentiment < 0 ? 1.2 : -0.4)) * S * 0.8, cred: A.data * 0.7 * S - contradictions.length * 6 - A.insult * 2 - (A.prom ? 0.4 : 0) - A.evas * 1.5,
    poll: sentiment * S * 0.11 * neg, coh: polar * (sentiment > 0 ? 0.2 : -0.7) * S, sat: 4 + virality * 4, fat: 1,
  };
  return { sentiment, virality, polar, hot, fx, align, rel };
}

export function stanceCheck(g, A, text) {
  const out = [];
  for (const t of A.topics) {
    const s = A.stance[t]; if (!s) continue;
    const prev = g.stance[t];
    if (prev && prev.s === -s && g.t - prev.t < 1500) out.push({ topic: t, old: prev.text, date: prev.t, s, prevS: prev.s });
  }
  return out;
}
export function recordStance(g, A, text) {
  for (const t of A.topics) if (A.stance[t]) g.stance[t] = { s: A.stance[t], t: g.t, text: trunc(text, 120) };
}

/** Registra promesas detectadas en el texto. */
export function registerPromises(g, A, text, source) {
  if (A.prom < 0.3 || !A.topics.length) return [];
  const n = normTxt(text);
  const days = /cien dias|100 dias/.test(n) ? 100 : /(\d+) dias/.test(n) ? +n.match(/(\d+) dias/)[1] : /un ano|12 meses/.test(n) ? 365 : 270;
  const p = { id: uid(), text: trunc(text, 140), topic: A.topics[0], t: g.t, due: g.t + days, status: 'pendiente', source };
  g.promises.push(p);
  return [p];
}

export function addHemeroteca(g, text, channel, A, tone = '') {
  g.hemeroteca.push({ id: uid(), t: g.t, m: g.m, text: trunc(text, 220), channel, topics: A?.topics || [], tone });
  if (g.hemeroteca.length > 600) g.hemeroteca.shift();
}

// ---------- Cuentas ficticias ----------
function citizen(r) {
  const f = r.pick(C.FIRST), tail = r.pick(C.HANDLE_TAIL);
  return { name: f + ' ' + r.pick(['G.', 'M.', 'R.', 'S.', 'L.', 'A.']), handle: '@' + f.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '') + tail };
}
const frag = text => {
  const w = text.replace(/\s+/g, ' ').trim().split(' ');
  return w.slice(0, 9).join(' ') + (w.length > 9 ? '…' : '');
};
const fill = (tpl, o) => tpl.replace(/\{(\w+)\}/g, (_, k) => o[k] ?? '');

/** Genera la lluvia de reacciones de una publicación. */
export function makeReactions(g, r, { text, A, sentiment, virality, polar, contradictions, kind = 'post', postId, source = 'post' }) {
  const P = g.player, pd = g.defs[g.pid];
  const topic = A.topics[0] || 'economia', T = TOPIC[topic];
  const o = { frag: frag(text), topic: T.label, P: pd.short, old: contradictions?.[0]?.old || '', date: contradictions?.[0] ? fmtDate(contradictions[0].date, true) : '' };
  const n = 7 + Math.floor(virality * 14);
  const out = [];
  const push = (persona, name, handle, txt, s, extra = {}) => out.push({ id: uid(), t: g.t, m: g.m, persona, name, handle, text: txt, likes: Math.round((20 + r.next() * 300) * (1 + virality * 12)), sentiment: s, postId, topic, ...extra });
  const pPro = clamp(0.5 + sentiment * 0.5 - polar * 0.05, 0.08, 0.9);
  for (let i = 0; i < n; i++) {
    const roll = r.next();
    if (roll < 0.52) { // ciudadano
      const c = citizen(r), s = r.chance(pPro) ? 1 : r.chance(0.2) ? 0 : -1;
      const pre = r.fresh(s > 0 ? C.CIT_PRE_POS : s < 0 ? C.CIT_PRE_NEG : C.CIT_PRE_NEU, 'cpre' + s);
      const line = s > 0 ? r.fresh(T.pro, 'pro' + topic) : s < 0 ? r.fresh(T.con, 'con' + topic) : '';
      push('ciudadano', c.name, c.handle, (pre + ' ' + line + r.pick(C.CIT_SUF)).trim(), s);
    } else if (roll < 0.66) { // periodista
      const j = r.pick(C.JOURNALISTS), out2 = C.OUTLET[j[1]];
      const pool = contradictions?.length ? C.JOURN.contr : sentiment > 0.15 ? C.JOURN.pos : sentiment < -0.15 ? C.JOURN.neg : C.JOURN.neu;
      push('periodista', j[0], '@' + out2.name.split(' ').join('').toLowerCase().slice(0, 14), fill(r.fresh(pool, 'jr'), o) + (r.chance(0.35) ? ' ' + r.pick(T.q) : ''), sentiment > 0.15 ? 1 : sentiment < -0.15 ? -1 : 0, { verified: true });
    } else if (roll < 0.78) { // rival
      const riv = r.pick(rivalsOf(g).slice(0, 4)), rd = g.defs[riv];
      const pool = sentiment > 0.3 && r.chance(0.4) ? C.RIVAL.praise : sentiment < 0 && r.chance(0.5) ? C.RIVAL.mock : C.RIVAL.atk;
      push('rival', 'Portavoz de ' + rd.short + ' (ficticio)', '@portavoz_' + rd.short.toLowerCase().replace(/\W/g, ''), fill(r.fresh(pool, 'rv'), { ...o, R: rd.short }), -1, { partyId: riv, verified: true });
    } else if (roll < 0.87) { // meme
      push('meme', '@' + r.pick(C.MEME_ACCTS), '@' + r.pick(C.MEME_ACCTS), fill(r.fresh(C.MEMES, 'mm'), o), sentiment >= 0 ? 1 : -1, { kind: 'meme' });
    } else if (roll < 0.94) { // creador
      push('creador', r.pick(C.CREATORS), '@' + r.pick(C.CREATORS).toLowerCase().replace(/\W/g, ''), fill(r.fresh(C.CREATOR_T, 'cr'), o), 0, { kind: 'video' });
    } else { // comunidad
      const com = r.pick(C.COMMUNITIES);
      push('comunidad', com.n, '#' + com.n.replace(/\W/g, ''), fill(r.pick(C.COMM_T), { ...o, C: com.n }), com.lean * (A.stance[topic] || 0) > 0 ? 1 : -1);
    }
  }
  return out;
}

export function ensureTrend(g, tag, topic, vol) {
  let tr = g.trends.find(x => x.tag === tag);
  if (tr) { tr.vol = Math.min(100, tr.vol + vol); tr.age = 0; }
  else g.trends.push({ tag, topic, vol: Math.min(100, vol), age: 0 });
  g.trends.sort((a, b) => b.vol - a.vol);
  if (g.trends.length > 12) g.trends.length = 12;
}

/**
 * Publica un mensaje del jugador. kind: texto | video | meme | hilo.
 * Aplica efectos, crea métricas, reacciones, tendencias y consecuencias a varios días.
 */
export function publishPost(g, r, text, kind = 'texto') {
  const P = g.player;
  const A = analyze(text);
  const contr = stanceCheck(g, A, text);
  const kindBonus = { texto: 0, video: 0.12, meme: 0.1, hilo: 0.04 }[kind] || 0;
  const ev = evaluate(g, A, r, { contradictions: contr, kindBonus, scale: 1 + teamBonus(g, 'Redes sociales') * 0.15 });
  const views = Math.round(P.followers * (0.08 + 4 * ev.virality ** 2) * (0.85 + r.next() * 0.3) * (1 + (ev.hot ? 0.3 : 0)));
  const likes = Math.round(views * (0.03 + 0.05 * Math.max(0, ev.sentiment) + 0.01));
  const shares = Math.round(views * (0.004 + 0.02 * ev.virality));
  const comments = Math.round(views * (0.002 + 0.006 * ev.polar));
  const fol = Math.round(views * 0.002 * (ev.sentiment + 0.6));
  const hashtags = [];
  if (A.topics[0]) hashtags.push(r.pick(TOPIC[A.topics[0]].tags));
  const post = {
    id: uid(), t: g.t, m: g.m, kind, text, topics: A.topics, sentiment: ev.sentiment, virality: ev.virality, polar: ev.polar, hot: ev.hot,
    final: { views, likes, shares, comments, fol }, shown: 0.55, curve: [0.55, 0.25, 0.12, 0.05, 0.03].map((v, i) => (i < 2 ? v : v * (0.6 + ev.virality))),
    split: {}, contr: contr.map(c => c.topic), hashtags, fx: ev.fx, day: 0,
  };
  // reparto de opinión
  const pro = clamp(0.5 + ev.sentiment * 0.5, 0.05, 0.9), neu = clamp(0.2 - ev.polar * 0.12, 0.05, 0.25);
  post.split = { pro: Math.round(pro * (1 - neu) * 100), con: Math.round((1 - pro) * (1 - neu) * 100), neu: Math.round(neu * 100) };
  g.posts.unshift(post); if (g.posts.length > 80) g.posts.pop();
  // efectos
  applyFx(g, ev.fx);
  if (contr.length) { for (const c of contr) g.contr.push({ id: uid(), t: g.t, topic: c.topic, old: c.old, now: trunc(text, 120), resolved: false }); notify(g, 'Los medios detectan una contradicción con tu hemeroteca.', 'warn'); }
  recordStance(g, A, text);
  registerPromises(g, A, text, 'red');
  addHemeroteca(g, text, 'Red social', A, ev.sentiment > 0.2 ? 'bien' : ev.sentiment < -0.2 ? 'mal' : '');
  g.stats.posts++;
  // reacciones y tendencias
  const rx = makeReactions(g, r, { text, A, sentiment: ev.sentiment, virality: ev.virality, polar: ev.polar, contradictions: contr, postId: post.id });
  g.feed.unshift(...rx.reverse());
  if (g.feed.length > 260) g.feed.length = 260;
  if (A.topics[0] && ev.virality > 0.35) ensureTrend(g, hashtags[0], A.topics[0], 25 + ev.virality * 55);
  if (ev.virality > 0.7) ensureTrend(g, '#' + (A.topics[0] ? TOPIC[A.topics[0]].label.split(' ')[0] : 'Debate') + 'Hoy', A.topics[0] || null, 40 + ev.virality * 30);
  // la discusión desplaza la agenda de temas
  if (A.topics[0]) g.issues[A.topics[0]].sal = clamp(g.issues[A.topics[0]].sal + 0.04 * ev.virality, 0.05, 1);
  // Consecuencias diferidas
  post.waves = [];
  if (ev.virality > 0.45) post.waves.push({ d: 1, k: 'prensa' });
  if (ev.virality > 0.6) post.waves.push({ d: 2, k: 'memes' });
  if (Math.abs(ev.sentiment) > 0.3 && ev.virality > 0.5) post.waves.push({ d: 3, k: 'rivales' });
  const headline = ev.sentiment > 0.15 ? `${g.defs[g.pid].short} marca el debate: «${frag(text)}»` : ev.sentiment < -0.15 ? `Polémica por «${frag(text)}»` : `${g.defs[g.pid].short} abre debate en ${TOPIC[A.topics[0] || 'economia'].label}`;
  story(g, headline, { type: 'player', tone: ev.sentiment, topic: A.topics[0] || null, w: 0.8 + ev.virality, party: g.pid });
  return { post, ev, A, contr, reactions: rx };
}

/** Avance diario: la publicación sigue creciendo, hay oleadas de consecuencias y tendencias que decaen. */
export function tickSocial(g, r) {
  for (const p of g.posts) {
    if (p.day < p.curve.length) { p.day++; p.shown = Math.min(1, p.shown + (p.curve[p.day] ?? 0)); }
    for (const w of p.waves || []) {
      if (w.done || p.t + w.d > g.t) continue;
      w.done = true;
      const T = TOPIC[p.topics[0] || 'economia'];
      const mk = (persona, name, handle, txt, s, extra = {}) => g.feed.unshift({ id: uid(), t: g.t, m: 600, persona, name, handle, text: txt, likes: Math.round(100 + r.next() * 800 * (1 + p.virality * 10)), sentiment: s, postId: p.id, ...extra });
      if (w.k === 'prensa') { const j = r.pick(C.JOURNALISTS); mk('periodista', j[0], '@' + j[1], `Un día después: así se vive la polémica de «${frag(p.text)}» en ${T.label}.`, p.sentiment >= 0 ? 1 : -1, { verified: true }); applyFx(g, { press: p.sentiment < 0 ? 2 : -1, pop: p.sentiment * 0.4 }); }
      if (w.k === 'memes') { mk('meme', C.MEME_ACCTS[0], '@' + C.MEME_ACCTS[0], fill(r.pick(C.MEMES), { frag: frag(p.text), topic: T.label }), 0, { kind: 'meme' }); ensureTrend(g, '#MemePolitico', p.topics[0], 35); }
      if (w.k === 'rivales') { const rv = r.pick(rivalsOf(g).slice(0, 3)); mk('rival', 'Portavoz de ' + g.defs[rv].short + ' (ficticio)', '@portavoz_' + g.defs[rv].short.toLowerCase(), fill(r.pick(C.RIVAL.atk), { R: g.defs[rv].short, P: g.defs[g.pid].short, topic: T.label, frag: frag(p.text) }), -1, { partyId: rv }); applyFx(g, { rel: { [rv]: -2 }, heat: { [rv]: 4 }, poll: p.sentiment * 0.04 }); }
    }
  }
  for (const t of g.trends) { t.age++; t.vol = Math.max(0, t.vol - 5 - t.age * 0.6); }
  g.trends = g.trends.filter(t => t.vol > 3);
  // contenido ambiente (otras cuentas hablan de lo que preocupa)
  const hot = Object.entries(g.issues).sort((a, b) => b[1].sal - a[1].sal).slice(0, 3).map(x => x[0]);
  for (let i = 0; i < 2; i++) {
    const tp = r.pick(hot), T = TOPIC[tp], c = citizen(r), s = r.chance(0.5) ? 1 : -1;
    g.feed.unshift({ id: uid(), t: g.t, m: r.int(0, 1400), persona: 'ciudadano', name: c.name, handle: c.handle, text: r.fresh(s > 0 ? T.pro : T.con, 'amb' + tp) + ' ' + r.pick(T.tags), likes: r.int(5, 400), sentiment: s, ambient: true, topic: tp });
  }
  if (g.feed.length > 260) g.feed.length = 260;
  // seguidores crecen/decrecen con popularidad
  g.player.followers = Math.max(1000, Math.round(g.player.followers * (1 + (g.player.pop - 50) * 0.00004)));
}

/** Respuesta de un rival ante una declaración (para escenas de prensa y debate). */
export function rivalRetort(g, r, rid, topic, quote) {
  const rd = g.defs[rid], T = TOPIC[topic] || TOPIC.economia;
  return fill(r.fresh(C.RIVAL.atk, 'ret'), { R: rd.short, P: g.defs[g.pid].short, topic: T.label, frag: frag(quote || '') });
}
export { frag };
