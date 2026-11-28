// Escena de ruedas de prensa, entrevistas y mítines.
import { S, act, rerender, toast } from '../../state.js';
import { H, spend, openScene, closeScene } from '../core.js';
import { esc, f1, trunc } from '../../util.js';
import { portrait } from '../art.js';
import { followUp, buildQuestions, optionsFor, answerOption, answerCustom, answerSpecial, SPECIALS, sumFx } from '../../engine/press.js';
import { OUTLET } from '../../data/content.js';
import { TOPIC } from '../../data/topics.js';
import { backdrop, btn, avatar, chip, sceneHud } from '../components.js';
import { ico } from '../art.js';
import { fxChips } from '../shell.js';

export const FMT = {
  rueda: { label: 'Rueda de prensa', bd: 'rueda', n: 4, mins: 55, where: 'Sala de prensa' }, tv: { label: 'Entrevista en televisión', bd: 'plato', n: 4, mins: 70, where: 'Plató de Nacional TV' },
  larga: { label: 'Entrevista larga en televisión', bd: 'plato', n: 7, mins: 100, where: 'Plató de Nacional TV' },
  control: { label: 'Sesión de control', bd: 'congreso', n: 4, mins: 90, where: 'Congreso de los Diputados' },
  radio: { label: 'Entrevista en radio', bd: 'radio', n: 4, mins: 60, where: 'Estudio de Radio Ágora' }, calle: { label: 'Entrevista callejera', bd: 'calle', n: 3, mins: 30, where: 'A pie de calle' },
  mitin: { label: 'Discurso en el mitin', bd: 'mitin', n: 3, mins: 40, where: 'Pabellón del mitin' },
};

export function startPress(g, r, fmt = 'rueda') {
  const F = FMT[fmt];
  const qs = buildQuestions(g, r, F.n, fmt === 'mitin' ? 'mitin' : fmt);
  spend(g, r, F.mins);
  openScene({ kind: 'press', fmt, qs, i: 0, phase: 'ask', opts: optionsFor(g, qs[0], r), res: null, results: [], clar: null, usedClar: false });
}

const VIEWERS = { rueda: 0.8, tv: 2.3, larga: 2.3, radio: 0.4, calle: 0.12, control: 1.1, mitin: 0.6 };
export function pressView(g) {
  const sc = S.scene, F = FMT[sc.fmt], q = sc.qs[sc.i];
  const accent = g.defs[g.pid].color, inst = sc.fmt === 'control';
  const view = ((VIEWERS[sc.fmt] || 0.5) * (0.5 + g.player.pop / 100)).toFixed(1).replace('.', ',');
  const last = g.stories[g.stories.length - 1];
  let body = '';
  if (sc.phase === 'ask') {
    const ol = q.outlet ? OUTLET[q.outlet] : null;
    const sub = `${sc.clar ? `<p class="clar">${esc(sc.clar)}</p>` : ''}${q.type === 'insistencia' ? '<span class="tag">REPREGUNTA</span>' : q.type === 'detalle' ? '<span class="tag">PIDE DETALLES</span>' : q.type === 'ataque' ? '<span class="tag">INSISTE</span>' : ''}`;
    const free = `<textarea data-b="pr.custom" placeholder="O escribe tu propia respuesta…" rows="1">${esc(S.ui.f['pr.custom'] || '')}</textarea>${btn('Responder', 'pr-custom', {}, { cls: 'primary' })}<button class="mini ${sc.timer ? 'on' : ''}" data-a="pr-timer">Temporizador</button>${SPECIALS.filter(([k]) => !(k === 'aclarar' && sc.usedClar)).map(([k, l]) => `<button class="mini" data-a="pr-special" data-k="${k}">${l}</button>`).join('')}${sc.timer ? '<div class="timer"><div id="ptbar" style="width:100%"></div></div>' : ''}`;
    body = sceneHud({ badge: inst ? 'SESIÓN EN CURSO' : 'EN DIRECTO', kind: inst ? 'inst' : 'direct', venue: `${ico(inst ? 'bld' : 'mic', 15)} ${esc(F.where)}`, chan: esc(q.outletName || ''), right: `Pregunta ${Math.min(sc.i + 1, sc.qs.length)}/${sc.qs.length} <span class="vw">${ico('user', 14)} ${view} M</span>`, who: `<span class="qp">${portrait(q.who, ol?.color || '#667', { size: 30, ring: false })}</span> ${esc(q.who)}${q.hostile > 0.5 ? ' · tono hostil' : ''}`, q: esc(q.text), sub, opts: sc.opts.map((o, i) => ({ a: 'pr-opt', d: { i }, t: esc(o.label) + (o.trade ? `<span class="trade"><em class="up">▲ ${esc(o.trade.pro)}</em><em class="dn">▼ ${esc(o.trade.con)}</em></span>` : '') })), free, ticker: esc(last?.title || 'Sin novedades') });
  } else if (sc.phase === 'react') {
    const R = sc.res;
    body = `<div class="react"><p class="quote">${esc(trunc(R.quote, 220))}</p><p class="beat">${esc(R.beats[0].text)}</p>
      <div class="heads">${R.heads.map((h, i) => `<div class="head-card" style="--c:${h.color};animation-delay:${i * 0.25}s"><small>${esc(h.outlet)} · ficticio</small><b>${esc(h.text)}</b></div>`).join('')}</div>
      <div class="posts">${R.posts.slice(0, 3).map((p, i) => `<div class="mini-post ${p.sentiment > 0 ? 'pos' : p.sentiment < 0 ? 'neg' : ''}" style="animation-delay:${0.6 + i * 0.3}s"><b>${esc(p.name)}</b> <small>${esc(p.handle)}</small><p>${esc(trunc(p.text, 140))}</p></div>`).join('')}</div>
      <div class="row end">${R.end ? btn('Terminar', 'pr-next', {}, { cls: 'primary' }) : btn(sc.i + 1 < sc.qs.length ? 'Siguiente pregunta →' : 'Terminar', 'pr-next', {}, { cls: 'primary' })}</div></div>`;
  } else {
    const tot = sumFx(sc.results.map(x => x.fx));
    body = `<div class="react"><h2>Balance de la comparecencia</h2><p class="lead">Así queda tras tus ${sc.results.length} respuestas. Los efectos se desvelan ahora, no antes.</p><div class="fxs">${fxChips(tot)}</div>
      ${sc.results.map(x => `<div class="head-card" style="--c:${x.heads[0].color}"><small>${esc(x.heads[0].outlet)} · ficticio</small><b>${esc(x.heads[0].text)}</b></div>`).join('')}<div class="row end">${btn('Cerrar', 'pr-close', {}, { cls: 'primary' })}</div></div>`;
  }
  return `<div class="scene sh">${backdrop(F.bd, accent)}<div class="sc-ui">${sc.phase === 'ask' ? body : `<div class="sc-body">${body}</div>`}</div></div>`;
}

let tmr = null;
const stopT = () => { clearInterval(tmr); tmr = null; };
const startT = () => {
  stopT();
  tmr = setInterval(() => {
    const sc = S.scene; if (!sc || sc.kind !== 'press' || sc.phase !== 'ask' || !sc.timer) { stopT(); return; }
    const left = Math.max(0, 30 - (Date.now() - sc.t0) / 1000);
    const b = document.getElementById('ptbar'); if (b) b.style.width = (left / 30) * 100 + '%';
    if (left <= 0) { stopT(); toast('Se agota el tiempo: te quedas en silencio.', 'warn'); H['pr-special']({ k: 'silencio' }); }
  }, 250);
};
const afterAnswer = (sc, res) => { sc.res = res; sc.results.push(res); sc.phase = 'react'; };
Object.assign(H, {
  'pr-opt': d => act((g, r) => { const sc = S.scene; afterAnswer(sc, answerOption(g, r, sc.qs[sc.i], sc.opts[+d.i])); }),
  'pr-custom': () => act((g, r) => {
    const sc = S.scene, t = (S.ui.f['pr.custom'] || '').trim();
    if (t.length < 4) { toast('Escribe una respuesta algo más larga.', 'warn'); return; }
    S.ui.f['pr.custom'] = ''; afterAnswer(sc, answerCustom(g, r, sc.qs[sc.i], t));
  }),
  'pr-special': d => act((g, r) => {
    const sc = S.scene, res = answerSpecial(g, r, sc.qs[sc.i], d.k);
    if (res.clarify && !res.tone) { sc.clar = res.clarify; sc.usedClar = d.k === 'aclarar' ? true : sc.usedClar; if (d.k === 'rectificar') toast(res.clarify, 'warn'); return; }
    afterAnswer(sc, res);
  }),
  'pr-next': () => act((g, r) => {
    const sc = S.scene;
    const fu = sc.res.end ? null : followUp(g, r, sc.qs[sc.i], sc.res);
    if (fu && sc.qs.length < FMT[sc.fmt].n + 2) sc.qs.splice(sc.i + 1, 0, fu);
    if (sc.res.end || sc.i + 1 >= sc.qs.length) { sc.phase = 'end'; stopT(); return; }
    sc.i++; sc.phase = 'ask'; sc.clar = null; sc.usedClar = false; sc.opts = optionsFor(g, sc.qs[sc.i], r); sc.t0 = Date.now(); if (sc.timer) startT();
  }),
  'pr-timer': () => { const sc = S.scene; sc.timer = !sc.timer; sc.t0 = Date.now(); if (sc.timer) startT(); else stopT(); rerender(); },
  'pr-close': () => { stopT(); closeScene(); },
});
