// Carrera política: progresión real del jugador (interfaz_10 / referencia_14). Todo se deduce del estado de la partida.
import { S, rerender } from '../../state.js';
import { H, go } from '../core.js';
import { esc, fmtDate, f1 } from '../../util.js';
import { playerIsPM, playerInGov } from '../../engine/model.js';
import { photoBg, btn } from '../components.js';
import { ico } from '../art.js';
import { legacyScore } from '../../engine/gov.js';

export function stages(g) {
  const pm = playerIsPM(g), wasPM = pm || g.career.some(c => /presidente del Gobierno/i.test(c.text) && c.kind === 'gobierno');
  const inGov = playerInGov(g), seats = g.parties[g.pid].seats;
  return [
    { n: 'Fundador de partido', ic: 'flag', done: g.player.created || /^(MIO|FUND)/.test(g.pid), d: 'Creaste o refundaste una formación.' },
    { n: 'Alcalde', ic: 'bld', done: false, lock: true, d: 'Carrera municipal: aún no disponible.' },
    { n: 'Diputado autonómico', ic: 'scale', done: false, lock: true, d: 'Carrera autonómica: aún no disponible.' },
    { n: 'Diputado nacional', ic: 'users', done: seats > 0, d: `${seats} escaños de tu partido en el Congreso.` },
    { n: 'Ministro', ic: 'brief', done: inGov || wasPM, d: inGov ? 'Tu partido está en el Gobierno.' : 'Aún no has entrado en un Gobierno.' },
    { n: 'Presidente del Gobierno', ic: 'crown', done: wasPM, d: pm ? 'Gobiernas ahora mismo.' : wasPM ? 'Ya has presidido el Gobierno.' : 'El objetivo final.' },
  ];
}
export function carreraView(g) {
  const st = stages(g), now = st.map(s => s.done).lastIndexOf(true);
  const hist = g.elections.history;
  const img = now >= 5 || playerIsPM(g) ? 'moncloa_exterior' : now >= 3 ? 'congreso_exterior' : 'sede_exterior';
  return `<div class="career"><div class="cstrip">${st.map((s, i) => `<div class="cs-i ${s.done ? 'done' : ''} ${i === now ? 'now' : ''}"><span>${ico(s.ic, 20)}</span>${esc(s.n)}</div>`).join('')}</div>
   <div><h1>Tu carrera política</h1>${st.map((s, i) => `<div class="cstep ${i === now ? 'now' : s.done ? 'done' : ''} ${s.lock ? 'lock' : ''}"><span class="ck">${s.done ? ico('flag', 16) : s.lock ? ico('lock', 15) : ''}</span><div><b>${esc(s.n)}</b><small>${esc(s.d)}</small></div></div>`).join('')}
    <div class="row">${btn('Continuar', 'go-desk', {}, { cls: 'primary big' })}</div></div>
   <div class="cphoto">${photoBg(img)}<div class="cp-in"><h3>${esc(now >= 0 ? st[now].n : 'Comienzo de carrera')}</h3><p class="muted">${f1((g.t - g.player.startT) / 365)} años de carrera · ${hist.length} elecciones disputadas · ${g.gov.reforms.length} leyes aprobadas · legado ${legacyScore(g)}</p></div></div></div>`;
}
