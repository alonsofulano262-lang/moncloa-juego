// Secuencia de introducción tras «Comenzar»: cuatro planos con los datos reales de la partida recién creada
// (fecha, Gobierno, encuesta, tu situación y tu primer objetivo). Avanza sola, con clic o con Intro; Esc la salta.
import { S } from '../state.js';
import { ASSETS } from '../data/assets.js';
import { esc, f1, fmtDate } from '../util.js';
import { modeOf, CAREERS, STYLES, PERSONAS, HOMES } from '../engine/profile.js';
import { leaderName } from '../engine/model.js';
import { RA } from './audio.js';

const n1 = v => f1(v).replace('.', ',');
function shots(g) {
  const M = modeOf(g.mode), d = g.defs[g.pid], P = g.player, pr = P.profile || {};
  const rank = Object.keys(g.parties).filter(k => k !== 'OTROS').sort((a, b) => g.parties[b].poll - g.parties[a].poll);
  const top = rank.slice(0, 3).map(k => `${g.defs[k].short} ${n1(g.parties[k].poll)}%`).join(' · ');
  const pos = rank.indexOf(g.pid) + 1, gov = g.defs[g.gov.party], el = g.elections.next[0];
  const goal = { carrera: 'Hazte imprescindible en tu partido y gana las primarias.', lider: 'Llega a las próximas generales por delante de tus rivales.', camino: `Gana las elecciones del ${el ? fmtDate(el.t) : 'próximo mes'}.`, presidente: 'Gobierna, aprueba unos presupuestos y sobrevive a la legislatura.', libre: 'Escribe tu propia historia.' }[M.id];
  return [
    { img: 'moncloa_exterior', k: fmtDate(g.t).toUpperCase(), h: 'Madrid', p: `Gobierna ${gov ? gov.short : '—'} con ${esc(g.gov.pm || leaderName(g, g.gov.party))} al frente. Así están las encuestas: ${top}.` },
    { img: 'hemiciclo_congreso', k: 'EL TABLERO', h: el ? `${Math.max(0, el.t - g.t)} días para las urnas` : 'Una legislatura en el aire', p: `350 escaños, 176 para la mayoría absoluta. Nadie gobierna solo y todos recuerdan lo que prometes.` },
    { img: M.img, k: M.title.toUpperCase(), h: P.name, p: `${d.name} · ${pos}.ª fuerza con el ${n1(g.parties[g.pid].poll)}%. ${CAREERS[pr.career]?.n || ''}${pr.home ? ' de ' + (HOMES[pr.home] || '') : ''}, estilo ${STYLES[pr.style]?.n.toLowerCase() || '—'}, ${PERSONAS[pr.persona]?.n.toLowerCase() || ''}.` },
    { img: 'despacho_fp', k: 'TU OBJETIVO', h: goal, p: 'Escena de ficción: personajes inspirados en la política española con declaraciones y hechos inventados.' },
  ];
}
let state = null;
function draw() {
  const host = document.getElementById('intro'); if (!host || !state) return;
  const s = state.list[state.i];
  host.innerHTML = `<div class="in-shot" key="${state.i}"><img src="${ASSETS[s.img] || ASSETS.despacho_fp}" alt=""><div class="in-grade"></div>
    <div class="in-txt"><small>${s.k}</small><h1>${esc(s.h)}</h1><i></i><p>${s.p}</p></div></div>
    <div class="in-ui"><span class="in-dots">${state.list.map((_, j) => `<b class="${j === state.i ? 'on' : j < state.i ? 'done' : ''}"></b>`).join('')}</span><button class="in-skip" data-in="skip">Saltar introducción</button></div>`;
}
function next() { if (!state) return; state.i++; if (state.i >= state.list.length) return finish(); draw(); arm(); }
function arm() { clearTimeout(state.t); state.t = setTimeout(next, state.i === state.list.length - 1 ? 5200 : 4600); }
function finish() {
  if (!state) return; const done = state.done; clearTimeout(state.t); removeEventListener('keydown', state.key);
  const host = document.getElementById('intro'); state = null;
  if (host) { host.classList.add('out'); setTimeout(() => host.remove(), 600); }
  if (S.settings.sound && RA.ok()) RA.stopMusic(1.2);
  done();
}
/** Muestra la introducción y llama a `done` al terminar o saltarla. */
export function playIntro(g, done) {
  if (S.settings.cinema === false || !S.settings.anim) { done(); return; }
  document.getElementById('intro')?.remove();
  const host = document.createElement('div'); host.id = 'intro'; document.body.append(host);
  state = { list: shots(g), i: 0, done, t: 0, key: e => { if (e.key === 'Escape') finish(); else if (e.key === 'Enter' || e.key === ' ') next(); } };
  host.addEventListener('click', e => { if (e.target.closest('[data-in="skip"]')) finish(); else next(); });
  addEventListener('keydown', state.key);
  if (S.settings.sound && RA.begin(0.2)) RA.music('despedida', 0.25);
  draw(); arm();
}
