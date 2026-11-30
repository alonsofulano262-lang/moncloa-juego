// Capa guiada de la interfaz: botón contextual de la parte inferior, acontecimientos en barra de diálogo sobre el escenario,
// tarjetas cinemáticas de capítulo y de final, y las vistas de «Documentos» (decisiones y objetivos) y «Calendario» (próximo acontecimiento).
import { S, act, rerender, sfx } from '../state.js';
import { H, go } from './core.js';
import { esc, fmtDate, fmtTime, fmtN, f1, weekday, WD } from '../util.js';
import { ASSETS } from '../data/assets.js';
import { advance } from '../engine/time.js';
import { arcOf, GUIDED, CHAPTERS, resolveGuided, scriptBeat, goalsOf, chapterInfo, legacy, ENDINGS } from '../engine/arc.js';
import { openTalkScene } from './scenes/talk.js';
import { startPress } from './scenes/press.js';
import { startRally } from './scenes/rally.js';
import { startConsejo } from './scenes/extra.js';
import { INTENTS } from '../engine/talk.js';
import { runAgendaItem } from './shell.js';
import { agendaView } from './views/resto.js';
import { ico } from './art.js';
import { RA } from './audio.js';
import { CHALLENGES } from '../engine/week.js';
import { fxChips } from './shell.js';

const LABEL = { control: 'Acudir a la sesión de control', votacion: 'Acudir al Congreso', ejecutiva: 'Reunir a la ejecutiva', entrevista: 'Comenzar entrevista', debate: 'Participar en el debate' };
const ICON = { control: 'scale', votacion: 'scale', ejecutiva: 'users', entrevista: 'mic', debate: 'mic' };

/** Botón principal inferior: siempre indica el siguiente paso. */
export function ctxAction(g) {
  if (S.scene || S.ui.phoneOpen || S.ui.pcMenu || S.ui.trans) return null;
  const p = g.pending[0];
  if (p) return p.kind === 'guided' && S.ui.gOpen !== p.id ? { label: GUIDED[p.gid].label, ic: GUIDED[p.gid].ic, k: 'gd-open', id: p.id } : null;
  const A = arcOf(g);
  if (A.script.length) return { label: A.script.length === 5 ? 'Comenzar jornada' : 'Continuar', ic: 'play', k: 'cx-go' };
  const ag = g.agenda.filter(a => !a.done && a.t === g.t && a.m <= g.m + 240 && LABEL[a.type]).sort((a, b) => a.m - b.m)[0];
  if (ag) return { label: LABEL[ag.type], ic: ICON[ag.type], k: 'cx-agenda', id: ag.id };
  if (g.campaign.active) return { label: 'Continuar campaña', ic: 'mega', k: 'cx-go' };
  return { label: 'Continuar', ic: 'ff', k: 'cx-go' };
}
export function ctxButton(g) {
  const a = ctxAction(g); if (!a) return '';
  return `<button class="ctxbtn" data-a="${a.k}" ${a.id ? `data-id="${a.id}"` : ''}><span class="ci">${ico(a.ic, 22)}</span><b>${esc(a.label)}</b><i class="sh"></i></button>`;
}
/** Clase del velo según el tipo de ventana abierta. */
export function ovKind(g) {
  const p = g.pending[0];
  if (S.ui.phoneOpen) return 'clear';
  if (S.ui.result) return 'dec';
  if (!p) return S.ui.daily ? 'dec' : '';
  if (p.kind === 'llamada') return 'clear';
  if (p.kind === 'capitulo' || p.kind === 'final' || p.kind === 'semana') return 'full';
  if (p.kind === 'cast' || p.kind === 'oferta' || p.kind === 'cargo') return 'full';
  return ['evento', 'agenda', 'pacto', 'saga', 'noticia', 'guided', 'presupuestos'].includes(p.kind) ? 'dec' : '';
}

// ---------- acontecimiento guiado en barra de diálogo ----------
export function guidedModal(g, p) {
  const d = GUIDED[p.gid], who = d.who(g);
  return `<div class="mdl"><div class="card gd"><div class="gdh"><span class="gdav" style="--c:${who.color}">${esc(who.name.split(' ').map(w => w[0]).slice(0, 2).join(''))}</span><div><b>${esc(who.name)}</b><small>${esc(who.role)}</small></div><em>${esc(d.title(g))}</em></div><p class="tw" data-key="gd-${p.id}" data-full="${esc(d.text(g))}" data-say="1">${S.settings.anim ? '' : esc(d.text(g))}</p><div class="gdo">${d.opts.map((o, i) => `<button class="opt" data-a="gd-opt" data-i="${i}">${esc(o.t)}</button>`).join('')}</div><small class="muted">Ficción de la simulación. Las consecuencias no se muestran antes de decidir.</small></div></div>`;
}
const tbl = (g, id) => id;
function launch(g, r, scene, trans, who) {
  const run = () => act((g2, r2) => {
    if (scene === 'press:tv') startPress(g2, r2, 'tv');
    else if (scene === 'rally') startRally(g2, r2, { prov: 'madrid', venue: 'pabellon' });
    else if (scene === 'consejo') startConsejo(g2, r2);
    else if (scene === 'talk' && who && who.pid) openTalkScene(g2, r2, { id: 'p:' + who.pid, name: who.name, role: who.role, color: who.color, pid: who.pid, kind: 'pol' }, Object.keys(INTENTS)[1]);
  });
  S.ui.afterResult = () => { if (trans && S.settings.anim) { S.ui.trans = { id: 'x', title: trans[0], sub: trans[1], key: Math.random() }; sfx('whoosh', 0.35); setTimeout(() => { S.ui.trans = null; run(); }, 1100); rerender(); } else run(); };
}

// ---------- tarjetas cinemáticas ----------
export function chapterModal(g, p) {
  const c = CHAPTERS[p.ch], goals = c.goals(g), sm = p.sum;
  return `<div class="chapcard"><div class="cc-bg"><img src="${ASSETS[c.img] || ASSETS.despacho_fp}" alt=""></div><div class="cc-in">
    ${sm ? `<div class="cc-done"><small>CAPÍTULO ${p.prev} COMPLETADO</small><span>${sm.lines.map(esc).join(' · ')}</span>${sm.legacy ? `<span>Valoración provisional de tu legislatura: <b>${sm.legacy.score}/100</b> · ${esc(sm.legacy.rank)}</span>` : ''}</div>` : ''}
    <small class="cc-n">CAPÍTULO ${c.n} · ${esc(c.tag.toUpperCase())}</small><h1>${esc(c.title)}</h1>
    <p class="tw" data-key="chap-${p.id}" data-full="${esc(c.intro(g))}">${S.settings.anim ? '' : esc(c.intro(g))}</p>
    ${goals.length ? `<ul class="cc-goals">${goals.map((q, i) => `<li style="animation-delay:${1.2 + i * 0.35}s"><i></i>${esc(q.t)}</li>`).join('')}</ul>` : ''}
    <button class="cc-go" data-a="ch-ok">${p.ch === 1 ? 'Empezar' : 'Continuar'} ▸</button><em>Escena de ficción · las personas, cifras y declaraciones son inventadas.</em></div></div>`;
}
export function finalModal(g, p) {
  const A = arcOf(g), e = ENDINGS[p.end], L = legacy(g), rows = Object.entries(L.parts).filter(([, v]) => v !== 0);
  const years = (g.t - g.player.startT) / 365;
  return `<div class="chapcard end"><div class="cc-bg"><img src="${ASSETS[p.end === 'derrota' || p.end === 'liderazgo' || p.end === 'ruptura' ? 'hemiciclo_clasico' : 'moncloa_exterior']}" alt=""></div><div class="cc-in">
   <small class="cc-n">FINAL · ${esc(L.rank.toUpperCase())}</small><h1>${esc(e.title)}</h1><p class="tw" data-key="end-${p.id}" data-full="${esc(e.text(g))}">${S.settings.anim ? '' : esc(e.text(g))}</p>
   <div class="cc-stats"><div><small>Años de carrera</small><b>${f1(years).replace('.', ',')}</b></div><div><small>Mandatos de gobierno</small><b>${A.pmTerms}</b></div><div><small>Mítines</small><b>${g.stats.rallies}</b></div><div><small>Debates</small><b>${g.stats.debates}</b></div><div><small>Votaciones</small><b>${g.stats.votes}</b></div><div><small>Leyes</small><b>${g.laws.length}</b></div></div>
   <div class="cc-legacy"><div class="lg-score"><b>${L.score}</b><small>/100 · ${esc(L.rank)}</small></div><div class="lg-rows">${rows.map(([k, v]) => `<div><span>${esc(k)}</span><i style="--p:${Math.max(0, Math.min(100, Math.abs(v) * 4))}%;${v < 0 ? 'background:var(--bad)' : ''}"></i><b>${v > 0 ? '+' : ''}${Math.round(v)}</b></div>`).join('')}</div></div>
   <div class="cc-btns"><button class="cc-go" data-a="end-free">Seguir en modo libre ▸</button><button class="cc-go alt" data-a="end-new">Nueva partida</button></div><em>Resumen generado con las estadísticas reales de tu partida. Escena de ficción.</em></div></div>`;
}

// ---------- tarjeta semanal: balance, reto y lo que viene ----------
const sgn = v => (v >= 0 ? '+' : '−') + f1(Math.abs(v)).replace('.', ',');
export function weekModal(g, p) {
  const C = CHALLENGES[p.ch], S0 = p.sum, R = p.res;
  return `<div class="wkcard"><div class="wk-bg"><img src="${ASSETS.redaccion_noche || ASSETS.despacho_fp}" alt=""></div><div class="wk-in">
    <small class="wk-n">LUNES · SEMANA ${p.n}</small><h1>${S0.dPoll >= 0.4 ? 'Vas hacia arriba' : S0.dPoll <= -0.4 ? 'La semana se te ha torcido' : 'Todo sigue en el aire'}</h1>
    <div class="wk-row"><div><small>Encuesta</small><b>${f1(S0.poll).replace('.', ',')}%</b><em class="${S0.dPoll >= 0 ? 'up' : 'dn'}">${sgn(S0.dPoll)}</em></div><div><small>Popularidad</small><b>${Math.round(g.player.pop)}</b><em class="${S0.dPop >= 0 ? 'up' : 'dn'}">${sgn(S0.dPop)}</em></div>${S0.head ? `<div class="wk-head"><small>Lo más comentado</small><b>${esc(S0.head)}</b></div>` : ''}</div>
    ${R ? `<div class="wk-res ${R.ok ? 'ok' : 'ko'}"><small>RETO DE LA SEMANA PASADA</small><b>${R.ok ? '✓' : '✗'} ${esc(R.t)}</b><span>${esc(R.txt)}</span><div class="fxs">${fxChips(R.fx)}</div></div>` : ''}
    <div class="wk-cols"><div class="wk-next"><small>LA SEMANA QUE VIENE</small>${p.tz.map((x, i) => `<p style="animation-delay:${0.5 + i * 0.25}s">${ico(x.k, 16)}<span>${esc(x.t)}</span></p>`).join('') || '<p>Semana sin citas fijas: tú marcas la agenda.</p>'}</div>
    <div class="wk-ch"><small>TU RETO PARA ESTA SEMANA</small><b>${esc(C.t(g))}</b><span>Si lo consigues: ${esc(C.winTxt.toLowerCase())}. Si no: ${esc(C.loseTxt.toLowerCase())}.</span></div></div>
    <button class="cc-go" data-a="wk-ok">Empezar la semana ▸</button></div></div>`;
}

// ---------- vistas integradas en los objetos ----------
export function decisionesView(g) {
  const c = chapterInfo(g), goals = goalsOf(g), pend = g.pending.filter(p => p.kind !== 'capitulo' && p.kind !== 'final');
  const ptitle = p => (p.kind === 'guided' ? GUIDED[p.gid].title(g) : p.kind === 'evento' ? p.ev.replace(/_/g, ' ') : p.kind === 'agenda' ? p.item.title : p.kind === 'pacto' ? 'Compromiso pendiente' : p.title || 'Aviso');
  return `<div class="panel"><div class="pb docs-h">${c ? `<small class="chn">CAPÍTULO ${c.n} · ${esc(c.tag.toUpperCase())}</small><h2>${esc(c.title)}</h2><div class="goals">${goals.map(q => `<div class="goal ${q.ok ? 'ok' : ''}"><i>${q.ok ? '✓' : ''}</i><span>${esc(q.t)}</span>${q.prog !== undefined && !q.ok ? `<b style="--p:${Math.round(q.prog * 100)}%"></b>` : ''}</div>`).join('') || '<p class="muted">Sin objetivos concretos en este momento.</p>'}</div>` : ''}</div></div>
   <div class="panel"><div class="pb"><h3>Decisiones pendientes</h3>${pend.length ? pend.map(p => `<div class="dp"><span>${esc(ptitle(p))}</span>${p.kind === 'guided' ? `<button class="btn primary" data-a="gd-open" data-id="${p.id}">Decidir</button>` : '<small class="muted">Se resolverá en cuanto pulses continuar</small>'}</div>`).join('') : '<p class="muted">Nada pendiente. Pulsa el botón de abajo para seguir.</p>'}</div></div>`;
}
export function calendarioView(g) {
  const nx = g.agenda.filter(a => !a.done && (a.t > g.t || (a.t === g.t && a.m >= g.m))).sort((a, b) => a.t - b.t || a.m - b.m)[0], gap = g.elections.next[0];
  const hero = nx ? `<div class="calhero"><span class="ci">${ico(ICON[nx.type] || 'cal', 30)}</span><div><small>PRÓXIMO ACONTECIMIENTO</small><h2>${esc(nx.title)}</h2><p>${WD[weekday(nx.t)]} ${fmtDate(nx.t, true)} · ${fmtTime(nx.m)}${nx.t === g.t ? ' · hoy' : ` · dentro de ${nx.t - g.t} día(s)`}</p></div></div>` : `<div class="calhero"><span class="ci">${ico('cal', 30)}</span><div><small>PRÓXIMO ACONTECIMIENTO</small><h2>${gap ? 'Elecciones: ' + fmtDate(gap.t, true) : 'Nada programado'}</h2><p>${gap ? `Faltan ${Math.max(0, gap.t - g.t)} días.` : 'El juego te presentará nuevas situaciones.'}</p></div></div>`;
  return hero + agendaView(g);
}

// ---------- manejadores ----------
Object.assign(H, {
  'gd-open': d => { const p = d.id ? S.g.pending.find(x => x.id === d.id) : S.g.pending[0]; if (p) { S.ui.gOpen = p.id; sfx('notify', 0.3); rerender(); } },
  'gd-opt': d => act((g, r) => {
    const p = g.pending[0], out = resolveGuided(g, r, p, +d.i); S.ui.gOpen = null;
    S.ui.result = { title: out.title, text: out.text, fx: {}, bad: out.bad };
    if (out.scene) launch(g, r, out.scene, out.trans, out.who);
  }),
  'cx-go': () => act((g, r) => {
    const A = arcOf(g); sfx('whoosh', 0.2);
    if (A.script.length) { advance(g, r, 45, { stop: false }); const p = scriptBeat(g, r); if (p && p.kind === 'guided') S.ui.gOpen = p.id; return; }
    const t0 = g.t; let n = 0; while (!g.pending.length && g.t - t0 < 3 && n++ < 40) advance(g, r, 240);
  }),
  'cx-agenda': d => act((g, r) => { const it = g.agenda.find(a => a.id === d.id); if (it && !it.done) { it.done = true; runAgendaItem(g, r, it); } }),
  'wk-ok': () => act(g => { const i = g.pending.findIndex(x => x.kind === 'semana'); if (i >= 0) g.pending.splice(i, 1); sfx('whoosh', 0.25); }),
  'ch-ok': () => act(g => { const p = g.pending.findIndex(x => x.kind === 'capitulo'); if (p >= 0) g.pending.splice(p, 1); sfx('whoosh', 0.25); }),
  'end-free': () => act(g => { const p = g.pending.findIndex(x => x.kind === 'final'); if (p >= 0) g.pending.splice(p, 1); arcOf(g).free = true; }),
  'end-new': () => H['g-exit'](),
});
