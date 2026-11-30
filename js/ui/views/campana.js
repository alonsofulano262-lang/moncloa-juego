// Campaña electoral: actos con coste y riesgo, presupuesto reservado, eslogan, colores, cartel y programa.
import { S, act, toast, tab, rerender, field } from '../../state.js';
import { H, go } from '../core.js';
import { esc, f1, fmtDate, fmtK, fmtN, clamp } from '../../util.js';
import { ico } from '../art.js';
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

const ACT_ICO = { mitin: 'mic', acto: 'bld', visita: 'route', afiliados: 'users', cartel: 'doc', tv: 'tv', digital: 'phone', programa: 'book' };

export function campanaView(g) {
  const C = g.campaign, tb = tab('cp', 'actos') === 'marca' ? 'marca' : 'actos', nx = g.elections.next[0], d = g.defs[g.pid];
  const days = nx ? Math.max(0, nx.t - g.t) : null, worked = PROVS.filter(p => (C.prov[p.id] || 0) > 0).length;
  const slogan = field('slogan', C.slogan), res = Math.round((sloganScore(g) + 0.5) * 66);
  const head = `<header class="sv-h" style="--c:${d.color}"><div><small class="ds-kick">Cuartel de campaña · ${esc(d.short)}</small><h2>${C.active ? 'Campaña oficial' : 'Precampaña'}</h2>
     <p>${nx ? `${esc(eName(nx.type))}: ${fmtDate(nx.t)}, ${days === 0 ? 'hoy' : `dentro de ${days} días`}.` : 'No hay elecciones convocadas.'} ${C.active ? 'Cada acto cuenta al máximo.' : 'Los actos rinden menos hasta que empiece la campaña oficial.'}${C.slogan ? ` <em class="cp-sl">«${esc(C.slogan)}»</em>` : ''}</p></div>
     <div class="sv-k"><span><small>Días</small><b>${days ?? '—'}</b></span><span><small>Caja del partido</small><b class="${g.party.budget < 0 ? 'neg' : ''}">${fmtK(g.party.budget)}</b></span><span><small>Provincias trabajadas</small><b>${worked}</b></span><span><small>Eslogan</small><b>${res}%</b></span></div></header>`;
  const tabsH = `<div class="sv-tabs">${tabs('cp', tb, [['actos', 'Operaciones'], ['marca', 'Marca y programa']])}</div>`;
  let body = '';
  if (tb === 'actos') {
    const sel = field('act', 'mitin'), A = ACTS[sel], prov = field('prov', 'madrid');
    const top = PROVS.slice().sort((x, y) => y.seats - x.seats);
    const acts = Object.entries(ACTS).map(([id, a]) => `<button class="pt-a ${sel === id ? 'on' : ''}" data-a="cp-sel" data-id="${id}">${ico(ACT_ICO[id] || 'spark', 18)}<span><b>${a.label}</b><small>${a.desc}</small></span><em>${fmtK(a.cost)} · ${a.mins >= 60 ? a.mins / 60 + ' h' : a.mins + ' min'}</em><i class="rk ${a.risk >= 0.12 ? '' : 'lo'}">riesgo ${Math.round(a.risk * 100)}%</i></button>`).join('');
    const cites = g.agenda.filter(x => ['debate', 'eleccion'].includes(x.type) && !x.done).map(x => `<div class="gb-r"><time>${fmtDate(x.t, true)}</time><span><b>${esc(x.title)}</b><small>${Math.round(x.m / 60)}:00</small></span></div>`).join('');
    const pres = PROVS.filter(p => (C.prov[p.id] || 0) > 0).sort((x, y) => C.prov[y.id] - C.prov[x.id]).slice(0, 10).map(p => `<div class="cp-pv"><span>${esc(p.n)}<small>${p.seats} escaños</small></span><i><b style="width:${clamp((C.prov[p.id] * 100) / 18 * 100, 2, 100)}%;background:${d.color}"></b></i><em>+${(C.prov[p.id] * 100).toFixed(1).replace('.', ',')}%</em></div>`).join('');
    body = `<section class="cp-acts"><h3>Planificar un acto</h3>${acts}</section>
     <section class="cp-go"><h3>${ico(ACT_ICO[sel] || 'spark', 16)} ${A.label}</h3><p>${A.desc}</p>
       <div class="cp-fx"><span><small>Coste</small><b>${fmtK(A.cost)}</b></span><span><small>Duración</small><b>${A.mins >= 60 ? A.mins / 60 + ' h' : A.mins + ' min'}</b></span><span><small>Riesgo de imprevisto</small><b class="${A.risk >= 0.12 ? 'neg' : ''}">${Math.round(A.risk * 100)}%</b></span></div>
       ${A.city ? `<label class="fl">Dónde<select data-a="cp-prov">${top.map(p => `<option value="${p.id}" ${prov === p.id ? 'selected' : ''}>${esc(p.n)} · ${p.seats} escaños${C.prov[p.id] ? ' · ya +' + (C.prov[p.id] * 100).toFixed(1) + '%' : ''}</option>`).join('')}</select></label>` : ''}
       <button class="cc-go cp-run" data-a="cp-run" ${canAfford(g, sel) ? '' : 'disabled'}>${canAfford(g, sel) ? `Realizar ${A.label.toLowerCase()}` : 'No hay fondos suficientes'}</button>
       <small class="muted">Puede llover, puede haber protestas o fallar la organización. Y lo que digas se publicará.</small></section>
     <section class="cp-cal"><h3>Debates y citas</h3>${cites || '<p class="sv-empty">Aún no hay debates fijados. Se programan al empezar la campaña oficial.</p>'}
       <h4 class="sv-sub">Ensayar un debate</h4>${Object.entries(FORMATS).filter(([k]) => ['dos', 'multi', 'entrevista', 'parlamentario'].includes(k)).map(([k, f]) => `<button class="pt-a" data-a="cp-deb" data-k="${k}">${ico('tv', 18)}<span><b>${f.label}</b><small>${f.desc}</small></span><em>${f.viewers} M</em><i></i></button>`).join('')}</section>
     <section class="cp-ter"><h3>Presencia territorial</h3>${pres || '<p class="sv-empty">Todavía no has hecho campaña en ninguna provincia. Las que más escaños reparten son Madrid, Barcelona, Valencia, Alicante y Sevilla.</p>'}</section>
     <section class="cp-fund"><h3>Reserva de fondos</h3><p class="muted">Aparta dinero por partidas; cada acto gasta primero su reserva. Caja disponible: <b>${fmtK(g.party.budget)}</b>.</p>${Object.entries(CATS).map(([k, l]) => `<label class="ec-al"><span>${l}</span><input type="range" min="0" max="${Math.max(600, Math.round((C.reserve[k] || 0) + g.party.budget))}" step="10" value="${C.reserve[k] || 0}" data-a="cp-res" data-k="${k}" data-out="o-res-${k}"><output id="o-res-${k}">${fmtK(C.reserve[k] || 0)}</output></label>`).join('')}</section>`;
  } else {
    const ps = programScore(g);
    body = `<section class="cp-brand"><h3>Identidad de campaña</h3><div class="cp-bw"><div><label class="fl">Eslogan<input data-b="slogan" value="${esc(slogan)}" maxlength="60" placeholder="Ej.: Vivienda digna, futuro posible"></label>
      <div class="grid2"><label class="fl">Color principal<input type="color" data-a="cp-c1" value="${C.c1}"></label><label class="fl">Color secundario<input type="color" data-a="cp-c2" value="${C.c2}"></label></div>
      <p class="muted">Resonancia del eslogan con lo que preocupa ahora: <b>${res}%</b>. Funciona mejor si nombra un problema real y una promesa concreta.</p>
      <button class="cc-go" data-a="cp-brand">Guardar identidad</button></div>
      <svg class="poster" viewBox="0 0 300 380"><defs><linearGradient id="pg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${C.c1}"/><stop offset="1" stop-color="${C.c2}"/></linearGradient></defs><rect width="300" height="380" rx="4" fill="url(#pg)"/><rect x="0" y="230" width="300" height="150" fill="#0005"/><circle cx="150" cy="118" r="34" fill="#ffffff44"/><path d="M80 230 Q150 120 220 230Z" fill="#ffffff33"/><text x="150" y="272" text-anchor="middle" font-size="22" font-weight="700" fill="#fff" font-family="Georgia">${esc((slogan || 'Tu eslogan aquí').slice(0, 28))}</text><text x="150" y="330" text-anchor="middle" font-size="30" font-weight="900" fill="#fff" letter-spacing="3">${esc(d.short)}</text><text x="150" y="356" text-anchor="middle" font-size="14" fill="#fffd">${esc(g.player.name)}</text></svg></div></section>
    <section class="cp-prog"><h3>Programa electoral</h3><p class="muted">Elige postura en cada tema. Al presentarlo, se convierte en promesas que te recordarán. Encaje con la opinión pública: <b class="${ps >= 0 ? 'pos' : 'neg'}">${ps >= 0 ? 'bueno' : 'flojo'}</b>.</p><div class="prog">${TOPICS.map(t => { const v = C.program[t.id] || 0; return `<div class="pg"><span>${esc(t.label)}</span><div class="seg sm">${[[-1, 'Menos'], [0, '—'], [1, 'Más']].map(([k, l]) => `<button class="${v === k ? 'on' : ''}" data-a="cp-prog" data-t="${t.id}" data-v="${k}">${l}</button>`).join('')}</div></div>`; }).join('')}</div></section>`;
  }
  return `<div class="sv cp ${tb}">${head}${tabsH}${body}</div>`;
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
