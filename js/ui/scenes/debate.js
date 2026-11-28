// Escena de debate televisado con memoria, réplicas e interrupciones.
import { S, act, toast } from '../../state.js';
import { H, spend, openScene, closeScene } from '../core.js';
import { esc, f1, trunc } from '../../util.js';
import { FORMATS, startDebate, moderatorLine, debateOptions, debateAnswer, replicaOptions, debateReplica, debateEnd } from '../../engine/debate.js';
import { TOPIC } from '../../data/topics.js';
import { backdrop, btn, avatar, bar, sceneHud } from '../components.js';
import { portrait } from '../art.js';
import { figure, hasFigure } from '../characters.js';
import { makeReactions, analyze } from '../../engine/social.js';
import { clamp } from '../../util.js';
import { fxChips } from '../shell.js';
import { leaderName } from '../../engine/model.js';

let timer = null;
const stop = () => { clearInterval(timer); timer = null; };

export function startDebateScene(g, r, format = 'dos', secs = 30, rival = null) {
  const st = startDebate(g, r, { format, secs, rival });
  spend(g, r, 100);
  openScene({ kind: 'debate', st, phase: 'q', opts: debateOptions(g, st, r), last: null, end: null, t0: Date.now(), secs });
  startTimer();
}
function startTimer() {
  stop();
  timer = setInterval(() => {
    const sc = S.scene; if (!sc || sc.kind !== 'debate' || sc.phase !== 'q') { stop(); return; }
    const left = Math.max(0, sc.secs - (Date.now() - sc.t0) / 1000);
    const el = document.getElementById('tbar'); if (el) el.style.width = (left / sc.secs) * 100 + '%';
    const tx = document.getElementById('ttxt'); if (tx) tx.textContent = Math.ceil(left) + ' s';
    if (left <= 0) { stop(); H['db-timeout'](); }
  }, 250);
}

export function debateView(g) {
  const sc = S.scene, st = sc.st, F = st.F;
  const tp = TOPIC[st.topics[Math.min(st.idx, st.topics.length - 1)]];
  const cand = [g.pid, ...st.rivals];
  const stage = `<div class="podiums">${cand.map(id => `<div class="pod ${id === g.pid ? 'me' : ''}" style="--c:${g.defs[id].color}">${hasFigure(leaderName(g, id), 'body') ? figure(leaderName(g, id), { view: 'body', act: 'debate', expr: id === g.pid ? (st.audience > 58 ? 'confianza' : st.audience < 40 ? 'preocupacion' : 'seriedad') : (st.scores[id] > st.scores[g.pid] ? 'confianza' : 'preocupacion'), speaking: id === g.pid ? sc.phase === 'q' : sc.phase === 'replica', color: g.defs[id].color, height: 150 }) : portrait(leaderName(g, id), g.defs[id].color, { size: 84, mood: 0.1 })}<b>${esc(leaderName(g, id))}</b><small>${esc(g.defs[id].short)}</small></div>`).join('')}</div>`;
  const aud = `<div class="aud"><span>Público</span>${bar(st.audience, { color: st.audience >= 50 ? 'var(--ok)' : 'var(--bad)' })}<b>${Math.round(st.audience)}%</b></div>`;
  let body = '';
  if (sc.phase === 'q') {
    const free = `<textarea data-b="db.custom" rows="1" placeholder="O escribe tu intervención…">${esc(S.ui.f['db.custom'] || '')}</textarea>${btn('Intervenir', 'db-custom', {}, { cls: 'primary' })}<div class="timer"><div id="tbar" style="width:${Math.max(0, 100 - ((Date.now() - sc.t0) / 1000 / sc.secs) * 100)}%"></div><span id="ttxt">${sc.secs} s</span></div>`;
    body = sceneHud({ badge: 'DEBATE ELECTORAL', kind: 'deb', venue: esc(F.label), right: `Turno ${Math.min(st.idx + 1, st.rounds)}/${st.rounds} · ${esc(tp.label)}`, who: 'Moderadora', q: esc(moderatorLine(g, st)), opts: sc.opts.map((o, i) => ({ a: 'db-opt', d: { i }, t: `${esc(o.label)} <em>${{ firme: 'Propuesta', datos: 'Datos', empatico: 'Emoción', ataque: 'Ataque', pregunta: 'Pregunta', acuerdo: 'Pacto', humor: 'Humor' }[o.tone]}</em>` })), free, ticker: esc(g.stories[g.stories.length - 1]?.title || '') });
  } else if (sc.phase === 'replica') {
    const e = st.round;
    body = `<div class="turn"><p class="quote you"><b>Tú:</b> ${esc(trunc(e.quote, 200))}</p>${e.lines.map(l => `<p class="quote riv" style="--c:${l.color}"><b>${esc(l.name)} (${esc(l.party)}):</b> ${esc(l.text)}</p>`).join('')}<p class="beat">${esc(e.reaction)}${e.interrupted ? ' · Te interrumpen.' : ''}</p>
    <h4>Turno de réplica</h4><div class="answers">${sc.opts.map((o, i) => `<button class="opt" data-a="db-rep" data-i="${i}">${esc(o.label)}</button>`).join('')}</div></div>`;
  } else {
    const E = sc.end;
    body = `<div class="turn"><h2>Fin del debate</h2><p class="lead">Sondeo ficticio instantáneo: ¿quién ha ganado?</p>
      ${Object.entries(E.share).sort((a, b) => b[1] - a[1]).map(([id, v]) => `<div class="poll-row"><span>${esc(g.defs[id].short)}</span>${bar(v, { color: g.defs[id].color })}<b>${f1(v)}%</b></div>`).join('')}
      <div class="fxs">${fxChips(E.fx)}</div>${E.heads.slice(0, 3).map(h => `<div class="head-card" style="--c:${h.color}"><small>${esc(h.outlet)} · ficticio</small><b>${esc(h.text)}</b></div>`).join('')}<div class="row end">${btn('Cerrar', 'db-close', {}, { cls: 'primary' })}</div></div>`;
  }
  return `<div class="scene">${backdrop('plato', g.defs[g.pid].color)}<div class="sc-ui"><div class="sc-top"><b>${F.label}</b><span>${sc.phase === 'done' ? 'Resultado' : 'Bloque: ' + esc(tp.label)} · ronda ${Math.min(st.idx + 1, st.rounds)}/${st.rounds}</span>${aud}</div>${stage}${sc.react?.length ? `<div class="dreact">${sc.react.slice(-4).map(x => `<p class="${x.sentiment > 0 ? 'pos' : x.sentiment < 0 ? 'neg' : ''}"><b>${esc(x.handle)}</b> ${esc(x.text.slice(0, 90))}</p>`).join('')}</div>` : ''}<div class="${sc.phase === 'q' ? '' : 'sc-body'}">${body}</div></div></div>`;
}

const pushReact = (g, r, sc, e) => { const A = analyze(e.quote); if (!A.topics.length) A.topics = [e.topic]; sc.react = (sc.react || []).concat(makeReactions(g, r, { text: e.quote, A, sentiment: clamp(e.sc, -1, 1), virality: 0.45, polar: 0.4 }).slice(0, 2)).slice(-6); };
Object.assign(H, {
  'db-opt': d => act((g, r) => { const sc = S.scene; stop(); const o = sc.opts[+d.i]; const e = debateAnswer(g, r, sc.st, { tone: o.tone, text: o.label, target: o.target }); pushReact(g, r, sc, e); sc.phase = 'replica'; sc.opts = replicaOptions(g, sc.st, r); }),
  'db-custom': () => act((g, r) => {
    const sc = S.scene, t = (S.ui.f['db.custom'] || '').trim();
    if (t.length < 4) { toast('Escribe una intervención más larga.', 'warn'); return; }
    stop(); S.ui.f['db.custom'] = ''; const e = debateAnswer(g, r, sc.st, { tone: 'libre', text: t }); pushReact(g, r, sc, e); sc.phase = 'replica'; sc.opts = replicaOptions(g, sc.st, r);
  }),
  'db-timeout': () => act((g, r) => { const sc = S.scene; if (!sc || sc.phase !== 'q') return; debateAnswer(g, r, sc.st, { tone: 'evasivo', text: '(Se agota tu tiempo sin una respuesta clara.)' }); sc.phase = 'replica'; sc.opts = replicaOptions(g, sc.st, r); toast('Se te acabó el tiempo.', 'warn'); }),
  'db-rep': d => act((g, r) => {
    const sc = S.scene, st = sc.st;
    debateReplica(g, r, st, sc.opts[+d.i]);
    if (st.step === 'done') { sc.end = debateEnd(g, r, st); sc.phase = 'done'; }
    else { sc.phase = 'q'; sc.opts = debateOptions(g, st, r); sc.t0 = Date.now(); startTimer(); }
  }),
  'db-close': () => { stop(); closeScene(); },
});
