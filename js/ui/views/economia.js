// Economía: mesa de coyuntura. Diagnóstico, indicadores con su evolución, lo que viene por las reformas, presupuesto y fiscalidad.
import { S, act, rerender, field } from '../../state.js';
import { H } from '../core.js';
import { esc, f1, monthYear, clamp } from '../../util.js';
import { AREAS, playerIsPM, playerInGov } from '../../engine/model.js';
import { AREA_DEF, REFORM, setAlloc, budgetSum, govPerformance } from '../../engine/gov.js';
import { lineChart, delta } from '../components.js';
import { ico } from '../art.js';

const IND = [
  ['gdp', 'Crecimiento del PIB', '#7FA7D9', false], ['unemp', 'Paro', '#C84B4B', true], ['infl', 'Inflación', '#D2924A', true], ['def', 'Déficit público', '#B9A06A', true],
  ['debt', 'Deuda pública', '#9C86C2', true], ['house', 'Precio de la vivienda', '#52936E', true], ['wages', 'Salarios reales', '#5FA8A0', false],
];
const pc = v => f1(v).replace('.', ',') + '%';

/** Lectura en una frase del estado de la economía, para no obligar a interpretar siete cifras. */
function diagnosis(E, old) {
  const growth = E.gdp > 2.5 ? ['La economía crece con fuerza', 'pos'] : E.gdp > 1 ? ['La economía crece con moderación', ''] : E.gdp > 0 ? ['La economía se estanca', 'neg'] : ['La economía entra en recesión', 'neg'];
  const du = E.unemp - (old?.unemp ?? E.unemp);
  const parts = [`El paro está en el ${pc(E.unemp)}${Math.abs(du) >= 0.1 ? ` (${du > 0 ? 'sube' : 'baja'} ${f1(Math.abs(du)).replace('.', ',')} puntos en un año)` : ''} y la inflación en el ${pc(E.infl)}.`];
  const warn = [];
  if (E.def > 4) warn.push('Bruselas vigila un déficit por encima del 4%');
  if (E.debt > 110) warn.push('la deuda supera el 110% del PIB');
  if (E.infl > 4) warn.push('la inflación se come los salarios');
  if (E.house > 6) warn.push('la vivienda sigue disparada');
  if (E.unemp > 14) warn.push('el paro es el problema que más pesa');
  if (warn.length) parts.push(warn.slice(0, 2).join(' y ').replace(/^./, c => c.toUpperCase()) + '.');
  return { head: growth[0], cls: growth[1], text: parts.join(' ') };
}

export function economiaView(g) {
  const E = g.econ, h = E.hist, cur = field('ind', 'unemp');
  const old = h[Math.max(0, h.length - 13)] || h[0];
  const ser = IND.find(i => i[0] === cur) || IND[1];
  const pts = h.slice(-36).map(x => ({ y: x[ser[0]] }));
  const lab = h.slice(-36).map((x, i) => [i, monthYear(x.t).slice(0, 3)]).filter((_, i) => i % 6 === 0);
  const pm = playerIsPM(g), ing = playerInGov(g), D = diagnosis(E, old);
  const perf = clamp(Math.round(50 + govPerformance(g) * 33), 0, 100);
  const kpi = (k, l) => `<span><small>${l}</small><b>${pc(E[k])}</b>${delta(E[k] - (old?.[k] ?? E[k]), 1, IND.find(i => i[0] === k)[3])}</span>`;

  const tiles = IND.map(([k, l, c, inv]) => `<button class="ec-t ${cur === k ? 'on' : ''}" data-a="eco-sel" data-k="${k}" style="--c:${c}"><small>${l}</small><b>${pc(E[k])}</b>${delta(E[k] - (old?.[k] ?? E[k]), 1, inv)}</button>`).join('');

  const effects = g.gov.effects.slice(-8).reverse().map(e => {
    const ref = REFORM[e.reform], prog = clamp((g.t - e.start) / 30 / e.lag, 0, 1), left = Math.max(0, Math.ceil(e.lag - (g.t - e.start) / 30));
    return `<div class="ec-r"><span><b>${esc(ref.n)}</b><small>${esc(AREA_DEF[ref.area]?.n || '')} · ${prog >= 1 ? 'efecto completo' : `se notará del todo en ${left} ${left === 1 ? 'mes' : 'meses'}`}</small></span><i><b style="width:${Math.round(prog * 100)}%"></b></i></div>`;
  }).join('');

  const total = budgetSum(g);
  const areas = AREAS.slice().sort((a, b) => g.gov.areas[b].alloc - g.gov.areas[a].alloc).map(a => {
    const A = g.gov.areas[a], sat = Math.round(A.sat);
    return pm
      ? `<label class="ec-al"><span>${AREA_DEF[a].n}<small class="${sat < 40 ? 'neg' : sat > 65 ? 'pos' : ''}">satisfacción ${sat}</small></span><input type="range" min="0" max="50" value="${A.alloc}" data-a="eco-alloc" data-area="${a}" data-out="o-al-${a}"><output id="o-al-${a}">${A.alloc}%</output></label>`
      : `<div class="ec-al ro"><span>${AREA_DEF[a].n}<small class="${sat < 40 ? 'neg' : sat > 65 ? 'pos' : ''}">satisfacción ${sat}</small></span><i><b style="width:${clamp(A.alloc * 2, 0, 100)}%"></b></i><output>${A.alloc}%</output></div>`;
  }).join('');

  return `<div class="sv ec">
   <header class="sv-h" style="--c:${ser[2]}"><div><small class="ds-kick">Mesa de coyuntura · ${esc(monthYear(g.t))}</small><h2 class="${D.cls}">${D.head}</h2><p>${esc(D.text)}</p></div>
     <div class="sv-k">${kpi('gdp', 'PIB')}${kpi('unemp', 'Paro')}${kpi('infl', 'Inflación')}${kpi('def', 'Déficit')}${kpi('debt', 'Deuda')}</div></header>
   <section class="ec-ind"><h3>Indicadores · últimos 36 meses</h3><div class="ec-ts">${tiles}</div>
     <div class="ec-ch"><b>${ser[1]}</b><small>${ser[3] ? 'Cuanto más bajo, mejor' : 'Cuanto más alto, mejor'} · variación frente a hace un año</small>${lineChart([{ name: ser[1], color: ser[2], pts }], { w: 760, h: 230, xlab: lab, fmt: v => f1(v) })}</div></section>
   <section class="ec-fut"><h3>Lo que viene</h3><p class="muted">Las reformas tardan meses en notarse, y no siempre salen como se esperaba.</p>${effects || '<p class="sv-empty">No hay reformas en marcha. La economía evoluciona por inercia y por lo que pase fuera.</p>'}</section>
   <section class="ec-bud"><h3>Presupuesto por áreas</h3>${pm ? `<p class="muted">Repartes el gasto del Estado. Asignado: <b class="${total > 100 ? 'neg' : ''}">${total}%</b>. Las áreas con poco dinero pierden satisfacción con el tiempo.</p>` : `<p class="sv-note">${ing ? 'Tu partido está en el Gobierno, pero el presupuesto lo decide la presidencia.' : 'Estás en la oposición: esto es lo que aplica el Gobierno. Puedes criticarlo, no cambiarlo.'}</p>`}<div class="ec-als">${areas}</div></section>
   <section class="ec-fis"><h3>Fiscalidad y gestión</h3>
     ${pm ? `<label class="ec-al tax"><span>Ingresos públicos<small>% del PIB</small></span><input type="range" min="30" max="46" step="0.5" value="${g.gov.tax}" data-a="eco-tax" data-out="o-tax"><output id="o-tax">${pc(g.gov.tax)}</output></label>` : `<div class="ec-big"><small>Presión fiscal</small><b>${pc(g.gov.tax)}</b></div>`}
     <p class="muted">Subir impuestos reduce el déficit pero frena el crecimiento y cuesta popularidad. Bajarlos, al revés. Los efectos llegan con meses de retraso.</p>
     <div class="ec-gm"><div><small>Rendimiento del Gobierno</small><b class="${perf < 40 ? 'neg' : perf > 60 ? 'pos' : ''}">${perf}</b><i><b style="width:${clamp(perf, 0, 100)}%"></b></i></div><div><small>Desgaste</small><b class="${g.gov.wear > 50 ? 'neg' : ''}">${Math.round(g.gov.wear)}%</b><i class="w"><b style="width:${clamp(g.gov.wear, 0, 100)}%"></b></i></div></div>
     ${pm ? '' : `<p class="sv-foot">${ico('eye', 14)} Ves las cuentas del Gobierno de ${esc(g.defs[g.gov.party]?.short || '')}.</p>`}</section>
  </div>`;
}

Object.assign(H, {
  'eco-sel': d => { S.ui.f.ind = d.k; rerender(); },
  'eco-alloc': (d, el) => act(g => setAlloc(g, d.area, Math.round(+el.value))),
  'eco-tax': (d, el) => act(g => { g.gov.tax = +el.value; }),
});
