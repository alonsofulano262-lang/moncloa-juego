// NEGOCIACIONES como reunión: interlocutor a gran tamaño, lo que valora, sus líneas rojas, tu oferta y el intercambio
// por rondas. La negociación se guarda en la partida (g.negs): puedes levantarte y retomarla otro día. Lo que pase queda
// en la memoria del líder (reparto) y en los pactos con vencimiento.
import { S, act, toast, rerender } from '../../state.js';
import { H, spend } from '../core.js';
import { esc, fmtDate } from '../../util.js';
import { OFFERS, ASKS, DEMAND_TXT, RED, wantOf, newNegotiation, evaluateOffer, closeDeal } from '../../engine/congress.js';
import { leaderName, ideoDist, applyFx } from '../../engine/model.js';
import { castOf, remember, attitude } from '../../engine/cast.js';
import { portrait, cutUrl, ico } from '../art.js';
import { bodyUrl, faceUrl } from '../../data/characters.js';
import { ASSETS } from '../../data/assets.js';

const negOf = (g, pid) => (g.negs ||= {})[pid] || null;
const memo = (g, pid, text, d) => { const c = castOf(g).list['p:' + pid]; if (c) remember(g, c, text, d, 2); };

/** En el teléfono: con quién hablar y estado de cada negociación; la reunión se abre a pantalla completa. */
export function negociacionesView(g) {
  const ids = Object.keys(g.parties).filter(k => k !== g.pid && g.parties[k].seats > 0).sort((a, b) => g.parties[b].seats - g.parties[a].seats);
  return `<div class="ng-phone"><p class="muted">Elige con quién quieres reunirte. Cada partido tiene prioridades y líneas rojas; lo que acordéis, lo recordará.</p>${ids.map(id => { const n = negOf(g, id), nm = leaderName(g, id); return `<button class="ng-p" data-a="ng-room" data-id="${id}" style="--c:${g.defs[id].color}">${faceUrl(nm) ? `<img src="${faceUrl(nm)}" alt="">` : portrait(nm, g.defs[id].color, { size: 34, ring: false })}<span><b>${esc(g.defs[id].short)} · ${esc(nm)}</b><small>${g.parties[id].seats} escaños${n && !n.closed ? ' · negociación abierta' : n && n.result === 'acuerdo' ? ' · acuerdo cerrado' : ''}</small></span><em class="${g.parties[id].rel < -15 ? 'neg' : g.parties[id].rel > 15 ? 'pos' : ''}">${esc(attitude(g.parties[id].rel))}</em></button>`; }).join('')}</div>`;
}
export const negRoomModal = g => `<div class="mdl cs-mdl"><div class="ng-full"><button class="ng-close" data-a="ng-close">${ico('x', 16)} Salir de la reunión</button>${negRoom(g)}</div></div>`;

function negRoom(g) {
  const ids = Object.keys(g.parties).filter(k => k !== g.pid && g.parties[k].seats > 0).sort((a, b) => g.parties[b].seats - g.parties[a].seats);
  const sel = S.ui.sel.neg || ids[0], d = g.defs[sel], P = g.parties[sel], nm = leaderName(g, sel), neg = negOf(g, sel);
  const w = wantOf(sel), wants = Object.entries(w).sort((a, b) => b[1] - a[1]).slice(0, 3);
  const RL = RED[sel], locked = (g.flags['lock' + sel] || 0) > g.t, brokenB = g.pacts.some(p => p.partyId === sel && p.broken);
  const fig = bodyUrl(nm) || cutUrl(nm);
  const list = ids.map(id => { const n = negOf(g, id); return `<button class="ng-p ${id === sel ? 'on' : ''}" data-a="ng-sel" data-id="${id}" style="--c:${g.defs[id].color}">${faceUrl(leaderName(g, id)) ? `<img src="${faceUrl(leaderName(g, id))}" alt="">` : portrait(leaderName(g, id), g.defs[id].color, { size: 34, ring: false })}<span><b>${esc(g.defs[id].short)}</b><small>${g.parties[id].seats} escaños${n && !n.closed ? ' · en curso' : ''}</small></span><em class="${g.parties[id].rel < -15 ? 'neg' : g.parties[id].rel > 15 ? 'pos' : ''}">${esc(attitude(g.parties[id].rel))}</em></button>`; }).join('');
  const pacts = g.pacts.filter(p => p.until >= g.t && !p.ai && p.partyId === sel);
  const side = `<aside class="ng-side"><small class="ds-kick">Negociación</small>
    <div class="ng-s"><h4>${ico('users', 16)} Con ${esc(d.short)}</h4><p>${P.seats} escaños · relación: <b>${esc(attitude(P.rel))}</b> · distancia ideológica ${(ideoDist(g.defs[g.pid].ideo, d.ideo) * 100).toFixed(0)}%</p></div>
    <div class="ng-s"><h4>${ico('doc', 16)} Lo que más valoran</h4>${wants.map(([k, v]) => `<p class="ng-w"><span>${esc(OFFERS.find(o => o.id === k).label)}</span><i style="--p:${Math.round(v * 100)}%"></i></p>`).join('')}<p class="muted">${esc(DEMAND_TXT[sel] || '')}</p></div>
    <div class="ng-s red"><h4>${ico('lock', 16)} Líneas rojas</h4><p>${esc(RL ? RL.txt : 'No las han hecho públicas: tantea con cuidado.')}</p></div>
    ${pacts.length ? `<div class="ng-s"><h4>${ico('hand', 16)} Compromisos vigentes</h4>${pacts.map(p => `<p>${esc(p.label)} · hasta ${fmtDate(p.until, true)}${p.broken ? ' · <b class="neg">roto</b>' : ''}</p>${(p.items || []).map(i => `<p class="ng-it ${i.done ? 'ok' : ''}">${i.done ? '✓' : '○'} ${esc(i.text)} · ${fmtDate(i.due, true)}</p>`).join('')}`).join('')}</div>` : ''}
    ${brokenB ? '<div class="ng-s red"><p>Recuerdan que les incumpliste un pacto: cada acuerdo te costará más.</p></div>' : ''}</aside>`;
  let center;
  if (locked) center = `<div class="ng-q"><p class="ng-say">«Nos hemos levantado de la mesa. Volveremos a hablar cuando haya algo serio que ofrecer.»</p><small>Podrás retomarlo el ${fmtDate(g.flags['lock' + sel], true)}.</small></div>`;
  else if (!neg || neg.closed) {
    const last = neg && neg.closed ? `<p class="ng-res ${neg.result}">${neg.result === 'acuerdo' ? 'Acuerdo cerrado. Ahora toca cumplirlo.' : neg.result === 'rota' ? 'La negociación se rompió.' : 'No hubo acuerdo.'}</p>` : '';
    center = `<div class="ng-q">${last}<p class="ng-say">«${esc(P.rel > 15 ? 'Siempre es buen momento para hablar. ¿Qué tienes en mente?' : P.rel < -15 ? 'Tú dirás. Aunque no esperes milagros.' : 'Te escucho. Dime qué necesitas y qué estás dispuesto a poner sobre la mesa.')}»</p>
      <h4>¿Qué vas a pedir?</h4><div class="ng-asks">${ASKS.map(a => `<button class="opt" data-a="ng-start" data-ask="${a.id}">${esc(a.label)}</button>`).join('')}</div></div>`;
  } else {
    const lastR = neg.log[neg.log.length - 1];
    center = `<div class="ng-q"><div class="ng-hd"><span>Pides: <b>${esc(ASKS.find(a => a.id === neg.ask).label)}</b></span><span>Ronda ${neg.round + 1}${neg.round ? ' · el cansancio ablanda posturas' : ''}</span></div>
      ${lastR ? `<p class="ng-say ${lastR.res.kind}">«${esc(lastR.res.text.replace(/^[^«]*«|»$/g, ''))}»</p>` : `<p class="ng-say">«Pon tu oferta encima de la mesa.»</p>`}
      <div class="ng-offer">${OFFERS.map(o => { const v = neg.offer[o.id] || 0, banned = RL && (RL.offers || []).includes(o.id); return `<div class="ng-o ${banned ? 'ban' : ''} ${lastR?.res?.want === o.id ? 'hint' : ''}"><span><b>${esc(o.label)}</b><small>${esc(o.desc)}</small></span><div class="ng-pips"><button data-a="ng-lvl" data-k="${o.id}" data-d="-1" ${v ? '' : 'disabled'}>−</button>${[1, 2, 3].map(n => `<i class="${n <= v ? 'on' : ''}"></i>`).join('')}<button data-a="ng-lvl" data-k="${o.id}" data-d="1" ${v >= 3 ? 'disabled' : ''}>+</button></div></div>`; }).join('')}</div>
      <div class="ng-acts">${btn2('Hacer la oferta', 'ng-offer', 'primary')}${btn2('Levantarme y seguir otro día', 'ng-pause')}${btn2('Romper la negociación', 'ng-abort', 'bad')}</div>
      ${neg.log.length > 1 ? `<details class="ng-log"><summary>Rondas anteriores</summary>${neg.log.slice(0, -1).map(l => `<p><small>Ronda ${l.round}</small> ${esc(l.res.text)}</p>`).join('')}</details>` : ''}</div>`;
  }
  return `<div class="ng-room"><div class="ng-list">${list}</div>
    <div class="ng-stage" style="--c:${d.color}"><img class="ng-bg" src="${ASSETS.sala_negociaciones}" alt="">${fig ? `<img class="ng-fig" src="${fig}" alt="">` : `<div class="ng-mono">${portrait(nm, d.color, { size: 160, ring: false })}</div>`}
      <div class="ng-name"><b>${esc(nm)}</b><small>Líder de ${esc(d.short)}</small></div>${center}</div>${side}</div>`;
}
const btn2 = (l, a, cls = '') => `<button class="btn ${cls}" data-a="${a}">${esc(l)}</button>`;

Object.assign(H, {
  'ng-sel': d => { S.ui.sel.neg = d.id; rerender(); },
  'ng-room': d => { S.ui.sel.neg = d.id; S.ui.negRoom = true; rerender(); },
  'ng-close': () => { S.ui.negRoom = false; rerender(); },
  'ng-start': d => act((g, r) => { const pid = S.ui.sel.neg || Object.keys(g.parties).find(k => k !== g.pid); (g.negs ||= {})[pid] = newNegotiation(g, pid, d.ask); spend(g, r, 30); }),
  'ng-lvl': d => act(g => { const n = negOf(g, S.ui.sel.neg); if (!n) return; n.offer[d.k] = Math.max(0, Math.min(3, (n.offer[d.k] || 0) + +d.d)); if (!n.offer[d.k]) delete n.offer[d.k]; }),
  'ng-offer': () => act((g, r) => {
    const pid = S.ui.sel.neg, n = negOf(g, pid); if (!n || n.closed) return;
    const res = evaluateOffer(g, r, n); spend(g, r, 45);
    if (res.kind === 'acepta') { closeDeal(g, r, n); memo(g, pid, `Cerrasteis un acuerdo: ${ASKS.find(a => a.id === n.ask).label.toLowerCase()}`, 6); toast('Acuerdo con ' + g.defs[pid].short + '.', 'good'); }
    else if (res.kind === 'rompe') { g.flags['lock' + pid] = g.t + 20; g.flags.hook = 'filtracion'; g.flags.clash = { pid, t: g.t }; applyFx(g, { rel: { [pid]: -8 }, rep: -0.5 }); n.closed = true; n.result = 'rota'; memo(g, pid, 'La negociación contigo acabó rota', -8); toast('Negociación rota.', 'bad'); }
    else if (res.kind === 'rechazo') { n.closed = true; n.result = 'rechazo'; applyFx(g, { rel: { [pid]: res.red ? -5 : -2 } }); if (res.red) memo(g, pid, 'Le pusiste sobre la mesa algo que cruzaba sus líneas rojas', -5); toast('Oferta rechazada.', 'warn'); }
    else toast('Contraoferta recibida.', 'info');
  }),
  'ng-pause': () => act(g => { applyFx(g, { rel: { [S.ui.sel.neg]: -1 } }); toast('Os emplazáis a otro día. La negociación sigue abierta.', 'info'); S.ui.negRoom = false; }),
  'ng-abort': () => act(g => { const pid = S.ui.sel.neg, n = negOf(g, pid); if (n) { n.closed = true; n.result = 'rota'; } applyFx(g, { rel: { [pid]: -4 } }); memo(g, pid, 'Rompiste unilateralmente una negociación', -4); }),
});
