// Debates electorales y parlamentarios: rivales con memoria, réplicas, interrupciones y sondeo final.
import { clamp, sum, fmtDate, trunc } from '../util.js';
import { styleMult } from './profile.js';
import { TOPIC, TOPIC_IDS } from '../data/topics.js';
import { OUTLETS } from '../data/content.js';
import { applyFx, rivalsOf, leaderName, shiftPoll, story, teamBonus } from './model.js';
import { analyze, evaluate, stanceCheck, recordStance, registerPromises, addHemeroteca, frag } from './social.js';

export const FORMATS = {
  dos: { label: 'Debate a dos', n: 1, viewers: 8.5, desc: 'Cara a cara con el principal rival.' },
  multi: { label: 'Debate multipartidista', n: 3, viewers: 7.2, desc: 'Cuatro candidatos, turnos cortos y mucho ruido.' },
  autonomico: { label: 'Debate autonómico', n: 2, viewers: 2.1, desc: 'Escenario regional con tres atriles.' },
  parlamentario: { label: 'Debate parlamentario', n: 2, viewers: 1.4, desc: 'En el hemiciclo, con réplica y dúplica.' },
  entrevista: { label: 'Entrevista electoral', n: 1, viewers: 3.5, desc: 'Un entrevistador y mucho tiempo en pantalla.' },
};
const TONE_SC = { firme: 0.6, empatico: 0.45, ataque: 0.5, datos: 0.6, humor: 0.4, acuerdo: 0.3, contradiccion: 0.9, pregunta: 0.45, evasivo: -0.55 };
// Ventaja / riesgo orientativo de cada tipo de intervención (ninguna es siempre la correcta: el resultado depende del tema, del rival y del azar).
export const DTRADE = {
  firme: { pro: 'Transmite solidez', con: 'Puede sonar a programa leído' }, datos: { pro: 'Suena riguroso', con: 'Frío si la sala está caliente' },
  empatico: { pro: 'Conecta con quien mira en casa', con: 'Blando ante un ataque' }, ataque: { pro: 'Moviliza a los tuyos', con: 'Riesgo de abucheos y titulares' },
  pregunta: { pro: 'Puede hacer titubear al rival', con: 'Si responde bien, te deja en evidencia' }, acuerdo: { pro: 'Atrae al votante moderado', con: 'Puntúa poco en el cara a cara' },
  humor: { pro: 'Puede hacerse viral', con: 'Impredecible: puede salir muy mal' },
};
const VARI = { humor: 0.85, ataque: 0.6, contradiccion: 0.5 };

const RIV = {
  ataque: ['«{P} habla mucho de {topic}, pero a la hora de la verdad no se ve ni un plan creíble.»', '«Los ciudadanos no quieren más eslóganes sobre {topic}. Quieren resultados.»'],
  datos: ['«Los números de {topic} no cuadran con lo que se cuenta aquí: {fact}.»', '«Con los datos en la mano, {topic} exige otra política: {fact}.»'],
  empatico: ['«Hay que escuchar a la gente en {topic} y buscar un punto de encuentro.»', '«En {topic} la gente no entiende de siglas: quiere soluciones.»'],
  firme: ['«En {topic} nuestra posición es clara y no va a cambiar.»', '«Sobre {topic}, no vamos a improvisar ni a ceder por tacticismo.»'],
  acuerdo: ['«Si hay voluntad real en {topic}, podemos sentarnos a pactar.»'],
  contradiccion: ['«El {date} usted dijo: “{old}”. Hoy dice lo contrario. ¿Con cuál nos quedamos?»'],
  pregunta: ['«Una pregunta sencilla sobre {topic}: ¿cuánto cuesta y quién lo paga?»'],
};
const MOD = [
  'Pasamos al bloque de {topic}. ¿Cuál es su propuesta? Tienen {s} segundos.', 'Siguiente tema: {topic}. Los ciudadanos quieren saber qué harán exactamente.', 'Entramos en {topic}, uno de los asuntos que más preocupa. Turno para el candidato.', 'Último bloque de la noche: {topic}. Sean concretos, por favor.',
];
const fill = (s, o) => s.replace(/\{(\w+)\}/g, (_, k) => o[k] ?? '');

export function startDebate(g, r, { format = 'dos', secs = 30, rounds = 4, rival = null }) {
  const F = FORMATS[format];
  const rivals = rival && g.parties[rival] ? [rival, ...rivalsOf(g).filter(x => x !== rival)].slice(0, F.n) : rivalsOf(g).slice(0, F.n);
  const hot = Object.entries(g.issues).sort((a, b) => b[1].sal - a[1].sal).map(x => x[0]);
  const topics = [...new Set([...hot.slice(0, 3), r.pick(TOPIC_IDS)])].slice(0, rounds);
  const scores = { [g.pid]: 0 }; rivals.forEach(id => (scores[id] = 0));
  return { format, F, rivals, topics, idx: 0, step: 'q', scores, log: [], audience: 50, secs, rounds: topics.length, round: null, fx: [], contrUsed: [], viewers: F.viewers, surprise: r.chance(0.7) ? 1 + Math.floor(r.next() * Math.max(1, topics.length - 1)) : -1 };
}

const SURPRISE = [
  'Antes de seguir, una pregunta que no estaba en el guion: ¿ha cambiado usted de opinión sobre {topic} desde la última campaña?',
  'Fuera de bloque: un espectador nos escribe que nadie le ha explicado qué pasará con {topic} en su barrio. ¿Qué le dice, mirándole a los ojos?',
  'Les interrumpo: acaba de llegar a la redacción un dato nuevo sobre {topic}. ¿Lo conocían? ¿Cambia algo de lo que proponen?',
  'Pregunta rápida, sí o no, y luego explíquese: ¿pactaría con su rival en {topic}?',
];
export function moderatorLine(g, st) {
  const t = TOPIC[st.topics[st.idx]];
  if (st.surprise === st.idx) return fill(SURPRISE[(st.topics.length + st.idx + (g.t % 4)) % SURPRISE.length], { topic: t.label });
  return fill(MOD[Math.min(st.idx, MOD.length - 1)], { topic: t.label, s: st.secs });
}

export function debateOptions(g, st, r) {
  const t = st.topics[st.idx];
  const T = TOPIC[t];
  const opts = [
    { tone: 'firme', label: `Presento mi propuesta para ${T.label}: concreta, con calendario y con coste. No vengo a prometer humo.` },
    { tone: 'datos', label: `Los datos son claros: ${T.fact(g)}. Con esa realidad hay que decidir, no improvisar.` },
    { tone: 'empatico', label: `Quiero hablarle a quien nos escucha en casa: sé lo difícil que es lo de ${T.label} y por eso me tomo esto en serio.` },
    { tone: 'ataque', label: `Mientras ustedes se enzarzan, nadie ha hecho nada serio por ${T.label}. Ese es el problema.`, target: st.rivals[0] },
  ];
  if (g.contr.some(c => !c.resolved) || r.chance(0.35)) opts.push({ tone: 'pregunta', label: `Le hago una pregunta directa sobre ${T.label}: ¿cuánto cuesta lo que propone y de dónde sale el dinero?`, target: st.rivals[0] });
  if (st.rivals.length) opts.push({ tone: 'acuerdo', label: `Ofrezco un pacto de Estado sobre ${T.label}: sentémonos tras las elecciones, sea cual sea el resultado.` });
  if (r.chance(0.4)) opts.push({ tone: 'humor', label: `Me van a permitir un poco de humor: sobre ${T.label} llevamos tantas promesas que ya hay un meme para cada una.` });
  return r.shuffle(opts).slice(0, 4).map(o => ({ ...o, trade: DTRADE[o.tone] }));
}

function rivalLine(g, r, rid, topic, st, hint = null) {
  const d = g.defs[rid], T = TOPIC[topic];
  const style = hint || ({ combativo: 'ataque', tecnico: 'datos', conciliador: 'empatico', firme: 'firme' }[d.style] || 'firme');
  let tone = style;
  const open = g.contr.filter(c => !c.resolved && !st.contrUsed.includes(c.id));
  let extra = {};
  if (open.length && ['ataque', 'datos', 'firme'].includes(style) && r.chance(0.55)) {
    const c = open[open.length - 1];
    st.contrUsed.push(c.id); tone = 'contradiccion'; extra = { old: trunc(c.old, 80), date: fmtDate(c.t, true), contr: c };
  }
  const txt = fill(r.pick(RIV[tone]), { P: g.defs[g.pid].short, topic: T.label, fact: T.fact(g), ...extra });
  return { rid, name: leaderName(g, rid), party: d.short, color: d.color, tone, text: txt, contr: extra.contr };
}

export function debateAnswer(g, r, st, { tone, text, target }) {
  const topic = st.topics[st.idx], P = g.player;
  const ora = 0.7 + 0.6 * (P.attrs.oratoria / 100), car = 0.85 + 0.3 * (P.attrs.carisma / 100);
  let sc, quote, ev = null;
  if (tone === 'libre') {
    const A = analyze(text);
    if (!A.topics.length) { A.topics = [topic]; A.stance[topic] = 0; }
    const contr = stanceCheck(g, A, text);
    ev = evaluate(g, A, r, { contradictions: contr, scale: 0.8 });
    sc = ev.sentiment * 1.1 + ev.virality * 0.45 + A.data * 0.2;
    recordStance(g, A, text); registerPromises(g, A, text, 'debate');
    for (const c of contr) g.contr.push({ id: Math.random().toString(36).slice(2, 8), t: g.t, topic: c.topic, old: c.old, now: trunc(text, 120), resolved: false });
    quote = text;
    addHemeroteca(g, text, 'Debate', A, sc > 0.2 ? 'bien' : sc < -0.2 ? 'mal' : '');
  } else {
    sc = (TONE_SC[tone] ?? 0.3) + r.norm() * (VARI[tone] ?? 0.4);
    sc *= tone === 'evasivo' ? 1 : ora * car * (1 + (g.player.prep || 0) / 220) * (sc > 0 ? styleMult(g, tone) : 1);
    sc *= 0.75 + g.issues[topic].sal * 0.5;
    quote = text;
    if (tone === 'ataque' || tone === 'pregunta') { const open = g.contr.filter(c => !c.resolved && c.used); }
    addHemeroteca(g, text, 'Debate', { topics: [topic] }, sc > 0.3 ? 'bien' : sc < -0.2 ? 'mal' : '');
  }
  st.scores[g.pid] += sc;
  const lines = [];
  // réplica de rivales
  for (const rid of st.rivals) {
    const hint = target === rid && ['ataque', 'pregunta'].includes(tone) ? 'firme' : null;
    const line = rivalLine(g, r, rid, topic, st, hint);
    let rs = 0.25 + (g.defs[rid].attrs.oratoria + g.defs[rid].attrs.carisma - 100) / 200 * 0.5 + r.norm() * 0.4 - sc * 0.25;
    if (line.contr) { rs += 0.55; st.scores[g.pid] -= 0.6; applyFx(g, { cred: -3, press: 2 }); line.contr.used = true; }
    if (tone === 'acuerdo') rs -= 0.2;
    if (tone === 'pregunta' && r.chance(0.5)) { rs -= 0.5; line.text = '(Titubea.) ' + line.text; }
    st.scores[rid] += rs;
    lines.push({ ...line, score: rs });
  }
  const best = Math.max(...st.rivals.map(i => st.scores[i]), -9);
  const delta = sc - sum(lines.map(l => l.score)) / Math.max(1, lines.length);
  st.audience = clamp(st.audience + delta * 14, 4, 96);
  const reaction = delta > 0.5 ? 'El público rompe en aplausos.' : delta > 0.1 ? 'Murmullo de aprobación en el plató.' : delta > -0.3 ? 'Silencio atento en la sala.' : delta > -0.8 ? 'Se oyen murmullos de desaprobación.' : 'Abucheos entre el público.';
  const interrupted = r.chance(0.3) && lines.length > 0;
  const entry = { topic, quote, tone, sc, lines, reaction, interrupted, delta };
  st.log.push(entry); st.step = 'replica'; st.round = entry;
  return entry;
}

export function replicaOptions(g, st, r) {
  const e = st.round;
  const base = [
    { tone: 'firme', label: 'Mantengo lo dicho y lo repito: sin cambiar una coma.' },
    { tone: 'ataque', label: 'Le recuerdo que quien critica es quien menos ha hecho. Los hechos están ahí.' },
    { tone: 'empatico', label: 'Dejo la bronca a un lado: lo que importa es la gente. Pido respeto en el turno.' },
  ];
  if (e.interrupted) base.unshift({ tone: 'interrumpir', label: 'Interrumpo yo también: «¡Déjeme terminar, que ahora hablo yo!»' }, { tone: 'dejar', label: 'Dejo que termine y respondo con calma, mirando a cámara.' });
  return base.slice(0, 4);
}

export function debateReplica(g, r, st, opt) {
  const e = st.round;
  const sc = { firme: 0.3, ataque: 0.35, empatico: 0.3, interrumpir: 0.15, dejar: 0.35 }[opt.tone] + r.norm() * 0.35;
  st.scores[g.pid] += sc;
  if (opt.tone === 'interrumpir') { applyFx(g, { press: 1.5, mob: 0.8, rep: -0.5 }); st.audience = clamp(st.audience + (r.chance(0.5) ? 6 : -9), 4, 96); }
  if (opt.tone === 'dejar') { applyFx(g, { rep: 0.6, trust: 0.5 }); st.audience = clamp(st.audience + 4, 4, 96); }
  st.audience = clamp(st.audience + (sc - 0.2) * 10, 4, 96);
  st.idx++; st.step = st.idx >= st.rounds ? 'done' : 'q'; st.round = null;
  return { sc, reaction: sc > 0.45 ? 'Réplica contundente: aplausos.' : sc > 0.1 ? 'Réplica correcta.' : 'La réplica no logra levantar a la sala.' };
}

/** Cierre: sondeo ficticio de "quién ha ganado", titulares y efectos electorales. */
export function debateEnd(g, r, st) {
  const ids = [g.pid, ...st.rivals];
  const raw = {};
  for (const id of ids) raw[id] = Math.sqrt(g.parties[id].poll + 3) * Math.exp((0.9 * st.scores[id]) / Math.max(1, st.rounds));
  const tot = sum(Object.values(raw));
  const share = Object.fromEntries(ids.map(id => [id, (raw[id] / tot) * 100]));
  const winner = ids.slice().sort((a, b) => share[b] - share[a])[0];
  const fair = 100 / ids.length;
  const d = share[g.pid] - fair;
  const k = st.F.viewers / 8.5;
  const fx = { pop: d * 0.09 * k, cred: d * 0.03, rep: d * 0.05 * k, mob: d * 0.08 * k, press: d > 0 ? -1 : 2, poll: d * 0.012 * k, trust: d * 0.03, sat: 6, fat: 4 };
  applyFx(g, fx);
  for (const rid of st.rivals) shiftPoll(g, rid, ((share[rid] - fair) * 0.012 * k));
  g.stats.debates++;
  // titulares por medio
  const heads = OUTLETS.slice(0, 5).map(ol => {
    const cand = ids.slice().sort((a, b) => Math.abs(g.defs[a].ideo[0] - ol.ideo) - Math.abs(g.defs[b].ideo[0] - ol.ideo))[0];
    const w = share[winner] - share[cand] < 14 ? cand : winner;
    return { outlet: ol.name, color: ol.color, text: w === g.pid ? `${g.defs[g.pid].short} se impone en el debate de ${TOPIC[st.topics[0]].label}` : `${g.defs[w].short} gana el debate; ${g.defs[g.pid].short} no remonta` };
  });
  story(g, heads[0].text, { type: 'debate', tone: d > 0 ? 0.6 : -0.6, w: 1.6 * k + 0.4, party: g.pid });
  return { share, winner, fx, heads, fair };
}
