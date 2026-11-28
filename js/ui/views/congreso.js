// Congreso de los Diputados: hemiciclo, investidura, leyes, mociones y presupuestos.
import { S, act, toast, tab, rerender, field } from '../../state.js';
import { H, go, spend } from '../core.js';
import { esc, f1, fmtDate, sum } from '../../util.js';
import { playerInGov, playerIsPM, leaderName, rivalsOf, applyFx, ideoDist, career, story } from '../../engine/model.js';
import { attemptInvestiture, voteInvestiture, motionOfCensure, confidenceVote, budgetVote, startInvestiture, MAJORITY, supportScore } from '../../engine/congress.js';
import { REFORMS, AREA_DEF, proposeReform } from '../../engine/gov.js';
import { hemiOrder } from '../../data/parties.js';
import { panel, bar, btn, tabs, chip, hemicycle, seatItems, voteItems, pchip, dot } from '../components.js';

const legend = g => `<div class="legend">${hemiOrder(g.defs).filter(id => g.parties[id].seats > 0).map(id => `<span>${dot(g.defs[id].color)}${esc(g.defs[id].short)} <b>${g.parties[id].seats}</b></span>`).join('')}</div>`;
const seatsMap = g => Object.fromEntries(Object.keys(g.parties).map(k => [k, g.parties[k].seats]));

function voteBox(g) {
  const v = S.ui.vote; if (!v) return '';
  return `<div class="votebox"><h3>${esc(v.title)}</h3>${v.rounds ? v.rounds.map(rd => `<p><b>${rd.n === 1 ? 'Primera votación' : 'Segunda votación'}</b> (necesita ${rd.need}): ${rd.yes} sí · ${rd.no} no · ${rd.abs} abst. → ${rd.ok ? '✔' : '✘'}</p>`).join('') : `<p>${v.yes} sí · ${v.no} no · ${v.abs} abstenciones → <b>${v.ok ?? v.passed ? 'APROBADA' : 'RECHAZADA'}</b></p>`}${hemicycle(voteItems(g, (v.rounds ? v.rounds[v.rounds.length - 1] : v).by), { center: v.ok ?? v.passed ? '✔' : '✘' }).replace('class="hemi"', 'class="hemi reveal"')}<div class="legend"><span><i class="dot" style="background:#35c46f"></i>Sí</span><span><i class="dot" style="background:#9aa3b5"></i>Abstención</span><span><i class="dot" style="background:#e5484d"></i>No</span></div>${v.side ? `<p class="warnb">Efecto secundario: ${esc(v.side)}</p>` : ''}${btn('Cerrar', 'cg-vclose', {}, { cls: '' })}</div>`;
}

export function congresoView(g) {
  const tb = tab('cg', 'pleno');
  let body = '';
  const inv = g.congress.inv;
  if (tb === 'pleno') {
    const nxt = g.agenda.filter(a => !a.done && ['control', 'votacion'].includes(a.type)).slice(0, 3);
    body = `<div class="cols2">${panel('Hemiciclo', hemicycle(seatItems(g, seatsMap(g)), { center: `${g.defs[g.gov.party]?.short || '—'} gobierna` }) + legend(g), { right: `<small>Mayoría absoluta: ${MAJORITY}</small>` })}
    ${panel('Gobierno y bloque', `<p><b>Presidente:</b> ${esc(g.gov.pm)} (${esc(g.defs[g.gov.party]?.short || '—')})</p><p><b>Coalición:</b> ${g.gov.partners.map(p => pchip(g, p)).join(' ') || 'Gobierno en solitario'}</p><p><b>Apoyos parlamentarios:</b> ${(g.gov.supporters || []).map(p => pchip(g, p)).join(' ') || '—'}</p><p><b>Asientos del bloque:</b> ${g.parties[g.gov.party].seats + sum(g.gov.partners.map(p => g.parties[p].seats)) + sum((g.gov.supporters || []).map(p => g.parties[p].seats))}</p><h4>Próximas sesiones</h4>${nxt.map(a => `<div class="ra"><b>${esc(a.title)}</b><small>${fmtDate(a.t, true)}</small></div>`).join('') || '<p class="muted">Sin sesiones próximas.</p>'}<p class="muted">Las sesiones de control y votaciones te llegarán a la agenda; también puedes forzar iniciativas en «Leyes».</p>`)}</div>`;
  } else if (tb === 'inv') {
    if (g.congress.phase === 'investidura' && inv) {
      const prev = inv.order.map(c => { const v = voteInvestiture(g, { next: () => 0.5, norm: () => 0, g }, c); return { c, yes: v.yes, no: v.no, abs: v.abs }; });
      const top3 = inv.order.slice(0, 3).includes(g.pid) || g.parties[g.pid].seats > 25;
      body = `<div class="cols2">${panel('Investidura abierta', `<p class="lead">Intento ${inv.attempt + 1} de 3 · plazo: ${fmtDate(inv.deadline)}. Si ${3} candidaturas fracasan, nuevas elecciones.</p>${prev.map(p => `<div class="poll-row"><span>${pchip(g, p.c)} ${esc(leaderName(g, p.c))}</span>${bar(p.yes, { color: g.defs[p.c].color, max: 200 })}<b>${p.yes}</b><small>${inv.tried.includes(p.c) ? 'ya intentó' : p.yes >= MAJORITY ? 'viable' : 'sin mayoría'}</small></div>`).join('')}<p class="muted">Recuento estimado según pactos y afinidad. 176 = mayoría absoluta.</p>
        ${top3 && !inv.tried.includes(g.pid) ? btn('📜 Presentar mi candidatura', 'cg-inv', {}, { cls: 'primary' }) : '<p class="muted">Tu partido no tiene opciones de candidatura.</p>'}${btn('🤝 Ir a negociar', 'go', { v: 'negociaciones' })}`)}
      ${panel('Tu voto si no eres candidato', `<p>Define cómo votará tu grupo si la candidatura la presenta otro partido.</p><div class="seg">${[['si', 'Sí'], ['abs', 'Abstención'], ['no', 'No']].map(([k, l]) => btn(l, 'cg-myvote', { v: k }, { cls: (inv.myVote || 'abs') === k ? 'on' : '' })).join('')}</div><p class="muted">Facilitar un gobierno mejora la relación con él; bloquearlo aumenta tu perfil opositor.</p>`)}</div>`;
    } else body = panel('Investidura', '<p class="muted">No hay ninguna investidura abierta. Se abrirá tras las próximas elecciones generales o si cae el Gobierno.</p>');
  } else if (tb === 'leyes') {
    const groups = {};
    REFORMS.forEach(r => (groups[r.area] ||= []).push(r));
    const amend = S.ui.amend || {};
    body = `<div class="cols2">${panel('Proposiciones de ley', Object.entries(groups).map(([area, rs]) => `<h4>${area === 'fiscal' ? '💶 Fiscal' : AREA_DEF[area].ic + ' ' + AREA_DEF[area].n}</h4>${rs.map(rf => `<div class="law"><div><b>${esc(rf.n)}</b><small>Efecto: ${rf.lag} meses de retardo${rf.side ? ' · efectos secundarios posibles' : ''}</small></div>${btn('Presentar', 'cg-law', { id: rf.id })}</div>`).join('')}`).join(''))}
    ${panel('Enmiendas y apoyos', `<p>Antes de presentar una ley, negocia enmiendas con un grupo para ganar su voto.</p><select data-a="cg-amend-sel">${rivalsOf(g).concat(g.gov.partners).filter((v, i, a) => a.indexOf(v) === i).map(id => `<option value="${id}" ${field('am', '') === id ? 'selected' : ''}>${esc(g.defs[id].short)}</option>`).join('')}</select>${btn('Negociar enmienda', 'cg-amend')}<div class="chips">${Object.keys(amend).map(id => chip('Enmienda con ' + g.defs[id].short, g.defs[id].color)).join('') || '<small class="muted">Sin enmiendas pactadas.</small>'}</div>${g.laws.length ? `<h4>Última tramitación</h4>${g.laws.slice(-5).reverse().map(l => `<div class="ra"><b>${esc(l.title)}</b><small>${fmtDate(l.t, true)} · ${l.yes}–${l.no} · ${l.passed ? 'aprobada' : 'rechazada'}</small></div>`).join('')}` : ''}`)}</div>`;
  } else if (tb === 'moc') {
    const pm = playerIsPM(g), inGov = playerInGov(g);
    const cands = [g.pid, ...rivalsOf(g).slice(0, 4)].filter(id => id !== g.gov.party);
    body = `<div class="cols2">${panel('Moción de censura', inGov ? '<p class="muted">Tu partido está en el Gobierno: no puedes presentar una moción de censura.</p>' : `<p>Constructiva: exige 176 votos a favor y un candidato alternativo.</p><div class="opts">${cands.map(id => `<button class="opt" data-a="cg-moc" data-id="${id}">${pchip(g, id)} Candidato: ${esc(leaderName(g, id))} <em>${g.parties[id].seats} escaños</em></button>`).join('')}</div>`)}
    ${panel('Cuestión de confianza y presupuestos', pm ? `<p>Como presidente puedes medir tu mayoría o presentar presupuestos.</p><div class="row">${btn('Plantear cuestión de confianza', 'cg-conf', {}, { cls: 'bad' })}${btn('Presentar Presupuestos Generales', 'cg-pge', {}, { cls: 'primary' })}</div><p class="muted">Cuentas aprobadas: ${g.gov.budgetOK ? 'sí' : 'no / prorrogadas'}.</p>` : '<p class="muted">Solo el presidente del Gobierno puede plantear la cuestión de confianza y presentar los presupuestos.</p>')}</div>`;
  } else {
    body = panel('Historial de votaciones', g.congress.history.map(h => `<div class="ra"><b>${esc(h.title)}</b><small>${fmtDate(h.t, true)} · ${h.yes}–${h.no}–${h.abs} · ${h.ok ? 'aprobada' : 'rechazada'} · tu voto: ${h.mine}</small></div>`).join('') || '<p class="muted">Todavía no has votado nada.</p>');
  }
  return `${tabs('cg', tb, [['pleno', '🏛️ Pleno'], ['inv', '📜 Investidura' + (g.congress.phase === 'investidura' ? ' ●' : '')], ['leyes', '⚖️ Leyes'], ['moc', '🗳️ Mociones'], ['hist', '🕘 Historial']])}${voteBox(g)}${body}`;
}

Object.assign(H, {
  'cg-vclose': () => { S.ui.vote = null; rerender(); },
  'cg-myvote': d => act(g => { g.congress.inv.myVote = d.v; }),
  'cg-inv': () => act((g, r) => {
    spend(g, r, 120);
    const res = attemptInvestiture(g, r, g.pid);
    S.ui.vote = { title: res.ok ? '¡Investidura conseguida!' : 'Investidura fallida', rounds: res.rounds, ok: res.ok };
    if (res.ok) toast('Eres presidente del Gobierno.', 'good'); else toast('La investidura no prospera.', 'bad');
  }),
  'cg-amend-sel': (d, el) => { S.ui.f.am = el.value; },
  'cg-amend': () => act((g, r) => { const id = S.ui.f.am || rivalsOf(g)[0]; (S.ui.amend ||= {})[id] = 0.35; applyFx(g, { rel: { [id]: 3 }, coh: -0.3 }); spend(g, r, 45); toast('Enmienda pactada con ' + g.defs[id].short + '.', 'good'); }),
  'cg-law': d => act((g, r) => {
    spend(g, r, 60);
    const res = proposeReform(g, r, d.id, g.pid, { amend: S.ui.amend || {} }); S.ui.amend = {};
    S.ui.vote = { title: res.title, ...res, ok: res.passed };
    toast(res.passed ? 'Ley aprobada.' : 'El Congreso rechaza tu ley.', res.passed ? 'good' : 'bad');
  }),
  'cg-moc': d => act((g, r) => {
    if ((g.flags.moc || 0) > g.t - 120) { toast('Solo se puede intentar una moción cada cuatro meses.', 'warn'); return; }
    g.flags.moc = g.t; spend(g, r, 180);
    const res = motionOfCensure(g, r, d.id);
    S.ui.vote = { title: res.ok ? 'La moción de censura prospera' : 'La moción de censura fracasa', ...res, ok: res.ok, rounds: null };
    if (res.ok) { toast('Cambio de Gobierno.', 'urgent'); story(g, 'Triunfa la moción de censura', { type: 'gov', w: 2.5 }); }
  }),
  'cg-conf': () => act((g, r) => {
    spend(g, r, 120);
    const res = confidenceVote(g, r);
    S.ui.vote = { title: res.ok ? 'El Gobierno supera la cuestión de confianza' : 'El Gobierno pierde la confianza', ...res };
    if (res.ok) applyFx(g, { rep: 1.5, wear: -3 }); else { applyFx(g, { rep: -3, press: 5 }); startInvestiture(g, r); }
  }),
  'cg-pge': () => act((g, r) => {
    spend(g, r, 90);
    const v = budgetVote(g, r); g.gov.lastBudgetYear = new Date(g.t * 86400000).getUTCFullYear(); g.gov.budgetOK = v.ok;
    S.ui.vote = { title: v.ok ? 'Presupuestos aprobados' : 'Presupuestos rechazados', ...v };
    if (v.ok) applyFx(g, { wear: -3, rep: 1 }); else applyFx(g, { wear: 4, press: 2 });
  }),
});
