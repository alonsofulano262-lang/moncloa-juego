// Registro de manejadores de eventos de la interfaz y utilidades compartidas.
import { S, rerender, act, sfx } from '../state.js';
import { advance } from '../engine/time.js';

export const H = {};
export const LIVE = {};
export const go = v => { S.view = v; S.ui.enter = true; rerender(); };
export const spend = (g, r, mins) => advance(g, r, mins, { stop: false });
export const openScene = sc => { S.scene = sc; S.ui.enter = true; rerender(); };
export const closeScene = () => {
  S.scene = null; S.view = 'escena'; S.ui.hubMode = 'desk'; S.ui.mapOpen = false;
  S.ui.trans = { id: 'desk', title: 'De vuelta al despacho', sub: '', key: Math.random() }; sfx('whoosh', 0.3);
  setTimeout(() => { S.ui.trans = null; rerender(); }, 1000); rerender();
};
H.tab = d => { S.ui.tab[d.k] = d.v; rerender(); };
export const NAV = [
  ['escena', 'home', 'Escena'], ['despacho', 'brief', 'Asesores'], ['partido', 'flag', 'Partido'], ['redes', 'chat', 'Redes'], ['medios', 'news', 'Medios'], ['congreso', 'scale', 'Congreso'], ['campana', 'mega', 'Campaña'],
  ['mapa', 'map', 'Mapa'], ['economia', 'chart', 'Economía'], ['negociaciones', 'users', 'Pactos'], ['agenda', 'cal', 'Agenda'], ['encuestas', 'bars', 'Encuestas'], ['equipo', 'user', 'Equipo'], ['gobierno', 'bld', 'Gobierno'],
];
export const DUR = { post: 15, video: 60, hilo: 40, meme: 20, rueda: 45, tv: 60, radio: 40, calle: 25, reunion: 90, debate: 100, control: 90 };
export const diffName = ['Fácil', 'Normal', 'Difícil'];
