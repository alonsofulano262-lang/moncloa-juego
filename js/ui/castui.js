// Interfaz del reparto: escena de iniciativa de un personaje (retrato a gran tamaño, su frase, 3 opciones)
// y el dossier «Tu entorno» con la ficha, actitud, objetivo y recuerdos de cada uno.
import { S, act, sfx } from '../state.js';
import { H } from './core.js';
import { esc, fmtDate } from '../util.js';
import { castOf, people, resolveCast, attitude, moodTxt } from '../engine/cast.js';
import { portrait, cutUrl } from './art.js';
import { faceUrl, bodyUrl } from '../data/characters.js';

const colorOf = (g, c) => g.defs[c.party]?.color || '#5A6370';
function bigFig(g, c) {
  const src = bodyUrl(c.name) || cutUrl(c.name);
  return src ? `<img class="cs-fig" src="${src}" alt="">` : `<div class="cs-mono">${portrait(c.name, colorOf(g, c), { size: 220, ring: false })}</div>`;
}
const meter = (v, lab) => `<div class="cs-m"><small>${lab}</small><i style="--p:${Math.round((v + 100) / 2)}%" class="${v < -15 ? 'neg' : v > 15 ? 'pos' : ''}"></i></div>`;

export function castModal(g, p) {
  const c = castOf(g).list[p.cid]; if (!c) return '';
  const kindTxt = { exec: 'Tu ejecutiva', adv: 'Tu equipo', rival: 'Dentro de tu partido', leader: g.defs[c.party]?.short || 'Rival' }[c.kind];
  return `<div class="cs-scene" style="--c:${colorOf(g, c)}"><div class="cs-left">${bigFig(g, c)}</div>
    <div class="cs-right"><small class="cs-k">${esc(kindTxt)}</small><h2>${esc(p.title)}</h2>
    <div class="cs-who"><b>${esc(c.name)}</b><span>${esc(c.role)} · ${c.age} años · ${esc(attitude(c.op))}</span></div>
    <p class="cs-q tw" data-key="cs-${p.id}" data-full="${esc(p.text)}">${S.settings.anim ? '' : esc(p.text)}</p>
    <div class="cs-opts">${p.opts.map((o, i) => `<button class="opt" data-a="cs-opt" data-i="${i}"><b>${'ABC'[i]}</b>${esc(o.t)}</button>`).join('')}</div>
    <small class="cs-fic">Situación de ficción. Las consecuencias no se muestran antes de decidir; ${esc(c.name.split(' ')[0])} lo recordará.</small></div></div>`;
}

/** Dossier del entorno del jugador. */
export function dossierView(g) {
  const L = people(g), groups = [['adv', 'Tu equipo'], ['exec', 'Tu ejecutiva'], ['rival', 'Críticos'], ['leader', 'Otros líderes']];
  const sel = S.ui.dossier && castOf(g).list[S.ui.dossier];
  const card = c => `<button class="ds-c ${sel === c ? 'on' : ''}" data-a="ds-sel" data-id="${esc(c.id)}" style="--c:${colorOf(g, c)}">${faceUrl(c.name) ? `<img src="${faceUrl(c.name)}" alt="">` : portrait(c.name, colorOf(g, c), { size: 44, ring: false })}<span><b>${esc(c.name)}</b><small>${esc(c.role)}</small><em class="${c.op < -15 ? 'neg' : c.op > 15 ? 'pos' : ''}">${esc(attitude(c.op))}</em></span></button>`;
  const det = sel ? `<div class="ds-det" style="--c:${colorOf(g, sel)}"><div class="ds-h">${faceUrl(sel.name) ? `<img src="${faceUrl(sel.name)}" alt="">` : portrait(sel.name, colorOf(g, sel), { size: 84, ring: false })}<div><h3>${esc(sel.name)}</h3><p>${esc(sel.role)} · ${sel.age} años · ${esc(g.defs[sel.party]?.short || '')}</p></div></div>
    ${meter(sel.op, `Opinión sobre ti: ${attitude(sel.op)}`)}${sel.kind === 'adv' ? meter(sel.mood, `Ánimo: ${moodTxt(sel.mood)}`) : ''}
    <div class="ds-tr"><span>Ambición <b>${Math.round(sel.amb)}</b></span>${sel.kind !== 'leader' ? `<span>Lealtad <b>${Math.round(sel.loy)}</b></span>` : ''}<span>Comunicación <b>${Math.round(sel.comm)}</b></span><span>Negociación <b>${Math.round(sel.nego)}</b></span></div>
    <p class="ds-goal"><small>LO QUE QUIERE</small>${esc(sel.goal)}</p>
    <div class="ds-mem"><small>LO QUE RECUERDA</small>${sel.mem.slice().reverse().slice(0, 6).map(m => `<p class="${m.d < 0 ? 'neg' : m.d > 0 ? 'pos' : ''}"><time>${fmtDate(m.t, true)}</time>${esc(m.text)}</p>`).join('') || '<p class="muted">Todavía no tiene una opinión formada sobre ti.</p>'}</div></div>` : '<div class="ds-det empty"><p>Elige a alguien para ver su ficha, qué quiere y qué recuerda de ti.</p></div>';
  return `<div class="dossier"><div class="ds-list">${groups.map(([k, t]) => { const xs = L.filter(c => c.kind === k); return xs.length ? `<h4>${t}</h4>${xs.map(card).join('')}` : ''; }).join('')}</div>${det}</div>`;
}

Object.assign(H, {
  'cs-opt': d => act((g, r) => { const p = g.pending[0]; if (!p || p.kind !== 'cast') return; const out = resolveCast(g, r, p, +d.i); S.ui.result = { title: out.title, text: out.text, fx: out.fx }; sfx('whoosh', 0.2); }),
  'ds-sel': d => act(() => { S.ui.dossier = d.id; }),
});
