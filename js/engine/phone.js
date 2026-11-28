// Teléfono: contactos, mensajes persistentes, llamadas (atender, rechazar, devolver) y resumen diario.
import { uid, fmtDate, fmtTime, R } from '../util.js';
import { TOPIC } from '../data/topics.js';
import { ADVISOR_LINES } from '../data/content.js';
import { applyFx, rivalsOf, leaderName, notify, playerInGov } from './model.js';

import { ph, contacts, contact, pushMsg, sendMsg, unreadCount, statusOf, quickReply, callContact, adviceMsg } from './chat.js';
export { ph, contacts, contact, pushMsg, sendMsg, unreadCount, statusOf, quickReply, callContact };

// ---------- Llamadas ----------
const CALLS = [
  { id: 'lobby', cond: g => g.player.leaderOf && g.party.budget < 1500, who: () => 'sec', text: () => 'Un grupo de empresarios quiere financiar tu campaña. Piden que «tengas en cuenta sus intereses» cuando legisles. No hay nada por escrito.',
    opts: [{ t: 'Aceptar la donación sin preguntas', fx: { budget: 160, lobby: 12, scandal: 14, cred: -0.8 }, msg: 'Entra el dinero. Alguien tomó nota de la conversación.' }, { t: 'Aceptar solo una donación legal y transparente', fx: { budget: 45, lobby: 4, scandal: 2 }, msg: 'Aceptan a regañadientes: menos dinero, menos riesgo.' }, { t: 'Rechazar la oferta', fx: { lobby: -9, rep: 0.8, trust: 0.5 }, msg: 'Quedas limpio, pero ese sector te mirará con recelo.' }] },
  { id: 'baja', cond: g => g.player.leaderOf && g.party.coh < 78, who: () => 'sec', text: g => `Jefe/a, un dirigente de peso acaba de anunciar que se va del partido. Los medios ya lo saben. ¿Qué hacemos?`,
    opts: [{ t: 'Llamarle y tratar de convencerle', fx: { coh: 2, rep: 0.3, fat: 1 }, msg: 'Consigues que lo medite: de momento se queda.' }, { t: 'Dejarle marchar con elegancia', fx: { coh: -2.5, press: 1.5 }, msg: 'La baja se confirma y genera titulares.' }, { t: 'Convocar a la ejecutiva de urgencia', fx: { coh: 1.2, fat: 2 }, msg: 'Cierras filas, aunque pierdes la tarde.' }] },
  { id: 'prensa', cond: () => true, who: g => 'sec', text: g => 'Un periodista pide una declaración inmediata sobre lo último que ha pasado. Dice que, si no, publicará su versión.',
    opts: [{ t: 'Dar una declaración breve y firme', fx: { press: -1, cred: 0.5 }, msg: 'Tu versión queda recogida en la pieza.' }, { t: 'Decir que no hay comentarios', fx: { press: 1, cred: -0.5 }, msg: 'Publican su versión sin tu matiz.' }] },
  { id: 'aliado', cond: g => rivalsOf(g).length > 0, who: g => 'p:' + rivalsOf(g)[2 % rivalsOf(g).length], text: g => 'Necesito tu apoyo en la votación de esta semana. A cambio, lo recordaremos cuando toque negociar.',
    opts: [{ t: 'Prometer el apoyo', fx: { rel: 'who:8', coh: -0.3 }, msg: 'Quedáis en cerrar el voto. Han tomado nota.', prom: true }, { t: 'Decir que depende del texto', fx: { rel: 'who:1' }, msg: 'No te comprometes, pero dejas la puerta abierta.' }, { t: 'Rechazar de plano', fx: { rel: 'who:-6', rep: 0.2 }, msg: 'Tu negativa queda registrada.' }] },
  { id: 'alerta', cond: () => true, who: g => { const a = g.team.find(t => t.hired); return a ? 'adv:' + a.id : 'sec'; }, text: g => { const t = Object.entries(g.issues).sort((a, b) => b[1].sal - a[1].sal)[0][0]; return `Se está moviendo mucho en redes la cuestión de ${TOPIC[t].label}. Conviene reaccionar antes de que lo hagan los rivales.`; },
    opts: [{ t: 'Prepárame una respuesta en redes', fx: { fat: 0.5 }, msg: 'Te dejo el borrador en la bandeja de redes.', ui: 'compose' }, { t: 'Déjalo estar por ahora', fx: { press: 0.8 }, msg: 'El tema crece sin tu voz.' }] },
];

export function maybeCall(g, r) {
  const P = ph(g);
  if (g.pending.some(p => p.kind === 'llamada')) return;
  const cands = CALLS.filter(c => c.cond(g));
  const c = r.pick(cands);
  const call = { id: uid(), kind: c.id, who: c.who(g), text: c.text(g), t: g.t, m: g.m, status: 'entrante', opts: c.opts.map(o => ({ t: o.t })) };
  P.calls.unshift(call); if (P.calls.length > 30) P.calls.pop();
  g.pending.push({ id: uid(), kind: 'llamada', callId: call.id, t: g.t });
  notify(g, `📞 Llamada de ${contact(g, call.who).name}`, 'urgent');
}
export const callDef = id => CALLS.find(c => c.id === id);

export function answerOption(g, r, call, i, late = false) {
  const def = callDef(call.kind), o = def.opts[i];
  const fx = { ...o.fx };
  const whoPid = call.who.startsWith('p:') ? call.who.slice(2) : null;
  if (typeof fx.rel === 'string') { const [, n] = fx.rel.split(':'); fx.rel = whoPid ? { [whoPid]: +n } : {}; }
  applyFx(g, fx, late ? 0.7 : 1);
  if (late) applyFx(g, { press: 0.4 });
  if (o.prom) g.promises.push({ id: uid(), text: `Apoyo prometido a ${contact(g, call.who).name} por teléfono`, topic: 'territorial', t: g.t, due: g.t + 30, status: 'pendiente', source: 'llamada' });
  call.status = 'atendida'; call.result = o.msg; call.seen = true;
  pushMsg(g, call.who, call.who, o.msg, true); const th = ph(g).threads[call.who]; th[th.length - 1].read = true;
  return { text: o.msg, ui: o.ui || null };
}

// ---------- Resumen diario ----------
export function dailySummary(g) {
  const old = g.flags.sumPoll || {};
  const dp = g.parties[g.pid].poll - (old[g.pid] ?? g.parties[g.pid].poll);
  const adv = g.team.find(t => t.hired);
  const sorted = g.stories.filter(s => g.t - s.t <= 1).sort((a, b) => b.w - a.w);
  const top = Object.entries(g.issues).sort((a, b) => b[1].sal - a[1].sal)[0][0];
  const sum = {
    day: fmtDate(g.t), dp, headlines: sorted.slice(0, 3).map(s => s.title),
    agenda: g.agenda.filter(a => !a.done && a.t === g.t).slice(0, 3).map(a => `${fmtTime(a.m)} ${a.title}`),
    unread: unreadCount(g), crises: g.crises.map(c => c.title),
    econ: `Paro ${g.econ.unemp.toFixed(1).replace('.', ',')}% · inflación ${g.econ.infl.toFixed(1).replace('.', ',')}%`,
    trends: g.trends.slice(0, 3).map(t => t.tag), advice: adv ? `${adv.name} (${adv.role}) recomienda atender ${TOPIC[top].label}.` : `El tema del día es ${TOPIC[top].label}.`,
  };
  g.flags.sumT = g.t; g.flags.sumPoll = Object.fromEntries(Object.keys(g.parties).map(k => [k, g.parties[k].poll]));
  return sum;
}

/** Contenido de teléfono diario: mensajes de asesores/secretaría y llamadas ocasionales. */
export function tickPhone(g, r) {
  if (r.chance(0.16)) maybeCall(g, r);
}
