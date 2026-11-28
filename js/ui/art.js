// Arte propio reutilizable (sin IA, sin emojis): iconos vectoriales y retratos procedurales con expresión.
import { hash, esc } from '../util.js';
import { PARTIES } from '../data/parties.js';
import { FACES, LOGOS } from '../data/assets.js';
import { NPC_COUNT } from '../data/npcs.js';
import { faceUrl, charKey } from '../data/characters.js';
// Retratos de líderes aportados por el usuario (assets/characters) para los líderes por defecto de cada partido.
const FACE = {}; for (const [id, k] of Object.entries(FACES)) FACE[PARTIES[id].leaders[0].name] = k;
export const faceKey = name => FACE[name] || null;
export const cutUrl = name => (charKey(name) ? null : FACE[name] ? `assets/characters/${FACE[name]}_cut.webp` : null);
export const partyLogo = (id, size = 28) => (LOGOS[id] ? `<img class="plogo" src="assets/hud/logo_${LOGOS[id]}.webp" width="${size}" height="${size}" alt="${esc(id)}">` : '');

const P = {
  moncloa: 'M3 21h18M5 21V11h14v10M4 11l8-5 8 5M12 3v3M8 14v4M12 14v4M16 14v4', check: 'M5 12l5 5 9-10', minus: 'M5 12h14', door: 'M14 3h6v18h-6M10 8l-4 4 4 4M6 12h11', target: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 1v4M12 19v4M1 12h4M19 12h4', folder: 'M3 6h6l2 2h10v11H3z', doc: 'M6 3h9l4 4v14H6zM9 12h7M9 16h7M9 8h4', hand: 'M3 12l4-4 4 2 4-3 6 5-5 5-3-1-3 2z',
  home: 'M3 11l9-8 9 8v10h-6v-6H9v6H3z', flag: 'M5 21V4h11l-2 4 2 4H5', chat: 'M4 4h16v12H8l-4 4z', news: 'M4 5h13v14H4zM17 8h3v9a2 2 0 0 1-2 2M7 9h7M7 13h7',
  scale: 'M12 3v18M5 7h14M5 7l-3 7a3 3 0 0 0 6 0zM19 7l-3 7a3 3 0 0 0 6 0z', mega: 'M3 10v4h4l8 4V6L7 10zM18 9a4 4 0 0 1 0 6', map: 'M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2zM9 4v14M15 6v14',
  chart: 'M4 20V4M4 20h16M8 16v-5M12 16V8M16 16v-3', users: 'M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM3 20c0-3 3-5 6-5s6 2 6 5M17 11a2.5 2.5 0 1 0 0-5M17 15c3 0 4 2 4 5',
  cal: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4', bars: 'M5 20V10M12 20V4M19 20v-7', brief: 'M3 8h18v12H3zM9 8V5h6v3M3 13h18', bld: 'M4 21V6l8-3 8 3v15M9 21v-5h6v5M8 10h2M14 10h2',
  phone: 'M7 3h10v18H7zM10 18h4', spark: 'M12 3l2 6 6 2-6 2-2 6-2-6-6-2 6-2z', play: 'M7 4l13 8-13 8z', pause: 'M7 4h4v16H7zM13 4h4v16h-4z', ff: 'M4 5l8 7-8 7zM12 5l8 7-8 7z',
  moon: 'M20 14A8 8 0 0 1 10 4a8 8 0 1 0 10 10z', pin: 'M12 21s7-6 7-11a7 7 0 1 0-14 0c0 5 7 11 7 11zM12 12a2.5 2.5 0 1 0 0-5', lock: 'M6 11h12v10H6zM8 11V8a4 4 0 0 1 8 0v3',
  mic: 'M12 3a3 3 0 0 0-3 3v5a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM6 11a6 6 0 0 0 12 0M12 17v4', tv: 'M3 6h18v12H3zM9 21h6', plane: 'M2 14l8-2 4-9 2 1-2 8 6 3-1 2-7-1-5 6-2-1 2-6z',
  crown: 'M3 8l4 4 5-7 5 7 4-4-2 11H5z', user: 'M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c0-4 4-6 8-6s8 2 8 6', mail: 'M3 5h18v14H3zM3 6l9 7 9-7', x: 'M5 5l14 14M19 5L5 19',
  send: 'M3 12l18-8-6 16-3-7z', video: 'M3 6h12v12H3zM15 10l6-3v10l-6-3', radio: 'M4 9h16v11H4zM8 9l8-5M8 14h4', alert: 'M12 3l10 18H2zM12 10v5M12 18v.5', book: 'M5 4h12a2 2 0 0 1 2 2v14H7a2 2 0 0 1-2-2zM5 18h14', eye: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 15a3 3 0 1 0 0-6', route: 'M5 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM19 9a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM7 17h6a3 3 0 0 0 0-6h-2a3 3 0 0 1 0-6h6',
  coffee: 'M4 8h13v7a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4zM17 10h2a2 2 0 0 1 0 4h-2', pen: 'M4 20l4-1 11-11-3-3L5 16zM14 6l3 3', gear: 'M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1',
};
export const ico = (n, s = 20, extra = '') => `<svg class="ico ${extra}" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${(P[n] || P.spark).split('M').filter(Boolean).map(d => `<path d="M${d}"/>`).join('')}</svg>`;

const SKIN = ['#f1c9a5', '#e5b48b', '#c98f65', '#a96d47', '#7a4a30'];
const HAIR = ['#1d1d1d', '#4a2f1b', '#8d8d8d', '#c9b27a', '#6b3a1a', '#d8d8d8'];
/** Retrato procedural (representación visual, no fotografía). mood en [-1,1] cambia la expresión. */
export function portrait(name, color = '#556', { size = 64, mood = 0, ring = true } = {}) {
  if (faceUrl(name)) return `<span class="pt photo" style="width:${size}px;height:${size}px;${ring ? `border:2px solid ${color}` : ''}"><img src="${faceUrl(name)}" alt="${esc(name)}" width="${size}" height="${size}"></span>`;
  if (FACE[name]) return `<span class="pt photo" style="width:${size}px;height:${size}px;${ring ? `border:2px solid ${color}` : ''}"><img src="assets/characters/${FACE[name]}.webp" alt="${esc(name)}" width="${size}" height="${size}"></span>`;
  if (NPC_COUNT > 0) return `<span class="pt photo" style="width:${size}px;height:${size}px;${ring ? `border:2px solid ${color}` : ''}"><img src="assets/characters/npc_${hash(String(name)) % NPC_COUNT}.webp" alt="" width="${size}" height="${size}"></span>`;
  // Sin fotografía: monograma sobrio (iniciales) en lugar de una cara dibujada.
  const ini = String(name).replace(/^(p:|adv:|press:)/, '').split(/\s+/).filter(w => w.length > 2 || /^[A-ZÁÉÍÓÚ]/.test(w)).slice(0, 2).map(w => w[0]).join('').toUpperCase() || '·';
  return `<span class="pt mono" style="width:${size}px;height:${size}px;font-size:${Math.round(size * 0.36)}px;${ring ? `box-shadow:0 0 0 2px ${color}` : ''}">${esc(ini)}</span>`;
  // eslint-disable-next-line no-unreachable
  const h = hash(String(name));
  const skin = SKIN[h % 5], hair = HAIR[(h >> 3) % 6], st = (h >> 6) % 4, gl = (h >> 9) % 5 === 0, fem = (h >> 11) % 2 === 0 && st !== 1;
  const mouth = `M24 44 Q32 ${46 + mood * 5} 40 44`;
  const hairBack = fem || st === 2 ? `<path d="M16 34 Q14 14 32 12 Q50 14 48 34 L48 50 Q40 46 32 46 Q24 46 16 50z" fill="${hair}"/>` : '';
  const hairTop = [`<path d="M18 28 Q18 12 32 12 Q46 12 46 28 Q40 20 32 20 Q24 20 18 28z" fill="${hair}"/>`, `<path d="M19 26 Q21 18 32 17 Q43 18 45 26 Q42 22 32 22 Q22 22 19 26z" fill="${hair}" opacity=".9"/>`, `<path d="M17 30 Q16 11 32 11 Q48 11 47 30 Q44 18 32 18 Q20 18 17 30z" fill="${hair}"/>`, `<path d="M18 27 Q20 11 34 12 Q47 13 46 27 Q38 16 24 22z" fill="${hair}"/>`][st];
  return `<svg class="pt" width="${size}" height="${size}" viewBox="0 0 64 64"><defs><linearGradient id="g${h}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2b3763"/><stop offset="1" stop-color="#121a38"/></linearGradient></defs>
  <circle cx="32" cy="32" r="31" fill="url(#g${h})" ${ring ? `stroke="${color}" stroke-width="2"` : ''}/><clipPath id="c${h}"><circle cx="32" cy="32" r="30"/></clipPath><g clip-path="url(#c${h})">
  ${hairBack}<path d="M6 66 Q8 50 32 50 Q56 50 58 66z" fill="${color}"/><path d="M26 50 L32 60 L38 50 L36 48 L32 52 L28 48z" fill="#f4f4f4"/><rect x="27" y="40" width="10" height="11" rx="4" fill="${skin}"/>
  <ellipse cx="32" cy="30" rx="12.5" ry="14.5" fill="${skin}"/>${hairTop}<ellipse cx="26.5" cy="30" rx="1.6" ry="1.9" fill="#1a1a1a"/><ellipse cx="37.5" cy="30" rx="1.6" ry="1.9" fill="#1a1a1a"/>
  ${gl ? '<circle cx="26.5" cy="30" r="4.4" fill="none" stroke="#222" stroke-width="1"/><circle cx="37.5" cy="30" r="4.4" fill="none" stroke="#222" stroke-width="1"/><path d="M31 30h2" stroke="#222"/>' : ''}
  <path d="${mouth}" stroke="#7a3b32" stroke-width="1.8" fill="none" stroke-linecap="round"/></g></svg>`;
}
