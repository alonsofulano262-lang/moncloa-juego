// Director de historias: observa la partida y encadena acontecimientos en historias persistentes (varias a la vez)
// con personajes, fases, decisiones previas que condicionan lo que sigue y desenlaces. No son sucesos aislados.
import { clamp, uid, fmtDate, trunc } from '../util.js';
import { TOPIC } from '../data/topics.js';
import { ENEMY_NAMES } from '../data/content.js';
import { applyFx, notify, story, career, playerInGov, playerIsPM, rivalsOf, leaderName } from './model.js';
import { resolveLeadership } from './events.js';
import { AREA_DEF } from './gov.js';

const P = (g, s) => g.defs[s.cast.pid]?.short || '';
const PN = (g, s) => leaderName(g, s.cast.pid);

export const SAGAS = {
  filtracion: {
    title: 'Una conversación que no debía salir a la luz', intro: 'Un medio asegura haber accedido a tus mensajes privados.',
    cond: g => g.pacts.some(p => !p.ai) || g.flags.hook === 'filtracion' || !!g.flags.clash || g.hemeroteca.length > 10,
    cast: (g, r) => { const p = g.pacts.find(x => !x.ai); const id = g.flags.clash?.pid || p?.partyId || rivalsOf(g)[0]; return { pid: id, rival: g.party.rival.name }; },
    phases: [
      { name: 'Rumor', tag: 'Rumor sin confirmar', text: (g, s) => `Un medio asegura haber visto conversaciones privadas entre tú y ${PN(g, s)} (${P(g, s)}). Todavía nadie ha podido confirmarlo.`,
        opts: [{ t: 'Confirmar la reunión y explicar su contenido', fx: { cred: 1, press: 1 }, flag: 'conf', next: 1, delay: 3 }, { t: 'Desmentirlo categóricamente', fx: { press: -0.8 }, flag: 'deny', next: 1, delay: 3 }, { t: 'No comentar hasta conocer el contenido', fx: { press: 1.5 }, flag: 'silent', next: 1, delay: 2 }] },
      { name: 'Información provisional', tag: 'Información provisional', text: (g, s) => s.flags.deny ? `Aparecen capturas que contradicen tu desmentido. ${PN(g, s)} no entiende nada. Es un hecho confirmado.` : s.flags.conf ? `${PN(g, s)} se siente traicionado por la filtración y te pide explicaciones. Los medios hablan de «cruce de promesas».` : 'Tu silencio se interpreta como una confirmación. Los rivales lo explotan.',
        opts: [{ t: 'Llamar personalmente y pedir disculpas', fx: { rel: 'cast:+10', cred: 0.5, fat: 1 }, next: 2, delay: 4 }, { t: 'Contraatacar: «es una operación»', fx: { mob: 1.2, press: 2, cred: -1.5, rel: 'cast:-6' }, flag: 'war', next: 2, delay: 3 }, { t: 'Emitir un comunicado conjunto', fx: { rel: 'cast:+3', press: -0.5 }, next: 2, delay: 4 }] },
      { name: 'Malestar interno', tag: 'Confirmado', text: (g, s) => `${s.cast.rival} y varios dirigentes piden explicaciones en la ejecutiva. «Así no se lidera», se oye. ${s.flags.war ? 'Tu ofensiva ha dividido al partido.' : 'Muchos esperaban más transparencia.'}`,
        opts: [{ t: 'Reunir a la ejecutiva y escuchar', fx: { coh: 3, rep: 0.5 }, next: 3, delay: 5 }, { t: 'Defender tu gestión sin concesiones', fx: { coh: -3, press: 1.5 }, flag: 'hard', next: 3, delay: 4 }, { t: 'Ofrecer someterte a primarias', fx: { coh: 1 }, flag: 'prim', next: 3, delay: 3 }] },
      { name: 'Desenlace', tag: 'Desenlace', text: (g, s) => s.flags.prim ? 'Llega la votación interna. Todo el partido mira.' : 'La tormenta amaina, pero queda un rastro de desconfianza.', final: true,
        opts: [{ t: 'Afrontar el desenlace', end: (g, r, s) => { if (s.flags.prim || (s.flags.hard && g.party.rival.sup > 40)) return resolveLeadership(g, r, 'vote'); applyFx(g, { cred: s.flags.deny ? -2 : 0, rep: s.flags.conf ? 0.8 : -0.5 }); return 'El asunto se cierra. La hemeroteca no olvidará cómo lo gestionaste.'; } }] },
    ],
  },
  ministro: {
    title: 'Un ministro en el punto de mira', intro: 'Dudas sobre la gestión de un ministro.',
    cond: g => playerIsPM(g),
    cast: (g, r) => { const a = Object.keys(g.gov.areas).sort((x, y) => g.gov.areas[x].sat - g.gov.areas[y].sat)[0]; return { area: a, pid: g.gov.partners[0] || rivalsOf(g)[0], name: g.gov.ministers[a].name }; },
    phases: [
      { name: 'Rumor', tag: 'Rumor sin confirmar', text: (g, s) => `Circula que ${s.cast.name}, al frente de ${AREA_DEF[s.cast.area].n}, habría cometido graves irregularidades en la gestión (ficticias; sin pruebas aún).`,
        opts: [{ t: 'Pedirle un informe detallado', fx: { cred: 0.8 }, flag: 'informe', next: 1, delay: 3 }, { t: 'Respaldarle públicamente', fx: { coh: 0.8, press: 1 }, flag: 'respaldo', next: 1, delay: 3 }, { t: 'Apartarle cautelarmente', fx: { cred: 1.5, coh: -1 }, flag: 'aparta', next: 1, delay: 2 }] },
      { name: 'Presión', tag: 'Información provisional', text: (g, s) => `${PN(g, s)} (${P(g, s)}) exige una explicación en el Congreso. ${s.flags.respaldo ? 'Aparecen nuevos documentos que complican tu respaldo.' : s.flags.informe ? 'El informe llega con lagunas.' : 'Su sustituto empieza a desmontar lo hecho.'}`,
        opts: [{ t: 'Comparecer tú mismo en el Congreso', fx: { cred: 1, fat: 3, press: -0.5 }, flag: 'comparece', next: 2, delay: 4 }, { t: 'Que comparezca el propio ministro', fx: { press: 1 }, flag: 'min', next: 2, delay: 3 }, { t: 'Cambiar de tema con un anuncio', fx: { pop: 0.5, press: 1.5, cred: -1 }, flag: 'humo', next: 2, delay: 3 }] },
      { name: 'Desenlace', tag: 'Desenlace', final: true, text: (g, s) => s.flags.aparta ? 'La investigación termina sin pruebas contra el ministro. Quizá la medida fue precipitada.' : 'Tu decisión definitiva sobre el ministro marca la legislatura.',
        opts: [{ t: 'Cesarle', end: (g, r, s) => { g.gov.ministers[s.cast.area] = { ...g.gov.ministers[s.cast.area], name: g.gov.ministers[s.cast.area].name + ' (cesado)' }; applyFx(g, { cred: 1, press: -1, coh: -0.5 }); return 'El ministro presenta su dimisión. Se abre un nuevo ciclo.'; } }, { t: 'Mantenerle en el cargo', end: (g, r, s) => { applyFx(g, s.flags.humo ? { cred: -2, press: 2 } : { coh: 1, press: 1 }); return 'Se queda. La oposición no lo olvidará.'; } }] },
    ],
  },
  coalicion: {
    title: 'La coalición en la cuerda floja', intro: 'Tu socio de Gobierno aprieta.',
    cond: g => playerInGov(g) && g.gov.partners.length > 0 && g.gov.wear > 20,
    cast: g => ({ pid: g.gov.partners[0] }),
    phases: [
      { name: 'Ultimátum', tag: 'Confirmado', text: (g, s) => `${PN(g, s)} (${P(g, s)}) da un plazo: o se atienden sus exigencias o abandona el Gobierno.`,
        opts: [{ t: 'Abrir negociación inmediata', fx: { rel: 'cast:+6', fat: 2 }, flag: 'dialogo', next: 1, delay: 4 }, { t: 'Rechazar presiones públicas', fx: { rel: 'cast:-8', mob: 0.8 }, flag: 'firme', next: 1, delay: 3 }, { t: 'Ganar tiempo con una comisión de seguimiento', fx: { rel: 'cast:+1' }, flag: 'tiempo', next: 1, delay: 5 }] },
      { name: 'Negociación', tag: 'Información provisional', text: (g, s) => `${s.flags.firme ? 'Nadie cede. Se oyen voces de ruptura.' : 'Los equipos se reúnen cada noche.'} Fuentes de ${P(g, s)} hablan de un «punto de no retorno» (no confirmado).`,
        opts: [{ t: 'Ceder en su prioridad principal', fx: { rel: 'cast:+12', coh: -2 }, flag: 'cede', next: 2, delay: 3 }, { t: 'Ofrecer un pacto de mínimos', fx: { rel: 'cast:+4' }, flag: 'minimos', next: 2, delay: 3 }, { t: 'Apostar por la ruptura y sus consecuencias', fx: { rel: 'cast:-10', mob: 1.5 }, flag: 'ruptura', next: 2, delay: 2 }] },
      { name: 'Desenlace', tag: 'Desenlace', final: true, text: (g, s) => `Llega la hora de la verdad con ${P(g, s)}.`,
        opts: [{ t: 'Conocer el desenlace', end: (g, r, s) => { const rel = g.parties[s.cast.pid].rel; const breaks = s.flags.ruptura || (!s.flags.cede && rel < -5 && r.chance(0.6)); if (breaks) { g.gov.partners = g.gov.partners.filter(x => x !== s.cast.pid); applyFx(g, { press: 4, pop: -1.5, wear: 5 }); story(g, `${g.defs[s.cast.pid].short} abandona el Gobierno`, { type: 'gov', w: 2.5, tone: -1, party: g.pid }); return `${g.defs[s.cast.pid].short} abandona el Ejecutivo. Gobiernas en minoría.`; } applyFx(g, { wear: -3, rep: 1 }); return 'La coalición sobrevive, con cicatrices.'; } }] },
    ],
  },
  promesa: {
    title: 'La hemeroteca vuelve', intro: 'Una promesa incumplida regresa.',
    cond: g => g.promises.some(p => p.status === 'incumplida'),
    cast: g => { const p = g.promises.filter(x => x.status === 'incumplida').slice(-1)[0]; return { text: p.text, topic: p.topic, pid: rivalsOf(g)[0], when: p.t }; },
    phases: [
      { name: 'La promesa', tag: 'Confirmado', text: (g, s) => `Una periodista recupera lo que dijiste el ${fmtDate(s.cast.when)}: «${trunc(s.cast.text, 90)}». Seguimos esperando.`,
        opts: [{ t: 'Asumir el incumplimiento con claridad', fx: { cred: 0.8, press: -0.5, pop: -0.3 }, flag: 'asume', next: 1, delay: 3 }, { t: 'Matizar: «cambiaron las circunstancias»', fx: { cred: -0.5 }, flag: 'matiza', next: 1, delay: 3 }, { t: 'Culpar a otros', fx: { mob: 0.8, cred: -1.5, press: 1 }, flag: 'culpa', next: 1, delay: 3 }] },
      { name: 'Viral', tag: 'Información provisional', text: (g, s) => `${PN(g, s)} (${P(g, s)}) y varias cuentas convierten la frase en un meme. ${s.flags.asume ? 'Tu sinceridad atenúa el golpe, aunque no lo detiene.' : 'La hemeroteca es implacable.'}`,
        opts: [{ t: 'Responder con humor', fx: { pop: 0.8, cred: -0.3 }, risk: 0.35, bad: { cred: -2 }, flag: 'humor', next: 2, delay: 3 }, { t: 'Publicar un plan con fechas', fx: { cred: 1, trust: 0.5 }, flag: 'plan', next: 2, delay: 4 }, { t: 'No entrar al trapo', fx: { press: 0.5 }, next: 2, delay: 3 }] },
      { name: 'Desenlace', tag: 'Desenlace', final: true, text: () => 'Pasan las semanas y el eco se apaga… o no.', opts: [{ t: 'Ver las consecuencias', end: (g, r, s) => { const good = s.flags.asume || s.flags.plan; applyFx(g, good ? { cred: 1.5, trust: 1 } : { cred: -1.5, pop: -1 }); return good ? 'Tu coherencia recupera terreno.' : 'Queda la sombra del incumplimiento en las encuestas.'; } }] },
    ],
  },
  barones: {
    title: 'Los críticos se organizan', intro: 'Dirigentes de tu partido discrepan de tu rumbo.',
    cond: g => g.player.leaderOf && g.party.coh < 78,
    cast: g => ({ pid: g.pid, rival: g.party.rival.name }),
    phases: [
      { name: 'Críticas en público', tag: 'Confirmado', text: (g, s) => `${s.cast.rival} y dos dirigentes territoriales cuestionan tu estrategia en una entrevista radiofónica: «Hay que reflexionar».`,
        opts: [{ t: 'Llamarles y escucharles', fx: { coh: 1.5, fat: 1 }, flag: 'escucha', next: 1, delay: 4 }, { t: 'Responder en redes con firmeza', fx: { mob: 0.8, coh: -1.5, press: 1 }, flag: 'firme', next: 1, delay: 3 }, { t: 'Restar importancia públicamente', fx: { press: 0.5 }, flag: 'resta', next: 1, delay: 4 }] },
      { name: 'Manifiesto', tag: 'Información provisional', text: (g, s) => `Circula un manifiesto firmado por «decenas de cargos» pidiendo un congreso extraordinario. ${s.flags.firme ? 'Tu respuesta ha encendido los ánimos.' : s.flags.escucha ? 'Algunos firmantes admiten que les convenciste a medias.' : 'Tu indiferencia se interpreta como desdén.'} Nadie sabe cuántas firmas son reales.`,
        opts: [{ t: 'Convocar tú el congreso antes de que lo pidan', fx: { coh: 2, rep: 1, fat: 3 }, flag: 'congreso', next: 2, delay: 5 }, { t: 'Pedir que muestren las firmas', fx: { press: 1.5, coh: -1 }, flag: 'firmas', next: 2, delay: 4 }, { t: 'Ofrecer cargos a los más moderados', fx: { coh: 1.5, cred: -0.5 }, flag: 'cargos', next: 2, delay: 4 }] },
      { name: 'Desenlace', tag: 'Desenlace', final: true, text: () => 'El partido decide si sigue contigo, cambia de rumbo o se rompe.', opts: [{ t: 'Afrontar el desenlace', end: (g, r, s) => { const good = s.flags.congreso || s.flags.escucha; if (!good && g.party.rival.sup > 45 && r.chance(0.5)) return resolveLeadership(g, r, 'vote'); applyFx(g, good ? { coh: 4, rep: 1 } : { coh: -2 }); g.party.rival.sup = clamp(g.party.rival.sup + (good ? -10 : 6)); return good ? 'Sales reforzado: la ejecutiva cierra filas.' : 'La crisis se enfría, pero el rival interno sigue creciendo.'; } }] },
    ],
  },
  rival: {
    title: 'Un rival en ascenso', intro: 'Un competidor crece a tu costa.',
    cond: g => { const h = g.pollHist; if (h.length < 5) return false; const o = h[h.length - 5].p; return rivalsOf(g).some(id => g.parties[id].poll - (o[id] ?? 0) > 0.45); },
    cast: g => { const h = g.pollHist, o = h[Math.max(0, h.length - 5)].p; const id = rivalsOf(g).sort((a, b) => (g.parties[b].poll - (o[b] ?? 0)) - (g.parties[a].poll - (o[a] ?? 0)))[0]; return { pid: id }; },
    phases: [
      { name: 'Sorpasso', tag: 'Rumor sin confirmar', text: (g, s) => `Corre la voz de que ${P(g, s)} podría adelantarte en las próximas encuestas. ${PN(g, s)} se crece en cada aparición.`,
        opts: [{ t: 'Atacarle con dureza', fx: { mob: 1.2, press: 1.5, heat: 'cast:10' }, flag: 'ataque', next: 1, delay: 3 }, { t: 'Ignorarle y centrarte en tu agenda', fx: { cred: 0.3 }, flag: 'ignora', next: 1, delay: 3 }, { t: 'Retarle a un debate', fx: { press: 0.8, mob: 0.8 }, flag: 'reto', next: 1, delay: 2 }] },
      { name: 'Respuesta', tag: 'Información provisional', text: (g, s) => s.flags.reto ? `${PN(g, s)} acepta el reto… con condiciones.` : s.flags.ataque ? `${PN(g, s)} responde con un vídeo viral y gana simpatías.` : `${P(g, s)} sigue creciendo sin oposición directa.`,
        opts: [{ t: 'Aceptar sus condiciones', fx: { rel: 'cast:+2' }, flag: 'acepta', next: 2, delay: 3 }, { t: 'Cambiar de estrategia y salir a la calle', fx: { pop: 0.8, trust: 0.8, fat: 3 }, flag: 'calle', next: 2, delay: 4 }] },
      { name: 'Desenlace', tag: 'Desenlace', final: true, text: () => 'Se mide la fuerza real en las urnas de opinión.', opts: [{ t: 'Ver el resultado', end: (g, r, s) => { const win = r.chance(0.45 + (s.flags.calle ? 0.12 : 0) + (s.flags.acepta ? 0.05 : 0) - (s.flags.ataque ? 0.08 : 0)); applyFx(g, win ? { poll: 0.35, pop: 1.2, mob: 1 } : { poll: -0.3, pop: -0.8 }); return win ? 'Frenas su ascenso: tus encuestas respiran.' : 'El rival consolida su subida.'; } }] },
    ],
  },
};

export function activeSagas(g) { return g.sagas || []; }
const startSaga = (g, r, key) => {
  const d = SAGAS[key], cast = d.cast(g, r);
  const s = { id: uid(), key, title: d.title, cast, phase: 0, due: g.t + 1, log: [], flags: {}, started: g.t };
  (g.sagas ||= []).push(s); (g.sagaDone ||= {})[key] = g.t; notify(g, `Nueva historia: ${d.title}`, 'urgent');
  return s;
};
export const sagaDef = key => SAGAS[key];

/** Cada día: avanza las historias vencidas y, si hay hueco, deja que el director abra una nueva. */
export function directorTick(g, r) {
  g.sagas ||= [];
  for (const s of g.sagas) if (s.due <= g.t && !g.pending.some(p => p.kind === 'saga' && p.sid === s.id)) g.pending.push({ id: uid(), kind: 'saga', sid: s.id, t: g.t });
  const done = g.sagaDone ||= {};
  const forced = g.flags.hook; if (forced) delete g.flags.hook;
  if (g.sagas.length < 3 && (forced || r.chance(g.sagas.length ? 0.09 : 0.22))) {
    const pool = Object.keys(SAGAS).filter(k => !g.sagas.some(s => s.key === k) && (done[k] === undefined || g.t - done[k] > 60) && SAGAS[k].cond(g));
    const key = forced && pool.includes(forced) ? forced : pool.length ? r.pick(pool) : null;
    if (key) startSaga(g, r, key);
  }
}

const fxCast = (g, s, fx) => { const o = { ...fx }; if (typeof o.rel === 'string') o.rel = { [s.cast.pid]: +o.rel.split(':')[1] }; if (typeof o.heat === 'string') o.heat = { [s.cast.pid]: +o.heat.split(':')[1] }; return o; };

export function resolveSaga(g, r, sid, idx) {
  const s = g.sagas.find(x => x.id === sid), d = SAGAS[s.key], ph = d.phases[s.phase], op = ph.opts[idx] || ph.opts[0];
  const bad = op.risk && r.chance(op.risk);
  applyFx(g, fxCast(g, s, bad ? { ...op.fx, ...op.bad } : op.fx || {}));
  if (op.flag) s.flags[op.flag] = true;
  let text = `${ph.name}: ${op.t}`;
  s.log.push(text);
  g.pending = g.pending.filter(p => p.sid !== sid);
  career(g, `${d.title} — ${op.t}`, 'historia');
  let ended = false, outcome = '';
  if (op.end) { outcome = op.end(g, r, s) || ''; ended = true; s.log.push(outcome); }
  else { s.phase = op.next; s.due = g.t + (op.delay || 3); }
  if (ended) { g.sagas = g.sagas.filter(x => x.id !== sid); story(g, `${d.title}: ${outcome.slice(0, 80)}`, { type: 'event', w: 1.8, party: g.pid }); }
  else story(g, `${d.title}: ${ph.name}`, { type: 'event', w: 1.2, party: g.pid });
  return { ended, outcome, bad: !!bad, name: d.title };
}
