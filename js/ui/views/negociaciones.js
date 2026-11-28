// Negociaciones por rondas con memoria de promesas, contraofertas y rupturas.
import { S, act, toast, rerender, tab } from '../../state.js';
import { H, spend } from '../core.js';
import { esc, f1, fmtDate } from '../../util.js';
import { OFFERS, ASKS, DEMAND_TXT, wantOf, newNegotiation, evaluateOffer, closeDeal } from '../../engine/congress.js';
import { leaderName, ideoDist, applyFx } from '../../engine/model.js';
import { hemiOrder } from '../../data/parties.js';
import { panel, bar, btn, tabs, chip, avatar, pchip, dot } from '../components.js';

export function negociacionesView(g) {
  const ids = Object.keys(g.parties).filter(k => k !== g.pid && g.parties[k].seats > 0).sort((a, b) => g.parties[b].seats - g.parties[a].seats);
  const sel = S.ui.sel.neg || ids[0];
  const neg = S.ui.neg && S.ui.neg.pid === sel ? S.ui.neg : null;
  const d = g.defs[sel], P = g.parties[sel];
  const list = ids.map(id => `<button class="pl ${id === sel ? 'on' : ''}" data-a="ng-sel" data-id="${id}" style="--c:${g.defs[id].color}">${avatar(leaderName(g, id), g.defs[id].color, 34)}<div><b>${esc(g.defs[id].short)}</b><small>${g.parties[id].seats} esc. · ${esc(leaderName(g, id))}</small></div><div class="rel"><i style="width:${50 + g.parties[id].rel / 2}%;background:${g.parties[id].rel >= 0 ? 'var(--ok)' : 'var(--bad)'}"></i></div></button>`).join('');
  const pacts = g.pacts.filter(p => p.until >= g.t && !p.ai).map(p => `<div class="pact ${p.broken ? 'broken' : ''}"><div>${pchip(g, p.partyId)} <b>${esc(p.label)}</b> <small>hasta ${fmtDate(p.until, true)}</small></div>${(p.items || []).map(i => `<small class="it ${i.done ? 'done' : ''}">${i.done ? '✔' : '○'} ${esc(i.text)} (nivel ${i.lvl}) · ${fmtDate(i.due, true)}</small>`).join('')}${p.broken ? '<em>Pacto roto</em>' : ''}</div>`).join('');
  const locked = (g.flags['lock' + sel] || 0) > g.t;
  let right;
  if (!neg) {
    right = panel(`Hablar con ${esc(leaderName(g, sel))} (${esc(d.short)})`, `<p>Sus prioridades: <b>${esc(DEMAND_TXT[sel] || 'sus asuntos de siempre')}</b>.</p><p class="muted">Relación: ${Math.round(P.rel)} · distancia ideológica ${(ideoDist(g.defs[g.pid].ideo, d.ideo) * 100).toFixed(0)}%. ${g.pacts.some(p => p.partyId === sel && p.broken) ? '⚠ Recuerdan que les incumpliste.' : ''}</p>${locked ? '<p class="warnb">Se han levantado de la mesa. Esperan unos días.</p>' : `<h4>¿Qué quieres conseguir?</h4><div class="opts">${ASKS.map(a => `<button class="opt" data-a="ng-start" data-ask="${a.id}">${a.label}</button>`).join('')}</div>`}`);
  } else {
    const w = wantOf(sel);
    right = panel(`Negociación con ${esc(d.short)} · ronda ${neg.round + 1}`, `<p>Objetivo: <b>${ASKS.find(a => a.id === neg.ask).label}</b>. Construye tu oferta (0–3 por concepto).</p>
      <div class="offers">${OFFERS.map(o => `<div class="offer"><span>${o.icon} <b>${o.label}</b><small>${o.desc}</small></span><div class="stepper"><button data-a="ng-lvl" data-k="${o.id}" data-d="-1">−</button><b>${neg.offer[o.id] || 0}</b><button data-a="ng-lvl" data-k="${o.id}" data-d="1">+</button></div></div>`).join('')}</div>
      <div class="row end">${btn('Hacer la oferta', 'ng-offer', {}, { cls: 'primary' })}${btn('Levantarme de la mesa', 'ng-abort')}</div>
      <div class="chat">${neg.log.map(l => `<div class="msg me"><small>Ronda ${l.round}</small> Ofreces: ${Object.entries(l.offer).map(([k, v]) => `${OFFERS.find(o => o.id === k).label} ×${v}`).join(', ') || 'nada concreto'}</div><div class="msg ${l.res.kind}">${esc(l.res.text)}</div>`).join('')}</div>
      ${neg.result === 'acuerdo' ? `<p class="okb">Acuerdo cerrado.</p>` : ''}${neg.closed ? btn('Aceptar y volver', 'ng-done', {}, { cls: 'primary' }) : ''}`);
  }
  return `<div class="neg-wrap"><div class="neg-list">${list}</div><div class="neg-main">${right}${panel('Pactos y compromisos vigentes', pacts || '<p class="muted">Sin pactos. Cuidado: lo que prometas, ellos lo recordarán.</p>')}</div></div>`;
}

Object.assign(H, {
  'ng-sel': d => { S.ui.sel.neg = d.id; S.ui.neg = null; rerender(); },
  'ng-start': d => act((g, r) => { S.ui.neg = newNegotiation(g, S.ui.sel.neg || Object.keys(g.parties).find(k => k !== g.pid), d.ask); spend(g, r, 30); }),
  'ng-lvl': d => { const n = S.ui.neg; n.offer[d.k] = Math.max(0, Math.min(3, (n.offer[d.k] || 0) + +d.d)); if (!n.offer[d.k]) delete n.offer[d.k]; rerender(); },
  'ng-offer': () => act((g, r) => {
    const n = S.ui.neg;
    const res = evaluateOffer(g, r, n);
    spend(g, r, 45);
    if (res.kind === 'acepta') { closeDeal(g, r, n); toast('¡Acuerdo con ' + g.defs[n.pid].short + '!', 'good'); }
    else if (res.kind === 'rompe') { g.flags['lock' + n.pid] = g.t + 20; g.flags.hook = 'filtracion'; g.flags.clash = { pid: n.pid, t: g.t }; applyFx(g, { rel: { [n.pid]: -8 }, rep: -0.5 }); n.closed = true; n.result = 'rota'; toast('Negociación rota.', 'bad'); }
    else if (res.kind === 'rechazo') { n.closed = true; n.result = 'rechazo'; applyFx(g, { rel: { [n.pid]: -2 } }); toast('Oferta rechazada.', 'warn'); }
    else toast('Contraoferta recibida.', 'info');
  }),
  'ng-abort': () => act(g => { applyFx(g, { rel: { [S.ui.neg.pid]: -3 } }); S.ui.neg = null; }),
  'ng-done': () => { S.ui.neg = null; rerender(); },
});
