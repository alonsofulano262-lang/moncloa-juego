// Mapa electoral interactivo: 50 provincias, Ceuta y Melilla (cartograma), comunidades, proyecciones y datos territoriales.
import { S, rerender, tab, field } from '../../state.js';
import { H } from '../core.js';
import { esc, f1, fmtN, sum } from '../../util.js';
import { PROVS, REGIONS, provById, provsOf, BASE2023 } from '../../data/geo.js';
import { natPoll, winnerMap, projection, runRegional, runEuropeas, provShares } from '../../engine/elections.js';
import { TOPIC } from '../../data/topics.js';
import { panel, bar, btn, tabs, tileMap, hemicycle, seatItems, pchip, dot, chip } from '../components.js';

const TYPES = [['generales', 'Generales'], ['autonomicas', 'Autonómicas'], ['municipales', 'Municipales'], ['europeas', 'Europeas']];
const REGPROB = { 'Vivienda': 'vivienda', 'Empleo': 'empleo' };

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
  // panel derecho
  let right = '';
  if (prov) {
    const rg = REGIONS[prov.reg], sh = wm[prov.id].sh, pr = gen.prov[prov.id];
    const top = Object.entries(sh).sort((a, b) => b[1] - a[1]).slice(0, 6);
    const base = BASE2023[prov.reg] || {};
    right = panel(esc(prov.n) + ` · ${esc(rg.n)}`, `<div class="kpis"><div><small>Escaños en juego</small><b>${prov.seats}</b></div><div><small>Participación esperada</small><b>${f1(pr.turnout * 100)}%</b></div><div><small>Desempleo</small><b>${f1(rg.unemp)}%</b></div><div><small>Alquiler (€/m²)</small><b>${rg.rent}</b></div></div>
      <h4>Intención de voto</h4>${top.map(([id, v]) => `<div class="poll-row"><span>${pchip(g, id)}</span>${bar(v * 100, { color: g.defs[id].color, max: 60 })}<b>${f1(v * 100)}%</b></div>`).join('')}
      <h4>Representación parlamentaria (proyección)</h4><div class="chips">${Object.entries(pr.seats).filter(([, s]) => s > 0).sort((a, b) => b[1] - a[1]).map(([id, s]) => chip(`${g.defs[id].short} ${s}`, g.defs[id].color)).join('')}</div>
      <h4>Resultado histórico orientativo (23-J)</h4><div class="chips">${Object.entries(base).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([id, v]) => chip(`${g.defs[id]?.short || id} ${v}%`, g.defs[id]?.color)).join('')}</div>
      <h4>Situación política y social</h4><p><b>Preocupación principal:</b> ${esc(rg.tag)}.</p><p class="muted">Salientes ahora en el país: ${Object.entries(g.issues).sort((a, b) => b[1].sal - a[1].sal).slice(0, 3).map(([t]) => TOPIC[t].label).join(', ')}.</p>
      <p><b>Tu presencia:</b> ${g.campaign.prov[prov.id] ? '+' + (g.campaign.prov[prov.id] * 100).toFixed(1) + '% por campaña' : 'sin actos propios todavía'}</p>`);
  } else {
    const seats = type === 'europeas' ? runEuropeas(g, nat, g.seed).seats : gen.seats;
    right = panel(type === 'europeas' ? 'Proyección europea (61 escaños)' : type === 'generales' ? 'Proyección de escaños' : 'Resumen', `${type === 'municipales' ? `<h4>Capitales de provincia ganadas</h4>${Object.entries(regionals.mayorCount).sort((a, b) => b[1] - a[1]).map(([id, n]) => `<div class="poll-row"><span>${pchip(g, id)}</span>${bar(n, { color: g.defs[id].color, max: 30 })}<b>${n}</b></div>`).join('')}` : `${hemicycle(seatItems(g, seats), { total: type === 'europeas' ? 61 : 350, center: type === 'europeas' ? '61 escaños' : '350 escaños' })}<div class="legend">${Object.entries(seats).filter(([, s]) => s > 0).sort((a, b) => b[1] - a[1]).map(([id, s]) => `<span>${dot(g.defs[id].color)}${esc(g.defs[id].short)} <b>${s}</b></span>`).join('')}</div>`}<p class="muted">Haz clic en una provincia para ver su detalle. Modelo con D'Hondt por circunscripción y umbral del 3%.</p>`);
  }
  const regSeats = type === 'autonomicas' && selReg ? regionals.regions[selReg] : null;
  if (regSeats) right += panel(`Parlamento de ${esc(REGIONS[selReg].n)} (${REGIONS[selReg].seats} escaños)`, `<div class="chips">${Object.entries(regSeats.seats).filter(([, s]) => s > 0).sort((a, b) => b[1] - a[1]).map(([id, s]) => chip(`${g.defs[id].short} ${s}`, g.defs[id].color)).join('')}</div><small class="muted">Umbral ${REGIONS[selReg].thr}% · estimación del juego.</small>`);
  return `<div class="row between">${tabs('mapt', type, TYPES)}${tabs('mapm', mode, [['win', 'Partido ganador'], ['mio', 'Mi apoyo']])}</div>
  <div class="map-wrap"><div class="map-box">${tileMap(g, colorOf, { sel, selReg, label: labelF, sub: subF })}<div class="legend">${Object.keys(g.parties).filter(id => g.parties[id].poll > 3).map(id => `<span>${dot(g.defs[id].color)}${esc(g.defs[id].short)}</span>`).join('')}<span class="muted">Cartograma: cada casilla es una circunscripción (nº = escaños del ganador).</span></div></div><div class="map-info">${right}</div></div>`;
}

Object.assign(H, {
  'prov-sel': d => { S.ui.sel.prov = S.ui.sel.prov === d.id ? null : d.id; rerender(); },
});
