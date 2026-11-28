// Mensajería del móvil: contactos con personalidad, mensajes generados a partir del estado real de la partida (crisis, debates,
// encuestas, promesas, votaciones, prensa), sin duplicados, con hora coherente, respuestas rápidas con efecto en el motor y llamadas.
import { uid, fmtDate, fmtTime, hash, clamp, weekday, WD } from '../util.js';
import { TOPIC } from '../data/topics.js';
import { OUTLET, ADVISOR_LINES } from '../data/content.js';
import { applyFx, rivalsOf, leaderName, notify } from './model.js';

export const ph = g => {
  const P = (g.phone ||= { threads: {}, calls: [], unread: 0 });
  if (!P.clean) { // partidas antiguas: elimina mensajes repetidos
    for (const id of Object.keys(P.threads)) { const seen = new Set(); P.threads[id] = P.threads[id].filter(m => { const k = m.from + '|' + m.text; if (seen.has(k)) return false; seen.add(k); return true; }); }
    P.clean = 1;
  }
  return P;
};
const P_ = g => { const P = ph(g); P.sent ||= {}; P.queue ||= []; return P; };

const JOURNOS = { meridiano: 'Clara Montoya', atlantico: 'Raúl Beltrán', canal24: 'Lidia Cordero', agora: 'Marcos Ibáñez', nacionaltv: 'Elena Soriano', vozpublica: 'Bea Quintana', observador: 'Íñigo Larrea', pulso: 'Nerea Campos' };
const kindOfRole = role => (/comunic|redes|prensa/i.test(role) ? 'com' : /campa|estrat|elector/i.test(role) ? 'camp' : 'adv');

// ---------- contactos ----------
function allContacts(g) {
  const out = [];
  g.team.filter(t => t.hired).forEach(t => out.push({ id: 'adv:' + t.id, name: t.name, role: t.role === 'Comunicación' ? 'Asesora de comunicación' : t.role === 'Redes sociales' ? 'Asesora de redes' : t.role === 'Estrategia' ? 'Director de estrategia' : t.role === 'Campaña' ? 'Coordinadora de campaña' : 'Asesor/a · ' + t.role, color: '#2980b9', style: t.style, kind: kindOfRole(t.role) }));
  const ex = g.party.exec;
  out.push({ id: 'sec', name: ex[0].who, role: 'Secretaría de Organización', color: '#c9a24b', kind: 'party' });
  out.push({ id: 'exec:1', name: ex[1].who, role: 'Portavoz del partido', color: '#b5503a', kind: 'spoke' });
  out.push({ id: 'exec:2', name: ex[2].who, role: 'Jefa de campaña', color: '#7a4fb5', kind: 'camp' });
  rivalsOf(g).slice(0, 6).forEach(id => out.push({ id: 'p:' + id, name: leaderName(g, id), role: 'Líder de ' + g.defs[id].short, color: g.defs[id].color, pid: id, kind: 'rival' }));
  return out;
}
const journo = (g, oid) => ({ id: 'press:' + oid, name: JOURNOS[oid] || 'Redacción', role: 'Periodista · ' + (OUTLET[oid]?.name || 'Redacción'), color: OUTLET[oid]?.color || '#667', kind: 'press', outlet: oid });
export function contacts(g) {
  const base = allContacts(g), P = ph(g);
  Object.keys(P.threads).filter(id => id.startsWith('press:')).forEach(id => base.push(journo(g, id.slice(6))));
  return base;
}
export function contact(g, id) {
  if (id.startsWith('press:')) return journo(g, id.slice(6));
  const known = allContacts(g).find(c => c.id === id);
  if (known) return known;
  // Líder de un partido que no está entre los 6 rivales principales (p. ej. en notificaciones o llamadas antiguas).
  if (id.startsWith('p:') && g.defs?.[id.slice(2)]) { const pid = id.slice(2); return { id, name: leaderName(g, pid), role: 'Líder de ' + g.defs[pid].short, color: g.defs[pid].color, pid, kind: 'rival' }; }
  const label = id.startsWith('sec') ? 'Secretaría de Organización' : id.startsWith('exec:') ? 'Ejecutiva' : 'Contacto';
  return { id, name: label, role: '', color: '#667', kind: 'adv' };
}

/** Estado del contacto: escribiendo, en línea o última conexión (determinista según la hora de juego). */
export function statusOf(g, c) {
  const P = ph(g);
  if (P.typing && P.typing.cid === c.id && P.typing.until > Date.now()) return { k: 'typing', t: 'escribiendo…' };
  const h = g.m / 60, slot = Math.floor(g.m / 90);
  const awake = h >= 7.5 && h < 23.2;
  const online = awake && (hash(c.id + ':' + g.t + ':' + slot) % (c.kind === 'rival' ? 5 : c.kind === 'press' ? 3 : 4)) !== 0;
  if (online) return { k: 'on', t: 'en línea' };
  const back = (hash(c.id + g.t) % 150) + 20, lm = g.m - back, ld = lm < 0 ? g.t - 1 : g.t, mm = (lm + 1440) % 1440;
  return { k: 'off', t: `últ. vez ${ld === g.t ? 'hoy' : 'ayer'} a las ${fmtTime(mm)}` };
}

// ---------- mensajes ----------
const norm = s => String(s).trim().toLowerCase().replace(/\s+/g, ' ');
/** Añade un mensaje evitando duplicados (misma clave o mismo texto reciente del mismo remitente). */
export function pushMsg(g, cid, from, text, opts = {}) {
  const P = P_(g), th = (P.threads[cid] ||= []), silent = typeof opts === 'boolean' ? opts : !!opts.silent;
  const o = typeof opts === 'object' ? opts : {};
  if (o.key) { if (P.sent[o.key]) return null; P.sent[o.key] = g.t; }
  if (from !== 'me' && th.slice(-4).some(m => m.from === from && norm(m.text) === norm(text))) return null;
  const m = { id: uid(), from, text, t: o.t ?? g.t, m: o.m ?? g.m, read: from === 'me' || !!o.read };
  if (o.link) m.link = o.link; if (o.quick) m.quick = o.quick; if (o.show) m.show = o.show; if (o.sys) m.sys = true;
  th.push(m);
  if (from !== 'me' && !m.read) { P.unread++; if (!silent) notify(g, `📱 ${contact(g, cid).name}: ${text.slice(0, 60)}`, 'info'); }
  return m;
}
export const unreadCount = g => Object.values(ph(g).threads).flat().filter(m => !m.read && !(m.show && m.show > Date.now())).length + ph(g).calls.filter(c => c.status === 'perdida' && !c.seen).length;

// ---------- respuestas ----------
const REPLY = {
  com: ['Entendido. Lo preparo y te lo paso para tu visto bueno.', 'De acuerdo, pero déjame cuadrarlo con el mensaje de hoy: no queremos contradecirnos.', 'Perfecto. Te propongo dos líneas de comunicación y eliges.', 'Hecho. Si sale mal en redes, lo gestiono yo.'],
  camp: ['Lo meto en la planificación de la semana. Necesito 24 horas.', 'Bien, pero hay que priorizar: no podemos estar en todos los frentes a la vez.', 'Anotado. Lo cruzo con los datos internos y te doy una recomendación.', 'Conforme. Reservo tu agenda y aviso a los equipos territoriales.'],
  adv: ['Entendido. Preparo un borrador y te lo envío.', 'Lo valoro, aunque yo lo enfocaría de otra forma. Tú decides.', 'Perfecto. ¿Quieres que lo coordine con comunicación?'],
  party: ['Tomo nota; lo hablo con la ejecutiva.', 'Hay compañeros preocupados: conviene que llames a alguno esta semana.', 'Lo organizo hoy mismo y te confirmo.'],
  spoke: ['Lo incorporo a la rueda de prensa. Mantendré el mensaje alineado con el tuyo.', 'Claro. En la portavocía iremos con esa línea; si cambia algo, avísame.', 'De acuerdo. Preparo respuestas por si preguntan por lo otro.'],
  rival: ['Prefiero que lo hablemos con calma y por la vía formal.', 'Gracias por el mensaje. Lo estudiamos en el grupo.', 'No me parece mal, pero habrá que concretar el texto.', 'Te respondo esta tarde, después de consultarlo con mi ejecutiva.'],
  press: ['Gracias. Lo incluiré en la pieza; si cambias de versión, avísame antes del cierre.', 'Recibido. ¿Puedo citarte textualmente?', 'Entendido. Lo tendré en cuenta, pero necesito una declaración atribuible.'],
};
function pickReply(g, r, c) {
  const arr = REPLY[c.kind] || REPLY.adv, th = ph(g).threads[c.id] || [], used = new Set(th.slice(-6).filter(m => m.from === c.id).map(m => norm(m.text)));
  const fresh = arr.filter(x => !used.has(norm(x)));
  return r.pick(fresh.length ? fresh : arr);
}
const typingFor = text => 900 + Math.min(2600, text.length * 22);
function schedule(g, cid, text, opts = {}) {
  const P = ph(g), ms = typingFor(text), now = Date.now();
  P.typing = { cid, until: now + ms };
  return pushMsg(g, cid, cid, text, { silent: true, read: true, show: now + ms, ...opts, m: Math.min(1439, g.m + 1) });
}

// ---------- autoridad y memoria ----------
const stripAcc = t => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const INTENTS = [
  ['dinero', /(millon|miles? de euros|euros|€|\bdinero\b|fondos|\bpasame\b|transfier|transferencia|financia|donacion|cheque|soborn|pagame|\bpaga\b)/],
  ['ministerio', /(ministerio|cartera|ministro|ministra|vicepresiden)/],
  ['dimision', /(dimit|dimision|cesar|cese|despid|destitu)/],
  ['pacto', /(pacto|acuerdo|coalicion|investidura|apoyo|apoyar|votar|vuestro voto|enmienda|presupuestos)/],
  ['ataque', /(idiota|inutil|imbecil|estupid|mentiros|cobarde|vete a|callate|asco)/],
  ['gracias', /(gracias|buen trabajo|enhorabuena|bien hecho)/],
  ['encuesta', /(encuesta|sondeo|intencion de voto)/],
  ['crisis', /(crisis|polemica|escandalo|filtracion)/],
  ['debate', /(debate)/], ['mitin', /(mitin|acto publico|campana)/], ['agenda', /(agenda|reunion|reunirnos|cita\b|calendario)/],
  ['declaracion', /(declaracion|comunicado|rueda de prensa|entrevista|tuit|publicacion)/],
];
const AUTH = { com: ['encuesta', 'crisis', 'debate', 'declaracion', 'agenda', 'gracias', 'mitin'], camp: ['encuesta', 'debate', 'mitin', 'agenda', 'gracias', 'crisis'], adv: ['encuesta', 'crisis', 'agenda', 'gracias', 'debate', 'declaracion', 'mitin'], party: ['agenda', 'gracias', 'encuesta', 'dimision', 'mitin', 'crisis'], spoke: ['declaracion', 'gracias', 'encuesta', 'crisis', 'agenda'], rival: ['pacto', 'ministerio', 'agenda', 'gracias', 'encuesta', 'debate'], press: ['declaracion', 'agenda', 'crisis', 'encuesta', 'gracias', 'debate'] };
const amountK = text => {
  const m = /(\d+(?:[.,]\d+)?)\s*(millones?|mill\b|m\b|mil\b|k\b|euros?|€)?/i.exec(text.replace(/\./g, '').replace(',', '.')); if (!m) return null;
  const v = parseFloat(m[1]), u = (m[2] || '').toLowerCase();
  return /mill|^m$/.test(u) ? v * 1000 : /mil|^k$/.test(u) ? v : /eur|€/.test(u) ? v / 1000 : v >= 1000 ? v / 1000 : v;
};
const fmtAmt = k => (k >= 1000 ? (k / 1000).toFixed(k % 1000 ? 1 : 0).replace('.', ',') + ' M€' : Math.round(k) + ' k€');
function memo(g, cid) { const P = ph(g); P.mem ||= {}; return (P.mem[cid] ||= { asked: {}, n: 0 }); }

/** Decide la respuesta de un contacto según su cargo, su autoridad, su relación con el jugador y lo ya hablado. Las consecuencias pasan por applyFx. */
function respond(g, r, c, text) {
  const t = stripAcc(text), M = memo(g, c.id); M.n++;
  const hit = INTENTS.find(([, re]) => re.test(t)), intent = hit ? hit[0] : null;
  const sec = allContacts(g).find(x => x.id === 'sec');
  const before = intent && M.asked[intent], again = before && g.t - before.t <= 6;
  if (intent) M.asked[intent] = { t: g.t, n: (before ? before.n : 0) + 1 };
  const pre = again ? `Ya me lo planteaste el ${fmtDate(before.t, true)} y mi respuesta no ha cambiado. ` : '';
  const kind = c.kind === 'camp' || c.kind === 'com' || c.kind === 'adv' || c.kind === 'party' || c.kind === 'spoke' || c.kind === 'rival' || c.kind === 'press' ? c.kind : 'adv';
  const out = (reply, extra = {}) => ({ reply: pre + reply, ...extra });
  if (intent === 'dinero') {
    const k = amountK(text), amt = k ? fmtAmt(k) : 'esa cantidad', bud = g.party.budget;
    if (c.kind === 'press') { applyFx(g, { cred: -0.6, press: 1.2 }); return out('Eso que me propones es un intento de influir en mi trabajo. No puedo aceptar dinero ni favores, y me veo obligado/a a dejar constancia de esta conversación.'); }
    if (c.kind === 'rival') return out(`No voy a financiarte nada. Si necesitas recursos, acude a tu propio partido y no a un rival político.`);
    if (c.kind === 'party') {
      const lim = Math.max(0, Math.round(bud * 0.1));
      if (k && k > lim) return out(`${amt} supera con mucho lo que puedo autorizar yo sola: mi límite sin pasar por la ejecutiva es de ${fmtAmt(lim)}, y hoy el partido tiene ${fmtAmt(bud)} en caja. Dime para qué lo necesitas y lo llevamos al comité.`, { link: { t: 'Ver presupuesto del partido', k: 'view:partido' } });
      return out(`Puedo autorizar hasta ${fmtAmt(lim)} sin ejecutiva, siempre con destino justificado (acto, campaña, afiliación). Asígnalo desde Campaña y queda registrado; yo no entrego dinero en mano.`, { link: { t: 'Abrir campaña y marca', k: 'view:campana' } });
    }
    return out(`${amt}... eso no está en mis manos y no tengo autoridad para realizar esa operación. El responsable de las cuentas es ${sec ? sec.name : 'la Secretaría de Organización'}; te la paso para que lo hables con ella.`, { link: { t: `Escribir a ${sec ? sec.name.split(' ')[0] : 'Organización'}`, k: 'chat:sec' } });
  }
  if (intent === 'ministerio') {
    if (c.kind === 'rival') return out(g.parties[c.pid] && g.parties[c.pid].rel > 15 ? 'Los ministerios no se reparten por mensaje. Si hay voluntad de coalición, sentémonos formalmente y lo ponemos sobre la mesa.' : 'Hablar de ministerios es prematuro. Primero tienen que ganarse nuestra confianza.', { link: { t: 'Ir a negociaciones', k: 'view:negociaciones' } });
    return out('Los ministerios los decide quien preside el Gobierno, no yo. Si llega el momento, te daré mi opinión en persona.');
  }
  if (intent === 'dimision') {
    if (c.kind === 'party') { applyFx(g, { coh: -0.3 }); return out('Forzar una dimisión sin pasar por la ejecutiva abriría una crisis interna. Si hay motivos, reúnete con los afectados y lo llevamos al comité.', { link: { t: 'Organización del partido', k: 'view:partido' } }); }
    return out('No me corresponde pronunciarme sobre dimisiones. Eso es cosa de la dirección del partido.');
  }
  if (intent === 'pacto') {
    if (c.kind === 'rival') {
      const rel = g.parties[c.pid].rel, pend = g.promises.find(p => p.status === 'pendiente' && p.text.includes(g.defs[c.pid].short));
      applyFx(g, { rel: { [c.pid]: rel > 0 ? 0.8 : -0.3 } });
      if (pend) return out(`Antes de hablar de nuevos apoyos, recuerda lo pendiente: «${pend.text.length > 70 ? pend.text.slice(0, 68) + '…' : pend.text}». Cumple eso y hablamos.`, { link: { t: 'Ver promesas', k: 'view:medios' } });
      return out(rel > 25 ? 'Estamos abiertos a un acuerdo, pero con condiciones por escrito. Que los equipos se reúnan y lo concretamos.' : rel > -20 ? 'Podemos hablar, aunque no te prometo nada. Necesitaremos ver el texto y sus contrapartidas.' : 'Con la relación que tenemos hoy, no hay base para un acuerdo. Cambien primero su forma de tratarnos.', { link: { t: 'Ir a negociaciones', k: 'view:negociaciones' } });
    }
    return out('Los acuerdos y apoyos los negocia cada grupo con su propia dirección; yo no puedo comprometer votos en su nombre. Habla directamente con ellos.', { link: { t: 'Ir a negociaciones', k: 'view:negociaciones' } });
  }
  if (intent === 'ataque') {
    if (c.kind === 'rival') { applyFx(g, { rel: { [c.pid]: -2.5 }, rep: -0.2 }); return out('Ese tono dice más de ti que de mí. Dejo constancia de la falta de respeto; así no vamos a ningún sitio.'); }
    if (c.kind === 'party' || c.kind === 'spoke') applyFx(g, { coh: -0.2 });
    return out('Entiendo que estés bajo presión, pero así no ayudamos a nadie. Hablamos cuando estés más tranquilo/a.');
  }
  if (intent === 'gracias') return out(r.pick(['Gracias a ti. Seguimos trabajando.', 'A ti por escuchar. Lo importante es que la gente lo note.', 'Faltaría más. Aquí estoy para lo que necesites.']));
  if (intent && !(AUTH[kind] || []).includes(intent)) return out(`Eso se me escapa de mi función como ${c.role.toLowerCase()}. Mejor consúltalo con quien lleva ${intent === 'mitin' ? 'la campaña' : intent === 'declaracion' ? 'la comunicación' : 'ese asunto'}.`);
  if (intent === 'encuesta') return out(`Ahora mismo estamos en el ${g.parties[g.pid].poll.toFixed(1).replace('.', ',')}% y ${g.parties[g.pid].poll >= Math.max(...Object.keys(g.parties).filter(x => x !== g.pid).map(x => g.parties[x].poll)) ? 'lideramos' : 'vamos por detrás del primero'}. Todo está en el apartado de encuestas.`, { link: { t: 'Ver encuestas', k: 'view:encuestas' } });
  if (intent === 'crisis') return out(g.crises[0] ? `Sobre «${g.crises[0].title}»: la gravedad es ${Math.round(g.crises[0].sev)}. Recomiendo actuar hoy antes de que lo haga otro.` : 'Ahora mismo no hay ninguna crisis abierta. Vigilamos las redes por si se mueve algo.');
  if (intent === 'debate') { const d = g.agenda.find(a => a.type === 'debate' && !a.done); return out(d ? `El debate está en agenda el ${fmtDate(d.t, true)}. Mejor ensayarlo con tiempo.` : 'No hay ningún debate convocado todavía.', d ? { link: { t: 'Ver agenda', k: 'view:agenda' } } : {}); }
  if (intent === 'agenda') { const a = g.agenda.find(x => !x.done); return out(a ? `Lo siguiente en tu agenda es «${a.title}» (${fmtDate(a.t, true)}, ${fmtTime(a.m)}).` : 'No tienes nada pendiente en la agenda.', { link: { t: 'Abrir agenda', k: 'view:agenda' } }); }
  if (intent === 'mitin') return out(g.campaign.active ? 'Estamos en campaña: un mitin esta semana movilizaría a los nuestros. Dime ciudad y recinto.' : 'Sin campaña abierta, un mitin sale caro. Aun así, si el tirón lo permite, merece la pena.', { link: { t: 'Ir al recinto electoral', k: 'loc:recinto' } });
  if (intent === 'declaracion') return out('Antes de salir con una declaración, repasemos tu hemeroteca para no contradecirte.', { link: { t: 'Revisar hemeroteca', k: 'view:medios' } });
  return { reply: pickReply(g, r, c) };
}

/** El jugador escribe libremente: el contacto contesta con coherencia a su función y a lo ya hablado. */
export function sendMsg(g, r, cid, text) {
  const c = contact(g, cid);
  pushMsg(g, cid, 'me', text, { silent: true });
  Object.values(ph(g).threads[cid] || []).forEach(m => { if (m.from !== 'me') m.read = true; });
  if (c.pid) applyFx(g, { rel: { [c.pid]: 0.6 } });
  if (cid === 'sec') applyFx(g, { coh: 0.15 });
  const res = respond(g, r, c, text);
  schedule(g, cid, res.reply, res.link ? { link: res.link } : {});
}

/** Aplica una respuesta rápida: manda tu texto, el contacto responde y se aplica el efecto real. */
export function quickReply(g, r, cid, msgId, i) {
  const th = ph(g).threads[cid] || [], m = th.find(x => x.id === msgId); if (!m || !m.quick || m.quickUsed) return null;
  const q = m.quick[i]; if (!q) return null; m.quickUsed = true;
  pushMsg(g, cid, 'me', q.t, { silent: true }); th.forEach(x => { if (x.from !== 'me') x.read = true; });
  const c = contact(g, cid); const fx = { ...(q.fx || {}) };
  if (fx.rel === 'who') fx.rel = c.pid ? { [c.pid]: q.relv ?? 2 } : {};
  if (Object.keys(fx).length) applyFx(g, fx);
  if (q.prom) g.promises.push({ id: uid(), text: q.prom, topic: 'territorial', t: g.t, due: g.t + 60, status: 'pendiente', source: 'chat' });
  if (q.reply) schedule(g, cid, q.reply, q.link ? { link: q.link } : {});
  return q;
}

// ---------- llamadas desde el chat ----------
export function callContact(g, r, cid) {
  const c = contact(g, cid), P = ph(g); let msg = '', fx = {};
  const top = Object.entries(g.issues).sort((a, b) => b[1].sal - a[1].sal)[0][0];
  if (c.kind === 'rival') { const rel = c.pid ? g.parties[c.pid].rel : 0; if (rel > -15) { fx = { rel: { [c.pid]: 1.8 } }; msg = 'Gracias por la llamada. Lo comentaré en mi grupo y te digo algo mañana.'; } else { fx = { rel: { [c.pid]: 0.3 } }; msg = 'Prefiero que lo tratemos por escrito. Mándame la propuesta.'; } }
  else if (c.kind === 'press') { fx = { press: -0.4, cred: 0.2 }; msg = 'Gracias por atenderme. Citaré lo que me has dicho con tu cargo.'; }
  else if (c.kind === 'party') { fx = { coh: 0.5 }; msg = 'Gracias por llamar: se nota en el partido cuando das la cara.'; }
  else { fx = { fat: 0.2 }; msg = `Resumen de lo hablado: prioridad ${TOPIC[top].label}, encuesta en el ${g.parties[g.pid].poll.toFixed(1).replace('.', ',')}% y ${g.agenda.filter(a => !a.done && a.t === g.t).length} compromiso(s) hoy.`; }
  applyFx(g, fx);
  const mins = r.int(3, 9);
  pushMsg(g, cid, 'sys', `Llamada saliente · ${mins} min`, { sys: true, read: true, silent: true });
  schedule(g, cid, msg);
  return { mins };
}

// ---------- generadores contextuales ----------
const L = (t, k) => ({ t, k });
const dayWord = (g, d) => (d === 0 ? 'hoy' : d === 1 ? 'mañana' : 'pasado mañana');
const topTopics = g => Object.entries(g.issues).sort((a, b) => b[1].sal - a[1].sal).slice(0, 3).map(([k]) => TOPIC[k].label);
const who = (g, kind) => { const c = allContacts(g).filter(x => x.kind === kind); return c[0] || allContacts(g)[0]; };

function generators(g, r) {
  const out = [], P = P_(g), S0 = g.parties[g.pid], poll = S0.poll;
  const com = who(g, 'com'), camp = who(g, 'camp'), spoke = who(g, 'spoke'), party = who(g, 'party');
  // 1. crisis abierta
  for (const c of g.crises) {
    const lvl = Math.floor(c.sev / 25), top = topTopics(g)[0];
    out.push({ cid: com.id, key: `cr:${c.id}:${lvl}`, text: [`Tenemos una crisis abierta: «${c.title}». La gravedad ya es ${Math.round(c.sev)}. Propongo salir antes de mediodía con una versión propia.`, `«${c.title}» está creciendo (${Math.round(c.sev)}/100). Si esperamos, lo marcarán los demás. ¿Preparo comunicado?`, `Seguimos con «${c.title}». Los medios ya piden una declaración tuya. Necesito tu decisión.`][lvl % 3],
      link: { t: 'Ir a la sala de crisis', k: 'loc:crisis' }, quick: [{ t: 'Prepara un comunicado', reply: 'Hecho. Tienes el borrador en tu bandeja; lo reviso con el gabinete antes de publicarlo.', fx: { press: -0.7, fat: 0.3 } }, { t: 'Convoca rueda de prensa', reply: 'Citamos a los medios a las 13:00. Te preparo preguntas incómodas y respuestas.', fx: { press: -0.4, fat: 0.8, cred: 0.3 }, link: { t: 'Ir a la sala de prensa', k: 'loc:prensa' } }, { t: 'Esperamos a ver cómo evoluciona', reply: 'Entendido, pero asumimos el riesgo de que otros marquen el relato.', fx: { press: 0.8 } }] });
  }
  // 2. debates y entrevistas próximos
  for (const a of g.agenda) {
    if (a.done) continue; const d = a.t - g.t; if (d < 0 || d > 2) continue;
    if (a.type === 'debate') { const rv = a.data && a.data.rival ? leaderName(g, a.data.rival) : 'tu rival'; out.push({ cid: camp.id, key: `deb:${a.id}:${d}`, text: `${d === 0 ? 'Hoy' : 'Quedan ' + d + ' día(s) para'} el debate con ${rv}${d === 0 ? ' a las ' + fmtTime(a.m) : ''}. Temas más calientes: ${topTopics(g).slice(0, 2).join(' y ')}. Conviene ensayar réplicas.`, link: { t: 'Ver agenda', k: 'view:agenda' }, quick: [{ t: 'Ensayemos mañana temprano', reply: 'Perfecto: 8:30 con preguntas duras. Preparo la ficha de datos.', fx: { fat: 0.3 } }, { t: 'Confío en mi preparación', reply: 'Vale, pero mira al menos la ficha de datos. La preparo ahora.', fx: {} }] }); }
    if (a.type === 'entrevista') out.push({ cid: com.id, key: `ent:${a.id}:${d}`, text: `Tienes una entrevista ${dayWord(g, d)}${d === 0 ? ' a las ' + fmtTime(a.m) : ''}. Prepárate para que te pregunten por ${topTopics(g)[0]} y por tus declaraciones anteriores.`, link: { t: 'Ver agenda', k: 'view:agenda' }, quick: [{ t: 'Preparadme las preguntas difíciles', reply: 'Te las mando esta tarde, ordenadas por riesgo.', fx: { fat: 0.2 } }] });
    if (a.type === 'votacion') { const rv = rivalsOf(g)[0]; if (rv) out.push({ cid: 'p:' + rv, key: `vot:${a.id}`, text: g.parties[rv].rel > 10 ? `Con la votación ${dayWord(g, d)}, me gustaría saber si podemos contar con vosotros. Estamos abiertos a ajustar el texto.` : `La votación ${dayWord(g, d)} es importante para nosotros. Esperamos que su grupo no se sume a un bloqueo.`, link: { t: 'Ver votación', k: 'view:congreso' }, quick: [{ t: 'Hablemos del texto', reply: 'De acuerdo. Mi equipo os llama esta tarde.', fx: { rel: 'who', relv: 2 } }, { t: 'Decidiremos en el pleno', reply: 'Entendido. Esperamos que sea una decisión responsable.', fx: { rel: 'who', relv: -0.5 } }] }); }
  }
  // 3. encuestas
  const base = P.chatPoll ?? poll; if (Math.abs(poll - base) >= 0.8) {
    const up = poll > base; out.push({ cid: (r.chance(0.5) ? com : camp).id, key: `poll:${g.t}`, text: up ? `Buenas noticias: la encuesta nos sitúa en el ${poll.toFixed(1).replace('.', ',')}% (+${(poll - base).toFixed(1).replace('.', ',')}). Conviene capitalizarlo con un acto esta semana.` : `La encuesta baja al ${poll.toFixed(1).replace('.', ',')}% (${(poll - base).toFixed(1).replace('.', ',')}). Hay que revisar mensaje y territorio antes de que se instale el relato.`, link: { t: 'Ver encuestas', k: 'view:encuestas' }, quick: up ? [{ t: 'Organicemos un acto', reply: 'Lo cuadro con territorial. Te propongo tres ciudades.', fx: { fat: 0.3 } }, { t: 'No echemos las campanas al vuelo', reply: 'De acuerdo: prudencia y seguimos con el calendario.', fx: {} }] : [{ t: 'Reunión de campaña hoy', reply: 'La convoco a las 18:00 con datos por territorio.', fx: { fat: 0.6, coh: 0.2 } }, { t: 'Cambiemos el mensaje', reply: 'Pensaba lo mismo. Te preparo dos alternativas esta noche.', fx: { fat: 0.3 } }] });
    P.chatPoll = poll;
  } else if (P.chatPoll === undefined) P.chatPoll = poll;
  // 4. tendencias en redes
  const tr = g.trends[0]; if (tr && tr.vol > 45) out.push({ cid: (g.team.find(t => t.hired && /redes/i.test(t.role)) ? 'adv:' + g.team.find(t => t.hired && /redes/i.test(t.role)).id : com.id), key: `tr:${tr.tag}:${Math.floor(g.t / 6)}`, text: `${tr.tag} es tendencia (${Math.round(tr.vol)}). Sugiero un mensaje breve y firme antes de que lo capitalicen los rivales.`, link: { t: 'Abrir redes sociales', k: 'view:redes' }, quick: [{ t: 'Prepárame un borrador', reply: 'Te dejo un borrador en la bandeja de redes. Tres líneas, sin adjetivos.', fx: { fat: 0.2 } }, { t: 'Mejor no entrar', reply: 'Entendido. Vigilo la evolución por si hay que reaccionar.', fx: { press: 0.3 } }] });
  // 5. promesas que vencen
  for (const p of g.promises) { if (p.status !== 'pendiente') continue; const d = p.due - g.t; if (d < 0 || d > 8) continue; const m = /Apoyo prometido a (.+?) por teléfono/.exec(p.text); const rc = m ? allContacts(g).find(c => c.name === m[1]) : null; out.push({ cid: rc ? rc.id : party.id, key: `pr:${p.id}:${d > 3 ? 1 : 0}`, text: rc ? `Te recuerdo lo que hablamos: «${p.text.replace(' por teléfono', '')}». Vence en ${d} día(s). Esperamos que se cumpla.` : `Recordatorio interno: «${p.text}» vence en ${d} día(s). Si no lo cumplimos, la hemeroteca nos lo recordará.`, link: { t: 'Revisar promesas', k: 'view:medios' } }); }
  // 6. prensa
  const s = g.stories[g.stories.length - 1]; if (s && s.w >= 1.6 && g.t - s.t <= 1) { const oid = Object.keys(JOURNOS)[hash(String(s.id)) % 8]; out.push({ cid: 'press:' + oid, key: `pr:${s.id}`, text: `Buenas tardes. Estamos preparando una pieza sobre «${s.title}». ¿Quieres añadir algo antes del cierre de hoy?`, quick: [{ t: 'Sí, te llamo en diez minutos', reply: 'Perfecto, aquí estaré. Gracias por atender.', fx: { press: -0.6, cred: 0.3 } }, { t: 'Te envío un comunicado', reply: 'De acuerdo. Lo publicaré junto a la pieza.', fx: { press: -0.3 } }, { t: 'Sin comentarios', reply: 'Entendido. Constará que no has querido hacer declaraciones.', fx: { press: 0.7, cred: -0.3 } }] }); }
  // 7. rival cada pocos días
  const rv = rivalsOf(g)[(g.t >> 2) % Math.max(1, rivalsOf(g).length)]; if (rv && (g.t + hash(rv)) % 6 === 0) { const rel = g.parties[rv].rel, topic = topTopics(g)[0]; out.push({ cid: 'p:' + rv, key: `riv:${rv}:${Math.floor(g.t / 6)}`, text: rel > 15 ? `He seguido tu intervención sobre ${topic}. Si hay voluntad, podemos trabajar un texto conjunto antes del pleno.` : rel > -15 ? `Sobre ${topic}: nuestra posición es conocida. Esperamos que tu grupo la tenga en cuenta antes de votar.` : `Tus declaraciones sobre ${topic} nos parecen insuficientes. Esperamos una rectificación antes de la próxima sesión.`, quick: rel > -15 ? [{ t: 'Reunámonos esta semana', reply: 'Buena idea. Que nuestros equipos fijen fecha.', fx: { rel: 'who', relv: 2.5 } }, { t: 'Lo valoraremos', reply: 'Gracias. Esperamos tu respuesta.', fx: {} }] : [{ t: 'Mantengo mi posición', reply: 'Tomamos nota. Lo recordaremos cuando toque negociar.', fx: { rel: 'who', relv: -1.2 } }, { t: 'Estoy abierto a hablarlo', reply: 'Aprecio el tono. Mi equipo te llamará.', fx: { rel: 'who', relv: 1.5 } }] }); }
  // 8. partido
  if (g.party.coh < 60) out.push({ cid: party.id, key: `coh:${Math.floor(g.t / 5)}`, text: `Hay malestar en la ejecutiva por el rumbo reciente. Convendría que llamaras personalmente a algunos compañeros esta semana.`, quick: [{ t: 'Los llamo hoy', reply: 'Te paso una lista con los más críticos y sus argumentos.', fx: { coh: 0.8, fat: 0.4 } }, { t: 'Convoca una ejecutiva', reply: 'La convoco para mañana. Prepararé un orden del día corto.', fx: { coh: 0.6 } }] });
  // 8b. investidura: los demás partidos toman la iniciativa
  const inv = g.congress && g.congress.phase === 'investidura' ? g.congress.inv : null;
  if (inv && g.player.leaderOf && (inv.order || []).find(x => !(inv.tried || []).includes(x)) === g.pid) for (const id of Object.keys(g.parties).filter(x => x !== g.pid && g.parties[x].seats >= 5).slice(0, 3)) {
    const rel = g.parties[id].rel, top = topTopics(g)[0], nm = g.defs[id].short;
    out.push({ cid: 'p:' + id, key: `inv:${id}:${Math.floor(g.t / 4)}`, text: rel > 10 ? `${nm} puede facilitar tu investidura. A cambio pedimos un compromiso concreto en ${top} y un calendario de reuniones.` : `${nm} no regala su apoyo. Si quieres nuestros votos, tendrás que poner por escrito un compromiso en ${top}.`, link: { t: 'Ir a negociaciones', k: 'view:negociaciones' },
      quick: [{ t: 'Acepto el compromiso en ' + top, reply: 'Anotado. Mi grupo lo estudia hoy y te confirmo el sentido del voto.', fx: { rel: 'who', relv: 7, coh: -0.3 }, prom: `Compromiso con ${nm} sobre ${top} a cambio de apoyo en la investidura` }, { t: 'Negociemos los detalles', reply: 'De acuerdo. Que nuestros equipos se sienten esta semana.', fx: { rel: 'who', relv: 2 } }, { t: 'No me comprometo', reply: 'Entonces votaremos en consecuencia. Tomamos nota.', fx: { rel: 'who', relv: -3 } }] });
  }
  // 9. resumen matinal
  const today = g.agenda.filter(a => !a.done && a.t === g.t).slice(0, 3); if (g.m < 600 && today.length) out.push({ cid: party.id, key: `ag:${g.t}`, text: `Buenos días. Agenda de este ${WD[weekday(g.t)]}, ${fmtDate(g.t, true)}: ${today.map(a => `${fmtTime(a.m)} ${a.title}`).join(' · ')}.`, link: { t: 'Abrir agenda', k: 'view:agenda' }, at: 8 * 60 + (hash('ag' + g.t) % 25) });
  return out;
}

/** Cada franja de tres horas revisa el estado de la partida y genera, como mucho, tres mensajes nuevos. */
export function chatTick(g, r) {
  const P = P_(g), block = g.t * 8 + Math.floor(g.m / 180);
  if (g.m < 7 * 60 + 30 || g.m >= 23 * 60 + 30 || P.block === block) return; P.block = block;
  let n = 0;
  for (const m of generators(g, r)) {
    if (n >= 3) break; if (P.sent[m.key]) continue;
    const at = m.at !== undefined ? Math.min(g.m, m.at) : Math.max(0, g.m - r.int(1, 25));
    const made = pushMsg(g, m.cid, m.cid, m.text, { key: m.key, link: m.link, quick: m.quick, m: at, t: g.t });
    if (made) n++;
  }
  for (const k of Object.keys(P.sent)) if (g.t - P.sent[k] > 45) delete P.sent[k];
}

/** Saludo de relleno diario de asesores con su estilo (solo si no se ha generado nada contextual). */
export function adviceMsg(g, r) {
  const advs = g.team.filter(t => t.hired); if (!advs.length || !r.chance(0.22)) return;
  const a = r.pick(advs), topic = topTopics(g)[r.int(0, 2)], line = ADVISOR_LINES[a.style][r.int(0, 1)].replace('{topic}', topic);
  pushMsg(g, 'adv:' + a.id, 'adv:' + a.id, line, { key: `adv:${a.id}:${g.t}`, m: 9 * 60 + r.int(0, 180) });
}
