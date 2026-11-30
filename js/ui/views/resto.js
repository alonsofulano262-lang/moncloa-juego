// Agenda, Encuestas, Equipo y Gobierno.
import { S, act, toast, tab, rerender, field } from '../../state.js';
import { H, go, spend } from '../core.js';
import { esc, f1, fmtDate, fmtTime, WD, weekday, fmtK, clamp, sum } from '../../util.js';
import { playerInGov, playerIsPM, applyFx, leaderName, rivalsOf, pdef } from '../../engine/model.js';
import { addAgenda, eName } from '../../engine/time.js';
import { projection } from '../../engine/elections.js';
import { average } from '../../engine/pollsters.js';
import { MINISTERS, AREA_DEF, REFORMS, REFORM, appointMinister, dismissMinister, proposeReform, legacyScore } from '../../engine/gov.js';
import { hemiOrder } from '../../data/parties.js';
import { TOPIC } from '../../data/topics.js';
import { AREAS } from '../../engine/model.js';
import { panel, bar, btn, tabs, chip, avatar, lineChart, hemicycle, seatItems, pchip, dot, stat } from '../components.js';

// ---------- AGENDA ----------
export function agendaView(g) {
  const items = g.agenda.filter(a => !a.done || a.t >= g.t).filter(a => a.t >= g.t).slice(0, 30);
  const byDay = {};
  items.forEach(a => (byDay[a.t] ||= []).push(a));
  const nx = g.elections.next.slice(0, 3);
  return `<div class="cols2">${panel('Agenda', Object.entries(byDay).map(([t, arr]) => `<div class="day"><h4>${WD[weekday(+t)]} ${fmtDate(+t, true)}${+t === g.t ? ' · hoy' : ''}</h4>${arr.map(a => `<div class="ag ${a.mand ? 'mand' : ''} ${a.type}"><span class="hr">${fmtTime(a.m)}</span><b>${esc(a.title)}</b>${a.mand ? '<em>obligatorio</em>' : ''}${a.soft && !a.done && a.t === g.t ? btn('Acudir', 'ag-attend', { id: a.id }, { cls: 'mini primary' }) : a.done ? '<em class="okt">hecho</em>' : ''}</div>`).join('')}</div>`).join('') || '<p class="muted">Agenda vacía.</p>')}
  <div>${panel('Calendario electoral', nx.map(e => `<div class="ra"><b>${eName(e.type)}</b><small>${fmtDate(e.t)} · en ${Math.max(0, e.t - g.t)} días</small></div>`).join('') || '<p class="muted">Sin elecciones previstas.</p>')}
  ${panel('Programar', `<p class="muted">Añade compromisos a tu agenda (se te avisará a la hora indicada).</p><div class="acts">${[['reunion', '🤝', 'Reunión de partido'], ['rueda', '🎙️', 'Rueda de prensa'], ['tv', '📺', 'Entrevista TV'], ['radio', '📻', 'Entrevista radio']].map(([k, i, n]) => `<button class="act" data-a="ag-add" data-k="${k}"><span class="ai">${i}</span><b>${n}</b><small>mañana, 11:00</small></button>`).join('')}</div>`)}
  ${panel('Urgencias', g.crises.map(c => `<div class="ru"><b>${esc(c.title)}</b><small>gravedad ${Math.round(c.sev)}</small></div>`).join('') + (g.pending.length ? `<p class="warnb">${g.pending.length} asunto(s) esperando tu decisión.</p>` : '') || '<p class="muted">Todo en calma.</p>')}</div></div>`;
}

// ---------- ENCUESTAS ----------
export function encuestasView(g) {
  const A = average(g), me = g.pid, avg = A.avg;
  const rows = Object.keys(avg).sort((a, b) => avg[b] - avg[a]).slice(0, 8);
  const h = g.pollHist.slice(-30), top = rows.slice(0, 6);
  const series = top.map(id => ({ name: g.defs[id].short, color: g.defs[id].color, pts: h.map(x => ({ y: x.p[id] ?? 0 })) }));
  const old = g.pollHist[Math.max(0, g.pollHist.length - 5)].p, dMe = (avg[me] ?? 0) - (old[me] ?? avg[me] ?? 0);
  const [lo, hi] = A.spread(me), pos = rows.indexOf(me) + 1, lead = rows[0] === me ? rows[1] : rows[0], gap = (avg[me] ?? 0) - avg[lead];
  const gen = projection(g), issues = Object.entries(g.issues).sort((a, b) => b[1].sal - a[1].sal).slice(0, 6);
  const und = A.polls.reduce((a, x) => a + x.und, 0) / A.polls.length;
  const pct = v => f1(v).replace('.', ',') + '%';
  const max = Math.max(...rows.map(id => A.spread(id)[1])) * 1.08;
  return `<div class="pl">
   <section class="pl-hero" style="--c:${g.defs[me].color}"><small class="ds-kick">Barómetro de la semana</small>
     <div class="pl-big"><b>${pct(avg[me] ?? 0)}</b><em class="${dMe >= 0 ? 'up' : 'dn'}">${dMe >= 0 ? '▲' : '▼'} ${f1(Math.abs(dMe)).replace('.', ',')} en 4 semanas</em></div>
     <p>${esc(g.defs[me].short)} es la ${pos}.ª fuerza en el promedio de ${A.polls.length} encuestadoras. Según la casa, entre el ${pct(lo)} y el ${pct(hi)}. ${gap >= 0 ? `Saca ${f1(gap).replace('.', ',')} puntos a ${esc(g.defs[lead].short)}` : `A ${f1(-gap).replace('.', ',')} puntos de ${esc(g.defs[lead].short)}`}. Indecisos: en torno al ${Math.round(und)}%.</p>
     <small class="pl-warn">Las encuestas tienen sesgos y margen de error: el resultado real de unas elecciones puede no coincidir con ninguna.</small></section>
   <section class="pl-range"><h3>Promedio y horquilla de las encuestadoras</h3>${rows.map(id => { const [a, b] = A.spread(id); return `<div class="pl-r ${id === me ? 'me' : ''}" style="--c:${g.defs[id].color}"><span>${esc(g.defs[id].short)}</span><div class="pl-t"><i class="rg" style="left:${(a / max) * 100}%;width:${Math.max(0.6, ((b - a) / max) * 100)}%"></i><i class="av" style="left:${(avg[id] / max) * 100}%"></i></div><b>${pct(avg[id])}</b></div>`; }).join('')}</section>
   <section class="pl-houses"><h3>Encuestadoras</h3><table><tr><th>Casa</th>${rows.slice(0, 5).map(id => `<th style="--c:${g.defs[id].color}">${esc(g.defs[id].short)}</th>`).join('')}<th>Muestra</th><th>Error</th><th>Indecisos</th></tr>
     ${A.polls.map(x => `<tr title="${esc(x.P.note)}"><td><b>${esc(x.P.short)}</b><small>${esc(x.P.note)}</small></td>${rows.slice(0, 5).map(id => `<td class="${id === me ? 'me' : ''}">${f1(x.est[id] ?? 0).replace('.', ',')}</td>`).join('')}<td>${x.n.toLocaleString('es-ES')}</td><td>±${f1(x.moe).replace('.', ',')}</td><td>${Math.round(x.und)}%</td></tr>`).join('')}</table></section>
   <section class="pl-trend"><h3>Evolución</h3>${lineChart(series, { fmt: v => f1(v) + '%', xlab: h.map((x, i) => [i, fmtDate(x.t, true).replace(/ de /, ' ')]).filter((_, i) => i % 6 === 0) })}</section>
   <section class="pl-seats"><h3>Si hoy hubiera elecciones</h3>${hemicycle(seatItems(g, gen.seats), { center: 'Proyección' })}</section>
   <section class="pl-issues"><h3>Qué preocupa</h3>${issues.map(([t, v]) => `<div class="pl-i"><span>${esc(TOPIC[t].label)}</span><i style="--p:${Math.round(v.sal * 100)}%"></i><small>${v.mood > 0.15 ? 'piden más actuación' : v.mood < -0.15 ? 'piden recortar' : 'opinión dividida'}</small></div>`).join('')}</section>
  </div>`;
}

// ---------- EQUIPO ----------
export function equipoView(g) {
  const cost = sum(g.team.filter(t => t.hired).map(t => t.cost));
  const EFF = { Comunicación: 'Mejora tus respuestas escritas en ruedas de prensa.', 'Redes sociales': 'Aumenta el alcance y control de tus publicaciones.', Economía: 'Refuerza la gestión económica.', Estrategia: 'Mejora la lectura de encuestas y riesgos.', Campaña: 'Hace más eficaces los actos de campaña.', Negociación: 'Mejora tus ofertas en las mesas de negociación.' };
  return `<div class="cols2">${panel('Tu equipo político', g.team.map(t => `<div class="tm ${t.hired ? 'on' : ''}">${avatar(t.name, '#556', 44)}<div><b>${esc(t.name)}</b><small>${t.role} · estilo ${t.style} · competencia ${t.skill}</small><p>${EFF[t.role]}</p></div>${btn(t.hired ? 'Despedir' : `Contratar (${fmtK(t.cost)}/mes)`, 'eq-toggle', { id: t.id }, { cls: t.hired ? 'bad' : 'primary' })}</div>`).join(''), { right: `<small>Coste: ${fmtK(cost)}/mes</small>` })}
  ${panel('Consejo de asesores', `<p class="muted">Cada asesor tiene su estilo: moderado, agresivo, populista o tecnocrático. No existe una única decisión correcta; consulta el Despacho para ver sus opiniones sobre el asunto del momento.</p>${btn('Ir al despacho', 'go', { v: 'despacho' })}`)}</div>`;
}

// ---------- GOBIERNO ----------
export function gobiernoView(g) {
  const pm = playerIsPM(g), ing = playerInGov(g);
  const tb = tab('gob', 'min');
  const avail = MINISTERS.filter(m => !Object.values(g.gov.ministers).some(x => x.id === m.id));
  let body = '';
  if (tb === 'min') {
    body = `<div class="mins">${AREAS.map(a => { const m = g.gov.ministers[a], A = g.gov.areas[a]; return `<div class="min ${m.scandal ? 'scan' : ''}"><div class="mh"><span>${AREA_DEF[a].ic}</span><b>${AREA_DEF[a].n}</b></div><div class="mn">${avatar(m.name, '#556', 36)}<div><b>${esc(m.name)}</b><small>competencia ${m.skill} · riesgo ${m.risk}</small></div></div><small>Satisfacción</small>${bar(A.sat, { color: A.sat < 40 ? 'var(--bad)' : 'var(--ok)' })}${pm ? `<select data-a="gb-appoint" data-area="${a}"><option value="">Cambiar ministro…</option>${avail.map(x => `<option value="${x.id}">${esc(x.name)} (${x.skill})</option>`).join('')}</select>${btn('Destituir', 'gb-fire', { area: a })}` : ''}</div>`; }).join('')}</div>`;
  } else if (tb === 'ref') {
    body = panel('Reformas aprobadas', g.gov.reforms.slice().reverse().map(r => `<div class="ra"><b>${esc(REFORM[r.id].n)}</b><small>${fmtDate(r.t, true)}${r.side ? ' · ⚠ ' + esc(r.side) : ''}</small></div>`).join('') || '<p class="muted">Ninguna todavía. Preséntalas desde Congreso → Leyes.</p>') + btn('Proponer nuevas leyes', 'go', { v: 'congreso' });
  } else {
    body = panel('Legado presidencial', `<div class="big-n">${legacyScore(g)}</div><p class="muted">Cuanto más duren y mejor funcionen tus reformas, mayor será tu legado.</p>${stat('Desgaste del Gobierno', Math.round(g.gov.wear) + '%')}${stat('Reformas', g.gov.reforms.length)}${stat('Desde', fmtDate(g.gov.since, true))}`);
  }
  return `<div class="gov-h"><div><h2>${esc(g.defs[g.gov.party]?.name || '—')}</h2><p>Presidente: <b>${esc(g.gov.pm)}</b> · ${g.gov.partners.length ? 'coalición con ' + g.gov.partners.map(p => g.defs[p].short).join(', ') : 'en solitario'} · desgaste ${Math.round(g.gov.wear)}%</p></div>${pm ? '' : `<span class="tag">${ing ? 'Tu partido está en el Gobierno' : 'Estás en la oposición: gobierno en la sombra'}</span>`}</div>${tabs('gob', tb, [['min', '👔 Ministros'], ['ref', '📜 Reformas'], ['leg', '🏆 Legado']])}${body}`;
}

Object.assign(H, {
  'ag-add': d => act((g, r) => { const t = g.t + 1; const T = { reunion: 'Reunión de partido', rueda: 'Rueda de prensa', tv: 'Entrevista en televisión', radio: 'Entrevista en radio' }[d.k]; addAgenda(g, { t, m: 11 * 60, type: d.k === 'reunion' ? 'ejecutiva' : 'entrevista', title: T, mins: 60, data: { fmt: d.k } }); toast('Añadido a la agenda de mañana.', 'good'); }),
  'eq-toggle': d => act(g => { const m = g.team.find(t => t.id === d.id); m.hired = !m.hired; if (!m.hired) applyFx(g, { coh: -0.3 }); }),
  'gb-appoint': (d, el) => act((g, r) => { if (!el.value) return; appointMinister(g, d.area, el.value); toast('Nombramiento realizado.', 'info'); }),
  'gb-fire': d => act(g => { dismissMinister(g, d.area); toast('Ministro destituido.', 'warn'); }),
});
