// Conversaciones de varias rondas con memoria persistente: el interlocutor tiene humor, paciencia, objetivos y puede
// cambiar de opinión, discrepar, pedir algo a cambio o dar por terminada la reunión. Resultado = consecuencias reales.
import { clamp, uid, trunc, normTxt, fmtDate } from '../util.js';
import { TOPIC } from '../data/topics.js';
import { ADVISOR_LINES } from '../data/content.js';
import { applyFx, leaderName, story, career, notify, rivalsOf, ideoDist } from './model.js';
import { analyze } from './social.js';
import { wantOf, OFFERS, DEMAND_TXT, closeDeal, newNegotiation } from './congress.js';
import { addAgenda } from './time.js';

export const INTENTS = {
  apoyo: { t: 'Pedir apoyo', d: 'Para una votación o tu investidura.', pol: true }, acuerdo: { t: 'Proponer un acuerdo', d: 'Un pacto con contrapartidas.', pol: true },
  explicaciones: { t: 'Pedir explicaciones', d: 'Que aclare algo que ha dicho o hecho.', pol: true, min: true }, debate: { t: 'Invitar a un debate', d: 'Cara a cara ante las cámaras.', pol: true },
  felicitar: { t: 'Felicitar', d: 'Un gesto de cortesía… o de cálculo.', pol: true }, criticar: { t: 'Criticar públicamente', d: 'Lo harás en redes y medios.', pol: true },
  charla: { t: 'Conversar libremente', d: 'Sin agenda: a ver qué sale.', pol: true, cit: true, min: true }, consejo: { t: 'Pedir consejo', d: 'Qué haría él/ella en tu lugar.', adv: true },
  plan: { t: 'Exigir un plan', d: 'Que te presente medidas para su departamento.', min: true },
};
export const intentsFor = tg => Object.entries(INTENTS).filter(([, v]) => v[tg.kind === 'pol' ? 'pol' : tg.kind === 'min' ? 'min' : tg.kind === 'cit' ? 'cit' : 'adv']).map(([k, v]) => ({ id: k, ...v }));

const MOVES = {
  escuchar: { l: 'Preguntarle qué necesita', mood: 3, pat: 0 }, ofrecer: { l: 'Ofrecer algo concreto', mood: 0, pat: 0, offer: true }, presionar: { l: 'Insistir en tu petición', mood: -6, pat: -1 },
  ceder: { l: 'Ceder en un punto', mood: 8, pat: 0, concede: true }, elogiar: { l: 'Reconocer su trabajo', mood: 4, pat: 0 }, amenazar: { l: 'Advertir que irás a los medios', mood: -12, pat: -2 },
  cerrar: { l: 'Proponer cerrar aquí', mood: 0, pat: 0, close: true }, irse: { l: 'Dar por terminada la reunión', mood: -2, pat: 0, end: true },
};
export const MOVE_LIST = Object.entries(MOVES).map(([id, m]) => ({ id, l: m.l, offer: !!m.offer }));

const L = {
  open: {
    apoyo: { h: ['Ya sé lo que vienes a pedir. No esperes milagros.', 'Dime rápido; no tengo mucho tiempo.'], f: ['Te escucho. Lo que sea, que sea claro.', 'Adelante. Cuéntame qué necesitas de nosotros.'], a: ['Siempre es un placer. Sé por dónde vienes: hablemos.', 'Pasa, pasa. Seguro que encontramos algo.'] },
    acuerdo: { h: ['Un acuerdo… ¿después de lo que ha pasado? Veremos.', 'Sorprende que vengas con propuestas.'], f: ['Si hay un texto serio, lo miramos.', 'Estoy dispuesto/a a hablar, sin compromiso.'], a: ['Me interesa. Pongamos las cartas sobre la mesa.', 'Llevaba tiempo esperando esta llamada.'] },
    explicaciones: { h: ['¿Explicaciones? Las doy a quien corresponde, no a ti.', 'Qué cara tienes pidiéndome cuentas.'], f: ['Puedo aclarar lo que quieras, pero con respeto.', 'Pregunta. Responderé a lo que proceda.'], a: ['Claro, con total transparencia. Pregunta.', 'Es lógico que lo preguntes. Te lo cuento.'] },
    debate: { h: ['¿Un debate contigo? Sería hacerte un favor.', 'Lo estudiaré, aunque no veo qué ganamos.'], f: ['Depende del formato y de las reglas.', 'Podría aceptar si hay garantías.'], a: ['Encantado/a. Que el país vea las diferencias.', 'Cuando quieras. No me asusta.'] },
    felicitar: { h: ['Vaya, qué sorpresa. Seguro que no es gratis.', 'Guárdate los halagos.'], f: ['Se agradece, de verdad.', 'Gracias. Estas cosas se notan.'], a: ['Muchas gracias, es un detalle precioso.', 'Me emociona. Gracias por acordarte.'] },
    criticar: { h: ['Dímelo a la cara, ya que tanto te gusta decirlo fuera.'], f: ['Si vas a criticarme, que sea con argumentos.'], a: ['Admito que no me lo esperaba de ti.'] },
    charla: { h: ['No sé qué buscas, pero hablemos.'], f: ['Un rato de charla nunca viene mal.'], a: ['Qué alegría. Siéntate, ¿un café?'] },
    consejo: { h: ['A ver qué me preguntas.'], f: ['Dime en qué te puedo ayudar.'], a: ['Para eso estoy. Cuéntame.'] },
    plan: { h: ['Otra vez pidiendo planes… vale.'], f: ['Lo preparo, pero necesito margen.'], a: ['Ya lo estaba trabajando. Te lo cuento.'] },
  },
  react: {
    escuchar: { h: ['Lo que necesito es que dejéis de tratarnos como un trámite.', 'Poco, la verdad: respeto y hechos.'], f: ['Prioridad: {demand}. Sin eso no hay conversación.', 'Hablemos de {demand}; ahí nos jugamos mucho.'], a: ['Te soy sincero/a: {demand}. Con eso sobre la mesa, lo demás se arregla.', 'Nos importa {demand}. Y lo sabes.'] },
    ofrecer: { h: ['Eso ya lo prometisteis antes. ¿Por qué iba a creerte?', 'Es un parche. Insuficiente.'], f: ['Es un comienzo, aunque no cubre lo importante.', 'Lo valoro, pero necesito más concreción.'], a: ['Esto sí me interesa. Cuéntame cómo lo harías.', 'Ahí sí nos entendemos.'] },
    presionar: { h: ['No me presiones. Así no vas a conseguir nada.', 'Se acabó la paciencia con ese tono.'], f: ['Insistir no cambia mi respuesta, pero entiendo tu urgencia.', 'Te escucho, pero no voy a precipitarme.'], a: ['Entiendo la prisa. Dame un momento y lo vemos.', 'Tranquilidad: algo se podrá hacer.'] },
    ceder: { h: ['Ceder ahora, tarde y a medias… pero algo es algo.', 'Bien, aunque llegas tarde.'], f: ['Agradezco el gesto: eso cambia el tono.', 'Eso facilita las cosas.'], a: ['Eso lo hace posible. Gracias por la generosidad.', 'Ahora sí hay base para un acuerdo.'] },
    elogiar: { h: ['No intentes comprarme con halagos.', 'Qué oportuno el elogio.'], f: ['Gracias; lo tomo con cautela.', 'Lo agradezco, aunque hay asuntos pendientes.'], a: ['Gracias, de corazón. Se nota que hay respeto.', 'Viniendo de ti, significa mucho.'] },
    amenazar: { h: ['¿Me amenazas? Hazlo. Veremos quién sale peor parado.', 'Si sales a los medios, rompemos aquí.'], f: ['No me gustan las amenazas. Rebaja el tono.', 'Eso no ayuda en nada.'], a: ['No esperaba ese tono de ti. Me decepciona.', 'Prefiero fingir que no he oído eso.'] },
  },
  end: { patience: ['Tengo otra reunión. Lo dejamos aquí.', 'Se me acaba el tiempo; ya me dirás algo.'], angry: ['Esta conversación ha terminado.', 'No tenemos nada más que hablar.'], player: ['De acuerdo, lo dejamos aquí.', 'Como quieras. Hablaremos.'] },
  win: ['Cuenta con nosotros. Cerremos el texto.', 'Tenemos acuerdo. Lo anunciamos juntos.'], part: ['Me lo pienso y os digo algo esta semana.', 'Casi; necesito consultarlo en mi grupo.'], lose: ['No, lo siento. Por ahí no vamos a entendernos.', 'Mi respuesta es no, y no va a cambiar.'],
};
const band = mood => (mood < -15 ? 'h' : mood < 25 ? 'f' : 'a');
const pickL = (r, arr, key) => r.fresh(arr, key);
const fill = (s, o) => s.replace(/\{(\w+)\}/g, (_, k) => o[k] ?? '');

export function memOf(g, id) { return ((g.mem ||= {})[id] ||= { meetings: 0, last: -999, notes: [], bias: 0 }); }

/** Abre una conversación. Devuelve el estado de la escena. */
export function openTalk(g, r, tg, intent) {
  const pid = tg.pid, mem = memOf(g, tg.id);
  const rel = pid ? g.parties[pid].rel : 0;
  const broken = pid ? g.pacts.filter(p => p.partyId === pid && p.broken).length : 0;
  const dist = pid ? ideoDist(g.defs[g.pid].ideo, g.defs[pid].ideo) : 0;
  const hard = ['apoyo', 'acuerdo', 'debate'].includes(intent) ? dist * 55 : dist * 12; // la distancia ideológica enfría
  let mood = clamp(rel * 0.5 + mem.bias - (pid ? (g.rivalry[pid] || 0) * 0.25 : 0) - broken * 18 - hard + (tg.kind === 'cit' ? r.range(-15, 20) : 0), -90, 90);
  const w = pid ? wantOf(pid) : { presupuesto: 1 };
  const wants = Object.keys(w).sort((a, b) => w[b] - w[a]).slice(0, 2);
  const T = { id: uid(), tg, intent, round: 0, mood, patience: 4, wants, demand: pid ? DEMAND_TXT[pid] || 'sus prioridades' : tg.topic ? TOPIC[tg.topic].label : 'lo cotidiano', met: [], offers: {}, conceded: 0, log: [], over: false, result: null, style: pid ? g.defs[pid].style : 'conciliador', startMood: mood };
  let first = pickL(r, L.open[intent]?.[band(mood)] || L.open.charla[band(mood)], 'op' + intent + band(mood));
  if (mem.notes.length && r.chance(0.7)) { const n = mem.notes[mem.notes.length - 1]; first += n.outcome === 'fracaso' ? ` Y recuerda que la última vez (${fmtDate(n.t, true)}) no salió bien.` : n.outcome === 'acuerdo' ? ` Ya sabes que cumplimos lo del ${fmtDate(n.t, true)}.` : ''; }
  if (broken) first += ' Y no olvido que rompiste un pacto con nosotros.';
  T.log.push({ who: 'npc', text: first });
  if (intent === 'felicitar') T.log[0].text = first;
  return T;
}

/** Ejecuta un movimiento del jugador. opts: {offer:'presupuesto'|..., text:'libre'}. */
export function playMove(g, r, T, moveId, opts = {}) {
  if (T.over) return;
  let mv = MOVES[moveId] || MOVES.escuchar, text = opts.text, moodD = mv.mood, patD = mv.pat;
  const pid = T.tg.pid, w = pid ? wantOf(pid) : {};
  if (text) { // texto libre: se interpreta el tono y si toca lo que le importa
    const A = analyze(text);
    moodD = 0; moveId = 'libre';
    if (A.insult > 0 || A.aggr > 0.5) { moodD = -10 - A.insult * 6; patD = -2; moveId = 'amenazar'; }
    else if (A.emp > 0.3) { moodD = 5; moveId = 'elogiar'; }
    else if (A.data > 0.3 || A.prom > 0.3) { moodD = 4; moveId = 'ofrecer'; }
    else moodD = 2;
    const tp = T.tg.topic || (pid && g.defs[pid] && null);
    if (A.topics.length && T.wants.some(k => /(territ|presup)/.test(k)) && A.topics.some(t => ['territorial', 'economia', 'impuestos'].includes(t))) moodD += 4;
    if (tp && A.topics.includes(tp)) moodD += 5;
    T.log.push({ who: 'me', text: trunc(text, 200) });
  } else T.log.push({ who: 'me', text: mv.l + (opts.offer ? `: ${OFFERS.find(o => o.id === opts.offer)?.label}` : '') });
  const st = T.style;
  if (mv.offer && opts.offer) {
    const wt = w[opts.offer] ?? 0.3;
    const dup = T.offers[opts.offer];
    moodD = dup ? 1 : Math.round(2 + wt * 9 + (T.wants.includes(opts.offer) ? 4 : 0));
    T.offers[opts.offer] = (T.offers[opts.offer] || 0) + 1;
    if (T.wants.includes(opts.offer) && !T.met.includes(opts.offer)) T.met.push(opts.offer);
    if (st === 'tecnico') moodD += 2;
  }
  if (moveId === 'presionar') { if (st === 'combativo') moodD -= 3; if (T.mood > 35) { moodD += 5; patD = 0; } }
  if (moveId === 'amenazar' && st === 'conciliador') moodD -= 4;
  if (moveId === 'elogiar') { if (T.mood < -20) moodD = -2; if (st === 'conciliador') moodD += 2; }
  if (mv.concede) { T.conceded++; if (st === 'conciliador') moodD += 3; applyFx(g, { coh: -0.6 }); }
  if (moveId === 'ceder' && T.conceded > 2) moodD = 2; // rendimientos decrecientes
  T.mood = clamp(T.mood + moodD + r.norm() * 3.5, -100, 100); T.lastD = moodD; T.patience += patD; T.round++;
  const b = band(T.mood);
  if (mv.end) { T.log.push({ who: 'npc', text: pickL(r, L.end.player, 'ep') }); return finish(g, r, T, 'abandono'); }
  if (mv.close) return finish(g, r, T, 'cierre');
  if (T.patience <= 0 || T.mood <= -60) { T.log.push({ who: 'npc', text: pickL(r, T.mood <= -60 ? L.end.angry : L.end.patience, 'ea') }); return finish(g, r, T, 'abandono', T.mood <= -60); }
  const key = moveId === 'libre' ? 'escuchar' : moveId;
  let line = pickL(r, L.react[key]?.[b] || L.react.escuchar[b], 'rc' + key + b);
  line = fill(line, { demand: T.demand });
  // el interlocutor puede introducir una nueva exigencia o cambiar de opinión
  if (T.round === 2 && T.mood > 10 && !T.newDemand && pid && r.chance(0.55)) {
    const extra = Object.keys(w).filter(k => !T.wants.includes(k)).sort((a2, b2) => w[b2] - w[a2])[0];
    if (extra) { T.wants.push(extra); T.newDemand = extra; line += ` Además, ahora que lo pienso, necesitaría algo en ${OFFERS.find(o => o.id === extra).label.toLowerCase()}.`; }
  }
  if (moodD >= 8 && T.round >= 2) line += ' Reconozco que me has hecho cambiar de opinión.';
  T.log.push({ who: 'npc', text: line });
  if (T.round >= 5) return finish(g, r, T, 'cierre');
}

/** Resolución final: consecuencias reales según el objetivo. */
function finish(g, r, T, how, angry = false) {
  T.over = true;
  const pid = T.tg.pid, mem = memOf(g, T.tg.id), I = T.intent;
  mem.meetings++; mem.last = g.t;
  const out = { kind: 'neutral', text: '', fx: {} };
  const rel = d => pid && (g.parties[pid].rel = clamp(g.parties[pid].rel + d, -100, 100));
  const demandsMet = T.wants.filter(k => T.met.includes(k)).length;
  const dist = pid ? ideoDist(g.defs[g.pid].ideo, g.defs[pid].ideo) : 0;
  const score = T.mood + 13 * demandsMet + (pid ? g.parties[pid].rel / 4 : 0) - (T.wants.length - demandsMet) * 7 + r.norm() * 9;
  const need = 40 + dist * 38;
  if (how === 'abandono') { out.kind = 'fracaso'; out.text = angry ? `${T.tg.name} da la reunión por rota.` : `${T.tg.name} se marcha sin cerrar nada.`; rel(angry ? -6 : -2); mem.bias -= angry ? 6 : 2; }
  else if (I === 'apoyo' || I === 'acuerdo') {
    if (score >= need) {
      out.kind = 'acuerdo'; out.text = pickL(r, L.win, 'w'); const neg = newNegotiation(g, pid, I === 'apoyo' ? (score > 60 ? 'legislatura' : 'abstencion') : 'legislatura');
      Object.entries(T.offers).forEach(([k]) => (neg.offer[k] = 1)); closeDeal(g, r, neg); rel(5); mem.bias += 4; out.text += ` (Pacto registrado: ${neg.ask === 'legislatura' ? 'apoyo de legislatura' : 'abstención'}.)`;
    } else if (score >= need - 22) { out.kind = 'parcial'; out.text = pickL(r, L.part, 'pa'); rel(2); g.sched ||= []; g.sched.push({ t: g.t + 4, ev: 'oferta_pacto', data: {} }); }
    else { out.kind = 'fracaso'; out.text = pickL(r, L.lose, 'lo'); rel(-3); mem.bias -= 3; }
  } else if (I === 'explicaciones') {
    if (score >= 10) { out.kind = 'acuerdo'; out.text = 'Ofrece una explicación razonable; queda constancia.'; rel(3); applyFx(g, { cred: 0.8, rep: 0.3 }); if (T.tg.area) { g.gov.areas[T.tg.area].sat = clamp(g.gov.areas[T.tg.area].sat + 3); out.text += ` Descubres que en ${T.tg.area} la situación es peor de lo que dicen los informes.`; } }
    else { out.kind = 'fracaso'; out.text = 'Responde con evasivas. Sales con más dudas.'; applyFx(g, { press: 0.4 }); rel(-2); }
  } else if (I === 'debate') {
    const accept = (T.mood > 5 && r.chance(0.8)) || (g.defs[pid].style === 'combativo' && r.chance(0.6)) || (g.parties[pid].poll < g.parties[g.pid].poll && r.chance(0.45));
    if (accept && T.mood > -25) { out.kind = 'acuerdo'; out.text = `${T.tg.name} acepta: debate a dos con ${leaderName(g, g.pid)} en pocos días.`; addAgenda(g, { t: g.t + 3, m: 22 * 60, type: 'debate', title: `Debate: tú contra ${T.tg.name}`, mand: false, mins: 100, data: { format: 'dos', rival: pid } }); story(g, `Acuerdan un cara a cara: ${g.defs[g.pid].short} - ${g.defs[pid].short}`, { type: 'debate', w: 1.3, party: g.pid }); }
    else { out.kind = 'fracaso'; out.text = `${T.tg.name} rechaza el debate y filtra que lo evitas tú.`; applyFx(g, { press: 0.8 }); }
  } else if (I === 'felicitar') {
    if (T.mood > -20) { out.kind = 'acuerdo'; out.text = 'El gesto se agradece y se comenta.'; rel(3); applyFx(g, { rep: 0.4 }); } else { out.kind = 'neutral'; out.text = 'Lo interpretan como puro cálculo.'; rel(0.5); }
  } else if (I === 'criticar') {
    out.kind = 'fracaso'; out.text = `Tu crítica a ${T.tg.name} copa titulares. Habrá respuesta.`; rel(-8); applyFx(g, { mob: 1.2, press: 1.5, heat: { [pid]: 12 }, poll: 0.03 }); g.flags.clash = { pid, t: g.t };
    story(g, `${g.defs[g.pid].short} arremete contra ${g.defs[pid].short}`, { type: 'player', tone: -0.2, w: 1.2, party: g.pid });
  } else if (I === 'consejo') {
    const good = r.chance(0.72); out.kind = good ? 'acuerdo' : 'neutral'; const adv = g.team.find(t => 'adv:' + t.id === T.tg.id);
    out.text = good ? 'Sigues su consejo y llegas mejor preparado.' : 'Su consejo resulta equivocado: pierdes tiempo y confianza.';
    applyFx(g, good ? { cred: 0.4 } : { cred: -0.6, press: 0.5 }); g.player.prep = clamp((g.player.prep || 0) + (good ? 22 : -8), 0, 100);
  } else if (I === 'plan' && T.tg.area) {
    const ok = score > 15; out.kind = ok ? 'acuerdo' : 'fracaso'; out.text = ok ? 'Presenta un plan sensato: la satisfacción empezará a mejorar.' : 'El plan es vago; se pierde un mes.'; if (ok) g.gov.areas[T.tg.area].sat = clamp(g.gov.areas[T.tg.area].sat + 5);
  } else if (T.tg.kind === 'cit') {
    const ok = T.mood > 15; out.kind = ok ? 'acuerdo' : T.mood < -10 ? 'fracaso' : 'neutral'; out.text = ok ? 'La persona se va más tranquila. Te llevas su historia.' : 'La conversación no convence; alguien lo graba con el móvil.';
    applyFx(g, ok ? { pop: 0.6, trust: 0.9, rep: 0.2 } : { trust: -0.3, press: 0.3 }); if (g.issues[T.tg.topic]) g.issues[T.tg.topic].sal = clamp(g.issues[T.tg.topic].sal + 0.03, 0.05, 1);
  } else { out.kind = T.mood > 20 ? 'acuerdo' : 'neutral'; out.text = T.mood > 20 ? 'Buena conversación: sales con mejor relación.' : 'Conversación cordial, sin consecuencias.'; rel(T.mood > 20 ? 3 : 0); }
  mem.notes.push({ t: g.t, intent: I, outcome: out.kind === 'acuerdo' ? 'acuerdo' : out.kind === 'fracaso' ? 'fracaso' : 'neutral' }); if (mem.notes.length > 12) mem.notes.shift();
  if (out.kind !== 'neutral') career(g, `${INTENTS[I].t} con ${T.tg.name}: ${out.kind}.`, 'conversación');
  T.result = out; return out;
}

/** Respuestas sugeridas (3-5) coherentes con el estado de la conversación. Cada una es una frase completa. */
export function suggest(g, r, T) {
  const out = [];
  const unmet = T.wants.filter(k => !T.met.includes(k));
  const lab = k => (OFFERS.find(o => o.id === k)?.label || k).toLowerCase();
  const tg = T.tg;
  if (T.intent === 'felicitar') return [{ id: 'cerrar', move: 'cerrar', text: `Enhorabuena de corazón: es un logro merecido.` }, { id: 'elogiar', move: 'elogiar', text: 'Reconozco el trabajo que habéis hecho; no siempre coincidimos, pero hay que decirlo.' }];
  if (T.round < 2) out.push({ id: 'esc', move: 'escuchar', text: r.pick(['Podemos estudiarlo, ¿qué necesitáis exactamente?', 'Antes de nada, cuéntame qué es lo que más os preocupa.', '¿Qué os haría falta para sentaros a hablar en serio?']) });
  if (unmet[0] && ['apoyo', 'acuerdo', 'debate', 'plan'].includes(T.intent)) out.push({ id: 'of1', move: 'ofrecer', offer: unmet[0], text: `Puedo ofreceros ${lab(unmet[0])} a cambio de vuestro compromiso.` });
  else if (!['felicitar', 'criticar'].includes(T.intent)) out.push({ id: 'of0', move: 'ofrecer', offer: T.wants[0], text: `Estoy dispuesto a ampliar lo ofrecido en ${lab(T.wants[0])}.` });
  out.push(r.pick([{ id: 'pre', move: 'presionar', text: 'Necesito una respuesta clara hoy: ¿contamos con vosotros o no?' }, { id: 'ele', move: 'elogiar', text: 'Reconozco vuestro trabajo en este asunto; por eso estoy aquí.' }]));
  if (T.round >= 1) out.push({ id: 'ced', move: 'ceder', text: 'Estoy dispuesto a ceder en un punto con tal de cerrar esto.' });
  if (T.round >= 2 && T.mood < 20) out.push({ id: 'ame', move: 'amenazar', text: 'Si no hay acuerdo, tendré que explicar públicamente por qué.' });
  out.push({ id: 'cer', move: 'cerrar', text: T.intent === 'criticar' ? 'Mi crítica es pública y la mantengo. Eso es todo.' : T.intent === 'charla' ? 'Ha sido una buena conversación; lo dejamos aquí.' : 'Creo que tenemos base: propongo cerrar el acuerdo aquí.' });
  return out.slice(0, 5);
}
