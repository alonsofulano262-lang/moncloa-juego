// Ruedas de prensa, entrevistas y mítines: preguntas generadas desde la partida y respuestas con consecuencias ocultas.
import { styleMult } from './profile.js';
import { clamp, fmtDate, trunc, sum, uid } from '../util.js';
import { TOPIC, TOPIC_IDS } from '../data/topics.js';
import { JOURNALISTS, OUTLET, OUTLETS, PRESS_BEATS, HEAD } from '../data/content.js';
import { applyFx, story, rivalsOf, teamBonus, career } from './model.js';
import { analyze, evaluate, stanceCheck, recordStance, registerPromises, addHemeroteca, makeReactions, frag, ensureTrend } from './social.js';

const KEYS = ['pop', 'cred', 'rep', 'mob', 'trust', 'press', 'coh', 'poll'];
// [pop, cred, rep, mob, trust, press, coh, poll]
const TB = {
  firme: [.6, .5, .3, .8, -.1, .4, .5, .05], empatico: [.5, .2, .5, .2, 1, -.4, .1, .04], ataque: [.2, -.4, -.5, 1.2, -.8, 1.4, .6, 0], datos: [.2, 1, .6, -.1, .5, -.3, .1, .03],
  evasivo: [-.3, -.9, -.4, -.4, -.4, .6, -.1, -.04], humor: [.7, -.1, 0, .3, .4, .2, -.1, .04], promesa: [.5, -.1, .2, .6, .3, -.1, .2, .05], rectificar: [-.2, .5, .3, -.3, .6, -.4, -.3, 0],
  culpar: [.1, -.3, -.3, .5, -.5, .5, .2, 0], silencio: [-.2, -.4, -.2, -.2, -.2, .5, 0, -.02], abandonar: [-.8, -.6, -.8, .2, -.6, 1.8, -.2, -.1], tema: [0, -.4, -.2, 0, -.1, .5, 0, -.01], aclarar: [0, .1, .1, 0, .1, -.2, 0, 0],
};
const VAR = { ataque: 0.8, humor: 0.8, culpar: 0.6, promesa: 0.5 };
const CTX = {
  contradiccion: { rectificar: 2.2, evasivo: 1.6, ataque: 1.3, datos: 0.8, firme: 0.8 },
  promesa: { promesa: 0.8, datos: 1.2, culpar: 1.4, rectificar: 1.3, evasivo: 1.4 },
  crisis: { empatico: 1.5, firme: 1.2, humor: -1.4, evasivo: 1.4, culpar: 1.2 },
  encuesta: { humor: 1.2, ataque: 0.8, datos: 0.9 },
  escandalo: { evasivo: 1.8, ataque: 1.2, rectificar: 1.6, firme: 1.0 },
  insistencia: { evasivo: 2.2, tema: 2, silencio: 2, firme: 1.2, datos: 1.3, ataque: 1.3 }, detalle: { datos: 1.6, promesa: 0.6, evasivo: 1.8, firme: 0.9 }, ataque: { firme: 1.2, datos: 1.2, ataque: 0.8, humor: 1.1 },
  interno: { firme: 1.2, empatico: 1.3, ataque: -0.8 },
};
const ATTR = { firme: 'experiencia', empatico: 'carisma', ataque: 'oratoria', datos: 'experiencia', humor: 'carisma', promesa: 'oratoria', rectificar: 'negociacion', culpar: 'oratoria' };


// Ventaja e inconveniente orientativos de cada tono (derivados de las mismas tablas que usa el motor; el resultado real varía).
const PRO = { pop: 'Gana simpatía', cred: 'Suena creíble', rep: 'Cuida tu imagen', mob: 'Moviliza a los tuyos', trust: 'Genera confianza', press: 'Baja la presión mediática', coh: 'Une al partido', poll: 'Puede mover votos' };
const CON = { pop: 'Puede restar simpatía', cred: 'Resta credibilidad', rep: 'Daña tu imagen', mob: 'Desanima a los tuyos', trust: 'Siembra desconfianza', press: 'Alimenta titulares en contra', coh: 'Divide al partido', poll: 'Puede costar votos' };
const CON_FIJO = { empatico: 'Puede parecer blando', datos: 'Frío para los tuyos', firme: 'Puede sonar rígido', promesa: 'Te obliga a cumplirla', humor: 'Arriesgado si el tema es serio', rectificar: 'Admites un error' };
const PRO_FIJO = { evasivo: 'No te compromete', silencio: 'No te compromete', tema: 'Ganas tiempo', culpar: 'Desvía el foco', abandonar: 'Cortas el asedio' };
export function tradeOf(tone, qtype) {
  const tb = TB[tone]; if (!tb) return null;
  const m = CTX[qtype]?.[tone] ?? 1;
  const v = KEYS.map((k, i) => [k, (k === 'press' ? -tb[i] : tb[i]) * m * (k === 'poll' ? 10 : 1)]);
  const best = v.slice().sort((a, b) => b[1] - a[1])[0], worst = v.slice().sort((a, b) => a[1] - b[1])[0];
  return { pro: best[1] > 0.15 ? PRO[best[0]] : PRO_FIJO[tone] || 'Riesgo bajo', con: worst[1] < -0.12 ? CON[worst[0]] : CON_FIJO[tone] || 'Efecto incierto' };
}

export const SPECIALS = [
  ['silencio', 'No responder'], ['abandonar', 'Abandonar la entrevista'], ['tema', 'Cambiar de tema'], ['rectificar', 'Rectificar declaraciones anteriores'], ['aclarar', 'Pedir una aclaración'],
];

const TXT = {
  firme: [(T) => `Con total claridad: en ${T.label} vamos a actuar, sin excusas y con un calendario concreto.`, (T) => `Mi posición es firme: ${T.label} es una prioridad y no vamos a mirar hacia otro lado.`],
  empatico: [(T) => `Entiendo la preocupación de la gente con ${T.label}. Hay familias que lo están pasando mal y mi obligación es escucharlas primero.`, (T) => `Antes de hablar de cifras, quiero decir que a quienes tenemos responsabilidades se nos exige más en ${T.label}.`],
  ataque: [(T) => `Pregunten a quienes llevan años mareando la perdiz con ${T.label}. Nosotros traemos soluciones; ellos, solo ruido.`, (T) => `Es curioso que me pregunte eso quien ha defendido lo contrario sobre ${T.label}.`],
  datos: [(T, g) => `Voy a darle datos: ${T.fact(g)}. Desde ahí proponemos medidas concretas en ${T.label}.`, (T, g) => `Según nuestros cálculos, ${T.fact(g)}. Por eso la respuesta en ${T.label} no puede ser improvisada.`],
  evasivo: [(T) => `Hoy el debate está en otro sitio. Sobre ${T.label} ya me pronunciaré cuando toque.`, (T) => `Prefiero no adelantar nada sobre ${T.label} hasta tener todos los elementos.`],
  humor: [(T) => `Si me dan a elegir, prefiero hablar de ${T.label} antes que de los memes que circulan, aunque algunos tienen su gracia.`, (T) => `Permítame una ironía: llevo toda la mañana contestando sobre ${T.label} y todavía no me han invitado a un café.`],
  promesa: [(T) => `Me comprometo públicamente: en ${T.label} habrá resultados medibles en los próximos 100 días.`, (T) => `Lo digo claro: vamos a aprobar medidas en ${T.label} antes de que acabe el año.`],
  rectificar: [(T) => `Rectifico: la situación ha cambiado y mantener aquello sobre ${T.label} sería un error. Prefiero ser honesto.`, (T) => `He podido equivocarme. Sobre ${T.label} corrijo lo que dije y asumo el coste.`],
  culpar: [(T) => `La responsabilidad en ${T.label} es de quienes llevan años gobernando o bloqueando. No cargaremos con ese lastre.`, (T) => `Con estos socios y estos rivales, ${T.label} se complica. Se resolverá cuando dejen de poner palos en las ruedas.`],
};
const SET = {
  general: ['firme', 'empatico', 'datos', 'ataque', 'evasivo'], crisis: ['firme', 'empatico', 'datos', 'culpar', 'evasivo'], promesa: ['promesa', 'datos', 'culpar', 'rectificar', 'evasivo'],
  contradiccion: ['rectificar', 'firme', 'datos', 'ataque', 'evasivo'], encuesta: ['humor', 'firme', 'datos', 'empatico', 'ataque'], interno: ['firme', 'empatico', 'evasivo', 'ataque'],
  escandalo: ['rectificar', 'firme', 'culpar', 'evasivo', 'datos'], insistencia: ['datos', 'firme', 'empatico', 'ataque', 'evasivo'], detalle: ['datos', 'promesa', 'rectificar', 'evasivo', 'firme'], ataque: ['firme', 'datos', 'humor', 'ataque', 'empatico'], mitin: ['firme', 'empatico', 'ataque', 'promesa', 'humor'],
};

export function buildQuestions(g, r, n = 3, kind = 'rueda') {
  const cands = [];
  const T = id => TOPIC[id] || TOPIC.economia;
  for (const c of g.crises) cands.push({ w: 3 + c.sev / 25, type: 'crisis', topic: c.topic, text: `Sobre ${c.title}: ${r.pick(['¿qué va a hacer exactamente?', '¿no llega tarde su respuesta?', '¿asume responsabilidades?'])}`, ref: c.id, clarify: `Se refiere a «${c.title}», que sigue abierto desde el ${fmtDate(c.since, true)}.` });
  for (const p of g.promises.filter(p => p.status === 'pendiente' && g.t > p.due - 45)) cands.push({ w: 3.2, type: 'promesa', topic: p.topic, text: `El ${fmtDate(p.t)} usted prometió: «${p.text}». Vence el ${fmtDate(p.due, true)}. ¿Lo va a cumplir?`, ref: p.id, clarify: 'Pregunta por una promesa pública registrada en tu hemeroteca.' });
  for (const c of g.contr.filter(c => !c.resolved).slice(-3)) cands.push({ w: 4.5, type: 'contradiccion', topic: c.topic, text: `Hace unos días defendía «${trunc(c.old, 90)}» y hoy sostiene lo contrario. ¿Cuál es su posición?`, ref: c.id, clarify: 'Señala una contradicción entre dos declaraciones tuyas sobre el mismo tema.' });
  const h = g.pollHist; const last = h[h.length - 1], old = h[Math.max(0, h.length - 5)];
  if (last && old) { const d = last.p[g.pid] - old.p[g.pid]; if (Math.abs(d) > 0.6) cands.push({ w: 2.5, type: 'encuesta', topic: 'economia', text: d > 0 ? `Las encuestas le sonríen (+${d.toFixed(1).replace('.', ',')}). ¿Se siente ya presidente?` : `Las encuestas le castigan (${d.toFixed(1).replace('.', ',')}). ¿Qué está haciendo mal?`, clarify: 'Se refiere a la evolución de tu partido en los sondeos del último mes.' }); }
  if (g.party.coh < 48) cands.push({ w: 3, type: 'interno', topic: 'corrupcion', text: '¿Hay malestar en su partido? Algunos dirigentes piden públicamente un cambio de rumbo.', clarify: 'Pregunta por la cohesión interna de tu partido.' });
  if (g.flags.scandal) cands.push({ w: 5, type: 'escandalo', topic: 'corrupcion', text: `¿Va a pedir responsabilidades por el caso que afecta a ${g.flags.scandal.who}, cargo de su formación?`, clarify: 'Personaje y caso ficticios del juego.' });
  const hot = Object.entries(g.issues).sort((a, b) => b[1].sal - a[1].sal).slice(0, 5).map(x => x[0]);
  const PRE = ['', '', 'Cambiando de tema: ', 'Muchos ciudadanos nos preguntan: ', 'Con todo el respeto: ', 'Una duda directa. ', 'Permítame insistir en algo: ', 'Los oyentes quieren saber: ', 'Hablemos claro. ', 'Y sobre otro asunto: '];
  const vary = (txt, key) => { const p = r.fresh(PRE, 'pre' + key); return p + (p && /^[¿A-Z]/.test(txt) ? txt.charAt(0).toLowerCase() === '¿' ? txt : txt : txt); };
  for (const t of hot) cands.push({ w: 1.5 + g.issues[t].sal * 2, type: 'general', topic: t, text: vary(r.fresh(T(t).q, 'q' + t), t), clarify: `Pregunta de actualidad sobre ${T(t).label}.` });
  for (const t of TOPIC_IDS) if (!hot.includes(t)) cands.push({ w: 0.5, type: 'general', topic: t, text: vary(r.fresh(T(t).q, 'q' + t), t), clarify: `Pregunta sobre ${T(t).label}.` });
  const out = [];
  const used = new Set();
  const pool = cands.slice();
  while (out.length < n && pool.length) {
    const q = r.weighted(pool, c => c.w);
    pool.splice(pool.indexOf(q), 1);
    const key = q.type + q.topic;
    if (used.has(key) && pool.length > n - out.length) continue;
    used.add(key);
    const rr = rivalsOf(g)[out.length % Math.max(1, rivalsOf(g).slice(0, 4).length)];
    const j = kind === 'mitin' ? ['Público del mitin', 'afiliados'] : kind === 'control' ? [`Portavoz de ${g.defs[rr].short} (ficticio)`, 'grupo'] : r.pick(JOURNALISTS);
    const ol = OUTLET[j[1]];
    const hostile = kind === 'control' ? 0.6 : ol ? clamp((Math.abs(ol.ideo - g.defs[g.pid].ideo[0]) - 0.35) * 1.4, 0, 1) : 0;
    out.push({ ...q, id: uid(), who: j[0], outlet: ol?.id || null, outletName: ol?.name || (kind === 'mitin' ? 'Militantes y simpatizantes' : kind === 'control' ? 'Grupo parlamentario' : ''), hostile, kind, asked: false });
  }
  while (out.length < n) { const t = r.pick(TOPIC_IDS); const j = r.pick(JOURNALISTS); out.push({ id: uid(), type: 'general', topic: t, text: r.pick(T(t).q), who: j[0], outlet: j[1], outletName: OUTLET[j[1]].name, hostile: 0.3, kind, clarify: `Pregunta de actualidad sobre ${T(t).label}.` }); }
  return out;
}

/** Repregunta: el periodista reacciona a la respuesta (insiste si esquivas, pide detalles, señala flojera). */
export function followUp(g, r, q, res) {
  if (q.followed) return null;
  const base = { id: uid(), topic: q.topic, who: q.who, outlet: q.outlet, outletName: q.outletName, hostile: Math.min(1, (q.hostile || 0) + 0.15), kind: q.kind, followed: true, clarify: 'Repregunta del periodista.' };
  if (['evasivo', 'silencio', 'tema'].includes(res.tone) && !q.insisted) return { ...base, type: 'insistencia', insisted: true, text: `Perdone, pero no me ha respondido. Se lo repito: ${trunc(q.text, 110)}` };
  if (res.tone === 'promesa') return { ...base, type: 'detalle', text: 'Dice que lo va a hacer. ¿Con qué plazo exacto y con qué presupuesto?' };
  if (res.tier === 'bad' && base.hostile > 0.4) return { ...base, type: 'ataque', text: 'Con franqueza, su respuesta no parece muy convincente. ¿No cree que debería dar una explicación mejor?' };
  const c = g.contr.filter(x => !x.resolved).slice(-1)[0];
  if (res.tone === 'libre' && c && c.t === g.t) return { ...base, type: 'contradiccion', ref: c.id, text: `Lo que acaba de decir choca con «${trunc(c.old, 80)}». ¿Cuál es su posición?` };
  return null;
}

export function optionsFor(g, q, r) {
  const key = q.kind === 'mitin' ? 'mitin' : SET[q.type] ? q.type : 'general';
  let tones = SET[key].slice();
  if (key === 'general' && r.chance(0.35)) tones[tones.indexOf('evasivo')] = r.pick(['humor', 'promesa']);
  if (key === 'crisis' && r.chance(0.2)) tones.push('humor');
  tones = r.shuffle(tones).slice(0, 4); // 3-4 respuestas: más claras y más rápidas
  const T = TOPIC[q.topic];
  return tones.map(t => ({ tone: t, label: r.pick(TXT[t])(T, g), trade: tradeOf(t, q.type) }));
}

function toneFx(g, q, tone, r) {
  const P = g.player, tb = TB[tone];
  const ctxM = CTX[q.type]?.[tone] ?? 1;
  const at = ATTR[tone] ? 0.7 + (P.attrs[ATTR[tone]] / 100) * 0.6 : 1;
  const ora = (0.85 + (P.attrs.oratoria / 100) * 0.3) * (1 + (P.prep || 0) / 250); // la preparación mejora lo bueno
  const fx = {};
  KEYS.forEach((k, i) => {
    let v = tb[i] * ctxM;
    if (v > 0) v *= at * ora * styleMult(g, tone); else if (q.hostile && v < 0) v *= 1 + q.hostile * 0.35;
    v += r.norm() * (VAR[tone] ?? 0.5) * (k === 'poll' ? 0.05 : 1);
    fx[k] = v * (k === 'poll' ? 1.7 : k === 'pop' ? 0.95 : 1.35);
  });
  fx.fat = 1.6; fx.sat = 4;
  return fx;
}
export const scoreOf = fx => (fx.pop || 0) + (fx.cred || 0) * 0.8 + (fx.rep || 0) * 0.5 + (fx.mob || 0) * 0.5 + (fx.trust || 0) * 0.7 - (fx.press || 0) * 0.4 + (fx.coh || 0) * 0.3 + (fx.poll || 0) * 8;
const tierOf = s => (s > 2.4 ? 'good' : s < -1.4 ? 'bad' : 'mid');

function wrapUp(g, r, q, quote, fx, tone, A) {
  const score = scoreOf(fx), tier = tierOf(score);
  applyFx(g, fx);
  g.player.prep = Math.max(0, (g.player.prep || 0) - 12);
  const P = g.player, pd = g.defs[g.pid];
  const tp = TOPIC[q.topic] || TOPIC.economia;
  const beats = [{ who: 'sala', text: r.pick(PRESS_BEATS[tier]) }];
  // titulares de dos medios con líneas editoriales distintas
  const heads = [];
  const outs = r.shuffle(OUTLETS).slice(0, 3);
  for (const ol of outs) {
    const af = Math.abs(ol.ideo - pd.ideo[0]);
    const stance = af < 0.5 ? 'f' : af > 0.9 ? 'c' : 'n';
    const pool = (tier === 'bad' ? HEAD.playerBad : tier === 'good' ? HEAD.playerGood : (r.chance(0.5) ? HEAD.playerGood : HEAD.playerBad))[stance];
    let txt = r.pick(pool);
    if (tier === 'mid' && stance === 'n') txt = r.pick(HEAD.playerGood.n);
    heads.push({ outlet: ol.name, color: ol.color, text: txt.replace(/\{P\}/g, pd.short).replace(/\{q\}/g, trunc(quote, 60)).replace(/\{topic\}/g, tp.label) });
  }
  const virality = clamp(0.25 + Math.abs(score) * 0.1 + (q.hostile || 0) * 0.15, 0.1, 0.9);
  const posts = makeReactions(g, r, { text: quote, A: A || analyze(quote), sentiment: clamp(score / 3, -1, 1), virality, polar: (fx.press || 0) > 1.5 ? 0.7 : 0.3, source: 'prensa' }).slice(0, 4);
  g.feed.unshift(...posts);
  story(g, heads[0].text, { type: 'player', tone: clamp(score / 3, -1, 1), topic: q.topic, w: 0.9 + Math.abs(score) * 0.15, party: g.pid });
  if (Math.abs(score) > 2.2 && q.topic) ensureTrend(g, tp.tags[0], q.topic, 45);
  g.stats.press++;
  return { quote, fx, score, tier, beats, heads, posts, tone };
}

export function answerOption(g, r, q, opt) {
  const tone = opt.tone, A = analyze(opt.label);
  let fx = toneFx(g, q, tone, r);
  if (tone === 'rectificar') {
    const c = g.contr.find(c => c.id === q.ref) || g.contr.find(c => !c.resolved);
    if (c) { c.resolved = true; if (q.type !== 'contradiccion') fx = { ...fx, cred: (fx.cred || 0) * 0.4 }; } else fx = { ...fx, cred: (fx.cred || 0) * 0.3 - 1.5, pop: (fx.pop || 0) - 0.8 };
  }
  if (tone === 'promesa') registerPromises(g, { ...A, prom: 1, topics: [q.topic] }, opt.label, 'prensa');
  if (q.type === 'promesa' && ['promesa', 'datos', 'rectificar'].includes(tone)) { const p = g.promises.find(p => p.id === q.ref); if (p && tone === 'promesa') p.due += 60; if (p && tone === 'rectificar') { p.status = 'incumplida'; } }
  if (q.type === 'contradiccion' && tone === 'ataque') { const c = g.contr.find(c => c.id === q.ref); if (c) c.heat = (c.heat || 0) + 1; }
  if (q.type === 'escandalo' && g.flags.scandal) {
    if (tone === 'rectificar') g.flags.scandal.handled = 'apartado'; else if (tone === 'evasivo') g.flags.scandal.sev = (g.flags.scandal.sev || 50) + 10;
  }
  if (tone === 'ataque' || tone === 'culpar') { const rv = rivalsOf(g)[0]; if (rv) applyFx(g, { heat: { [rv]: 6 }, rel: { [rv]: -3 } }); }
  const stanceTopic = { topics: [q.topic], stance: { [q.topic]: ['firme', 'promesa', 'datos'].includes(tone) ? 1 : ['evasivo'].includes(tone) ? 0 : tone === 'ataque' ? 0 : 0 } };
  addHemeroteca(g, opt.label, q.kind === 'mitin' ? 'Mitin' : 'Rueda de prensa', stanceTopic, tone);
  return wrapUp(g, r, q, opt.label, fx, tone, A);
}

export function answerCustom(g, r, q, text) {
  const A = analyze(text);
  if (A.topics.length === 0) { A.topics = [q.topic]; A.stance[q.topic] = 0; }
  const contr = stanceCheck(g, A, text);
  const ev = evaluate(g, A, r, { contradictions: contr, hostile: q.hostile, scale: 0.85 + teamBonus(g, 'Comunicación') * 0.2 });
  const fx = { ...ev.fx, fat: 1.2 };
  for (const c of contr) g.contr.push({ id: uid(), t: g.t, topic: c.topic, old: c.old, now: trunc(text, 120), resolved: false });
  recordStance(g, A, text); registerPromises(g, A, text, 'prensa');
  addHemeroteca(g, text, q.kind === 'mitin' ? 'Mitin' : 'Rueda de prensa', A, ev.sentiment > 0.2 ? 'bien' : ev.sentiment < -0.2 ? 'mal' : '');
  return wrapUp(g, r, q, text, fx, 'libre', A);
}

export function answerSpecial(g, r, q, kind) {
  if (kind === 'aclarar') return { clarify: q.clarify || 'El periodista reformula la pregunta con más detalle.', fx: { fat: 0.2 } };
  if (kind === 'rectificar') {
    const c = g.contr.find(c => !c.resolved); const last = [...g.hemeroteca].reverse().find(h => h.tone === 'mal');
    if (!c && !last) return { clarify: 'No tienes declaraciones previas que rectificar: quedaría raro.', fx: {} };
    const opt = { tone: 'rectificar', label: `Quiero rectificar lo que dije: «${trunc(c?.old || last.text, 80)}». Con la información de hoy, no lo mantengo.` };
    return answerOption(g, r, q, opt);
  }
  if (kind === 'tema') {
    const alt = Object.entries(g.issues).filter(([t]) => t !== q.topic).sort((a, b) => b[1].sal - a[1].sal)[0][0];
    const fx = toneFx(g, q, 'tema', r);
    const label = `Prefiero centrarme en lo que preocupa de verdad: ${TOPIC[alt].label}. Ahí es donde está la prioridad.`;
    const res = wrapUp(g, r, { ...q, topic: alt }, label, fx, 'tema', analyze(label));
    return res;
  }
  const tone = kind;
  const label = kind === 'silencio' ? '(Prefieres no responder a esta pregunta.)' : '(Das por terminada la entrevista y te levantas.)';
  const res = wrapUp(g, r, q, label, toneFx(g, q, tone, r), tone, analyze(''));
  if (kind === 'abandonar') res.end = true;
  return res;
}

/** Resumen final de una escena de prensa con la suma de efectos. */
export function sumFx(list) {
  const t = {};
  for (const fx of list) for (const k of ['pop', 'cred', 'rep', 'mob', 'trust', 'press', 'coh', 'poll']) t[k] = (t[k] || 0) + (fx[k] || 0);
  return t;
}
