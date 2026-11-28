// BreakingNewsOverlay (última hora con titulares HTML dinámicos) y transición cinematográfica entre localizaciones.
import { S, rerender, sfx } from '../state.js';
import { H, go } from './core.js';
import { esc, trunc } from '../util.js';
import { photoBg, btn } from './components.js';
import { ico } from './art.js';
import { frontPages } from '../engine/media.js';
import { TOPIC } from '../data/topics.js';
import { preload } from '../data/scenes.js';

const IMG = { player: 'camara_estudio', gov: 'congreso_exterior', event: 'redaccion_noche', debate: 'debate_atriles', pollUp: 'centro_datos', pollDown: 'centro_datos', govWear: 'moncloa_exterior' };
preload(['redaccion_noche', 'plato_noticias', 'camara_estudio', 'sala_prensa_azul', 'hemiciclo_congreso']);

export function breakingNews(g) {
  const s = S.ui.breaking; if (!s) return '';
  const pg = frontPages(g).find(p => p.outlet.id === 'canal24');
  const topic = s.topic ? TOPIC[s.topic].label : 'Actualidad política';
  return `<div class="breaking"><div class="bk-bg">${photoBg(IMG[s.type] || 'redaccion_noche')}</div><div class="bk-ui"><div class="bk-head"><span class="bk-live">ÚLTIMA HORA</span><span class="bk-ch">Canal 24 Noticias · simulación</span></div>
   <div class="bk-lower"><h2 class="bk-title">${esc(s.title)}</h2><p class="bk-sub">${esc(topic)} · ${esc(trunc(pg?.head || '', 90))}</p>
   <div class="bk-ticker"><div>${g.stories.slice(-5).reverse().map(x => esc(x.title)).join('  ●  ')}</div></div></div>
   <div class="bk-act">${btn('Ampliar información', 'bk-more', {}, { cls: 'primary' })}${btn('Responder públicamente', 'bk-react')}${btn('Cerrar', 'bk-close')}</div><small class="fict">Contenido ficticio generado por la partida. No es una noticia real.</small></div></div>`;
}
const EXT = { sede: 'sede_exterior', moncloa: 'moncloa_exterior', congreso: 'congreso_exterior', senado: 'senado_exterior', tv: 'tv_exterior', radio: 'radio_exterior', zarzuela: 'pasillo_institucional', aeropuerto: 'aeropuerto_lounge', ayto: 'ayuntamiento_plaza', europeo: 'europarlamento_exterior', ministerios: 'pasillo_institucional' };
export const transitionOverlay = () => (S.ui.trans ? `<div class="trans ${EXT[S.ui.trans.id] ? 'photo' : ''}" key="${S.ui.trans.key}">${EXT[S.ui.trans.id] ? photoBg(EXT[S.ui.trans.id]) : ''}<div class="tt">${ico('pin', 26)}<b>${esc(S.ui.trans.title)}</b><small>${esc(S.ui.trans.sub)}</small></div></div>` : '');

/** Detecta noticias importantes nuevas y las muestra una sola vez. */
export function checkBreaking(g) {
  if (S.scene || g.pending.length || S.ui.breaking || S.ui.talkMenu) return;
  const s = g.stories[g.stories.length - 1];
  if (!s) return;
  if (S.ui.breakSeen === undefined) { S.ui.breakSeen = s.id; return; }
  if (s.id !== S.ui.breakSeen) { S.ui.breakSeen = s.id; if (s.w >= 1.8 && g.t - s.t <= 1) { S.ui.breaking = s; sfx('notify', 0.5); } }
}
Object.assign(H, {
  'bk-close': () => { S.ui.breaking = null; rerender(); },
  'bk-more': () => { S.ui.breaking = null; go('medios'); },
  'bk-react': () => { S.ui.breaking = null; S.ui.intentOpen = true; rerender(); },
});
