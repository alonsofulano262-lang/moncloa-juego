// Noche electoral: cierre de colegios, sondeos, escrutinio progresivo, reacciones, comparecencias.
import { S, act, toast, rerender } from '../../state.js';
import { H, spend, openScene, closeScene } from '../core.js';
import { esc, f1, fmtDate } from '../../util.js';
import { nightPlan, partialAt, exitPoll, partialWinners } from '../../engine/elections.js';
import { finishGeneral } from '../../engine/elect.js';
import { applyFx, leaderName, rankOf } from '../../engine/model.js';
import { hemicycle, seatItems, bar, btn, backdrop, avatar, tileMap } from '../components.js';
import { hemiOrder } from '../../data/parties.js';
import { fxChips } from '../shell.js';
import { portrait } from '../art.js';

let timer = null;
const stop = () => { clearInterval(timer); timer = null; };

export function startNight(g, r, res) {
  spend(g, r, 150);
  const plan = nightPlan(res, g.seed + g.t);
  const exit = exitPoll(res, g.seed + g.t);
  openScene({ kind: 'night', res, plan, exit, f: 0, speed: 1, phase: 'cierre', log: [], marks: {}, speech: null, fin: null });
}

function tick() {
  const sc = S.scene;
  if (!sc || sc.kind !== 'night' || sc.phase !== 'conteo') { stop(); return; }
  sc.f = Math.min(1, sc.f + 0.0045 * sc.speed);
  const g = S.g, pa = partialAt(sc.res, sc.plan, sc.f, g);
  const mark = (k, th, fn) => { if (sc.f >= th && !sc.marks[k]) { sc.marks[k] = 1; sc.log.unshift({ at: Math.round(pa.pct), text: fn(pa) }); } };
  const lead = pa => Object.keys(pa.seats).sort((a, b) => pa.seats[b] - pa.seats[a])[0];
  mark('a', 0.04, pa => `Primeros datos (${Math.round(pa.pct)}% escrutado): ${g.defs[lead(pa)].short} lidera con ${pa.seats[lead(pa)]} escaños provisionales.`);
  mark('b', 0.25, pa => `${g.defs[lead(pa)].short} mantiene la ventaja; ${g.defs[g.pid].short} proyecta ${pa.seats[g.pid] || 0} escaños.`);
  mark('c', 0.45, pa => `Ambiente en las sedes: ${Object.keys(pa.seats).filter(k => (pa.seats[k] || 0) > (g.parties[k].seats + 6)).map(k => g.defs[k].short).join(', ') || 'contenida expectación'} celebra; en otras sedes, silencio.`);
  mark('d', 0.65, pa => `Cambios en el reparto: voto del CERA y áreas urbanas mueven ${Math.abs((pa.seats[g.pid] || 0) - (sc.res.seats[g.pid] || 0))} escaños.`);
  mark('e', 0.85, pa => `Tendencia en redes: #NocheElectoral supera el millón de menciones (ficticio).`);
  if (sc.f >= 1) { sc.phase = 'final'; stop(); }
  rerenderOverlay();
}
const rerenderOverlay = () => rerender();

/** Reacciones en las sedes: los líderes de los partidos principales según cómo les va el escrutinio. */
function reactions(g, pa, sc) {
  const ids = Object.keys(pa.seats).filter(k => (pa.seats[k] || 0) > 0).sort((a, b) => pa.seats[b] - pa.seats[a]).slice(0, 5);
  if (!ids.includes(g.pid) && (pa.seats[g.pid] || 0) >= 0) ids.splice(4, 1, g.pid);
  const mood = d => (d >= 8 ? ['euforia', 'Euforia en la sede'] : d >= 2 ? ['bien', 'Sonrisas contenidas'] : d > -3 ? ['espera', 'Expectación'] : d > -10 ? ['mal', 'Caras serias'] : ['hundido', 'Silencio en la sede']);
  return `<div class="n-reac">${ids.map((k, i) => { const d = (pa.seats[k] || 0) - g.parties[k].seats, [m, l] = mood(d); return `<div class="nr ${m} ${k === g.pid ? 'me' : ''}" style="--c:${g.defs[k].color};animation-delay:${i * 0.08}s">${portrait(leaderName(g, k), g.defs[k].color, { size: 74, mood: Math.max(-1, Math.min(1, d / 10)) })}<div><b>${esc(g.defs[k].short)}${k === g.pid ? ' · TU SEDE' : ''}</b><small>${esc(l)}</small><em class="${d >= 0 ? 'up' : 'dn'}">${d >= 0 ? '+' : ''}${d} escaños</em></div></div>`; }).join('')}</div>`;
}

export function nightView(g) {
  const sc = S.scene, res = sc.res;
  const pa = sc.phase === 'cierre' ? { seats: {}, share: {}, pct: 0 } : partialAt(res, sc.plan, sc.phase === 'final' ? 1 : sc.f, g);
  const order = hemiOrder(g.defs);
  const top = order.slice().sort((a2, b2) => (pa.seats[b2] || 0) - (pa.seats[a2] || 0));
  const pctC = Math.round(sc.phase === 'final' ? 100 : pa.pct);
  const win = partialWinners(res, sc.plan, sc.phase === 'final' ? 1 : sc.phase === 'cierre' ? 0 : sc.f);
  const leader = top[0], maj = Object.keys(pa.seats).find(k => pa.seats[k] >= 176);
  const fmtp = v => (v || 0).toFixed(1).replace('.', ',') + '%';
  let right = '';
  if (sc.phase === 'cierre') {
    right = `<div class="nres"><h3>20:00 · CIERRAN LOS COLEGIOS</h3><p class="lead">Participación estimada: ${f1(res.turnout)}%. Sondeo a pie de urna (ficticio, con margen de error):</p>
      ${Object.keys(sc.exit).sort((a2, b2) => sc.exit[b2] - sc.exit[a2]).filter(k => sc.exit[k] > 0).slice(0, 8).map(k => `<div class="nrow"><span class="pc" style="background:${g.defs[k].color}">${esc(g.defs[k].short)}</span><span>${Math.max(0, sc.exit[k] - 6)}–${sc.exit[k] + 6}</span><b></b><span></span></div>`).join('')}
      <div class="row end">${btn('▶ Empezar el escrutinio', 'nt-start', {}, { cls: 'primary big' })}</div></div>`;
  } else {
    right = `<div class="nres"><h3>RESULTADOS</h3>${top.filter(k => (pa.seats[k] || 0) > 0 || (pa.share[k] || 0) > 2).slice(0, 7).map(k => { const d = (pa.seats[k] || 0) - g.parties[k].seats; return `<div class="nrow"><span class="pc" style="background:${g.defs[k].color}">${esc(g.defs[k].short)}</span><span>${fmtp(pa.share[k])}</span><b>${pa.seats[k] || 0}</b><span class="dl2 ${d >= 0 ? 'up' : 'down'}">${d >= 0 ? '▲' : '▼'} ${d >= 0 ? '+' : ''}${d}</span></div>`; }).join('')}
      <p class="${maj ? 'maj' : 'muted'}">${maj ? esc(g.defs[maj].short) + ' supera la mayoría absoluta' : 'Mayoría absoluta: 176 escaños'}</p>
      <div class="n-head"><span class="speeds">${[1, 3, 8].map(sp => `<button class="mini ${sc.speed === sp ? 'on' : ''}" data-a="nt-speed" data-v="${sp}">×${sp}</button>`).join('')}${btn('⏩ Saltar', 'nt-skip', {}, { cls: 'mini' })}</span></div>
      <div class="ticker">${sc.log.slice(0, 4).map(l => `<p><em>${l.at}%</em> ${esc(l.text)}</p>`).join('')}</div></div>`;
  }
  let fin = '';
  if (sc.phase === 'final') {
    const rank = Object.keys(res.seats).sort((a2, b2) => res.seats[b2] - res.seats[a2]).indexOf(g.pid) + 1;
    const winner = Object.keys(res.seats).sort((a2, b2) => res.seats[b2] - res.seats[a2])[0];
    const lost = Object.keys(res.seats).filter(k => k !== g.pid && g.parties[k].seats - res.seats[k] > 14);
    const opts = rank === 1 ? [['mano', 'Ofrecer diálogo a todas las fuerzas'], ['rotunda', 'Proclamar una victoria rotunda'], ['humildad', 'Pedir humildad y prudencia']] : [['asumir', 'Felicitar al ganador y asumir el resultado'], ['seguir', 'Anunciar que seguirás al frente'], ['ley', 'Culpar a la ley electoral y al azar']];
    fin = sc.speech ? `<div class="nres"><h3>COMPARECENCIA</h3><p class="lead">${esc(sc.speech)}</p><div class="fxs">${fxChips(sc.speechFx)}</div>${lost.length ? `<p class="muted">Reacciones: ${lost.map(k => esc(leaderName(g, k)) + ' (' + esc(g.defs[k].short) + ') admite un mal resultado').join('; ')}.</p>` : ''}<div class="row end">${btn('Ver consecuencias', 'nt-end', {}, { cls: 'primary big' })}</div></div>` :
      `<div class="nres"><h3>${rank === 1 ? 'HAS GANADO LAS ELECCIONES' : `TU PARTIDO QUEDA ${rank}.º`} — ${res.seats[g.pid] || 0} ESCAÑOS</h3><p class="muted">Gana ${esc(g.defs[winner].short)} con ${res.seats[winner]}. Sales al atril: ¿qué dices?</p><div class="opts">${opts.map(([k, l]) => `<button class="opt" data-a="nt-speech" data-k="${k}">${l}</button>`).join('')}</div></div>`;
  }
  const head = sc.phase === 'cierre' ? 'Se cierran los colegios electorales' : maj ? `${g.defs[maj].short} logra la mayoría absoluta` : leader && (pa.seats[leader] || 0) > 0 ? `${g.defs[leader].short} se impone en el escrutinio` : 'Arranca el recuento';
  const sub = leader && sc.phase !== 'cierre' ? `${leaderName(g, leader)} ${maj ? 'podría gobernar en solitario' : 'podría formar gobierno'} · simulación ficticia` : 'Simulación ficticia: nada de esto es una noticia real';
  return `<div class="scene night sh">${backdrop('noche', g.defs[g.pid].color)}<div class="sc-ui"><div class="sh-top"><span class="sh-badge direct"><i></i>NOCHE ELECTORAL</span><span class="sh-venue">${fmtDate(g.t)}</span><span class="sh-r">Escrutinio: ${pctC}%</span></div>
   <div class="n-grid"><div><div class="nmap">${tileMap(g, p => (win[p.id] ? g.defs[win[p.id]].color : '#26304f'), { label: p => p.n.replace('Illes ', '').slice(0, 3).toUpperCase(), sub: () => '' })}</div></div><div>${right}${fin}<div class="n-hemi">${hemicycle(seatItems(g, pa.seats), { center: sc.phase === 'cierre' ? '350 escaños' : sc.phase === 'final' ? 'Resultado final' : 'Proyección' })}</div></div></div>
   <div class="nlower"><h2>${esc(head)}</h2><p>${esc(sub)}</p></div>${sc.phase === 'cierre' ? `<div class="n-count"><small>CIERRE DE LOS COLEGIOS</small><b>20:00</b><span>Los primeros datos llegan en segundos</span></div>` : `<div class="n-prog"><i style="width:${pctC}%"></i></div>${reactions(g, pa, sc)}`}</div></div>`;
}

Object.assign(H, {
  'nt-start': () => { const sc = S.scene; sc.phase = 'conteo'; stop(); timer = setInterval(tick, 400); tick(); },
  'nt-speed': d => { S.scene.speed = +d.v; },
  'nt-skip': () => { const sc = S.scene; sc.f = 1; sc.phase = 'final'; sc.log.unshift({ at: 100, text: 'Escrutinio al 100%: resultados definitivos.' }); stop(); rerenderOverlay(); },
  'nt-speech': d => act((g, r) => {
    const sc = S.scene, rank = Object.keys(sc.res.seats).sort((a, b) => sc.res.seats[b] - sc.res.seats[a]).indexOf(g.pid) + 1;
    const T = { mano: ['«Gobernaré para todos y llamaré a todas las fuerzas.»', { trust: 2, rep: 1.5 }], rotunda: ['«Los españoles han hablado: queremos cambio y lo vamos a hacer.»', { mob: 2, trust: -1, press: 1.5 }], humildad: ['«Gracias. Toca humildad: nadie tiene todos los votos.»', { rep: 2, cred: 1 }], asumir: ['«Felicito al ganador. Asumimos el resultado y seremos útiles.»', { rep: 2, coh: 1 }], seguir: ['«Seguiré al frente: el partido necesita estabilidad.»', { coh: 1.5, mob: 1 }], ley: ['«Con esta ley electoral los resultados no reflejan la voluntad real.»', { mob: 1, press: 2, rep: -1.5 }] }[d.k];
    sc.speech = T[0]; sc.speechFx = T[1]; applyFx(g, T[1]);
  }),
  'nt-end': () => act((g, r) => {
    stop();
    const sc = S.scene;
    closeScene();
    finishGeneral(g, r, sc.res);
    S.view = 'congreso';
    toast('Elecciones concluidas. Se abre la investidura.', 'urgent');
  }),
});
