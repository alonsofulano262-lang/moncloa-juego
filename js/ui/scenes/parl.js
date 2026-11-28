// Escenas parlamentarias: sesión de control, votación de iniciativas y comité ejecutivo.
import { S, act, toast, rerender } from '../../state.js';
import { H, spend, openScene, closeScene } from '../core.js';
import { esc, trunc, f1 } from '../../util.js';
import { applyFx, playerInGov, leaderName, ideoDist, rivalsOf, story } from '../../engine/model.js';
import { playerVoteOnBill } from '../../engine/congress.js';
import { TOPIC } from '../../data/topics.js';
import { startPress } from './press.js';
import { backdrop, btn, hemicycle, voteItems, seatItems, avatar } from '../components.js';
import { fxChips } from '../shell.js';
import { figure, hasFigure } from '../characters.js';

export function startControl(g, r) {
  if (playerInGov(g)) { startPress(g, r, 'control'); return; }
  spend(g, r, 90);
  const hot = Object.entries(g.issues).sort((a, b) => b[1].sal - a[1].sal).slice(0, 3).map(x => x[0]);
  openScene({ kind: 'control', hot, phase: 'ask', sel: null, res: null });
}

export function controlView(g) {
  const sc = S.scene, gp = g.defs[g.gov.party];
  let body;
  if (sc.phase === 'ask') {
    body = `<p class="lead">Turno de preguntas al Presidente (${esc(leaderName(g, g.gov.party))}, ${esc(gp.short)}). Elige tema y tono:</p><div class="opts">${sc.hot.map(t => `<button class="opt ${sc.sel?.t === t ? 'on' : ''}" data-a="cs-topic" data-t="${t}">${esc(TOPIC[t].label)} <em>Relevancia ${Math.round(g.issues[t].sal * 100)}%</em></button>`).join('')}</div>
    <div class="opts">${[['ataque', 'Pregunta combativa: «¿Hasta cuándo?»'], ['constructiva', 'Pregunta constructiva: «¿Aceptará nuestra propuesta?»'], ['ironica', 'Pregunta irónica con ingenio']].map(([k, l]) => `<button class="opt ${sc.sel?.k === k ? 'on' : ''}" data-a="cs-tone" data-k="${k}">${l}</button>`).join('')}</div>
    <div class="row end">${btn('Formular la pregunta', 'cs-go', {}, { cls: 'primary', dis: !(sc.sel?.t && sc.sel?.k) })}</div>`;
  } else body = `<div class="react"><p class="quote you"><b>Tú:</b> ${esc(sc.res.q)}</p><p class="quote riv" style="--c:${gp.color}"><b>${esc(leaderName(g, g.gov.party))}:</b> ${esc(sc.res.a)}</p><p class="beat">${esc(sc.res.beat)}</p><div class="fxs">${fxChips(sc.res.fx)}</div><div class="row end">${btn('Cerrar', 'cs-close', {}, { cls: 'primary' })}</div></div>`;
  const gl = leaderName(g, g.gov.party), who = hasFigure(gl, 'body') ? `<div class="parl-who">${figure(gl, { view: 'body', act: 'debate', expr: sc.phase === 'ask' ? 'seriedad' : 'confianza', color: gp.color, height: 400, seated: true })}</div>` : '';
  return `<div class="scene">${backdrop('congreso', g.defs[g.pid].color)}${who}<div class="sc-ui"><div class="sc-top"><b>Sesión de control al Gobierno</b><span>Congreso de los Diputados</span></div><div class="sc-body">${body}</div></div></div>`;
}

export function startBill(g, r, bill) { spend(g, r, 45); openScene({ kind: 'bill', bill, res: null, vote: null }); }
export function billView(g) {
  const sc = S.scene, b = sc.bill, prop = g.defs[b.proposer];
  const close = ideoDist(g.defs[g.pid].ideo, b.ideo) < 0.3;
  let body;
  if (!sc.res) body = `<h2>${esc(b.title)}</h2><p class="lead">Presentada por ${esc(prop.short)}. Tema: ${esc(TOPIC[b.topic].label)}. ${close ? 'Encaja con tu ideología.' : 'Se aleja de tu posición habitual.'}</p>${hemicycle(seatItems(g, Object.fromEntries(Object.keys(g.parties).map(k => [k, g.parties[k].seats]))))}<p class="muted">Tu voto marca la línea de tu grupo (${g.parties[g.pid].seats} escaños). Las contradicciones con lo que dijiste se anotan.</p>
    <div class="row end">${btn('Votar sí', 'bl-vote', { v: 'si' }, { cls: 'primary' })}${btn('Abstenerme', 'bl-vote', { v: 'abs' })}${btn('Votar no', 'bl-vote', { v: 'no' }, { cls: 'bad' })}</div>`;
  else body = `<h2>${sc.res.ok ? 'Aprobada' : 'Rechazada'}: ${esc(b.title)}</h2><p class="lead">${sc.res.yes} sí · ${sc.res.no} no · ${sc.res.abs} abstenciones</p>${hemicycle(voteItems(g, sc.res.by))}<div class="row end">${btn('Cerrar', 'bl-close', {}, { cls: 'primary' })}</div>`;
  return `<div class="scene">${backdrop('congreso', g.defs[g.pid].color)}<div class="sc-ui"><div class="sc-top"><b>Pleno del Congreso</b><span>Votación de iniciativas</span></div><div class="sc-body">${body}</div></div></div>`;
}

export function startEjecutiva(g, r) { spend(g, r, 60); openScene({ kind: 'ejec', res: null }); }
export function ejecView(g) {
  const sc = S.scene;
  const body = sc.res ? `<p class="lead">${esc(sc.res.text)}</p><div class="fxs">${fxChips(sc.res.fx)}</div><div class="row end">${btn('Cerrar', 'ej-close', {}, { cls: 'primary' })}</div>` : `<p class="lead">El comité ejecutivo se reúne en la sede. Cohesión actual: ${Math.round(g.party.coh)}. ${esc(g.party.rival.name)} observa en silencio.</p><div class="opts"><button class="opt" data-a="ej-opt" data-k="consulta">Informar y consultar a la ejecutiva antes de decidir</button><button class="opt" data-a="ej-opt" data-k="anuncio">Dar un golpe de efecto: presentar una nueva iniciativa estrella</button><button class="opt" data-a="ej-opt" data-k="disciplina">Recordar la disciplina de voto y cerrar filas</button></div>`;
  return `<div class="scene">${backdrop('sede', g.defs[g.pid].color)}<div class="sc-ui"><div class="sc-top"><b>Comité ejecutivo</b><span>Sede del partido</span></div><div class="sc-body">${body}</div></div></div>`;
}

Object.assign(H, {
  'cs-topic': d => { S.scene.sel = { ...(S.scene.sel || {}), t: d.t }; rerender(); },
  'cs-tone': d => { S.scene.sel = { ...(S.scene.sel || {}), k: d.k }; rerender(); },
  'cs-go': () => act((g, r) => {
    const sc = S.scene, { t, k } = sc.sel, T = TOPIC[t];
    const ora = 0.7 + g.player.attrs.oratoria / 160;
    const sc0 = (g.issues[t].sal + 0.3) * ora * ({ ataque: 1.1, constructiva: 0.8, ironica: 1.0 }[k]) + r.norm() * 0.35 - (g.player.satur / 200);
    const win = sc0 > 0.75;
    const q = { ataque: `Señor presidente, ¿hasta cuándo va a ignorar el problema de ${T.label}?`, constructiva: `Le ofrecemos una propuesta concreta sobre ${T.label}: ¿está dispuesto a sentarse a negociarla?`, ironica: `Parece que ${T.label} es un asunto que el Gobierno descubre cada vez que hay una encuesta, ¿no cree?` }[k];
    const a = win ? `El Gobierno responde con evasivas sobre ${T.label}, citando "esfuerzos" sin plazos concretos.` : `El presidente contraataca con datos sobre ${T.label} y deja a la oposición sin réplica clara.`;
    const fx = win ? { pop: 1.2 + sc0, press: -0.6, rep: 0.8, mob: 1, poll: 0.07, wear: 1.5, fat: 2 } : { pop: -0.5, cred: -0.5, press: 1, fat: 2 };
    if (k === 'ataque') { fx.mob = (fx.mob || 0) + 0.8; fx.trust = -0.5; } if (k === 'constructiva') { fx.trust = 1; fx.rep = (fx.rep || 0) + 0.6; applyFx(g, { rel: { [g.gov.party]: 2 } }); }
    applyFx(g, fx); g.gov.wear = Math.min(100, g.gov.wear + (win ? 1.5 : 0));
    g.issues[t].sal = Math.min(1, g.issues[t].sal + 0.06);
    story(g, win ? `${g.defs[g.pid].short} arrincona al Gobierno en el control sobre ${T.label}` : `El Gobierno resiste en el control: ${T.label}`, { type: 'player', tone: win ? 0.6 : -0.4, topic: t, w: 1, party: g.pid });
    sc.res = { q, a, fx, beat: win ? 'El hemiciclo estalla en murmullos; los tuyos aplauden.' : 'El presidente recibe el aplauso de su bancada.' }; sc.phase = 'res';
  }),
  'cs-close': () => closeScene(),
  'bl-vote': d => act((g, r) => { const sc = S.scene; sc.res = playerVoteOnBill(g, r, sc.bill, d.v); }),
  'bl-close': () => closeScene(),
  'ej-opt': d => act((g, r) => {
    const sc = S.scene;
    const T = { consulta: ['Reforzas el vínculo con la ejecutiva: las críticas se calman.', { coh: 3, rep: 0.6, fat: 1 }], anuncio: ['Tu iniciativa estrella copa la agenda del día, aunque algunos sectores recelan.', { pop: 1.2, mob: 1.2, coh: -0.6, press: 0.6 }], disciplina: ['Cierras filas, pero algunos críticos murmuran.', { coh: 1.2, press: 1, rep: -0.4 }] }[d.k];
    applyFx(g, T[1]); sc.res = { text: T[0], fx: T[1] };
  }),
  'ej-close': () => closeScene(),
});
