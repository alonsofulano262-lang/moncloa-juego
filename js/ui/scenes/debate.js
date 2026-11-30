// Escena de debate televisado con memoria, réplicas e interrupciones.
import { S, act, toast, rerender } from '../../state.js';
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
import { ASSETS } from '../../data/assets.js';
import { RA } from '../audio.js';

let timer = null;
const stop = () => { clearInterval(timer); timer = null; };

export function startDebateScene(g, r, format = 'dos', secs = 30, rival = null) {
  const st = startDebate(g, r, { format, secs, rival });
  spend(g, r, 100);
  const ids = [g.pid, ...st.rivals], raw = Object.fromEntries(ids.map(id => [id, Math.sqrt(g.parties[id].poll + 3)])), tot = ids.reduce((a, id) => a + raw[id], 0);
  st.expect = Object.fromEntries(ids.map(id => [id, (raw[id] / tot) * 100]));
  openScene({ kind: 'debate', st, phase: 'intro', opts: debateOptions(g, st, r), last: null, end: null, t0: Date.now(), secs });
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

// Posiciones de los atriles en la foto del plató (coordenadas relativas a la imagen debate_atriles).
const PODX = { 2: [42.5, 60], 3: [25.3, 42.5, 60], 4: [25.3, 42.5, 60, 79] };
const REACT = d => (d > 0.5 ? ['aplausos', 'APLAUSOS EN EL PLATÓ'] : d > 0.1 ? ['aprobacion', 'MURMULLO DE APROBACIÓN'] : d > -0.3 ? ['silencio', 'SILENCIO EN LA SALA'] : d > -0.8 ? ['murmullos', 'MURMULLOS DE DESAPROBACIÓN'] : ['abucheos', 'ABUCHEOS']);
function sound(kind) {
  if (!S.settings.sound || !RA.begin(0.45)) return;
  const L = { aplausos: { clap: 0.75, cheer: 0.25 }, aprobacion: { clap: 0.3 }, silencio: {}, murmullos: { murmur: 0.45 }, abucheos: { boo: 0.6, murmur: 0.4 } }[kind] || {};
  RA.level({ murmur: 0.22, clap: 0, cheer: 0, boo: 0, ...L });
  clearTimeout(sound.t); sound.t = setTimeout(() => RA.level({ clap: 0, cheer: 0, boo: 0, murmur: 0.18 }), 2600);
}

/** Expectativa frente a resultado y lectura de los asesores, a partir de lo que ha pasado en el debate. */
function verdict(g, sc) {
  const st = sc.st, E = sc.end, exp = st.expect?.[g.pid] ?? 100 / (st.rivals.length + 1), got = E.share[g.pid], d = got - exp;
  const tones = st.log.reduce((a, e) => ((a[e.tone] = (a[e.tone] || 0) + 1), a), {});
  const best = st.log.slice().sort((a, b) => b.delta - a.delta)[0], worst = st.log.slice().sort((a, b) => a.delta - b.delta)[0];
  const adv = (g.team || []).filter(t => t.hired).slice(0, 2);
  const say = t => {
    if (t.style === 'agresivo') return (tones.ataque || 0) >= 2 ? 'Bien: has marcado el terreno. Los nuestros salen movilizados.' : 'Te ha faltado colmillo. Nadie recordará una frase tuya mañana.';
    if (t.style === 'moderado') return (tones.ataque || 0) >= 2 ? 'Demasiada bronca. Los indecisos no premian el ruido.' : 'Tono de presidente. Eso suma entre los que aún no han decidido.';
    if (t.style === 'populista') return best && best.delta > 0.4 ? `El momento viral ha sido en ${TOPIC[best.topic].label}. Hay que moverlo en redes esta noche.` : 'No hay un corte que mover en redes. Mal asunto.';
    return worst && worst.delta < -0.3 ? `El bloque de ${TOPIC[worst.topic].label} ha sido flojo. Prepara mejor esos datos.` : 'Sólido en los datos. Nadie te ha pillado en un renuncio.';
  };
  return `<div class="bc-verd"><div class="bc-exp"><span>Expectativa <b>${f1(exp)}%</b></span><span>Resultado <b>${f1(got)}%</b></span><em class="${d >= 0 ? 'up' : 'dn'}">${d >= 1.5 ? 'Superas las expectativas' : d <= -1.5 ? 'Por debajo de lo esperado' : 'Cumples lo esperado'}</em></div>
    ${adv.map(t => `<p class="bc-adv"><b>${esc(t.name)}</b> <small>${esc(t.role)}</small>«${esc(say(t))}»</p>`).join('')}</div>`;
}

export function debateView(g) {
  const sc = S.scene, st = sc.st, F = st.F;
  const tp = TOPIC[st.topics[Math.min(st.idx, st.topics.length - 1)]];
  const cand = [g.pid, ...st.rivals], xs = PODX[Math.min(4, Math.max(2, cand.length))];
  const e = st.round;
  // Realización: plano medio mientras preguntan; primer plano del rival que replica; plano general con el sondeo al final.
  const focusId = sc.phase === 'replica' && e?.lines?.length ? e.lines[0].rid : null;
  const fi = focusId ? cand.indexOf(focusId) : -1;
  const shot = sc.phase === 'replica' ? 'close' : sc.phase === 'done' || sc.phase === 'intro' ? 'wide' : 'mid';
  const cx = fi >= 0 ? xs[fi] : (xs[0] + xs[xs.length - 1]) / 2;
  // Encuadres calculados sobre la foto: cabezas a ~41% de alto y tapa del atril a 57,6%.
  const spread = (xs[xs.length - 1] - xs[0]) / 100 * 2.41, zMid = Math.max(1.1, Math.min(2.05, 1.6 / (spread + 0.35)));
  const cam = shot === 'close' ? `--z:3.2;--ox:${cx}%;--oy:53.5%` : shot === 'mid' ? `--z:${zMid.toFixed(2)};--ox:${cx}%;--oy:${(41.4 + 35.6 / zMid).toFixed(1)}%` : `--z:1.1;--ox:50%;--oy:50%`;
  const exprOf = id => (id === g.pid ? (st.audience > 58 ? 'confianza' : st.audience < 40 ? 'preocupacion' : 'seriedad') : st.scores[id] > st.scores[g.pid] ? 'confianza' : 'preocupacion');
  const pods = cand.map((id, i) => {
    const nm = leaderName(g, id), spk = id === focusId || (sc.phase === 'q' && id === g.pid);
    const img = hasFigure(nm, 'body') ? figure(nm, { view: 'body', act: 'debate', expr: exprOf(id), speaking: spk, color: g.defs[id].color, height: 300 }) : `<div class="bc-noimg">${portrait(nm, g.defs[id].color, { size: 90, mood: 0.1 })}</div>`;
    return `<div class="bc-pod ${id === g.pid ? 'me' : ''} ${spk ? 'talking' : ''} ${sc.phase === 'intro' ? 'enter' : ''}" style="left:${xs[i]}%;--c:${g.defs[id].color};animation-delay:${0.3 + i * 0.35}s"><div class="bc-fig">${img}</div><span class="bc-plate">${esc(g.defs[id].short)}</span></div>`;
  }).join('');
  const aud = `<div class="bc-aud"><small>PÚBLICO</small><i style="--p:${Math.round(st.audience)}%"></i><b>${Math.round(st.audience)}%</b></div>`;
  const top = `<div class="bc-top"><span class="bc-live"><i></i>EN DIRECTO</span><span class="bc-fmt">${esc(F.label)} · ${sc.phase === 'done' ? 'resultado' : `bloque ${Math.min(st.idx + 1, st.rounds)}/${st.rounds}: ${esc(tp.label)}`}</span>${aud}</div>`;
  let lower = '', panel = '', react = '';
  if (sc.phase === 'intro') {
    const names = cand.map(id => leaderName(g, id)), last = names.pop();
    const line = `Buenas noches y bienvenidos al ${F.label.toLowerCase()}. Esta noche: ${names.join(', ')} y ${last}. ${st.rounds} bloques: ${st.topics.map(t => TOPIC[t].label).join(', ')}. Tiempos medidos y réplica tras cada intervención. Empezamos.`;
    lower = `<div class="bc-l3 mod"><small>MODERADORA · PRESENTACIÓN</small><p class="tw" data-key="dbi-${g.t}" data-full="${esc(line)}">${S.settings.anim ? '' : esc(line)}</p></div>`;
    panel = `<div class="bc-intro">${cand.map((id, i) => `<div class="bc-cand" style="--c:${g.defs[id].color};animation-delay:${0.4 + i * 0.35}s"><b>${esc(leaderName(g, id))}</b><small>${esc(g.defs[id].short)}${id === g.pid ? ' · tú' : ''} · expectativa ${f1(st.expect[id])}%</small></div>`).join('')}${btn('Comenzar el debate', 'db-begin', {}, { cls: 'primary big' })}</div>`;
  } else if (sc.phase === 'q') {
    const surprise = st.surprise === st.idx, ml = moderatorLine(g, st);
    lower = `<div class="bc-l3 mod ${surprise ? 'surprise' : ''}"><small>${surprise ? 'PREGUNTA INESPERADA · ' : ''}MODERADORA</small><p class="tw" data-key="dbq-${st.idx}" data-full="${esc(ml)}">${S.settings.anim ? '' : esc(ml)}</p></div>`;
    panel = `<div class="bc-opts">${sc.opts.map((o, i) => `<button class="bc-o" data-a="db-opt" data-i="${i}"><b>${'ABCD'[i]}</b><span>${esc(o.label)}</span>${o.trade ? `<em class="up">▲ ${esc(o.trade.pro)}</em><em class="dn">▼ ${esc(o.trade.con)}</em>` : ''}</button>`).join('')}</div>
      <div class="bc-free"><textarea data-b="db.custom" rows="1" placeholder="O improvisa tu propia intervención…">${esc(S.ui.f['db.custom'] || '')}</textarea>${btn('Intervenir', 'db-custom', {}, { cls: 'primary' })}<div class="bc-timer"><div id="tbar" style="width:${Math.max(0, 100 - ((Date.now() - sc.t0) / 1000 / sc.secs) * 100)}%"></div><span id="ttxt">${sc.secs} s</span></div></div>`;
  } else if (sc.phase === 'replica') {
    const [rk, rl] = REACT(e.delta);
    const L = e.lines[0];
    react = `<div class="bc-react ${rk}">${rl}</div>${e.interrupted ? '<div class="bc-tension">MOMENTO DE TENSIÓN · te interrumpe</div>' : ''}`;
    lower = `<div class="bc-l3 riv" style="--c:${L.color}"><small>${esc(L.name)} · ${esc(L.party)}</small><p class="tw" data-key="dbr-${st.log.length}" data-full="${esc(L.text)}">${S.settings.anim ? '' : esc(L.text)}</p><span class="you">Tú: «${esc(trunc(e.quote, 120))}»</span>${e.lines.slice(1).map(l => `<span class="more" style="--c:${l.color}"><b>${esc(l.party)}:</b> ${esc(trunc(l.text, 110))}</span>`).join('')}</div>`;
    panel = `<div class="bc-opts rep"><h4>Tu réplica</h4>${sc.opts.map((o, i) => `<button class="bc-o" data-a="db-rep" data-i="${i}"><b>${'ABCD'[i]}</b><span>${esc(o.label)}</span></button>`).join('')}</div>`;
  } else {
    const E = sc.end, won = E.winner === g.pid;
    react = `<div class="bc-react ${won ? 'aplausos' : 'murmullos'}">${won ? 'GANAS EL DEBATE' : `GANA ${esc(g.defs[E.winner].short)}`}</div>`;
    panel = `<div class="bc-end"><div class="bc-poll"><h3>Sondeo instantáneo (ficticio): ¿quién ha ganado?</h3>${Object.entries(E.share).sort((a, b) => b[1] - a[1]).map(([id, v], i) => `<div class="bc-pr" style="--c:${g.defs[id].color};animation-delay:${i * 0.2}s"><span>${esc(leaderName(g, id))}</span><i style="--p:${v.toFixed(1)}%"></i><b>${f1(v)}%</b></div>`).join('')}<div class="fxs">${fxChips(E.fx)}</div>${verdict(g, sc)}</div>
      <div class="bc-heads"><h3>Titulares de mañana</h3>${E.heads.slice(0, 3).map((h, i) => `<div class="bc-h" style="--c:${h.color};animation-delay:${0.6 + i * 0.3}s"><small>${esc(h.outlet)} · ficticio</small><b>${esc(h.text)}</b></div>`).join('')}${btn('Volver al despacho', 'db-close', {}, { cls: 'primary big' })}</div></div>`;
  }
  const feed = sc.react?.length ? `<div class="bc-feed"><small>EN REDES</small>${sc.react.slice(-3).map(x => `<p class="${x.sentiment > 0 ? 'pos' : x.sentiment < 0 ? 'neg' : ''}"><b>${esc(x.handle)}</b> ${esc(trunc(x.text, 90))}</p>`).join('')}</div>` : '';
  return `<div class="scene bc shot-${shot}"><div class="bc-view"><div class="bc-set" style="${cam}"><img class="bc-bg" src="${ASSETS.debate_atriles}" alt="">${pods}</div><div class="bc-vig"></div></div>${top}${react}${feed}<div class="bc-bottom">${lower}${panel}</div><span class="bc-fic">Debate de ficción · declaraciones inventadas</span></div>`;
}

const pushReact = (g, r, sc, e) => { const A = analyze(e.quote); if (!A.topics.length) A.topics = [e.topic]; sc.react = (sc.react || []).concat(makeReactions(g, r, { text: e.quote, A, sentiment: clamp(e.sc, -1, 1), virality: 0.45, polar: 0.4 }).slice(0, 2)).slice(-6); };
Object.assign(H, {
  'db-begin': () => { const sc = S.scene; if (!sc || sc.phase !== 'intro') return; sc.phase = 'q'; sc.t0 = Date.now(); startTimer(); sound('aplausos'); rerender(); },
  'db-opt': d => act((g, r) => { const sc = S.scene; if (!sc || sc.kind !== 'debate' || sc.phase !== 'q' || !sc.opts[+d.i]) return; stop(); const o = sc.opts[+d.i]; const e = debateAnswer(g, r, sc.st, { tone: o.tone, text: o.label, target: o.target }); pushReact(g, r, sc, e); sound(REACT(e.delta)[0]); sc.phase = 'replica'; sc.opts = replicaOptions(g, sc.st, r); }),
  'db-custom': () => act((g, r) => {
    const sc = S.scene, t = (S.ui.f['db.custom'] || '').trim();
    if (t.length < 4) { toast('Escribe una intervención más larga.', 'warn'); return; }
    stop(); S.ui.f['db.custom'] = ''; const e = debateAnswer(g, r, sc.st, { tone: 'libre', text: t }); pushReact(g, r, sc, e); sound(REACT(e.delta)[0]); sc.phase = 'replica'; sc.opts = replicaOptions(g, sc.st, r);
  }),
  'db-timeout': () => act((g, r) => { const sc = S.scene; if (!sc || sc.phase !== 'q') return; debateAnswer(g, r, sc.st, { tone: 'evasivo', text: '(Se agota tu tiempo sin una respuesta clara.)' }); sc.phase = 'replica'; sc.opts = replicaOptions(g, sc.st, r); toast('Se te acabó el tiempo.', 'warn'); }),
  'db-rep': d => act((g, r) => {
    const sc = S.scene; if (!sc || sc.phase !== 'replica' || !sc.opts[+d.i]) return; const st = sc.st;
    debateReplica(g, r, st, sc.opts[+d.i]);
    if (st.step === 'done') { sc.end = debateEnd(g, r, st); sc.phase = 'done'; sound(sc.end.winner === g.pid ? 'aplausos' : 'murmullos'); }
    else { sc.phase = 'q'; sc.opts = debateOptions(g, st, r); sc.t0 = Date.now(); startTimer(); }
  }),
  'db-close': () => { stop(); RA.end(); closeScene(); },
});
