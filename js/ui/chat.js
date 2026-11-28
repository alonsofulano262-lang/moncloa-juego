// Interfaz de mensajería del móvil: lista de chats y conversación (cabecera con estado, burbujas con hora, separadores de fecha,
// «escribiendo…», respuestas rápidas, enlaces internos y llamada). Todo lee el estado real de la partida.
import { S, act, toast, rerender } from '../state.js';
import { H, go } from './core.js';
import { esc, fmtDate, fmtTime, trunc, weekday, WD } from '../util.js';
import { contacts, contact, ph, statusOf } from '../engine/phone.js';
import { callContact, quickReply } from '../engine/chat.js';
import { advance } from '../engine/time.js';
import { ico, portrait } from './art.js';

const vis = m => !(m.show && m.show > Date.now());
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
const dayLabel = (g, t) => (t === g.t ? 'Hoy' : t === g.t - 1 ? 'Ayer' : `${cap(WD[weekday(t)])}, ${fmtDate(t, true)}`);
const stamp = m => m.t * 1440 + m.m;
const av = (c, size) => `<span class="cav" style="width:${size}px;height:${size}px">${portrait(c.name, c.color, { size, ring: false })}</span>`;
const relWord = r => (r > 40 ? 'Muy cordial' : r > 15 ? 'Cordial' : r > -15 ? 'Correcta' : r > -40 ? 'Tensa' : 'Hostil');
function ctxLine(g, c) {
  if (c.kind === 'rival') return `Relación política: ${relWord(g.parties[c.pid].rel)}`;
  if (c.kind === 'press') return 'Prensa · atención a lo que digas por escrito';
  if (c.kind === 'camp') return 'Equipo de campaña';
  if (c.kind === 'spoke') return 'Portavocía del partido';
  if (c.kind === 'party') return 'Dirección del partido';
  return c.style ? `Estilo de asesoramiento: ${c.style}` : 'Equipo de confianza';
}
function typingGuard(g, id) {
  const T = ph(g).typing; if (!T || T.cid !== id || T.until <= Date.now()) return false;
  if (!S.ui._tt) S.ui._tt = setTimeout(() => { S.ui._tt = null; rerender(); }, T.until - Date.now() + 40);
  return true;
}

export function chatList(g) {
  const P = ph(g), ids = Object.keys(P.threads).filter(id => (P.threads[id] || []).some(vis));
  const rows = ids.map(id => { const th = P.threads[id].filter(vis), l = th[th.length - 1]; return { id, th, l }; }).sort((a, b) => stamp(b.l) - stamp(a.l));
  const strip = contacts(g).filter(c => !ids.includes(c.id)).slice(0, 7);
  const when = m => (m.t === g.t ? fmtTime(m.m) : m.t === g.t - 1 ? 'Ayer' : fmtDate(m.t, true).slice(0, 6));
  return `<div class="clist"><div class="chbar"><button class="cb" data-a="ph-home" aria-label="Inicio">‹</button><h3>Mensajes</h3><span></span></div>
   ${strip.length ? `<div class="cstrip">${strip.map(c => `<button data-a="ph-chat" data-id="${esc(c.id)}" title="${esc(c.name)}">${av(c, 46)}<small>${esc(c.name.split(' ')[0])}</small></button>`).join('')}</div>` : ''}
   <div class="crows">${rows.map(({ id, th, l }) => { const c = contact(g, id), un = th.filter(m => !m.read && m.from !== 'me').length, st = statusOf(g, c), typ = typingGuard(g, id); return `<button class="crow ${un ? 'un' : ''}" data-a="ph-thread" data-id="${esc(id)}"><span class="cavw">${av(c, 50)}<i class="dot ${st.k === 'typing' ? 'on' : st.k}"></i></span><div class="cm"><div class="cl"><b>${esc(c.name)}</b><time>${when(l)}</time></div><div class="cl2"><span class="cprev">${typ ? '<em class="tp">escribiendo…</em>' : (l.from === 'me' ? '<i class="tk">✓✓</i> ' : '') + esc(trunc(l.text, 48))}</span>${un ? `<i class="ub">${un}</i>` : ''}</div><small class="crole">${esc(c.role)}</small></div></button>`; }).join('') || '<p class="muted c pad">Todavía no tienes conversaciones. Pulsa un contacto de arriba para escribirle.</p>'}</div></div>`;
}

export function chatThread(g) {
  const P = S.ui.phone, id = P.thread, c = contact(g, id), th = (ph(g).threads[id] || []).filter(vis);
  th.forEach(m => { if (m.from !== 'me') m.read = true; });
  const st = statusOf(g, c), typ = typingGuard(g, id);
  let html = '', lastDay = null, prev = null;
  for (const m of th) {
    if (m.t !== lastDay) { html += `<div class="cday"><span>${esc(dayLabel(g, m.t))}</span></div>`; lastDay = m.t; prev = null; }
    if (m.sys) { html += `<div class="csys">${ico('phone', 13)} ${esc(m.text)} · ${fmtTime(m.m)}</div>`; prev = null; continue; }
    const me = m.from === 'me', cont = prev && prev.from === m.from && stamp(m) - stamp(prev) <= 6;
    html += `<div class="mb ${me ? 'out' : 'in'} ${cont ? 'cont' : ''}"><div class="bt"><p>${esc(m.text)}</p><span class="mt">${fmtTime(m.m)}${me ? ' <i class="tk">✓✓</i>' : ''}</span></div>${m.link ? `<button class="lnk" data-a="ph-link" data-k="${esc(m.link.k)}"><i>${ico(m.link.k.startsWith('loc') ? 'pin' : 'book', 18)}</i><span><b>${esc(m.link.t)}</b><small>${m.link.k.startsWith('loc') ? 'Ir a este lugar' : 'Abrir en el juego'}</small></span></button>` : ''}</div>`;
    prev = m;
  }
  if (typ) html += `<div class="mb in"><div class="bt typing"><i></i><i></i><i></i></div></div>`;
  const last = th[th.length - 1], q = last && last.quick && !last.quickUsed && !typ ? last : null;
  return `<div class="chat"><div class="chead"><button class="cb" data-a="ph-back" aria-label="Volver">‹</button><span class="cavw">${av(c, 40)}<i class="dot ${st.k === 'typing' ? 'on' : st.k}"></i></span><div class="ci"><b>${esc(c.name)}</b><small>${esc(c.role)}</small><small class="st ${st.k}">${esc(st.t)}</small></div><button class="ccall" data-a="ph-call" data-id="${esc(id)}" title="Llamar" aria-label="Llamar">${ico('phone', 18)}</button></div>
   <div class="cctx">${esc(ctxLine(g, c))}</div>
   <div class="cbody" data-k="${esc(id)}:${th.length}:${typ ? 1 : 0}">${html || '<p class="muted c pad">Inicia la conversación.</p>'}</div>
   ${q ? `<div class="cquick">${q.quick.map((o, i) => `<button data-a="ph-quick" data-mid="${q.id}" data-i="${i}">${esc(o.t)}</button>`).join('')}</div>` : ''}
   <div class="cinput"><input data-b="ph.msg" value="${esc(S.ui.f['ph.msg'] || '')}" placeholder="Mensaje" autocomplete="off"><button class="csend" data-a="ph-send" aria-label="Enviar">${ico('send', 18)}</button></div></div>`;
}

Object.assign(H, {
  'ph-quick': d => act((g, r) => { quickReply(g, r, S.ui.phone.thread, d.mid, +d.i); }),
  'ph-link': d => { const [k, v] = d.k.split(':'); if (k === 'chat') { S.ui.phone = { app: 'msg', thread: v }; rerender(); return; } S.ui.phoneOpen = false; S.ui.phoneDown = false; if (k === 'view') go(v); else if (k === 'loc') H['sc-go']({ id: v }); else rerender(); },
  'ph-call': d => act((g, r) => { const c = contact(g, d.id), res = callContact(g, r, d.id); advance(g, r, res.mins, { stop: false }); toast(`Llamada con ${c.name} (${res.mins} min).`, 'info'); }),
});
document.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && e.target.dataset && e.target.dataset.b === 'ph.msg') { e.preventDefault(); H['ph-send'](); } });
