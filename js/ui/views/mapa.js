// Mapa electoral interactivo: 50 provincias, Ceuta y Melilla (cartograma), comunidades, proyecciones y datos territoriales.
import { S, rerender, tab, field } from '../../state.js';
import { H } from '../core.js';
import { esc, f1, fmtN, sum, clamp } from '../../util.js';
import { ico } from '../art.js';
import { PROVS, REGIONS, provById, provsOf, BASE2023 } from '../../data/geo.js';
import { natPoll, winnerMap, projection, runRegional, runEuropeas, provShares } from '../../engine/elections.js';
import { TOPIC } from '../../data/topics.js';
import { panel, bar, btn, tabs, tileMap, hemicycle, seatItems, pchip, dot, chip } from '../components.js';

const TYPES = [['generales', 'Generales'], ['autonomicas', 'Autonómicas'], ['municipales', 'Municipales'], ['europeas', 'Europeas']];
const REGPROB = { 'Vivienda': 'vivienda', 'Empleo': 'empleo' };

const sec = (t, body, cls = '') => `<section class="${cls}"><h3>${t}</h3>${body}</section>`;
const pc = v => f1(v).replace('.', ',') + '%';

export function mapaView(g) {
  const type = tab('mapt', 'generales'), mode = tab('mapm', 'win');
  const nat = natPoll(g);
  const wm = winnerMap(g, nat);
  const sel = S.ui.sel.prov || null, selReg = sel ? provById[sel].reg : S.ui.sel.reg || null;
  const prov = sel ? provById[sel] : null;
  const regionals = type === 'autonomicas' || type === 'municipales' ? runRegional(g, nat, g.seed + 3) : null;
  const gen = projection(g);
  let colorOf;
  if (mode === 'mio') colorOf = p => { const s = wm[p.id].sh[g.pid] || 0; const a = Math.min(1, s / 0.45); return `color-mix(in srgb, ${g.defs[g.pid].color} ${Math.round(20 + a * 80)}%, #1a2033)`; };
  else if (type === 'municipales') colorOf = p => g.defs[regionals.mayors[p.id]]?.color;
  else if (type === 'autonomicas') colorOf = p => { const rs = regionals.regions[p.reg].shares; return g.defs[Object.keys(rs).sort((a, b) => rs[b] - rs[a])[0]].color; };
  else colorOf = p => g.defs[wm[p.id].win].color;
  const labelF = p => p.n.replace('Illes ', '').replace('S. C. ', '').slice(0, 3).toUpperCase();
  const subF = p => (type === 'generales' || type === 'europeas' ? gen.prov[p.id].seats[wm[p.id].win] ?? '' : '');
  const seats = type === 'europeas' ? runEuropeas(g, nat, g.seed).seats : gen.seats;
  const tot = type === 'europeas' ? 61 : 350;
  const order = Object.keys(seats).filter(k => seats[k] > 0).sort((x, y) => seats[y] - seats[x]);
  const first = order[0], mine = seats[g.pid] || 0, wonProv = PROVS.filter(p => wm[p.id].win === g.pid).length;
  const typeName = TYPES.find(t => t[0] === type)[1];
  const lead = type === 'municipales'
    ? `${esc(g.defs[Object.entries(regionals.mayorCount).sort((x, y) => y[1] - x[1])[0][0]].short)} ganaría más capitales de provincia. Tú, ${regionals.mayorCount[g.pid] || 0}.`
    : type === 'autonomicas' ? 'Proyección parlamento a parlamento. Pulsa una provincia para ver su comunidad.'
    : `${first === g.pid ? 'Serías primera fuerza' : `${esc(g.defs[first].short)} sería primera fuerza`} con ${seats[first]} escaños. ${first === g.pid ? '' : `${esc(g.defs[g.pid].short)}: ${mine}. `}${type === 'generales' ? `Mayoría absoluta: 176. Ganas en ${wonProv} de 52 circunscripciones.` : ''}`;
  const head = `<header class="sv-h mp-h" style="--c:${g.defs[first]?.color || '#556'}"><div><small class="ds-kick">Mapa electoral · si hoy se votase</small><h2>${typeName}</h2><p>${lead}</p></div>
    <div class="mp-tabs">${tabs('mapt', type, TYPES)}${tabs('mapm', mode, [['win', 'Ganador'], ['mio', 'Mi apoyo']])}</div></header>`;
  let right = '';
  if (prov) {
    const rg = REGIONS[prov.reg], sh = wm[prov.id].sh, pr = gen.prov[prov.id];
    const top = Object.entries(sh).sort((a, b) => b[1] - a[1]).slice(0, 6);
    const base = BASE2023[prov.reg] || {};
    right = sec(`${esc(prov.n)} <small>${esc(rg.n)}</small>`, `<button class="mp-x" data-a="prov-sel" data-id="${prov.id}">${ico('x', 14)} Ver toda España</button>
      <div class="cp-fx"><span><small>Escaños</small><b>${prov.seats}</b></span><span><small>Participación</small><b>${pc(pr.turnout * 100)}</b></span><span><small>Paro</small><b>${pc(rg.unemp)}</b></span><span><small>Alquiler €/m²</small><b>${rg.rent}</b></span></div>
      <h4 class="sv-sub">Intención de voto</h4>${top.map(([id, v]) => `<div class="cp-pv"><span>${esc(g.defs[id].short)}</span><i><b style="width:${clamp(v * 100 / 60 * 100, 1, 100)}%;background:${g.defs[id].color}"></b></i><em>${pc(v * 100)}</em></div>`).join('')}
      <h4 class="sv-sub">Escaños proyectados</h4><div class="chips">${Object.entries(pr.seats).filter(([, s]) => s > 0).sort((a, b) => b[1] - a[1]).map(([id, s]) => chip(`${g.defs[id].short} ${s}`, g.defs[id].color)).join('')}</div>
      <h4 class="sv-sub">Referencia: generales de 2023</h4><div class="chips">${Object.entries(base).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([id, v]) => chip(`${g.defs[id]?.short || id} ${v}%`, g.defs[id]?.color)).join('')}</div>
      <p class="mp-p"><b>Lo que preocupa aquí:</b> ${esc(rg.tag)}.</p>
      <p class="mp-p"><b>Tu presencia:</b> ${g.campaign.prov[prov.id] ? '+' + (g.campaign.prov[prov.id] * 100).toFixed(1).replace('.', ',') + '% por tus actos de campaña' : 'todavía no has hecho campaña aquí'}.</p>`, 'mp-info');
  } else if (type === 'municipales') {
    right = sec('Capitales de provincia', Object.entries(regionals.mayorCount).sort((a, b) => b[1] - a[1]).map(([id, n]) => `<div class="cp-pv"><span>${esc(g.defs[id].short)}</span><i><b style="width:${clamp(n / 30 * 100, 2, 100)}%;background:${g.defs[id].color}"></b></i><em>${n}</em></div>`).join('') + '<p class="muted">Pulsa una provincia para ver su detalle.</p>', 'mp-info');
  } else {
    right = sec(type === 'europeas' ? 'Parlamento Europeo · 61 escaños' : type === 'generales' ? 'Congreso · 350 escaños' : 'Congreso de referencia', `${hemicycle(seatItems(g, seats), { total: tot, center: tot + ' escaños' })}<div class="mp-leg">${order.map(id => `<span class="${id === g.pid ? 'me' : ''}">${dot(g.defs[id].color)}${esc(g.defs[id].short)} <b>${seats[id]}</b></span>`).join('')}</div><p class="muted">D'Hondt por circunscripción, umbral del 3%. Pulsa una provincia para ver su detalle.</p>`, 'mp-info');
  }
  const regSeats = type === 'autonomicas' && selReg ? regionals.regions[selReg] : null;
  if (regSeats) right += sec(`Parlamento de ${esc(REGIONS[selReg].n)} <small>${REGIONS[selReg].seats} escaños</small>`, `<div class="chips">${Object.entries(regSeats.seats).filter(([, s]) => s > 0).sort((a, b) => b[1] - a[1]).map(([id, s]) => chip(`${g.defs[id].short} ${s}`, g.defs[id].color)).join('')}</div><small class="muted">Umbral ${REGIONS[selReg].thr}% · estimación del juego.</small>`, 'mp-info');
  return `<div class="sv mp">${head}
  <section class="mp-map">${tileMap(g, colorOf, { sel, selReg, label: labelF, sub: subF })}<div class="mp-leg">${Object.keys(g.parties).filter(id => g.parties[id].poll > 3).map(id => `<span>${dot(g.defs[id].color)}${esc(g.defs[id].short)}</span>`).join('')}<span class="muted">${mode === 'mio' ? 'Cuanto más intenso, más apoyo a tu partido.' : 'Cada casilla es una circunscripción; el número, los escaños del ganador.'}</span></div></section>
  <div class="mp-side">${right}</div></div>`;
}

Object.assign(H, {
  'prov-sel': d => { S.ui.sel.prov = S.ui.sel.prov === d.id ? null : d.id; rerender(); },
});
