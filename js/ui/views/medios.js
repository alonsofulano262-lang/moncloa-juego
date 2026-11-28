// Medios: portadas ficticias, entrevistas, hemeroteca y promesas pendientes.
import { S, act, toast, tab, rerender } from '../../state.js';
import { H, spend } from '../core.js';
import { esc, fmtDate, f1, trunc } from '../../util.js';
import { frontPages } from '../../engine/media.js';
import { OUTLETS } from '../../data/content.js';
import { TOPIC } from '../../data/topics.js';
import { addAgenda } from '../../engine/time.js';
import { applyFx } from '../../engine/model.js';
import { startPress } from '../scenes/press.js';
import { panel, bar, btn, tabs, chip, photoBg } from '../components.js';

export function mediosView(g) {
  const tb = tab('med', 'port');
  let body = '';
  if (tb === 'port') {
    body = `<p class="disc2">Portadas y titulares generados por el juego a partir de tu partida. <b>No son noticias reales.</b></p><div class="fronts">${frontPages(g).map(p => `<article class="front" style="--c:${p.outlet.color}"><div class="mast">${esc(p.outlet.name)}</div><div class="secs"><b>${p.day}</b><span>España</span><span>Internacional</span><span>Economía</span><span>Sociedad</span></div><h3>${esc(p.head)}</h3><div class="row3"><div>${p.side.map(s => `<p class="sub">${esc(s)}</p>`).join('')}</div><div class="ph">${photoBg(['congreso_exterior', 'moncloa_exterior', 'protesta_policia', 'redaccion_grande'][p.outlet.name.length % 4], { zoom: false })}</div></div><div class="op">${esc(p.opinion)}</div><footer><small>Línea editorial ${p.outlet.ideo < -0.3 ? 'progresista' : p.outlet.ideo > 0.3 ? 'conservadora' : 'centrada'} · simpatía hacia ti</small>${bar(50 + g.outlets[p.outlet.id].favor / 2, { color: p.outlet.color })}</footer></article>`).join('')}</div>`;
  } else if (tb === 'ent') {
    body = `<div class="cols2">${panel('Concertar entrevistas', OUTLETS.map(o => `<div class="orow"><i class="dot" style="background:${o.color}"></i><div><b>${esc(o.name)}</b><small>${o.kind} · simpatía ${g.outlets[o.id].favor > 10 ? 'alta' : g.outlets[o.id].favor < -20 ? 'baja' : 'media'}</small></div>${btn('Solicitar', 'md-req', { id: o.id })}</div>`).join(''))}
    ${panel('Comparecer ahora', `<div class="acts">${[['rueda', '🎙️', 'Rueda de prensa'], ['tv', '📺', 'Televisión'], ['radio', '📻', 'Radio'], ['calle', '🚶', 'Calle']].map(([k, i, n]) => `<button class="act" data-a="md-now" data-k="${k}"><span class="ai">${i}</span><b>${n}</b></button>`).join('')}</div>`)}</div>`;
  } else if (tb === 'hem') {
    const items = g.hemeroteca.slice().reverse().slice(0, 80);
    body = `<div class="cols2">${panel('Hemeroteca de tus declaraciones', items.map(h => `<div class="hm ${h.tone}"><small>${fmtDate(h.t, true)} · ${esc(h.channel)}${h.topics.length ? ' · ' + esc(h.topics.map(t => TOPIC[t].label).join(', ')) : ''}</small><p>${esc(h.text)}</p></div>`).join('') || '<p class="muted">Aún no has dicho nada digno de hemeroteca.</p>')}
    ${panel('Contradicciones detectadas', g.contr.filter(c => !c.resolved).map(c => `<div class="hm mal"><small>${fmtDate(c.t, true)} · ${TOPIC[c.topic].label}</small><p><b>Antes:</b> ${esc(trunc(c.old, 100))}<br><b>Ahora:</b> ${esc(trunc(c.now, 100))}</p>${btn('Publicar una rectificación', 'md-rect', { id: c.id })}</div>`).join('') || '<p class="muted">Sin contradicciones abiertas. Buen trabajo de coherencia.</p>')}</div>`;
  } else {
    body = panel('Promesas electorales y compromisos', g.promises.slice().reverse().map(p => `<div class="prom ${p.status}"><b>${esc(p.text)}</b><small>${esc(TOPIC[p.topic].label)} · ${fmtDate(p.t, true)} · vence ${fmtDate(p.due, true)} · ${p.status === 'pendiente' ? Math.max(0, p.due - g.t) + ' días' : p.status}</small></div>`).join('') || '<p class="muted">No has prometido nada todavía. Cuidado: las promesas vuelven.</p>');
  }
  return `${tabs('med', tb, [['port', '📰 Portadas'], ['ent', '🎙️ Entrevistas'], ['hem', '🗂️ Hemeroteca'], ['prom', '📝 Promesas']])}${body}`;
}

Object.assign(H, {
  'md-req': d => act((g, r) => {
    const o = OUTLETS.find(x => x.id === d.id);
    if ((g.flags['req' + d.id] || 0) > g.t - 10) { toast('Ya han recibido tu petición recientemente.', 'warn'); return; }
    g.flags['req' + d.id] = g.t;
    const ok = r.chance(0.5 + g.outlets[d.id].favor / 200 + g.player.pop / 400);
    if (!ok) { toast(o.name + ' declina por ahora la entrevista.', 'warn'); return; }
    const fmt = { TV: 'tv', Radio: 'radio', Prensa: 'rueda', Digital: 'calle' }[o.kind];
    addAgenda(g, { t: g.t + r.int(1, 3), m: r.int(10, 18) * 60, type: 'entrevista', title: `Entrevista en ${o.name}`, mins: 50, data: { fmt } });
    toast('Entrevista concertada en tu agenda.', 'good');
  }),
  'md-now': d => act((g, r) => startPress(g, r, d.k)),
  'md-rect': d => act((g, r) => { const c = g.contr.find(x => x.id === d.id); if (c) { c.resolved = true; applyFx(g, { cred: 1.5, rep: 0.5, press: -0.8, pop: -0.2 }); spend(g, r, 15); toast('Rectificación publicada: cae el ruido, a costa de reconocer el giro.', 'info'); } }),
});
