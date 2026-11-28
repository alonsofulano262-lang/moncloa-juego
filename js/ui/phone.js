// Teléfono interactivo, «¿Qué quieres hacer?» y resumen diario (ventanas accesibles desde cualquier pantalla).
import { S, act, toast, rerender } from '../state.js';
import { H, go } from './core.js';
import { esc, fmtDate, fmtTime, trunc } from '../util.js';
import { contacts, contact, ph, sendMsg, unreadCount, callDef, answerOption, dailySummary } from '../engine/phone.js';
import { interpret } from '../engine/intent.js';
import { frontPages } from '../engine/media.js';
import { btn, avatar, chip, delta } from './components.js';
import { ico, portrait } from './art.js';
import { startPress } from './scenes/press.js';
import { startRally } from './scenes/rally.js';
import { fxChips } from './shell.js';
import { chatList, chatThread } from './chat.js';

export const phoneButton = g => { const n = unreadCount(g) + g.pending.filter(p => p.kind === 'llamada').length; return `<button class="fab ${n ? 'ring' : ''}" data-a="ph-open" title="Teléfono">${ico('phone', 22)}${n ? `<b>${n}</b>` : ''}</button><button class="fab ask" data-a="it-open" title="¿Qué quieres hacer?">${ico('spark', 20)}<span>¿Qué quieres hacer?</span></button>`; };

// ---------- Teléfono ----------
export function phoneView(g) {
  const P = S.ui.phone, app = P.app;
  const homeIcons = [['msg', ico('chat', 28), 'Mensajes'], ['call', ico('phone', 28), 'Llamadas'], ['news', ico('news', 28), 'Noticias'], ['agenda', ico('cal', 28), 'Agenda'], ['cont', ico('users', 28), 'Contactos'], ['soc', ico('send', 28), 'Redes'], ['notif', ico('alert', 28), 'Avisos'], ['poll', ico('bars', 28), 'Encuestas']];
  const badge = { notif: g.notifs.filter(n => n.id !== S.ui.notifSeen).length, msg: Object.values(ph(g).threads).flat().filter(m => !m.read).length, call: ph(g).calls.filter(c => c.status === 'perdida' && !c.seen).length };
  let body = '';
  if (!app) body = `<div class="appgrid">${homeIcons.filter(x => ['msg', 'call', 'soc', 'agenda'].includes(x[0])).map(([k, i, n]) => `<button data-a="ph-app" data-k="${k}" class="ap ap-${k}"><span>${i}${badge[k] ? `<b>${badge[k]}</b>` : ''}</span><em>${n}</em></button>`).join('')}</div><p class="muted c">Aquí te llegarán llamadas y mensajes mientras haces otras cosas.</p>`;
  else if (app === 'msg') {
    body = P.thread ? chatThread(g) : chatList(g);
  } else if (app === 'call') {
    body = `<h4>Llamadas</h4>${ph(g).calls.map(c => { const ct = contact(g, c.who); return `<div class="th2 ${c.status}">${avatar(ct.name, ct.color, 30)}<div><b>${esc(ct.name)}</b><small>${fmtDate(c.t, true)} ${fmtTime(c.m)} · ${c.status}</small>${c.result ? `<small>${esc(c.result)}</small>` : ''}</div>${c.status === 'perdida' || c.status === 'rechazada' ? btn('Devolver', 'ph-callback', { id: c.id }, { cls: 'mini primary' }) : ''}</div>`; }).join('') || '<p class="muted">Sin llamadas.</p>'}`;
  } else if (app === 'news') {
    body = `<h4>Noticias (ficticias)</h4>${g.stories.slice(-6).reverse().map(s => `<div class="nw"><small>${fmtDate(s.t, true)}</small><b>${esc(s.title)}</b></div>`).join('')}<h4>Tendencias</h4><div class="chips">${g.trends.map(t => chip(t.tag)).join('')}</div>`;
  } else if (app === 'agenda') {
    body = `<h4>Agenda</h4>${g.agenda.filter(a => !a.done && a.t >= g.t).slice(0, 7).map(a => `<div class="nw"><small>${fmtDate(a.t, true)} ${fmtTime(a.m)}</small><b>${esc(a.title)}</b></div>`).join('') || '<p class="muted">Sin citas.</p>'}`;
  } else if (app === 'cont') {
    body = `<h4>Contactos</h4>${contacts(g).map(c => `<div class="th2">${avatar(c.name, c.color, 30)}<div><b>${esc(c.name)}</b><small>${esc(c.role)}</small></div>${btn('💬', 'ph-chat', { id: c.id }, { cls: 'mini' })}${c.pid ? btn('🤝', 'ph-neg', { id: c.pid }, { cls: 'mini', title: 'Negociar' }) : ''}</div>`).join('')}`;
  } else if (app === 'notif') {
    body = `<h4>Notificaciones</h4>${g.notifs.slice(-8).reverse().map(n => `<div class="nw"><small>${fmtDate(n.t, true)}</small><b>${esc(n.text)}</b></div>`).join('') || '<p class="muted">Sin avisos.</p>'}`;
  } else if (app === 'poll') {
    body = `<h4>Encuestas</h4>${Object.keys(g.parties).sort((a, b) => g.parties[b].poll - g.parties[a].poll).slice(0, 6).map(id => `<div class="poll-row"><span>${esc(g.defs[id].short)}</span><div class="bar"><i style="width:${g.parties[id].poll * 2.2}%;background:${g.defs[id].color}"></i></div><b>${g.parties[id].poll.toFixed(1).replace('.', ',')}%</b></div>`).join('')}`;
  }
  const TT = { msg: 'Mensajes', call: 'Llamadas', news: 'Noticias', agenda: 'Agenda', cont: 'Contactos', poll: 'Encuestas', notif: 'Avisos' };
  const home = !app, wd = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'][new Date(g.t * 86400000).getUTCDay()];
  const chatMode = app === 'msg';
  const widget = chatMode ? '' : home ? `<div class="pwidget"><b>${fmtTime(g.m)}</b><span>${wd}, ${fmtDate(g.t)}</span></div>` : `<div class="appbar"><button data-a="ph-home" aria-label="Inicio">‹</button><b>${TT[app] || ''}</b><span></span></div>`;
  return `<div class="phone-wrap" data-a="ph-bg"><div class="phone ${S.ui.phoneDown ? 'down' : ''}"><i class="sb sb1"></i><i class="sb sb2"></i><i class="sb sb3"></i><div class="glass"><div class="island"></div><div class="sbar"><span>${fmtTime(g.m)}</span><span class="sic"><i class="sig"></i><i class="wf"></i><i class="bat"></i></span></div><div class="screen ${home ? 'home' : chatMode ? 'chatv' : 'inapp'}">${widget}${body}</div><button class="homebar" data-a="${home ? 'ph-close' : 'ph-home'}" aria-label="${home ? 'Dejar el móvil' : 'Inicio'}"></button></div><div class="pgloss"></div></div></div>`;
}

export function callModal(g, p) {
  const call = ph(g).calls.find(c => c.id === p.callId); if (!call) return '';
  const c = contact(g, call.who), def = callDef(call.kind), on = S.ui.callOn === call.id;
  const face = `<span class="cavbig">${portrait(c.name, c.color, { size: 108, ring: false })}</span>`;
  const body = on
    ? `<div class="callin on">${face}<b>${esc(c.name)}</b><small>${esc(c.role)} · en llamada</small><p class="callq">«${esc(call.text)}»</p><div class="callopts">${def.opts.map((o, i) => `<button data-a="ph-callopt" data-id="${call.id}" data-i="${i}">${esc(o.t)}</button>`).join('')}</div></div>`
    : `<div class="callin">${face}<b>${esc(c.name)}</b><small>${esc(c.role)}</small><span class="ringing">Llamada entrante…</span><div class="callbtns"><button class="cbtn no" data-a="ph-reject" data-id="${call.id}" title="Rechazar">${ico('x', 28)}</button><button class="cbtn ok" data-a="ph-answer" data-id="${call.id}" title="Atender">${ico('phone', 28)}</button></div></div>`;
  return `<div class="phone-wrap"><div class="phone callphone"><i class="sb sb1"></i><i class="sb sb2"></i><i class="sb sb3"></i><div class="glass"><div class="island"></div><div class="sbar"><span>${fmtTime(g.m)}</span><span class="sic"><i class="sig"></i><i class="wf"></i><i class="bat"></i></span></div><div class="screen callscr">${body}</div></div><div class="pgloss"></div></div></div>`;
}

// ---------- ¿Qué quieres hacer? ----------
const EXAMPLES = ['Quiero convocar un mitin en Sevilla', 'Quiero reunirme con el líder de la oposición', 'Quiero presentar una ley de vivienda', 'Quiero comparecer ante la prensa', 'Quiero solicitar una reunión con el rey', 'Quiero crear una comisión de investigación', 'Quiero destituir a un ministro', 'Quiero cambiar el nombre del partido a Nueva Alianza', 'Quiero convocar elecciones anticipadas', 'Quiero abandonar mi partido'];
export function intentModal(g) {
  const I = S.ui.intent || {}, pl = I.plan;
  let out = '';
  if (pl) {
    out = pl.ok ? `<div class="plan ok"><h3>${esc(pl.title)}</h3><p>${esc(pl.effects)}</p>${pl.confirm ? '<p class="warnb">Es una decisión de gran calado. Confírmala conscientemente.</p>' : ''}<div class="row end">${btn(pl.alt ? 'Publicar como mensaje' : pl.confirm ? 'Sí, confirmo' : 'Ejecutar', 'it-run', {}, { cls: 'primary' })}${btn('Cancelar', 'it-clear')}</div></div>` : `<div class="plan no"><h3>No es posible</h3><p>${esc(pl.reason)}</p>${pl.alts?.length ? `<p class="muted">Alternativas dentro de tus competencias:</p><div class="chips">${pl.alts.map(a => `<button class="chip btnchip" data-a="it-ex" data-t="${esc(a)}">${esc(a)}</button>`).join('')}</div>` : ''}</div>`;
  }
  return `<div class="mdl"><div class="card intent"><div class="evh"><span class="tag">¿QUÉ QUIERES HACER?</span><button class="mini" data-a="it-close">✕</button></div><p class="muted">Escribe libremente una acción. El juego comprueba tus competencias y requisitos y ejecuta las consecuencias reales.</p><div class="custom"><textarea data-b="it.text" rows="2" placeholder="Ej.: Quiero convocar un mitin en Valencia">${esc(S.ui.f['it.text'] || '')}</textarea>${btn('Interpretar', 'it-parse', {}, { cls: 'primary' })}</div>${out}<div class="chips ex">${EXAMPLES.map(e => `<button class="chip btnchip" data-a="it-ex" data-t="${esc(e)}">${esc(e)}</button>`).join('')}</div></div></div>`;
}

export function dailyModal(g) {
  const D = S.ui.daily;
  return `<div class="mdl"><div class="card daily"><div class="evh"><span class="tag">RESUMEN DEL DÍA</span><small>${esc(D.day)}</small></div><h2>Buenos días</h2>
    <div class="dg"><div><h4>Noticias</h4>${D.headlines.map(h => `<p>• ${esc(h)}</p>`).join('') || '<p class="muted">Jornada tranquila.</p>'}</div><div><h4>Hoy</h4>${D.agenda.map(a => `<p>• ${esc(a)}</p>`).join('') || '<p class="muted">Sin citas.</p>'}${D.unread ? `<p>📱 ${D.unread} pendiente(s) en el teléfono</p>` : ''}</div>
    <div><h4>Voto</h4><p>${delta(D.dp, 2)} desde el último resumen</p><p class="muted">${esc(D.econ)}</p></div><div><h4>Crisis y tendencias</h4>${D.crises.map(c => `<p>⚠ ${esc(c)}</p>`).join('')}<p class="muted">${D.trends.map(esc).join(' · ') || '—'}</p></div></div>
    <p class="adv-s">🧑‍💼 ${esc(D.advice)}</p><div class="row end">${btn('Empezar el día', 'dy-ok', {}, { cls: 'primary' })}</div></div></div>`;
}
export function openDaily(g) { if (g.t > (g.flags.sumT ?? -1)) S.ui.daily = dailySummary(g); }

Object.assign(H, {
  'ph-open': () => { S.ui.phone = S.ui.phone || { app: null, thread: null }; S.ui.phoneOpen = true; rerender(); },
  'ph-close': () => { if (S.ui.phoneDown) return; S.ui.phoneDown = true; rerender(); setTimeout(() => { S.ui.phoneOpen = false; S.ui.phoneDown = false; rerender(); }, S.settings.anim ? 320 : 0); },
  'ph-bg': (d, el, e) => { if (e && e.target === el) H['ph-close'](); }, 'ph-home': () => { S.ui.phone.app = null; S.ui.phone.thread = null; rerender(); },
  'ph-app': d => { if (d.k === 'soc') { S.ui.phoneOpen = false; go('redes'); return; } S.ui.phone.app = d.k; S.ui.phone.thread = null; rerender(); },
  'ph-thread': d => { S.ui.phone.thread = d.id; rerender(); }, 'ph-back': () => { S.ui.phone.thread = null; rerender(); },
  'ph-chat': d => { S.ui.phone.app = 'msg'; S.ui.phone.thread = d.id; rerender(); },
  'ph-neg': d => { S.ui.phoneOpen = false; S.ui.sel.neg = d.id; go('negociaciones'); },
  'ph-send': () => act((g, r) => { const t = (S.ui.f['ph.msg'] || '').trim(); if (!t) return; S.ui.f['ph.msg'] = ''; sendMsg(g, r, S.ui.phone.thread, t); }),
  'ph-answer': d => { S.ui.callOn = d.id; rerender(); },
  'ph-reject': d => act(g => { const c = ph(g).calls.find(x => x.id === d.id); c.status = 'perdida'; g.pending = g.pending.filter(p => p.callId !== d.id); toast('Rechazas la llamada. Podrás devolverla desde el teléfono.', 'info'); }),
  'ph-callopt': d => act((g, r) => {
    const c = ph(g).calls.find(x => x.id === d.id), late = c.status === 'perdida' || c.status === 'rechazada';
    const res = answerOption(g, r, c, +d.i, late); g.pending = g.pending.filter(p => p.callId !== d.id); S.ui.callOn = null;
    toast(res.text, 'good'); if (res.ui === 'compose') { S.ui.phoneOpen = false; go('redes'); }
  }),
  'ph-callback': d => act(g => { const c = ph(g).calls.find(x => x.id === d.id); c.status = 'perdida'; S.ui.callOn = c.id; g.pending.push({ id: Math.random().toString(36).slice(2), kind: 'llamada', callId: c.id, t: g.t }); S.ui.phoneOpen = false; }),
  'it-open': () => { S.ui.intentOpen = true; rerender(); setTimeout(() => document.querySelector('[data-b="it.text"]')?.focus(), 50); },
  'it-close': () => { S.ui.intentOpen = false; S.ui.intent = null; rerender(); },
  'it-clear': () => { S.ui.intent = null; rerender(); },
  'it-ex': d => { S.ui.f['it.text'] = d.t; S.ui.intent = { plan: interpret(S.g, d.t) }; rerender(); },
  'it-parse': () => { const t = (S.ui.f['it.text'] || '').trim(); S.ui.intent = { plan: interpret(S.g, t), text: t }; rerender(); },
  'it-run': () => act((g, r) => {
    const pl = S.ui.intent.plan; S.ui.intentOpen = false; S.ui.intent = null; S.ui.f['it.text'] = '';
    const out = pl.run(g, r);
    if (out && out.ui) { if (out.ui.startsWith('press')) startPress(g, r, out.ui.split(':')[1]); else if (out.ui.startsWith('rally')) startRally(g, r, { prov: out.ui.split(':')[1] }); else if (out.ui === 'compose') go('redes'); return; }
    S.ui.result = { title: pl.title, text: out || 'Hecho.', fx: {}, bad: false };
  }),
  'dy-ok': () => { S.ui.daily = null; rerender(); },
});

/** Teléfono flotante no bloqueante: se puede usar mientras hay otra escena en curso. */
export const phoneFloat = g => phoneView(g).replace('class="phone-wrap"', 'class="phone-wrap float"');
