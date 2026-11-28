// Economía interconectada: indicadores, gráficos, presupuesto por áreas y presión fiscal.
import { S, act, toast, tab, rerender, field } from '../../state.js';
import { H } from '../core.js';
import { esc, f1, fmtDate, monthYear, clamp } from '../../util.js';
import { AREAS, playerIsPM, playerInGov } from '../../engine/model.js';
import { AREA_DEF, REFORM, setAlloc, budgetSum, govPerformance } from '../../engine/gov.js';
import { panel, bar, btn, tabs, lineChart, delta, stat } from '../components.js';

const IND = [
  ['gdp', 'PIB (crec. %)', '#7aa2ff', false, '%'], ['unemp', 'Desempleo', '#e5484d', true, '%'], ['infl', 'Inflación', '#e67e22', true, '%'], ['def', 'Déficit (% PIB)', '#c9a24b', true, '%'],
  ['debt', 'Deuda pública (% PIB)', '#9b59b6', true, '%'], ['house', 'Precio vivienda (var. anual)', '#35c46f', true, '%'], ['wages', 'Salarios reales (var.)', '#16a085', false, '%'],
];

export function economiaView(g) {
  const E = g.econ, h = E.hist, tb = tab('eco', 'ind');
  const cur = field('ind', 'unemp');
  const old = h[Math.max(0, h.length - 13)] || h[0];
  const ser = IND.find(i => i[0] === cur);
  const pts = h.slice(-36).map(x => ({ y: x[cur] }));
  const lab = h.slice(-36).map((x, i) => [i, monthYear(x.t).slice(0, 3)]).filter((_, i) => i % 6 === 0);
  const kpis = `<div class="eco-k">${IND.map(([k, l, c, inv]) => `<button class="ek ${cur === k ? 'on' : ''}" data-a="eco-sel" data-k="${k}" style="--c:${c}"><small>${l}</small><b>${f1(E[k])}%</b>${delta(E[k] - (old?.[k] ?? E[k]), 1, inv)}</button>`).join('')}</div>`;
  let body = '';
  if (tb === 'ind') {
    body = `<div class="cols2">${panel(ser[1], lineChart([{ name: ser[1].split(' ')[0], color: ser[2], pts }], { xlab: lab, fmt: v => f1(v) }))}
    ${panel('Reformas en curso (efectos retardados)', g.gov.effects.slice(-8).reverse().map(e => { const ref = REFORM[e.reform]; const prog = clamp((g.t - e.start) / 30 / e.lag, 0, 1) * 100; return `<div class="poll-row"><span>${esc(ref.n.slice(0, 44))}</span>${bar(prog, { color: 'var(--gold)' })}<b>${Math.round(prog)}%</b></div>`; }).join('') || '<p class="muted">No hay reformas aprobadas todavía. Las decisiones tardan meses en notarse, y no siempre salen como se esperaba.</p>')}</div>`;
  } else {
    const pm = playerIsPM(g);
    body = `<div class="cols2">${panel('Presupuesto por áreas', `${pm ? '' : '<p class="warnb">Solo el Gobierno decide el presupuesto. Esto es lo que aplica el Ejecutivo actual.</p>'}<p>Total asignado: <b>${budgetSum(g)}%</b></p>${AREAS.map(a => `<label class="sl2"><span>${AREA_DEF[a].ic} ${AREA_DEF[a].n}<small>satisfacción ${Math.round(g.gov.areas[a].sat)}</small></span><input type="range" min="0" max="50" value="${g.gov.areas[a].alloc}" data-a="eco-alloc" data-area="${a}" data-out="o-al-${a}" ${pm ? '' : 'disabled'}><output id="o-al-${a}">${g.gov.areas[a].alloc}%</output></label>`).join('')}`)}
    ${panel('Presión fiscal', `<label class="sl2"><span>Ingresos públicos (% PIB)</span><input type="range" min="30" max="46" step="0.5" value="${g.gov.tax}" data-a="eco-tax" data-out="o-tax" ${pm ? '' : 'disabled'}><output id="o-tax">${f1(g.gov.tax)}%</output></label><p class="muted">Más impuestos reducen el déficit pero frenan el crecimiento y la popularidad; menos, al revés. Los efectos llegan con meses de retraso.</p>${stat('Rendimiento del Gobierno', f1(govPerformance(g) * 100), { sub: 'índice' })}${stat('Desgaste', Math.round(g.gov.wear) + '%')}`)}</div>`;
  }
  return `${kpis}${tabs('eco', tb, [['ind', '📈 Indicadores'], ['pres', '💶 Presupuesto y fiscalidad']])}${body}`;
}

Object.assign(H, {
  'eco-sel': d => { S.ui.f.ind = d.k; rerender(); },
  'eco-alloc': (d, el) => act(g => setAlloc(g, d.area, Math.round(+el.value))),
  'eco-tax': (d, el) => act(g => { g.gov.tax = +el.value; }),
});
