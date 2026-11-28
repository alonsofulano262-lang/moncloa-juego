// Sistema de iconos: los emojis usados como iconos de interfaz se sustituyen al pintar por iconos vectoriales del juego
// (mismo trazo y color que el texto). Las caras y corazones de las publicaciones simuladas se conservan: son contenido.
import { ico } from './art.js';

const MAP = {
  '⚠': 'alert', '🤝': 'hand', '🔥': 'spark', '🎬': 'video', '📺': 'tv', '🔊': 'mega', '🔈': 'mega', '🏛': 'bld', '📜': 'doc', '💶': 'chart', '🎙': 'mic',
  '🏠': 'home', '🧑': 'user', '📱': 'phone', '🗳': 'flag', '📻': 'radio', '🎤': 'mic', '⚡': 'spark', '💬': 'chat', '🔔': 'alert', '🚶': 'user', '📝': 'pen',
  '💾': 'folder', '✨': 'spark', '🔠': 'doc', '🤖': 'gear', '❓': 'book', '🧍': 'user', '🚌': 'pin', '🖼': 'doc', '📘': 'book', '🔧': 'gear', '🗺': 'map',
  '🏥': 'users', '🎓': 'book', '🛡': 'lock', '🎖': 'crown', '🧭': 'map', '🌾': 'map', '👵': 'users', '🚆': 'pin', '🧰': 'brief', '🌍': 'map', '🏗': 'bld',
  '📞': 'phone', '⛶': 'eye', '🎲': 'spark', '🏁': 'flag', '💼': 'brief', '☰': 'doc', '📅': 'cal', '🎨': 'pen', '⚖': 'scale', '🕘': 'cal', '📣': 'mega',
  '🌙': 'moon', '📈': 'chart', '📰': 'news', '🗂': 'folder', '🧾': 'doc', '🎒': 'brief', '🍽': 'coffee', '🤲': 'hand', '✂': 'x', '🥇': 'crown', '✍': 'pen',
  '🧵': 'chat', '👁': 'eye', '🔁': 'ff', '📌': 'pin', '👔': 'brief', '🏆': 'crown', '📂': 'folder', '📊': 'bars', '🗑': 'x', '⬇': 'folder', '©': null, '⚙': 'gear',
};
const RX = new RegExp(`(${Object.keys(MAP).filter(k => MAP[k]).map(k => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})(\\uFE0F)?(\\u200D\\u2642\\uFE0F?)?`, 'gu');
const cache = {};
const svg = n => (cache[n] ||= ico(n, 16, 'ei'));
/** Sustituye emojis de interfaz por iconos. Rápido: si no hay ninguno, devuelve la misma cadena. */
export function iconize(html) {
  if (!html || !/[☀-➿⬀-⯿\u{1F300}-\u{1FAFF}©]/u.test(html)) return html;
  return html.replace(RX, (m, e) => svg(MAP[e]));
}
/** Para textos planos (avisos): quita los emojis de interfaz. */
export const stripIcons = t => String(t).replace(RX, '').replace(/^\s+/, '');
