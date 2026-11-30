// Marco de la partida: HUD permanente, navegación, panel de urgencias y ventanas de acontecimientos.
import { S, act, rerender, toast, saveNow, setSetting } from '../state.js';
import { H, NAV, go, spend, openScene } from './core.js';
import { esc, fmtDate, fmtTime, WD, weekday, f1, fmtK, sgn, fmtN } from '../util.js';
import { roleLabel, playerInGov, rankOf, applyFx, story } from '../engine/model.js';
import { advance, advanceUntilEvent, sleep, eName } from '../engine/time.js';
import { EVENT, resolveEvent } from '../engine/events.js';
import { resolvePactItem, newNegotiation } from '../engine/congress.js';
import { computeElection, finishOther } from '../engine/elect.js';
import { btn, avatar, delta, chip, dot, panel, hemicycle, seatItems } from './components.js';
import { TOPIC } from '../data/topics.js';
import { exportJSON } from '../storage.js';
import { intentModal, phoneView, callModal, dailyModal, openDaily } from './phone.js';
import { talkMenuModal } from './views/escena.js';
import { deskPanel } from './views/despacho_hub.js';
import { ico } from './art.js';
import { resolveSaga, sagaDef } from '../engine/stories.js';
import { startNight } from './scenes/night.js';
import { startPress } from './scenes/press.js';
import { startDebateScene } from './scenes/debate.js';
import { startControl, startBill, startEjecutiva } from './scenes/parl.js';
import { budgetVote } from '../engine/congress.js';
import { guidedModal, chapterModal, finalModal, weekModal } from './guide.js';
import { castModal } from './castui.js';
import { negRoomModal } from './views/negociaciones.js';
import { offerModal, ceremonyModal } from './ranksui.js';
import { castOf, remember } from '../engine/cast.js';

const FXL = { pop: 'Popularidad', cred: 'Credibilidad', rep: 'Reputación', mob: 'Movilización', trust: 'Confianza', press: 'Presión mediática', coh: 'Cohesión interna', poll: 'Voto' };
export const fxChips = fx => Object.entries(FXL).filter(([k]) => fx && Math.abs(fx[k] || 0) >= 0.15).map(([k, l]) => `<span class="fxc ${(k === 'press' ? -fx[k] : fx[k]) > 0 ? 'up' : 'down'}">${l} ${sgn(fx[k], k === 'poll' ? 2 : 1)}</span>`).join('');

/** En quién se puede delegar un compromiso (ninguno si es un debate electoral: ahí tienes que estar tú). */
export function delegateFor(g, it) {
  if (it.type === 'debate') return null;
  const ex = g.party.exec || [], team = (g.team || []).filter(t => t.hired);
  const byRole = { entrevista: team.find(t => t.role === 'Comunicación'), control: ex[1], votacion: ex[0], ejecutiva: ex[0] }[it.type] || ex[0];
  if (!byRole) return null;
  return byRole.who ? { name: byRole.who, role: byRole.n, skill: byRole.skill, cid: 'x:' + byRole.who } : { name: byRole.name, role: 'Asesoría de ' + byRole.role.toLowerCase(), skill: byRole.skill, cid: 'a:' + byRole.id };
}
export function runAgendaItem(g, r, it) {
  const t = it.type;
  if (t === 'control') startControl(g, r);
  else if (t === 'votacion') startBill(g, r, it.data.bill);
  else if (t === 'ejecutiva') startEjecutiva(g, r);
  else if (t === 'entrevista') startPress(g, r, it.data.fmt);
  else if (t === 'debate') startDebateScene(g, r, it.data.format, 30, it.data.rival);
}

export function hud(g) {
  const P = g.player, S0 = g.parties[g.pid], d = g.defs[g.pid];
  const hist = g.pollHist, old = hist[Math.max(0, hist.length - 5)]?.p[g.pid] ?? S0.poll;
  const nx = g.elections.next[0];
  const urgent = g.pending.length + g.crises.length;
  return `<div class="hud-l">${avatar(P.name, d.color, 40)}<div><b>${esc(P.name)}</b><small>${esc(playerInGov(g) && P.leaderOf && g.gov.party === g.pid ? 'Presidente del Gobierno' : roleLabel(P.role))} · ${esc(d.short)}</small></div></div>
  <div class="hud-c"><div class="clock"><b>${WD[weekday(g.t)]} ${fmtDate(g.t, true)}</b><span>${fmtTime(g.m)}</span></div>
    <div class="tc spd">${[[0, 'pause', 'Pausa'], [1, 'play', 'Normal'], [2, 'x2', 'x2'], [5, 'x5', 'x5'], [20, 'x20', 'x20']].map(([s, ic, tt]) => `<button class="sp ${S.clock.speed === s ? 'on' : ''}" data-a="clk" data-s="${s}" title="${tt}">${ic.startsWith('x') ? ic : ico(ic, 16)}</button>`).join('')}<button class="sp wide" data-a="t-event" title="Avanzar hasta el próximo acontecimiento">${ico('ff', 16)}<span>Hasta evento</span></button><button class="sp" data-a="t-day" title="Pasar un día">+1d</button><button class="sp" data-a="t-sleep" title="Dormir hasta mañana">${ico('moon', 16)}</button>${S.clock.speed && (g.pending.length || S.scene) ? '<em class="paused">en pausa</em>' : ''}</div></div>
  <div class="hud-r"><div class="hs"><small>Popularidad</small><b>${Math.round(P.pop)}</b></div><div class="hs"><small>Intención de voto</small><b>${f1(S0.poll)}% ${delta(S0.poll - old, 1)}</b></div><div class="hs"><small>Presupuesto</small><b class="${g.party.budget < 0 ? 'bad' : ''}">${fmtK(g.party.budget)}</b></div>
    <div class="hs ${urgent ? 'alert' : ''}" data-a="go" data-v="agenda" title="Urgencias"><small>Urgentes</small><b>${urgent ? '🔔 ' + urgent : '—'}</b></div>
    <div class="hs menu"><button class="btn" data-a="g-menu">☰</button></div></div>
  ${nx ? `<div class="hud-e">Próximas ${eName(nx.type).toLowerCase()}: <b>${fmtDate(nx.t, true)}</b> (${Math.max(0, nx.t - g.t)} días)${g.campaign.active ? ' · <em>CAMPAÑA</em>' : ''}</div>` : ''}`;
}

export function nav(g) {
  const alert = { congreso: g.congress.phase === 'investidura', redes: false, negociaciones: g.pending.some(p => p.kind === 'pacto'), partido: g.party.coh < 40 };
  return NAV.map(([id, ic, l]) => `<button class="nv ${S.view === id ? 'on' : ''} ${alert[id] ? 'al' : ''}" data-a="go" data-v="${id}"><span>${ico(ic, 22)}</span><em>${l}</em></button>`).join('');
}

export function rail(g) {
  const up = g.agenda.filter(a => !a.done && (a.t > g.t || (a.t === g.t && a.m > g.m))).slice(0, 4);
  return `<div class="rl"><h4>⚡ Urgente</h4>${g.pending.length || g.crises.length ? '' : '<p class="muted">Sin urgencias.</p>'}${g.crises.map(c => `<div class="ru"><b>${esc(c.title)}</b><small>Gravedad ${Math.round(c.sev)} · desde ${fmtDate(c.since, true)}</small><div class="bar"><i style="width:${c.sev}%;background:var(--bad)"></i></div></div>`).join('')}
    ${g.pending.map(p => `<div class="ru al" data-a="open-pending">${p.kind === 'evento' ? esc(EVENT[p.ev].title(g, p.ctx)) : p.kind === 'agenda' ? esc(p.item.title) : p.kind === 'pacto' ? 'Compromiso con ' + esc(g.defs[p.party].short) : p.kind === 'eleccion' ? 'Elecciones' : esc(p.title || 'Aviso')}</div>`).join('')}</div>
  <div class="rl"><h4>📅 Próximamente</h4>${up.map(a => `<div class="ra"><b>${esc(a.title)}</b><small>${WD[weekday(a.t)]} ${fmtDate(a.t, true)} · ${fmtTime(a.m)}</small></div>`).join('') || '<p class="muted">Nada programado.</p>'}</div>
  <div class="rl"><h4>🔥 Tendencias</h4>${g.trends.slice(0, 4).map(t => `<div class="rt"><b>${esc(t.tag)}</b><span>${Math.round(t.vol)}</span></div>`).join('') || '<p class="muted">Sin tendencias.</p>'}</div>
  <div class="rl"><h4>🔔 Avisos</h4>${g.notifs.slice(-4).reverse().map(n => `<div class="rn ${n.kind}">${esc(n.text)}</div>`).join('')}</div>`;
}

// ---------- Ventanas modales (acontecimientos pendientes) ----------
export function modal(g) {
  if (S.ui.result) {
    const R = S.ui.result;
    return `<div class="mdl"><div class="card ${R.bad ? 'bad' : 'good'}"><h2>${esc(R.title)}</h2><p class="lead">${esc(R.text)}</p>${R.extra ? `<p class="extra">${esc(R.extra)}</p>` : ''}<div class="fxs">${fxChips(R.fx)}</div><div class="row end">${btn('Continuar', 'res-ok', {}, { cls: 'primary' })}</div></div></div>`;
  }
  if (S.ui.pg) return budgetModal(g);
  if (S.ui.negRoom) return negRoomModal(g);
  if (S.ui.deskPanel) return deskPanel(g);
  if (S.ui.talkMenu) return talkMenuModal(g);
  if (S.ui.intentOpen) return intentModal(g);
  if (S.ui.phoneOpen) return phoneView(g);
  const p = g.pending[0];
  if (!p) return S.ui.daily ? dailyModal(g) : '';
  if (p.kind === 'capitulo') return chapterModal(g, p);
  if (p.kind === 'semana') return weekModal(g, p);
  if (p.kind === 'oferta') return offerModal(g, p);
  if (p.kind === 'cargo') return ceremonyModal(g, p);
  if (p.kind === 'cast') return `<div class="mdl cs-mdl">${castModal(g, p)}</div>`;
  if (p.kind === 'final') return finalModal(g, p);
  if (p.kind === 'guided') return S.ui.gOpen === p.id ? guidedModal(g, p) : '';
  if (p.kind === 'llamada') return callModal(g, p);
  if (p.kind === 'saga') return sagaModal(g, p);
  const n = g.pending.length > 1 ? `<small class="muted">${g.pending.length - 1} más en cola</small>` : '';
  if (p.kind === 'evento') {
    const ev = EVENT[p.ev];
    const opts = ev.opts.map((o, i) => [o, i]).filter(([o]) => !o.if || o.if(g));
    return `<div class="mdl"><div class="card ev"><div class="evh"><span class="tag">ACONTECIMIENTO</span>${n}</div><h2>${esc(ev.title(g, p.ctx))}</h2><p class="lead">${esc(ev.text(g, p.ctx))}</p><div class="opts">${opts.map(([o, i]) => `<button class="opt" data-a="ev-opt" data-i="${i}">${esc(o.t)}</button>`).join('')}</div><small class="muted">Las consecuencias no se muestran de antemano: decides con incertidumbre.</small></div></div>`;
  }
  if (p.kind === 'agenda') {
    const it = p.item;
    return `<div class="mdl"><div class="card"><div class="evh"><span class="tag">COMPROMISO</span>${n}</div><h2>${esc(it.title)}</h2><p class="lead">${WD[weekday(it.t)]} ${fmtDate(it.t)} · ${fmtTime(it.m)} · duración aprox. ${it.mins || 45} min</p>${it.mand ? '<p class="muted">Faltar tiene un coste en reputación.</p>' : ''}${(() => { const dl = delegateFor(g, it); return dl ? `<p class="muted">Puedes delegarlo en ${esc(dl.name)} (${esc(dl.role)}): ahorras tiempo y cansancio, pero el resultado depende de su capacidad y pierdes exposición.</p>` : ''; })()}<div class="row end">${btn('Acudir', 'ag-go', {}, { cls: 'primary' })}${delegateFor(g, it) ? btn('Delegar en ' + esc(delegateFor(g, it).name.split(' ')[0]), 'ag-del') : ''}${btn('Excusar la asistencia', 'ag-skip')}</div></div></div>`;
  }
  if (p.kind === 'pacto') {
    return `<div class="mdl"><div class="card"><div class="evh"><span class="tag">PACTO</span>${n}</div><h2>${esc(g.defs[p.party].short)} reclama lo acordado</h2><p class="lead">Se cumple el plazo del compromiso «${esc(p.text)}». Ellos recuerdan exactamente lo que prometiste.</p><div class="opts"><button class="opt" data-a="pc-do" data-c="cumplir">Cumplir el compromiso (coste político y presupuestario)</button><button class="opt" data-a="pc-do" data-c="aplazar">Pedir más tiempo (empeora la relación)</button><button class="opt" data-a="pc-do" data-c="incumplir">Incumplir: no hay votos ni dinero</button></div></div></div>`;
  }
  if (p.kind === 'eleccion') {
    return `<div class="mdl"><div class="card"><div class="evh"><span class="tag">ELECCIONES</span></div><h2>${esc(eName(p.etype))}</h2><p class="lead">Se cierran los colegios electorales. ${p.etype === 'generales' ? 'Vive la noche electoral en directo.' : 'Los resultados están a punto de llegar.'}</p><div class="row end">${btn(p.etype === 'generales' ? '📺 Seguir la noche electoral' : 'Ver resultados', 'el-go', {}, { cls: 'primary' })}</div></div></div>`;
  }
  if (p.kind === 'presupuestos') return budgetModal(g);
  if (p.kind === 'noticia') return `<div class="mdl"><div class="card"><div class="evh"><span class="tag">NOTICIA</span>${n}</div><h2>${esc(p.title)}</h2><p class="lead">${esc(p.text)}</p><div class="row end">${btn('Entendido', 'nt-ok', {}, { cls: 'primary' })}</div></div></div>`;
  return '';
}

function sagaModal(g, p) {
  const s = (g.sagas || []).find(x => x.id === p.sid); if (!s) return '';
  const d = sagaDef(s.key), ph = d.phases[s.phase];
  return `<div class="mdl"><div class="card saga"><div class="evh"><span class="tag">HISTORIA</span><div class="chdots">${d.phases.map((x, i) => `<i class="${i < s.phase ? 'done' : i === s.phase ? 'cur' : ''}"></i>`).join('')}</div></div>
   <small class="muted">${esc(d.title)} · capítulo ${s.phase + 1}/${d.phases.length}</small><h2>${esc(ph.name)}</h2><p class="infotag">${esc(ph.tag)}</p><p class="lead">${esc(ph.text(g, s))}</p>
   ${s.log.length ? `<details class="prev"><summary>Lo que has decidido hasta ahora</summary>${s.log.map(l => `<p>· ${esc(l)}</p>`).join('')}</details>` : ''}
   <div class="opts">${ph.opts.map((o, i) => `<button class="opt" data-a="sg-opt" data-i="${i}">${esc(o.t)}</button>`).join('')}</div><small class="muted">Esta historia continuará según lo que decidas.</small></div></div>`;
}

function budgetModal(g) {
  const v = S.ui.pg;
  if (v) return `<div class="mdl"><div class="card"><div class="evh"><span class="tag">PRESUPUESTOS</span></div><h2>${v.ok ? 'El Congreso aprueba los presupuestos' : 'El Congreso rechaza tus presupuestos'}</h2><p class="lead">${v.yes} a favor · ${v.no} en contra · ${v.abs} abstenciones.</p>${hemicycle(require_vote(g, v))}<p class="muted">${v.ok ? 'Tendrás cuentas nuevas el próximo año.' : 'Se prorrogan las cuentas anteriores y crece el desgaste.'}</p><div class="row end">${btn('Continuar', 'pg-ok', {}, { cls: 'primary' })}</div></div></div>`;
  return `<div class="mdl"><div class="card"><div class="evh"><span class="tag">PRESUPUESTOS</span></div><h2>Presupuestos Generales del Estado</h2><p class="lead">Es octubre: toca presentar las cuentas del próximo año. Puedes ajustar las partidas en Gobierno antes de votar. ¿Presentarlos ahora?</p><div class="row end">${btn('Presentar y votar', 'pg-go', {}, { cls: 'primary' })}${btn('Ajustar primero', 'pg-later')}</div></div></div>`;
}
import { voteItems } from './components.js';
const require_vote = (g, v) => voteItems(g, v.by);

Object.assign(H, {
  clk: d => { S.clock.speed = +d.s; rerender(); },
  'sg-opt': d => act((g, r) => {
    const p = g.pending[0]; const sid = p.sid, s = g.sagas.find(x => x.id === sid), name = sagaDef(s.key).title;
    const out = resolveSaga(g, r, sid, +d.i);
    S.ui.result = { title: name, text: out.ended ? out.outcome : out.bad ? 'La decisión sale peor de lo esperado. La historia se complica…' : 'La historia sigue su curso: habrá consecuencias en los próximos días.', bad: out.bad, fx: {} };
  }),
  go: d => go(d.v),
  'open-pending': () => rerender(),
  't-hour': () => act((g, r) => advance(g, r, 60)),
  't-day': () => act((g, r) => { advance(g, r, 1440); openDaily(g); }),
  't-week': () => act((g, r) => { const end = g.t + 7; while (g.t < end && !g.pending.length) advance(g, r, 360); openDaily(g); }),
  't-event': () => act((g, r) => { if (!advanceUntilEvent(g, r, 60)) toast('Dos meses sin acontecimientos: tranquilidad.', 'info'); openDaily(g); }),
  't-sleep': () => act((g, r) => { sleep(g, r); openDaily(g); }),
  'g-menu': () => { S.ui.menu = !S.ui.menu; rerender(); },
  'res-ok': () => { const f = S.ui.afterResult; S.ui.afterResult = null; S.ui.result = null; if (f) act(f); else rerender(); },
  'ev-opt': d => act((g, r) => {
    const p = g.pending[0]; const ev = EVENT[p.ev];
    const out = resolveEvent(g, r, p, +d.i);
    g.pending.shift();
    S.ui.result = { title: ev.title(g, p.ctx), text: out.text, extra: out.extra, bad: out.bad, fx: out.fx };
    advance(g, r, 20, { stop: false });
  }),
  'ag-skip': () => act(g => { const p = g.pending.shift(); if (p.item.mand) { applyFx(g, { rep: -2, pop: -1 }); toast('Excusas tu ausencia, pero se nota.', 'warn'); } }),
  'ag-go': () => act((g, r) => { const p = g.pending.shift(); runAgendaItem(g, r, p.item); }),
  'ag-del': () => act((g, r) => {
    const p = g.pending.shift(), it = p.item, dl = delegateFor(g, it); if (!dl) return;
    it.done = true; const k = dl.skill / 100, good = r.chance(0.35 + k * 0.5);
    const fx = good ? { rep: 0.6 * k, coh: 0.6, fat: -1.5, pop: -0.3 } : { press: 1, rep: -0.5, fat: -1.5, pop: -0.4 };
    applyFx(g, fx); g.stats.delegated = (g.stats.delegated || 0) + 1;
    const c = castOf(g).list[dl.cid]; if (c) remember(g, c, `Le confiaste «${it.title}»${good ? ' y salió bien' : ' y no salió como esperaba'}`, good ? 4 : 1);
    story(g, `${dl.name} sustituye a ${g.player.name} en «${it.title}»`, { type: 'player', tone: good ? 0.1 : -0.2, w: 0.8, party: g.pid });
    S.ui.result = { title: good ? `${dl.name} cumple` : `${dl.name} no convence`, text: good ? `Representa al partido con solvencia en «${it.title}». Tú ganas tiempo para otros asuntos.` : `Su intervención en «${it.title}» pasa sin pena ni gloria y algún medio subraya tu ausencia.`, fx };
  }),
  'ag-attend': d => act((g, r) => { const it = g.agenda.find(a => a.id === d.id); if (it && !it.done) { it.done = true; runAgendaItem(g, r, it); } }),
  'pc-do': d => act((g, r) => { const p = g.pending.shift(); resolvePactItem(g, p.pactId, p.item, d.c); toast(d.c === 'cumplir' ? 'Compromiso cumplido: sube la confianza.' : d.c === 'aplazar' ? 'Pides tiempo.' : 'Has roto lo pactado.', d.c === 'incumplir' ? 'bad' : 'info'); }),
  'el-go': () => act((g, r) => {
    const p = g.pending.shift();
    const res = computeElection(g, r, p.etype);
    if (p.etype === 'generales') startNight(g, r, res);
    else { const o = finishOther(g, r, res, p.etype); S.ui.result = { title: eName(p.etype), text: `Tu partido obtiene el ${f1(res.nat[g.pid])}% de los votos (${o.delta >= 0 ? '+' : ''}${f1(o.delta)} frente a las encuestas).`, extra: p.etype === 'europeas' ? `Escaños europeos: ${res.seats[g.pid] || 0} de 61.` : `Alcaldías en capitales de provincia: ${res.mayorCount[g.pid] || 0}.`, bad: o.delta < 0, fx: { pop: o.delta * 0.8 } }; }
  }),
  'nt-ok': () => act(g => { g.pending.shift(); }),
  'pg-go': () => act((g, r) => { const v = budgetVote(g, r); g.gov.lastBudgetYear = new Date(g.t * 86400000).getUTCFullYear(); g.gov.budgetOK = v.ok; if (!v.ok) g.gov.wear += 4; else g.gov.wear = Math.max(0, g.gov.wear - 3); S.ui.pg = v; }),
  'pg-ok': () => act(g => { S.ui.pg = null; const i = g.pending.findIndex(p => p.kind === 'presupuestos'); if (i >= 0) g.pending.splice(i, 1); }),
  'pg-later': () => act(g => { const i = g.pending.findIndex(p => p.kind === 'presupuestos'); if (i >= 0) g.pending.splice(i, 1); g.flags.pgLater = g.t; }),
});
