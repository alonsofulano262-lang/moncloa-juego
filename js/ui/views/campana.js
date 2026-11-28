// Campaña electoral: actos con coste y riesgo, presupuesto reservado, eslogan, colores, cartel y programa.
import { S, act, toast, tab, rerender, field } from '../../state.js';
import { H, go } from '../core.js';
import { esc, f1, fmtDate, fmtK, fmtN } from '../../util.js';
import { ACTS, CATS, runAct, canAfford, setReserve, sloganScore, programScore } from '../../engine/campaign.js';
import { PROVS, provById } from '../../data/geo.js';
import { TOPICS } from '../../data/topics.js';
import { applyFx } from '../../engine/model.js';
import { startPress } from '../scenes/press.js';
import { startDebateScene } from '../scenes/debate.js';
import { startRally } from '../scenes/rally.js';
import { FORMATS } from '../../engine/debate.js';
import { eName, addAgenda } from '../../engine/time.js';
import { panel, bar, btn, tabs, chip, stat } from '../components.js';
import { fxChips } from '../shell.js';

export function campanaView(g) {
  const C = g.campaign, tb = tab('cp', 'actos'), nx = g.elections.next[0];
  const status = C.active ? `<span class="tag live">CAMPAÑA OFICIAL · ${nx ? Math.max(0, nx.t - g.t) : '—'} días</span>` : `<span class="tag">Precampaña (efecto reducido)</span>`;
  let body = '';
  if (tb === 'actos') {
    const sel = field('act', 'mitin'), A = ACTS[sel], prov = field('prov', 'madrid');
    const top = PROVS.slice().sort((a, b) => b.seats - a.seats);
    body = `<div class="cols2">${panel('Programar un acto', `<div class="acts">${Object.entries(ACTS).map(([id, a]) => `<button class="act ${sel === id ? 'on' : ''}" data-a="cp-sel" data-id="${id}"><span class="ai">${a.icon}</span><b>${a.label}</b><small>${a.desc}</small><em>${fmtK(a.cost)} · ${a.mins >= 60 ? a.mins / 60 + ' h' : a.mins + ' min'} · riesgo ${Math.round(a.risk * 100)}%</em></button>`).join('')}</div>
      ${A.city ? `<label class="fl">Provincia<select data-a="cp-prov">${top.map(p => `<option value="${p.id}" ${prov === p.id ? 'selected' : ''}>${esc(p.n)} (${p.seats} escaños)${C.prov[p.id] ? ' · +' + (C.prov[p.id] * 100).toFixed(1) + '%' : ''}</option>`).join('')}</select></label>` : ''}
      <div class="row end">${btn(`${A.icon} Realizar ${A.label.toLowerCase()}`, 'cp-run', {}, { cls: 'primary', dis: !canAfford(g, sel) })}</div><small class="muted">Imprevistos: lluvia, protestas, fallos de organización o declaraciones inesperadas.</small>`)}
    ${panel('Debates y citas electorales', g.agenda.filter(a => ['debate', 'eleccion'].includes(a.type) && !a.done).map(a => `<div class="ra"><b>${esc(a.title)}</b><small>${fmtDate(a.t, true)} · ${Math.round(a.m / 60)}:00</small></div>`).join('') || '<p class="muted">Aún no hay debates programados. Se fijan al comenzar la campaña oficial.</p>' + `<h4>Entrenar un debate</h4><div class="acts">${Object.entries(FORMATS).filter(([k]) => ['dos', 'multi', 'entrevista', 'parlamentario'].includes(k)).map(([k, f]) => `<button class="act" data-a="cp-deb" data-k="${k}"><b>${f.label}</b><small>${f.desc}</small><em>~${f.viewers} M de espectadores</em></button>`).join('')}</div>`)}</div>
      ${panel('Presencia por provincia', `<div class="provs">${PROVS.filter(p => (C.prov[p.id] || 0) > 0).sort((a, b) => C.prov[b.id] - C.prov[a.id]).slice(0, 12).map(p => `<div class="poll-row"><span>${esc(p.n)}</span>${bar(C.prov[p.id] * 100, { max: 18, color: g.defs[g.pid].color })}<b>+${(C.prov[p.id] * 100).toFixed(1)}%</b></div>`).join('') || '<p class="muted">Aún no has hecho campaña territorial.</p>'}</div>`)}`;
  } else if (tb === 'pres') {
    body = `<div class="cols2">${panel('Presupuesto de campaña', `<p>Presupuesto del partido: <b>${fmtK(g.party.budget)}</b>. Reserva fondos por categoría; los actos gastan primero su reserva.</p>${Object.entries(CATS).map(([k, l]) => `<label class="sl2"><span>${l}</span><input type="range" min="0" max="${Math.max(600, Math.round((C.reserve[k] || 0) + g.party.budget))}" step="10" value="${C.reserve[k] || 0}" data-a="cp-res" data-k="${k}" data-out="o-res-${k}"><output id="o-res-${k}">${fmtK(C.reserve[k] || 0)}</output></label>`).join('')}`)}
    ${panel('Costes de referencia', Object.values(ACTS).map(a => `<div class="ra"><b>${a.icon} ${a.label}</b><small>${fmtK(a.cost)} · categoría: ${CATS[a.cat]}</small></div>`).join(''))}</div>`;
  } else {
    const sc = sloganScore(g), ps = programScore(g);
    body = `<div class="cols2">${panel('Identidad de campaña', `<label class="fl">Eslogan<input data-b="slogan" value="${esc(field('slogan', C.slogan))}" maxlength="60" placeholder="Ej.: Vivienda digna, futuro posible"></label>
      <div class="grid2"><label class="fl">Color principal<input type="color" data-a="cp-c1" value="${C.c1}"></label><label class="fl">Color secundario<input type="color" data-a="cp-c2" value="${C.c2}"></label></div>
      <div class="row">${btn('Guardar identidad', 'cp-brand', {}, { cls: 'primary' })}<small class="muted">Resonancia del eslogan: ${Math.round((sc + 0.5) * 66)}%</small></div>
      <svg class="poster" viewBox="0 0 300 380"><defs><linearGradient id="pg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${C.c1}"/><stop offset="1" stop-color="${C.c2}"/></linearGradient></defs><rect width="300" height="380" rx="10" fill="url(#pg)"/><circle cx="150" cy="140" r="70" fill="#0006"/><circle cx="150" cy="115" r="26" fill="#ffffff55"/><path d="M95 205 Q150 130 205 205Z" fill="#ffffff44"/><text x="150" y="262" text-anchor="middle" font-size="24" font-weight="800" fill="#fff" font-family="Georgia">${esc((field('slogan', C.slogan) || 'Tu eslogan aquí').slice(0, 26))}</text><text x="150" y="330" text-anchor="middle" font-size="30" font-weight="900" fill="#fff" letter-spacing="3">${esc(g.defs[g.pid].short)}</text><text x="150" y="356" text-anchor="middle" font-size="14" fill="#fffd">${esc(g.player.name)}</text></svg>`)}
    ${panel('Programa electoral', `<p class="muted">Elige postura por tema. Se convierte en promesas registradas al presentar el programa. Encaje con la opinión pública: <b>${ps >= 0 ? 'bueno' : 'flojo'} (${f1(ps * 100)})</b></p><div class="prog">${TOPICS.map(t => { const v = C.program[t.id] || 0; return `<div class="pg"><span>${esc(t.label)}</span><div class="seg sm">${[[-1, 'Menos'], [0, '—'], [1, 'Más']].map(([k, l]) => `<button class="${v === k ? 'on' : ''}" data-a="cp-prog" data-t="${t.id}" data-v="${k}">${l}</button>`).join('')}</div></div>`; }).join('')}</div>`)}</div>`;
  }
  return `<div class="row between">${tabs('cp', tb, [['actos', '🎤 Actos'], ['pres', '💶 Presupuesto'], ['marca', '🎨 Marca y programa']])}${status}</div>${body}`;
}

Object.assign(H, {
  'cp-sel': d => { S.ui.f.act = d.id; rerender(); },
  'cp-prov': (d, el) => { S.ui.f.prov = el.value; },
  'cp-run': () => act((g, r) => {
    const id = field('act', 'mitin'), A = ACTS[id];
    if (g.elections.next[0] && g.elections.next[0].t - g.t === 0) { toast('Hoy es la jornada electoral.', 'warn'); return; }
    const prov = A.city ? field('prov', 'madrid') : null;
    if (id === 'mitin') { startRally(g, r, { prov: prov || 'madrid', venue: 'pabellon' }); return; }
    const rep = runAct(g, r, id, prov);
    S.ui.result = { title: A.label + (rep.prov ? ' en ' + rep.prov : ''), text: rep.att ? `Asistencia: ${fmtN(rep.att)} personas. ${rep.notes.join(' ')}` : rep.notes.join(' ') || 'Acto completado sin incidencias.', fx: rep.fx, bad: !!rep.incident };
    advanceMins(g, r, A.mins);
    if (id === 'mitin' && !rep.incident) S.ui.afterResult = (g2, r2) => startPress(g2, r2, 'mitin');
  }),
  'cp-deb': d => act((g, r) => startDebateScene(g, r, d.k)),
  'cp-res': (d, el) => act(g => setReserve(g, d.k, +el.value)),
  'cp-c1': (d, el) => act(g => { g.campaign.c1 = el.value; }),
  'cp-c2': (d, el) => act(g => { g.campaign.c2 = el.value; }),
  'cp-brand': () => act(g => { g.campaign.slogan = (S.ui.f.slogan ?? g.campaign.slogan).trim(); toast('Identidad de campaña guardada.', 'good'); }),
  'cp-prog': d => act(g => { g.campaign.program[d.t] = +d.v; }),
});
import { advance as _adv } from '../../engine/time.js';
function advanceMins(g, r, m) { _adv(g, r, m, { stop: false }); }
