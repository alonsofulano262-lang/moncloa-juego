// Componentes de interfaz (cadenas HTML/SVG) y escenarios ilustrados.
import { esc, f1, sgn, clamp, hash, fmtN, sum } from '../util.js';
import { PROVS } from '../data/geo.js';
import { hemiOrder } from '../data/parties.js';
import { ASSETS } from '../data/assets.js';
import { SCENE_IMG } from '../data/scenes.js';
import { faceUrl } from '../data/characters.js';

export const btn = (label, a, data = {}, { cls = '', dis = false, title = '' } = {}) =>
  `<button class="btn ${cls}" data-a="${a}" ${Object.entries(data).map(([k, v]) => `data-${k}="${esc(v)}"`).join(' ')} ${dis ? 'disabled' : ''} ${title ? `title="${esc(title)}"` : ''}>${label}</button>`;
export const panel = (title, body, { cls = '', right = '', id = '' } = {}) => `<section class="panel ${cls}" ${id ? `id="${id}"` : ''}>${title || right ? `<header><h3>${title}</h3><div class="pr">${right}</div></header>` : ''}<div class="pb">${body}</div></section>`;
export const bar = (v, { color = 'var(--gold)', max = 100, label = '' } = {}) => `<div class="bar" ${label ? `title="${esc(label)}"` : ''}><i style="width:${clamp((v / max) * 100, 0, 100)}%;background:${color}"></i></div>`;
export const chip = (t, color = '') => `<span class="chip" ${color ? `style="--c:${color}"` : ''}>${t}</span>`;
export const delta = (n, d = 1, inv = false) => { if (!n || Math.abs(n) < 0.05) return '<span class="dl flat">•</span>'; const good = inv ? n < 0 : n > 0; return `<span class="dl ${good ? 'up' : 'down'}">${n > 0 ? '▲' : '▼'} ${sgn(Math.abs(n), d).replace(/^[+−]/, '')}</span>`; };
export const avatar = (name, color, size = 36) => faceUrl(name) ? `<span class="av avp" style="--c:${color};width:${size}px;height:${size}px"><img src="${faceUrl(name)}" alt=""></span>` : `<span class="av" style="--c:${color};width:${size}px;height:${size}px;font-size:${size * 0.4}px">${esc(name.split(' ').slice(0, 2).map(w => w[0]).join('').toUpperCase())}</span>`;
export const dot = c => `<i class="dot" style="background:${c}"></i>`;
export const pchip = (g, id) => `<span class="pchip" style="--c:${g.defs[id].color}">${esc(g.defs[id].short)}</span>`;
export const stat = (label, value, { sub = '', d = null, color = '', cu = null } = {}) => `<div class="stat"><span class="sl">${label}</span><b style="${color ? `color:${color}` : ''}">${cu ? `<span data-cu="${cu.to}" data-k="${cu.k}" data-dec="${cu.dec || 0}" data-suf="${esc(cu.suf || '')}">${value}</span>` : value}</b>${sub ? `<small>${sub}</small>` : ''}${d !== null ? delta(d) : ''}</div>`;
export const tabs = (key, cur, items) => `<div class="tabs">${items.map(([id, l]) => `<button class="tab ${cur === id ? 'on' : ''}" data-a="tab" data-k="${key}" data-v="${id}">${l}</button>`).join('')}</div>`;
export const countup = (to, k, { dec = 0, suf = '' } = {}) => `<span data-cu="${to}" data-k="${k}" data-dec="${dec}" data-suf="${esc(suf)}">${f(to, dec)}${suf}</span>`;
const f = (n, d) => (d ? n.toFixed(d).replace('.', ',') : fmtN(n));

// ---------- Hemiciclo ----------
export function hemiPoints(n, rows = 10, cx = 300, cy = 300, r0 = 90, r1 = 280) {
  const radii = Array.from({ length: rows }, (_, i) => r0 + ((r1 - r0) * i) / (rows - 1));
  const tot = sum(radii);
  let counts = radii.map(r => Math.round((n * r) / tot));
  let diff = n - sum(counts), i = rows - 1;
  while (diff !== 0) { counts[i] += Math.sign(diff); diff -= Math.sign(diff); i = (i - 1 + rows) % rows; }
  const pts = [];
  radii.forEach((r, ri) => { for (let j = 0; j < counts[ri]; j++) { const a = Math.PI - (Math.PI * j) / Math.max(1, counts[ri] - 1); pts.push({ x: cx + r * Math.cos(a), y: cy - r * Math.sin(a), a, ri }); } });
  pts.sort((p, q) => q.a - p.a || p.ri - q.ri);
  return pts;
}
/** items: [{color, n, fill?, stroke?}] en orden izquierda→derecha */
export function hemicycle(items, { total = 350, size = 'full', center = '', id = '' } = {}) {
  const n = Math.max(total, sum(items.map(i => i.n)));
  const rows = n > 200 ? 10 : n > 100 ? 7 : 5;
  const pts = hemiPoints(n, rows);
  const rad = n > 200 ? 8.6 : n > 100 ? 12 : 17;
  let k = 0, out = '';
  for (const it of items) {
    for (let j = 0; j < it.n && k < pts.length; j++, k++) {
      const p = pts[k];
      out += `<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="${rad}" fill="${it.fill || it.color}" ${it.stroke ? `stroke="${it.stroke}" stroke-width="2.2"` : ''}/>`;
    }
  }
  for (; k < pts.length; k++) out += `<circle cx="${pts[k].x.toFixed(1)}" cy="${pts[k].y.toFixed(1)}" r="${rad}" fill="#2a3144"/>`;
  return `<svg class="hemi" viewBox="0 0 600 320" ${id ? `id="${id}"` : ''}>${out}<text x="300" y="285" text-anchor="middle" class="hemi-c">${center}</text></svg>`;
}
export function seatItems(g, seatsMap) { return hemiOrder(g.defs).filter(id => (seatsMap[id] || 0) > 0).map(id => ({ color: g.defs[id].color, n: seatsMap[id], id })); }
export function voteItems(g, by) {
  const out = [];
  for (const id of hemiOrder(g.defs)) {
    const v = by[id]; if (!v) continue; const c = g.defs[id].color;
    if (v.si) out.push({ color: c, fill: '#35c46f', stroke: c, n: v.si });
    if (v.abs) out.push({ color: c, fill: '#9aa3b5', stroke: c, n: v.abs });
    if (v.no) out.push({ color: c, fill: '#e5484d', stroke: c, n: v.no });
  }
  return out;
}

// ---------- Gráficos ----------
export function lineChart(series, { w = 560, h = 220, min = null, max = null, fmt = v => f1(v), xlab = [] } = {}) {
  const all = series.flatMap(s => s.pts.map(p => p.y));
  if (!all.length) return '';
  let lo = min ?? Math.min(...all), hi = max ?? Math.max(...all);
  if (hi - lo < 0.5) { hi += 0.5; lo -= 0.5; }
  const pad = (hi - lo) * 0.1; lo -= pad; hi += pad;
  const L = 38, R = 70, T = 10, B = 24;
  const n = Math.max(...series.map(s => s.pts.length));
  const X = i => L + ((w - L - R) * i) / Math.max(1, n - 1), Y = v => T + (h - T - B) * (1 - (v - lo) / (hi - lo));
  let g = '';
  for (let i = 0; i <= 4; i++) { const v = lo + ((hi - lo) * i) / 4, y = Y(v); g += `<line x1="${L}" x2="${w - R}" y1="${y}" y2="${y}" class="grid"/><text x="${L - 6}" y="${y + 4}" text-anchor="end" class="ax">${fmt(v)}</text>`; }
  xlab.forEach(([i, t]) => (g += `<text x="${X(i)}" y="${h - 6}" text-anchor="middle" class="ax">${t}</text>`));
  for (const s of series) {
    const d = s.pts.map((p, i) => `${i ? 'L' : 'M'}${X(i).toFixed(1)},${Y(p.y).toFixed(1)}`).join(' ');
    const last = s.pts[s.pts.length - 1];
    g += `<path d="${d}" fill="none" stroke="${s.color}" stroke-width="2.4" class="draw"/>` + (last ? `<circle cx="${X(s.pts.length - 1)}" cy="${Y(last.y)}" r="3.5" fill="${s.color}"/><text x="${X(s.pts.length - 1) + 7}" y="${Y(last.y) + 4}" class="lbl" fill="${s.color}">${esc(s.name)} ${fmt(last.y)}</text>` : '');
  }
  return `<svg class="chart" viewBox="0 0 ${w} ${h}">${g}</svg>`;
}

/** Mapa de teselas (cartograma) de las 52 circunscripciones. */
export function tileMap(g, colorOf, { sel = null, selReg = null, label = p => p.n.slice(0, 3).toUpperCase(), sub = p => '' } = {}) {
  const S = 58, G = 4;
  let out = '';
  for (const p of PROVS) {
    const x = p.x * (S + G) + 6, y = p.y * (S + G) + 6;
    const c = colorOf(p) || '#2a3144';
    const dim = selReg && p.reg !== selReg ? 0.45 : 1;
    out += `<g class="tile ${sel === p.id ? 'sel' : ''}" data-a="prov-sel" data-id="${p.id}" style="opacity:${dim}"><rect x="${x}" y="${y}" width="${S}" height="${S}" rx="9" fill="${c}"/><text x="${x + S / 2}" y="${y + 25}" text-anchor="middle" class="tl">${esc(label(p))}</text><text x="${x + S / 2}" y="${y + 43}" text-anchor="middle" class="ts">${esc(sub(p))}</text><title>${esc(p.n)}</title></g>`;
  }
  out += `<rect x="3" y="${8 * (S + G) + 2}" width="${2 * (S + G) + 6}" height="${S + 8}" rx="10" class="inset"/>`;
  return `<svg class="tmap" viewBox="0 0 ${10 * (S + G) + 8} ${9 * (S + G) + 12}">${out}</svg>`;
}

export function donut(items, { size = 150, center = '' } = {}) {
  const tot = sum(items.map(i => i.v)) || 1; let a0 = -Math.PI / 2, out = '';
  const r = 54, c = size / 2;
  for (const it of items) {
    const a1 = a0 + (it.v / tot) * Math.PI * 2;
    const large = a1 - a0 > Math.PI ? 1 : 0;
    const p = a => [c + r * Math.cos(a), c + r * Math.sin(a)];
    const [x0, y0] = p(a0), [x1, y1] = p(a1 - 0.001);
    out += `<path d="M${x0},${y0} A${r},${r} 0 ${large} 1 ${x1},${y1}" fill="none" stroke="${it.color}" stroke-width="20"><title>${esc(it.label || '')} ${f1(it.v)}</title></path>`;
    a0 = a1;
  }
  return `<svg viewBox="0 0 ${size} ${size}" class="donut" width="${size}" height="${size}">${out}<text x="${c}" y="${c + 5}" text-anchor="middle" class="dc">${center}</text></svg>`;
}

// ---------- Escenarios ilustrados ----------
const lcg = s => () => ((s = (s * 9301 + 49297) % 233280) / 233280);
const crowd = (n, y0, y1, colors, seed, scale = 1) => { const r = lcg(seed); let o = ''; for (let i = 0; i < n; i++) { const x = r() * 800, y = y0 + r() * (y1 - y0), s = (0.7 + (y - y0) / (y1 - y0 + 1) * 0.9) * scale; o += `<circle cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" r="${(9 * s).toFixed(1)}" fill="${colors[Math.floor(r() * colors.length)]}"/><rect x="${(x - 12 * s).toFixed(0)}" y="${(y + 8 * s).toFixed(0)}" width="${(24 * s).toFixed(0)}" height="${(30 * s).toFixed(0)}" rx="${(8 * s).toFixed(0)}" fill="${colors[Math.floor(r() * colors.length)]}"/>`; } return o; };
const grad = (id, a, b) => `<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`;
const stars = (n, seed) => { const r = lcg(seed); let o = ''; for (let i = 0; i < n; i++) o += `<circle cx="${(r() * 800).toFixed(0)}" cy="${(r() * 130).toFixed(0)}" r="${(r() * 1.4 + 0.3).toFixed(1)}" fill="#fff" opacity="${(0.3 + r() * 0.6).toFixed(2)}"/>`; return o; };

/** Fondo fotográfico sin deformar: copia desenfocada que rellena + imagen a ancho completo con proporción original. */
export function photoBg(key, { zoom = true } = {}) {
  const p = ASSETS[key]; if (!p) return '';
  return `<div class="bd photo ${zoom ? 'zoom' : ''}" data-img="${key}"><i style="background-image:url('${p}')"></i><img src="${p}" alt="" decoding="async"><b class="vig"></b></div>`;
}
export function backdrop(kind, accent = '#c9a24b') {
  const key = kind.startsWith('img:') ? kind.slice(4) : SCENE_IMG[kind];
  if (key && ASSETS[key]) return photoBg(key);
  const dark = '#0b1020';
  let body = '';
  switch (kind) {
    case 'plato':
      body = `<defs>${grad('p1', '#0a1330', '#05060f')}<radialGradient id="p2"><stop offset="0" stop-color="${accent}" stop-opacity=".5"/><stop offset="1" stop-color="${accent}" stop-opacity="0"/></radialGradient></defs><rect width="800" height="360" fill="url(#p1)"/>
      <rect x="60" y="40" width="680" height="170" rx="8" fill="#10224d" stroke="${accent}" stroke-width="3"/><rect x="80" y="58" width="300" height="134" fill="#173079" opacity=".9"/><rect x="400" y="58" width="320" height="134" fill="#0e1a42"/><text x="560" y="135" text-anchor="middle" fill="${accent}" font-size="38" font-weight="800" font-family="Georgia">DEBATE</text>
      <polygon points="150,0 90,300 250,300" fill="url(#p2)" opacity=".5"/><polygon points="650,0 560,300 740,300" fill="url(#p2)" opacity=".5"/>
      <rect y="250" width="800" height="110" fill="#0d0f1d"/><path d="M120 290 L680 290 L720 340 L80 340Z" fill="#1c2340" stroke="${accent}" stroke-opacity=".5"/>
      <rect x="170" y="238" width="110" height="52" rx="6" fill="#1a2347" stroke="${accent}"/><rect x="520" y="238" width="110" height="52" rx="6" fill="#1a2347" stroke="${accent}"/><rect x="345" y="226" width="110" height="64" rx="6" fill="#222c58" stroke="#fff" stroke-opacity=".4"/>
      <g fill="#05060f"><rect x="20" y="230" width="46" height="46" rx="6"/><circle cx="43" cy="253" r="14" fill="#1a1f33"/><rect x="734" y="230" width="46" height="46" rx="6"/><circle cx="757" cy="253" r="14" fill="#1a1f33"/></g>`;
      break;
    case 'rueda':
      body = `<defs>${grad('r1', '#1c2340', '#0b1020')}</defs><rect width="800" height="360" fill="url(#r1)"/><rect x="40" y="30" width="720" height="190" rx="6" fill="${accent}" opacity=".18"/><rect x="40" y="30" width="720" height="190" rx="6" fill="none" stroke="${accent}" stroke-width="2"/>
      <text x="400" y="145" text-anchor="middle" font-family="Georgia" font-size="72" font-weight="800" fill="${accent}" opacity=".5">COMPARECENCIA</text>
      <path d="M300 220 L500 220 L520 300 L280 300Z" fill="#2b3454"/><rect x="380" y="180" width="6" height="40" fill="#999"/><circle cx="383" cy="176" r="7" fill="#ddd"/><rect x="415" y="188" width="6" height="32" fill="#999"/><circle cx="418" cy="184" r="7" fill="#ddd"/>
      ${crowd(46, 285, 355, ['#1a2038', '#232b4a', '#2c3558', '#151a2e'], 11, 0.9)}<g fill="#fff" opacity=".85"><circle cx="90" cy="300" r="3"/><circle cx="650" cy="310" r="3"/><circle cx="210" cy="322" r="2.5"/><circle cx="560" cy="298" r="2.5"/></g>`;
      break;
    case 'exterior':
      body = `<defs>${grad('e1', '#2a1a4a', '#d98b5f')}</defs><rect width="800" height="360" fill="url(#e1)"/>${stars(30, 3)}<circle cx="650" cy="200" r="40" fill="#ffd98a" opacity=".5"/>
      <rect x="140" y="130" width="520" height="150" fill="#d9c7a0"/><polygon points="200,130 400,60 600,130" fill="#cdb98e"/><polygon points="240,128 400,78 560,128" fill="#e8d9b4"/>
      ${[0, 1, 2, 3, 4, 5].map(i => `<rect x="${215 + i * 66}" y="140" width="22" height="125" fill="#efe3c4"/>`).join('')}
      <rect x="100" y="265" width="600" height="20" fill="#bda97c"/><rect x="80" y="285" width="640" height="18" fill="#a99565"/><rect x="60" y="303" width="680" height="57" fill="#5b4c35"/>
      <circle cx="150" cy="255" r="22" fill="#a88a4a"/><circle cx="650" cy="255" r="22" fill="#a88a4a"/><rect x="394" y="30" width="3" height="40" fill="#ccc"/><rect x="397" y="30" width="30" height="18" fill="#c8102e"/><rect x="397" y="38" width="30" height="8" fill="#ffc400"/>
      ${crowd(18, 320, 358, ['#241a14', '#3a2a20', '#1a1410'], 5, 0.9)}`;
      break;
    case 'moncloa':
      body = `<defs>${grad('m1', '#1e3a5f', '#f2b878')}</defs><rect width="800" height="360" fill="url(#m1)"/>
      <rect x="170" y="150" width="460" height="130" fill="#ccb89a"/><rect x="330" y="110" width="140" height="170" fill="#d8c6a6"/><polygon points="320,110 400,70 480,110" fill="#8d6a55"/>
      ${Array.from({ length: 14 }, (_, i) => `<rect x="${190 + i * 31}" y="190" width="14" height="30" fill="#5a4838"/>`).join('')}${Array.from({ length: 5 }, (_, i) => `<rect x="${348 + i * 24}" y="130" width="12" height="28" fill="#5a4838"/>`).join('')}
      <rect y="280" width="800" height="80" fill="#3f6b3a"/><rect x="360" y="280" width="80" height="80" fill="#c9b793"/>${[40, 130, 220, 580, 680, 760].map(x => `<circle cx="${x}" cy="270" r="34" fill="#2c5a2c"/><rect x="${x - 4}" y="290" width="8" height="30" fill="#4a3a2a"/>`).join('')}
      <rect x="397" y="40" width="3" height="40" fill="#ddd"/><rect x="400" y="40" width="32" height="20" fill="#c8102e"/><rect x="400" y="47" width="32" height="7" fill="#ffc400"/>`;
      break;
    case 'congreso':
      body = `<defs>${grad('c1', '#241a35', '#0b1020')}</defs><rect width="800" height="360" fill="url(#c1)"/>
      ${[0, 1, 2, 3, 4, 5, 6].map(i => `<path d="M${60 + i * 30} 330 A${340 - i * 30} ${300 - i * 28} 0 0 1 ${740 - i * 30} 330" fill="none" stroke="${i % 2 ? '#7a1f2a' : '#8b2634'}" stroke-width="13"/>`).join('')}
      <rect x="330" y="40" width="140" height="70" fill="#3a2a1a" stroke="#caa24b"/><text x="400" y="85" text-anchor="middle" fill="#caa24b" font-family="Georgia" font-size="22">PRESIDENCIA</text>
      <ellipse cx="400" cy="342" rx="140" ry="16" fill="#0006"/>`;
      break;
    case 'calle':
      body = `<defs>${grad('k1', '#3a3350', '#d9a679')}</defs><rect width="800" height="360" fill="url(#k1)"/>${[0, 1, 2, 3, 4].map(i => `<rect x="${i * 170 - 20}" y="${50 + (i % 2) * 30}" width="150" height="${210 - (i % 2) * 30}" fill="#2a2840"/>${Array.from({ length: 8 }, (_, j) => `<rect x="${i * 170 - 6 + (j % 3) * 42}" y="${70 + (i % 2) * 30 + Math.floor(j / 3) * 52}" width="26" height="34" fill="${(i + j) % 3 ? '#f2d58a' : '#3b3a5a'}"/>`).join('')}`).join('')}
      <rect y="260" width="800" height="100" fill="#46435a"/>${crowd(26, 280, 350, ['#222', '#444', '#5a3a3a', '#3a4a6a', '#6a5a3a'], 9, 1)}<rect x="440" y="250" width="80" height="12" fill="${accent}"/>`;
      break;
    case 'radio':
      body = `<defs>${grad('a1', '#2a0f14', '#0b0a10')}</defs><rect width="800" height="360" fill="url(#a1)"/>${Array.from({ length: 8 }, (_, i) => `<rect x="${40 + i * 92}" y="40" width="74" height="150" rx="6" fill="#3b2024" stroke="#5a2f35"/>`).join('')}
      <rect x="560" y="64" width="190" height="52" rx="10" fill="#c8102e"/><text x="655" y="98" text-anchor="middle" fill="#fff" font-weight="800" font-size="22" font-family="Arial">EN EL AIRE</text>
      <rect x="130" y="250" width="540" height="22" fill="#4a3a30"/><rect x="130" y="272" width="540" height="88" fill="#2b2220"/><path d="M400 250 L400 190 Q 400 170 430 175" stroke="#999" stroke-width="5" fill="none"/><ellipse cx="438" cy="178" rx="20" ry="26" fill="#222" stroke="#999"/>`;
      break;
    case 'sede':
      body = `<defs>${grad('s1', '#0a1030', '#1f2a5c')}</defs><rect width="800" height="360" fill="url(#s1)"/>${stars(40, 8)}
      <rect x="120" y="70" width="560" height="230" fill="#202a52"/>${Array.from({ length: 5 }, (_, i) => `<rect x="${160 + i * 105}" y="110" width="60" height="70" fill="#ffd98a" opacity=".85"/>`).join('')}<rect x="340" y="190" width="120" height="14" fill="${accent}"/><rect x="120" y="70" width="560" height="26" fill="${accent}"/>
      ${[100, 700].map(x => `<rect x="${x}" y="40" width="4" height="260" fill="#ccc"/><rect x="${x + 4}" y="40" width="${x < 400 ? 56 : -56}" height="34" fill="${accent}"/>`).join('')}
      <rect y="300" width="800" height="60" fill="#161c3a"/>${crowd(34, 306, 355, ['#e8e8f0', '#ffd98a', '#c8d4ff', '#ff9aa8'], 4, 0.95)}`;
      break;
    case 'mitin':
      body = `<defs>${grad('t1', '#12051f', '#2a0f3a')}<radialGradient id="t2"><stop offset="0" stop-color="${accent}" stop-opacity=".8"/><stop offset="1" stop-color="${accent}" stop-opacity="0"/></radialGradient></defs><rect width="800" height="360" fill="url(#t1)"/>
      <polygon points="120,0 40,290 260,290" fill="url(#t2)" opacity=".45"/><polygon points="400,0 280,290 520,290" fill="url(#t2)" opacity=".5"/><polygon points="680,0 540,290 760,290" fill="url(#t2)" opacity=".45"/>
      <rect x="150" y="60" width="500" height="120" rx="6" fill="${accent}" opacity=".25" stroke="${accent}" stroke-width="3"/><rect x="250" y="190" width="300" height="46" fill="#222"/><rect x="380" y="150" width="40" height="46" rx="14" fill="#555"/><circle cx="400" cy="140" r="16" fill="#c9a07a"/>
      ${crowd(70, 255, 358, ['#111', '#222', '#333', accent, '#ddd'], 21, 1)}${Array.from({ length: 9 }, (_, i) => `<rect x="${60 + i * 80}" y="${240 - (i % 3) * 14}" width="3" height="40" fill="#ddd"/><rect x="${63 + i * 80}" y="${240 - (i % 3) * 14}" width="26" height="16" fill="${accent}"/>`).join('')}`;
      break;
    case 'aeropuerto':
      body = `<defs>${grad('ae', '#243b6b', '#f0b27a')}</defs><rect width="800" height="360" fill="url(#ae)"/><rect y="250" width="800" height="110" fill="#3b3f4f"/><rect y="296" width="800" height="5" fill="#fff" opacity=".5"/>
      <rect x="40" y="130" width="420" height="130" fill="#cfd6e4"/><rect x="40" y="130" width="420" height="22" fill="#8896b3"/>${Array.from({ length: 9 }, (_, i) => `<rect x="${58 + i * 44}" y="170" width="30" height="60" fill="#6f87b5" opacity=".8"/>`).join('')}<rect x="490" y="60" width="14" height="190" fill="#9aa4bd"/><rect x="480" y="50" width="34" height="22" fill="#d9e1f5"/>
      <g transform="translate(520 205)"><path d="M0 40 L190 28 Q230 28 250 38 Q230 52 190 52 L0 52z" fill="#f5f7fb"/><path d="M60 38 L110 -4 L128 -4 L108 38z" fill="#e5484d" opacity=".9"/><path d="M95 52 L130 86 L146 86 L128 52z" fill="#c8d0e6"/><circle cx="215" cy="40" r="4" fill="#27406b"/></g>`;
      break;
    case 'despacho':
      body = `<defs>${grad('d1', '#1a1f33', '#0b0f1c')}</defs><rect width="800" height="360" fill="url(#d1)"/><rect x="490" y="30" width="250" height="170" rx="4" fill="#27406b"/><polygon points="490,200 740,200 740,160 640,120 560,150 490,140" fill="#183055"/><rect x="490" y="30" width="250" height="170" rx="4" fill="none" stroke="${accent}" stroke-width="4"/><line x1="615" y1="30" x2="615" y2="200" stroke="${accent}" stroke-width="3"/>
      <rect x="40" y="40" width="200" height="230" fill="#2a1e17"/>${Array.from({ length: 6 }, (_, i) => `<rect x="48" y="${52 + i * 36}" width="184" height="6" fill="#4a3426"/>${Array.from({ length: 12 }, (_, j) => `<rect x="${52 + j * 15}" y="${30 + i * 36 + 4}" width="11" height="${20 + (j % 3) * 4}" fill="${['#8b2e2e', '#2e4b8b', '#8b7a2e', '#2e8b5a'][(i + j) % 4]}"/>`).join('')}`).join('')}
      <path d="M180 300 L700 300 L740 350 L140 350Z" fill="#3a2a1f"/><rect x="180" y="270" width="520" height="36" fill="#4b362a"/><rect x="560" y="236" width="90" height="34" rx="4" fill="#111827" stroke="${accent}"/>`;
      break;
    default:
      body = `<rect width="800" height="360" fill="${dark}"/>`;
  }
  return `<svg class="bd" viewBox="0 0 800 360" preserveAspectRatio="xMidYMid slice">${body}</svg>`;
}
export const SCENE_BD = { rueda: 'rueda', tv: 'plato', radio: 'radio', calle: 'calle', mitin: 'mitin', control: 'congreso', debate: 'plato', sede: 'sede', moncloa: 'moncloa', exterior: 'exterior', despacho: 'despacho' };

/** SceneHUD: interfaz de escena (EN DIRECTO / sesión / debate / mitin): insignia, localización, contador, pregunta central, opciones A-D y rótulo inferior. */
export function sceneHud({ badge, kind = 'live', venue = '', chan = '', right = '', who = '', q = '', sub = '', opts = [], free = '', ticker = '' }) {
  return `<div class="shud ${kind}"><div class="sh-top"><span class="sh-badge ${kind}"><i></i>${badge}</span>${venue ? `<span class="sh-venue">${venue}</span>` : ''}${chan ? `<span class="sh-chan">${chan}</span>` : ''}<span class="sh-r">${right}</span></div>
  <div class="sh-q">${who ? `<small>${who}</small>` : ''}<h2>${q}</h2>${sub}</div>
  <div class="sh-opts">${opts.map((o, i) => `<button class="sh-o" data-a="${o.a}" ${Object.entries(o.d || {}).map(([k, v]) => `data-${k}="${esc(v)}"`).join(' ')}><b>${'ABCDE'[i]}</b><span>${o.t}</span></button>`).join('')}</div>
  ${free ? `<div class="sh-free">${free}</div>` : ''}${ticker ? `<div class="sh-tick"><b>ÚLTIMA HORA</b><span>${ticker}</span></div>` : ''}</div>`;
}
