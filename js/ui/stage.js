// MOTOR 2.5D: la fotografía del escenario ocupa toda la pantalla; encima hay capas independientes (luz, ventana, zonas
// interactivas invisibles, pantallas vivas, personajes y sombras) que se mueven con parallax y hacen zoom cinematográfico.
// No hay geometría 3D improvisada: la imagen ES el escenario.
import { S } from '../state.js';
import { H } from './core.js';
import { ASSETS } from '../data/assets.js';
import { LOC, people } from '../engine/world.js';
import { esc, trunc } from '../util.js';
import { figure, hasFigure } from './characters.js';
import { portrait, cutUrl } from './art.js';
import { ph, unreadCount } from '../engine/phone.js';
import { ADVISOR_LINES } from '../data/content.js';

// Zonas en píxeles de la imagen original: [x, y, ancho, alto]. Se convierten a % para quedar pegadas al objeto con cualquier resolución.
export const ROOMS = {
  fp: {
    img: 'despacho_fp', w: 1672, h: 941, native: 'dusk',
    zones: { pc: [[598, 322, 490, 346]], phone: [[1108, 548, 158, 146]], tv: [[1335, 26, 326, 228]], docs: [[1288, 588, 384, 208], [40, 632, 396, 168], [30, 502, 368, 170], [1442, 466, 230, 104]], agenda: [[1250, 414, 178, 148]], door: [[1232, 300, 420, 205]], staff: [[255, 320, 280, 185]] },
    tiles: [[660, 458, 60, 70, 'partido', 'Situación política'], [722, 458, 60, 70, 'gobierno', 'Consejo de Ministros'], [784, 458, 60, 70, 'congreso', 'Legislatura'], [846, 458, 60, 70, 'mapa', 'Territorios'], [908, 458, 60, 70, 'economia', 'Economía y Presupuestos'], [970, 458, 60, 70, 'encuestas', 'Opinión pública']],
    tv: [1342, 189, 316, 59], lamp: [240, 300, 260], win: [655, 8, 375, 320], badge: { phone: [1262, 548], docs: [1640, 596], agenda: [1420, 420] },
    focus: { pc: [843, 440, 1.75], docs: [1480, 690, 2.3], door: [1440, 400, 2.2], staff: [395, 410, 2.4] },
  },
  bib: {
    img: 'despacho_biblioteca', w: 551, h: 224, native: 'day',
    zones: { pc: [[62, 126, 62, 54]], phone: [[236, 164, 36, 18]], docs: [[118, 170, 120, 22]], tv: [[408, 40, 76, 72]], agenda: [[252, 40, 42, 96]], door: [[505, 120, 46, 80]], staff: [[336, 135, 150, 60]] },
    lamp: [150, 120, 120], win: [60, 0, 90, 130], badge: { phone: [270, 164], docs: [236, 170], agenda: [292, 40] },
  },
  sed: {
    img: 'sede_interior', w: 551, h: 227, native: 'day',
    zones: { pc: [[408, 135, 60, 42]], phone: [[330, 150, 26, 20]], docs: [[310, 172, 112, 24]], tv: [[84, 54, 52, 72]], agenda: [[178, 150, 34, 44]], door: [[495, 50, 56, 120]], staff: [[75, 170, 100, 57]] },
    lamp: [270, 20, 160], win: [160, 70, 100, 80], badge: { phone: [356, 150], docs: [420, 172], agenda: [212, 150] },
  },
};
const TIPS = { pc: ['Ordenador', 'Partido, economía, marketing y campañas'], phone: ['Teléfono móvil', 'Redes sociales, mensajes, llamadas y negociaciones'], tv: ['Televisión', 'Noticias, encuestas y acontecimientos nacionales'], docs: ['Documentos', 'Leyes, propuestas, informes y decisiones'], agenda: ['Calendario', 'Agenda, mítines, debates y elecciones'], door: ['Reuniones y salidas', 'Reuniones, desplazamientos y actos públicos'], staff: ['Asesores', 'Conversaciones, recomendaciones e información'] };
export const OFFICE_ROOM = { moncloa: 'fp', lider: 'fp', sede: 'sed' };

// Luz según la hora, relativa a la hora que ya muestra la fotografía.
const L = {
  day: { f: 'brightness(1) saturate(1)', o: 'rgba(0,0,0,0)', lamp: 0, win: 'rgba(0,0,0,0)' },
  dawn: { f: 'brightness(.96) saturate(.9)', o: 'rgba(255,170,120,.12)', lamp: .25, win: 'rgba(255,190,140,.2)' },
  dusk: { f: 'brightness(.94) saturate(1.1)', o: 'rgba(255,125,60,.15)', lamp: .55, win: 'rgba(255,120,60,.18)' },
  eve: { f: 'brightness(.74) saturate(1.05)', o: 'rgba(55,45,130,.3)', lamp: .85, win: 'rgba(40,40,110,.5)' },
  night: { f: 'brightness(.62) saturate(.9) contrast(1.05)', o: 'rgba(8,18,70,.3)', lamp: 1, win: 'rgba(5,10,45,.7)' },
};
const LN = {
  dusk: { day: { f: 'brightness(1.2) saturate(.9) hue-rotate(-6deg)', o: 'rgba(190,220,255,.1)', lamp: .1, win: 'rgba(200,230,255,.45)' }, dawn: { f: 'brightness(1.08) saturate(.9)', o: 'rgba(255,190,150,.1)', lamp: .3, win: 'rgba(255,200,160,.3)' }, dusk: { f: 'none', o: 'rgba(0,0,0,0)', lamp: .75, win: 'rgba(0,0,0,0)' }, eve: { f: 'brightness(.82)', o: 'rgba(55,45,130,.18)', lamp: .9, win: 'rgba(30,30,100,.4)' }, night: { f: 'brightness(.62) saturate(.9) contrast(1.05)', o: 'rgba(8,18,70,.28)', lamp: 1, win: 'rgba(5,10,45,.72)' } },
};
const lightFor = (native, slot) => (LN[native] ? LN[native][slot] : L[slot]);

let host, cam, world, imgA, imgB, zonesEl, liveEl, peopleEl, tipEl, backEl, lampEl, winEl, ltEl, tvEl;
const st = { key: null, room: null, zoom: null, mx: 0, my: 0, px: 0, py: 0, slot: null, ar: 2.2, tiles: false, last: {}, raf: 0 };
const arCache = {};
const pct = (v, t) => (v / t * 100).toFixed(3) + '%';
const box = (r, z) => `left:${pct(z[0], r.w)};top:${pct(z[1], r.h)};width:${pct(z[2], r.w)};height:${pct(z[3], r.h)}`;

function imageOf(key, g) {
  if (key.startsWith('loc:')) { const bd = LOC[key.slice(4)].bd; const k = bd.startsWith('img:') ? bd.slice(4) : 'sala_reuniones'; return { src: ASSETS[k] || ASSETS.sala_reuniones, room: null, native: 'day' }; }
  const r = ROOMS[key.slice(5)]; return { src: ASSETS[r.img], room: r, native: r.native };
}
function setAR(ar) { st.ar = ar; cam.style.setProperty('--ar', ar); resize(); }
function resize() { const h = cam.offsetHeight; host.style.setProperty('--wh', h); }

function setRoom(key, g) {
  st.key = key; const im = imageOf(key, g); st.room = im.room; st.native = im.native; st.tiles = false; st.last = {};
  const next = imgB.classList.contains('on') ? imgA : imgB, prev = next === imgA ? imgB : imgA;
  const apply = ar => { setAR(ar); next.classList.add('on'); prev.classList.remove('on'); };
  if (im.room) setAR(im.room.w / im.room.h);
  next.onload = () => { if (!im.room) apply(next.naturalWidth / next.naturalHeight); else { next.classList.add('on'); prev.classList.remove('on'); } };
  next.src = im.src; if (next.complete && next.naturalWidth) next.onload();
  const r = im.room;
  zonesEl.innerHTML = r ? Object.entries(r.zones).filter(([id]) => ['pc', 'phone', 'tv', 'docs', 'agenda'].includes(id)).map(([id, zs]) => zs.map((z, i) => `<div class="zn z-${id}" data-id="${id}" style="${box(r, z)}"></div>`).join('')).join('') + (r.tiles ? r.tiles.map(t => `<div class="tl" data-v="${t[4]}" data-t="${esc(t[5])}" style="${box(r, t)}"></div>`).join('') : '') : '';
  tvEl.style.cssText = r && r.tv ? box(r, r.tv) : 'display:none'; tvEl.style.display = r && r.tv ? '' : 'none';
  lampEl.style.cssText = r && r.lamp ? `left:${pct(r.lamp[0], r.w)};top:${pct(r.lamp[1], r.h)};width:${pct(r.lamp[2], r.w)};padding-top:${pct(r.lamp[2], r.w)}` : 'display:none';
  winEl.style.cssText = r && r.win ? box(r, r.win) : 'display:none';
  liveEl.innerHTML = r ? Object.entries(r.badge || {}).map(([id, p]) => `<b class="sbd sbd-${id}" hidden style="left:${pct(p[0], r.w)};top:${pct(p[1], r.h)}"></b>`).join('') + `<div class="adv" hidden style="left:${pct(r.zones.staff[0][0] + r.zones.staff[0][2] / 2, r.w)};top:${pct(r.zones.staff[0][1] + 10, r.h)}"></div>` : '';
  peopleEl.innerHTML = '';
  host.classList.toggle('room-loc', !r); host.classList.toggle('room-desk', !!r);
}

// Posiciones normalizadas por sala: x (0..1 del ancho), y (línea de los pies, 0..1 del alto), s (altura relativa), sit (sentado: se recorta a la altura de la mesa/escaño).
const SEATS = [{ x: .19, y: .93, s: .5, sit: 1 }, { x: .81, y: .93, s: .5, sit: 1 }, { x: .36, y: .82, s: .36, sit: 1 }, { x: .64, y: .82, s: .36, sit: 1 }, { x: .08, y: .84, s: .36, sit: 1 }, { x: .92, y: .84, s: .36, sit: 1 }];
const TABLE = [{ x: .30, y: 1.0, s: .78, sit: 1 }, { x: .70, y: 1.0, s: .78, sit: 1 }, { x: .12, y: 1.0, s: .72, sit: 1 }, { x: .88, y: 1.0, s: .72, sit: 1 }, { x: .5, y: 1.0, s: .7, sit: 1 }];
const LAYOUT = {
  congreso: SEATS, senado: SEATS, parlauto: SEATS, europeo: SEATS,
  negociaciones: TABLE, crisis: TABLE, campana: TABLE, moncloa: TABLE, ministerios: TABLE, zarzuela: TABLE,
  tv: [{ x: .34, y: .96, s: .72, sit: 1 }, { x: .66, y: .96, s: .72, sit: 1 }, { x: .5, y: 1, s: .6, sit: 1 }],
  radio: [{ x: .3, y: 1, s: .8, sit: 1 }, { x: .7, y: 1, s: .8, sit: 1 }],
  calle: [{ x: .3, y: .98, s: .5 }, { x: .7, y: .98, s: .5 }, { x: .5, y: .94, s: .44 }],
  prensa: [{ x: .28, y: .98, s: .56 }, { x: .72, y: .98, s: .56 }, { x: .5, y: .94, s: .48 }],
  recinto: [{ x: .22, y: .98, s: .5 }, { x: .78, y: .98, s: .5 }],
};
function placeHTML(p, i, n, loc) {
  const L = LAYOUT[loc], sl = L ? L[i % L.length] : { x: n === 1 ? .5 : .2 + i * (.6 / (n - 1)), y: .98, s: .55 };
  const sit = !!sl.sit, h = `calc(var(--wh,700) * ${sl.s} * 1px)`;
  const body = hasFigure(p.name, 'body') ? figure(p.name, { view: 'body', act: sit ? 'talk' : 'idle', expr: 'seriedad', color: p.color, height: 300, seated: sit }) : cutUrl(p.name) ? `<img class="cutfig" src="${cutUrl(p.name)}" alt="">` : `<div class="bust"><span style="background:${p.color}"></span>${portrait(p.name, p.color, { size: 92, ring: false })}</div>`;
  return `<button class="sp ${sit ? 'sit' : ''}" data-id="${esc(p.id)}" style="left:${(sl.x * 100).toFixed(1)}%;top:${(sl.y * 100).toFixed(1)}%;--ph:${h};z-index:${10 + Math.round(sl.y * 10)}"><div class="sp-fig">${body}</div><i class="sp-sh"></i><span class="sp-nm"><b>${esc(p.name.split(' ').slice(0, 2).join(' '))}</b><small>${esc(p.role)}</small></span></button>`;
}

function focusOf(id) {
  const r = st.room; if (!r) return null; const f = r.focus && r.focus[id]; if (f) return f;
  const z = r.zones[id][0]; const bw = z[2] / r.w; return [z[0] + z[2] / 2, z[1] + z[3] / 2, Math.max(1.5, Math.min(4.6, 0.5 / bw))];
}

function applyZoom() {
  const W = cam.offsetWidth, Hh = cam.offsetHeight; let fx = .5, fy = .5, s = 1;
  if (st.zoom && st.room) { const f = focusOf(st.zoom); if (f) { fx = f[0] / st.room.w; fy = f[1] / st.room.h; s = f[2]; } } else if (st.zoom) { s = 1.12; }
  cam.style.transformOrigin = `${fx * 100}% ${fy * 100}%`; cam.style.transform = `translate(${W * (.5 - fx)}px,${Hh * (.5 - fy)}px) translate(-50%,-50%) scale(${s})`;
  host.classList.toggle('zoomed', !!st.zoom);
}
function loop() {
  st.raf = requestAnimationFrame(loop); const k = st.zoom ? .04 : .08; const tx = st.zoom ? 0 : st.mx, ty = st.zoom ? 0 : st.my;
  st.px += (tx - st.px) * k; st.py += (ty - st.py) * k; if (Math.abs(st.px - (st.ppx ?? 9)) < .0005 && Math.abs(st.py - (st.ppy ?? 9)) < .0005) return; st.ppx = st.px; st.ppy = st.py;
  world.style.transform = `translate(${-st.px * 18}px,${-st.py * 11}px) scale(1.04)`; peopleEl.style.transform = `translate(${-st.px * 16}px,${-st.py * 6}px)`;
}

const slotOf = g => { const h = g.m / 60; return h < 6.5 || h >= 21 ? 'night' : h < 8.5 ? 'dawn' : h < 17.5 ? 'day' : h < 20 ? 'dusk' : 'eve'; };

export function sync(g, o) {
  if (!host) return; const key = o.loc ? 'loc:' + o.loc : 'desk:' + (OFFICE_ROOM[o.office] || 'bib');
  if (key !== st.key) setRoom(key, g);
  const slot = slotOf(g), lt = lightFor(st.native, slot);
  if (st.slot !== slot + st.key) { st.slot = slot + st.key; imgA.style.filter = imgB.style.filter = lt.f; ltEl.style.background = lt.o; lampEl.style.opacity = lt.lamp; winEl.style.background = lt.win; host.dataset.slot = slot; }
  const z = o.loc ? null : (o.zoom || null); const tilesOn = !!(z === 'pc' && o.pcMenu && st.room && st.room.tiles);
  if (st.zoom !== z || st.tiles !== tilesOn) { st.zoom = z; st.tiles = tilesOn; applyZoom(); }
  host.classList.toggle('tiles', tilesOn);
  const r = st.room;
  if (r) {
    const s0 = g.stories[g.stories.length - 1], live = s0 && s0.w >= 1.4 && g.t - s0.t <= 1, kTv = (s0 ? s0.id : '') + live;
    if (st.last.tv !== kTv) { st.last.tv = kTv; tvEl.innerHTML = r.tv ? `<i>${live ? 'ÚLTIMA HORA' : 'ACTUALIDAD POLÍTICA'}</i><b>${esc(trunc(s0 ? s0.title : 'Jornada tranquila en la política', 64))}</b>` : ''; tvEl.classList.toggle('live', !!live); }
    const calls = g.pending.filter(p => p.kind === 'llamada').length, un = unreadCount(g), today = g.agenda.filter(a => !a.done && a.t === g.t).length, docsN = today + g.crises.length + g.pending.filter(p => p.kind !== 'llamada').length;
    const bd = { phone: un + calls, docs: docsN, agenda: today };
    for (const id in bd) { const el = liveEl.querySelector('.sbd-' + id); if (el) { el.hidden = !bd[id]; el.textContent = bd[id]; } }
    zonesEl.querySelectorAll('.z-phone').forEach(e => e.classList.toggle('ring', !!calls));
    const gp = o.guided, adv = gp ? { name: gp.name, id: gp.id } : null, kA = gp ? gp.id : '';
    if (st.last.adv !== kA) { st.last.adv = kA; const el = liveEl.querySelector('.adv'); if (el) { el.hidden = !adv; el.innerHTML = adv ? `${portrait(adv.name, gp.color || '#2f7bbf', { size: 56 })}<span>${esc(trunc(gp.say, 70))}</span>` : ''; el.classList.remove('in'); void el.offsetWidth; el.classList.add('in'); } }
  } else {
    const list = people(g, o.loc), kP = o.loc + ':' + list.map(p => p.id).join();
    if (st.last.ppl !== kP) { st.last.ppl = kP; peopleEl.innerHTML = list.map((p, i) => placeHTML(p, i, list.length, o.loc)).join(''); }
  }
}

export function zoneCenter(id) { const r = st.room; if (!r || !r.zones[id]) return [.5, .5]; const z = r.zones[id][0]; return [(z[0] + z[2] / 2) / r.w, (z[1] + z[3] / 2) / r.h]; }

export function init(el) {
  host = el; host.classList.add('stg');
  host.innerHTML = `<div class="stg-cam"><div class="stg-world"><img class="im" alt="" decoding="async"><img class="im" alt="" decoding="async"><div class="stg-lt"></div><div class="stg-win"></div><div class="stg-lamp"></div><div class="stg-zones"></div><div class="stg-tv"></div><div class="stg-live"></div></div><div class="stg-people"></div></div><div class="stg-tip"></div>`;
  cam = host.querySelector('.stg-cam'); world = host.querySelector('.stg-world'); [imgA, imgB] = world.querySelectorAll('.im'); zonesEl = host.querySelector('.stg-zones'); liveEl = host.querySelector('.stg-live'); peopleEl = host.querySelector('.stg-people'); tipEl = host.querySelector('.stg-tip'); lampEl = host.querySelector('.stg-lamp'); winEl = host.querySelector('.stg-win'); ltEl = host.querySelector('.stg-lt'); tvEl = host.querySelector('.stg-tv');
  new ResizeObserver(() => { resize(); applyZoom(); }).observe(host);
  addEventListener('pointermove', e => { const r = host.getBoundingClientRect(); st.mx = Math.max(-.5, Math.min(.5, (e.clientX - r.left) / r.width - .5)); st.my = Math.max(-.5, Math.min(.5, (e.clientY - r.top) / r.height - .5)); if (tipEl.classList.contains('on')) { tipEl.style.left = e.clientX - r.left + 16 + 'px'; tipEl.style.top = e.clientY - r.top + 14 + 'px'; } }, { passive: true });
  host.addEventListener('pointerover', e => { const z = e.target.closest('.zn,.tl,.sp'); if (!z) { tipEl.classList.remove('on'); return; } let t, d; if (z.classList.contains('tl')) { t = z.dataset.t; d = 'Abrir esta aplicación'; } else if (z.classList.contains('sp')) { t = 'Hablar con ' + z.querySelector('b').textContent; d = z.querySelector('small').textContent; } else [t, d] = TIPS[z.dataset.id]; tipEl.innerHTML = `<b>${esc(t)}</b><small>${esc(d)}</small>`; tipEl.classList.add('on'); host.querySelectorAll('.zn.hov').forEach(n => n.classList.remove('hov')); if (z.classList.contains('zn')) host.querySelectorAll(`.zn[data-id="${z.dataset.id}"]`).forEach(n => n.classList.add('hov')); });
  host.addEventListener('pointerleave', () => tipEl.classList.remove('on'));
  host.addEventListener('pointerout', e => { if (!e.relatedTarget || !e.relatedTarget.closest || !e.relatedTarget.closest('.zn,.tl,.sp')) { tipEl.classList.remove('on'); host.querySelectorAll('.zn.hov').forEach(n => n.classList.remove('hov')); } });
  host.addEventListener('click', e => {
    const tl = e.target.closest('.tl'); if (tl && st.tiles) { H['pc-tile']({ v: tl.dataset.v }); return; }
    if (st.zoom) return; const z = e.target.closest('.zn'); if (z) { H.dk({ id: z.dataset.id }); return; }
    const sp = e.target.closest('.sp'); if (sp) H['sc-person']({ id: sp.dataset.id });
  });
  loop();
}
