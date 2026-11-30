// Interfaz de la escalera de cargos: oferta de cargo (escena con quien te lo ofrece) y ceremonia de nombramiento
// (plano del lugar, título, promesa del cargo cuando corresponde, qué cambia y discurso de toma de posesión).
import { S, act, sfx } from '../state.js';
import { H } from './core.js';
import { esc, gtitle } from '../util.js';
import { ASSETS } from '../data/assets.js';
import { RANKS, SPEECHES, answerOffer, takeOffice } from '../engine/ranks.js';
import { portrait, cutUrl } from './art.js';
import { bodyUrl } from '../data/characters.js';
import { RA } from './audio.js';

export function offerModal(g, p) {
  const R = RANKS[p.post], col = g.defs[g.pid].color, src = bodyUrl(p.from) || cutUrl(p.from);
  const title = gtitle(R.t({ ...g, post: { id: p.post, ...(p.extra || {}) } }), g.player.fem);
  return `<div class="mdl cs-mdl"><div class="cs-scene" style="--c:${col}"><div class="cs-left">${src ? `<img class="cs-fig" src="${src}" alt="">` : `<div class="cs-mono">${portrait(p.from, col, { size: 220, ring: false })}</div>`}</div>
    <div class="cs-right"><small class="cs-k">Una oferta</small><h2>${esc(title)}</h2><div class="cs-who"><b>${esc(p.from)}</b><span>Líder de ${esc(g.defs[g.pid].short)}</span></div>
    <p class="cs-q tw" data-key="of-${p.id}" data-full="${esc(p.text)}">${S.settings.anim ? '' : esc(p.text)}</p>
    <div class="rk-list"><div><small>QUÉ GANAS</small>${(R.gains || []).map(x => `<p>${esc(x)}</p>`).join('')}</div><div><small>QUÉ ARRIESGAS</small>${(R.risks || []).map(x => `<p>${esc(x)}</p>`).join('')}</div></div>
    <div class="cs-opts"><button class="opt" data-a="rk-yes"><b>A</b>Aceptar el cargo</button><button class="opt" data-a="rk-no"><b>B</b>Rechazarlo y mantener tu perfil propio</button></div>
    <small class="cs-fic">Situación de ficción.</small></div></div></div>`;
}

export function ceremonyModal(g, p) {
  const R = RANKS[p.post], title = gtitle(p.title, g.player.fem), P = g.player;
  const oath = R.oath ? `<blockquote class="rk-oath">«Prometo por mi conciencia y honor cumplir fielmente las obligaciones del cargo…»</blockquote>` : '';
  return `<div class="chapcard rk"><div class="cc-bg"><img src="${ASSETS[R.img] || ASSETS.despacho_fp}" alt=""></div><div class="cc-in">
    <small class="cc-n">NOMBRAMIENTO</small><h1>${esc(title)}</h1><p class="rk-name">${esc(P.name)} · ${esc(g.defs[g.pid].short)}</p>${oath}
    <div class="rk-list"><div><small>A PARTIR DE HOY</small>${(R.gains || []).map(x => `<p>${esc(x)}</p>`).join('')}</div><div><small>LOS RIESGOS</small>${(R.risks || []).map(x => `<p>${esc(x)}</p>`).join('')}</div></div>
    <h4 class="rk-h">Tus primeras palabras en el cargo</h4><div class="rk-sp">${Object.entries(SPEECHES).map(([k, s]) => `<button class="cc-go alt" data-a="rk-take" data-k="${k}">${esc(s.t)}</button>`).join('')}</div>
    <em>Escena de ficción · personajes inspirados en la política española con hechos inventados.</em></div></div>`;
}

Object.assign(H, {
  'rk-yes': () => act(g => { const p = g.pending[0]; if (p?.kind === 'oferta') answerOffer(g, p, true); sfx('notify', 0.3); }),
  'rk-no': () => act(g => { const p = g.pending[0]; if (p?.kind === 'oferta') S.ui.result = answerOffer(g, p, false); }),
  'rk-take': d => act(g => { const p = g.pending[0]; if (p?.kind !== 'cargo') return; S.ui.result = takeOffice(g, p, d.k); if (S.settings.sound && RA.begin(0.5)) { RA.level({ clap: 0.6, cheer: 0.2 }); setTimeout(() => RA.level({ clap: 0, cheer: 0 }), 2500); } }),
});
