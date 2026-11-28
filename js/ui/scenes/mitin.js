// MITIN CINEMATOGRÁFICO 2.5D: llegada, antesala, entrada al escenario, discurso por fases con decisiones sobre la escena, final y resumen.
// Planos fotográficos con cámara animada (WAAPI), público de lienzo con animaciones independientes, luces, LED, confeti, flashes y audio procedural.
import { S, act, setSetting } from '../../state.js';
import { esc, fmtN, clamp, trunc, f1, R } from '../../util.js';
import { PROVS } from '../../data/geo.js';
import { TOPIC } from '../../data/topics.js';
import { analyze, evaluate } from '../../engine/social.js';
import { ASSETS } from '../../data/assets.js';
import { figure, hasFigure } from '../characters.js';
import { portrait, cutUrl, partyLogo } from '../art.js';
import { RA } from '../audio.js';
import { perform, VENUES, GUESTS } from './rally.js';
import { fxChips } from '../shell.js';

// Configuración visual por tipo de recinto. led/pod: rectángulo [x,y,w,h] y punto (en % de la fotografía).
const VC = {
  sala: { wide: 'escenario_vacio', pov: null, ext: 'sede_exterior', rev: 0.3, dens: 0.55, led: [28, 14, 42, 54], pod: [50, 70], tint: '#ffb070', shots: ['front', 'side', 'wide', 'crowd'], kind: 'Sala de actos' },
  auditorio: { wide: 'escenario_vacio', pov: null, ext: 'sede_exterior', rev: 0.6, dens: 0.8, led: [28, 14, 42, 54], pod: [50, 70], tint: '#8ab4ff', shots: ['front', 'side', 'wide', 'crowd', 'tv'], kind: 'Auditorio' },
  plaza: { wide: 'escenario_atardecer', pov: 'mitin_multitud', ext: 'ayuntamiento_plaza', rev: 0.05, dens: 0.85, led: [43, 6, 21, 32], pod: [50, 40], tint: '#ffb27a', shots: ['front', 'pov', 'side', 'wide', 'aerial', 'tv'], kind: 'Plaza', outdoor: true },
  congresos: { wide: 'escenario_vacio', pov: null, ext: 'congreso_exterior', rev: 0.7, dens: 0.9, led: [28, 14, 42, 54], pod: [50, 70], tint: '#9ad0ff', shots: ['front', 'side', 'wide', 'crowd', 'tv'], kind: 'Palacio de congresos' },
  pabellon: { wide: 'escenario_mitin_noche', pov: 'mitin_multitud', ext: 'sede_exterior', rev: 0.8, dens: 1, led: [23, 8, 56, 38], pod: [52, 62], tint: '#ff8a6a', shots: ['front', 'pov', 'side', 'wide', 'tv'], kind: 'Pabellón deportivo' },
  estadio: { wide: 'escenario_mitin_noche', pov: 'mitin_multitud', ext: 'congreso_exterior', rev: 0.4, dens: 1, led: [23, 8, 56, 38], pod: [52, 62], tint: '#ffd27a', shots: ['front', 'pov', 'side', 'wide', 'aerial', 'crowd', 'tv'], kind: 'Gran estadio', outdoor: true },
  cierre: { wide: 'escenario_mitin_noche', pov: 'mitin_multitud', ext: 'congreso_exterior', rev: 0.4, dens: 1, led: [23, 8, 56, 38], pod: [52, 62], tint: '#ffd27a', shots: ['front', 'pov', 'side', 'wide', 'aerial', 'crowd', 'tv'], kind: 'Mitin de cierre de campaña', outdoor: true },
};
const SHOT_VIEW = {
  front: { y0: 0.82, y1: 1.05, smin: 0.42, smax: 0.9, mode: 'back', blur: 2.5 }, side: { y0: 0.82, y1: 1.05, smin: 0.5, smax: 1, mode: 'back', blur: 2 }, wide: { y0: 0.7, y1: 0.93, smin: 0.28, smax: 0.55, mode: 'back', blur: 0 },
  pov: { y0: 0.55, y1: 0.98, smin: 0.5, smax: 1.15, mode: 'front', blur: 0 }, crowd: { y0: 0.4, y1: 1.08, smin: 0.95, smax: 1.9, mode: 'back', blur: 0 }, aerial: { y0: 0.68, y1: 0.86, smin: 0.18, smax: 0.3, mode: 'back', blur: 0 },
  arrive: { y0: 0.9, y1: 1.05, smin: 0.34, smax: 0.6, mode: 'back', blur: 0 }, tv: null,
};
let cine = null;
const sleepMs = ms => new Promise(res => { if (!cine) return res(); const id = setTimeout(() => { done(); }, ms); const done = () => { clearTimeout(id); cine && (cine.waiters = cine.waiters.filter(w => w !== done)); res(); }; cine.waiters.push(done); });
const T = c => `perspective(1400px) rotateX(${c.rx || 0}deg) translate(${c.x || 0}%,${c.y || 0}%) scale(${c.s || 1}) rotate(${c.r || 0}deg)`;
const rnd = (a, b) => a + Math.random() * (b - a);

// ---------- Público (lienzo) ----------
class Crowd {
  constructor(cv) { this.cv = cv; this.ctx = cv.getContext('2d'); this.p = []; this.conf = []; this.v = { y0: 0.8, y1: 1.04, smin: 0.55, smax: 1.1, mode: 'back' }; this.tv = { ...this.v }; this.excite = 0.2; this.boo = 0; this.stand = 0; this.alpha = 1; this.flagCol = ['#c60b1e', '#ffc400']; this.tint = '#ffb070'; this.last = 0; this.fps = 60; this.slow = 0; this.q = 1; }
  resize() { const dpr = Math.min(devicePixelRatio || 1, cine.q === 'alta' ? 1.5 : 1), w = this.cv.clientWidth, h = this.cv.clientHeight; this.cv.width = Math.round(w * dpr); this.cv.height = Math.round(h * dpr); this.W = this.cv.width; this.H = this.cv.height; }
  populate(n, flagRate, partyCol) {
    this.p = []; this.partyCol = partyCol;
    for (let i = 0; i < n; i++) this.p.push({ u: Math.random(), row: Math.pow(Math.random(), 0.8), skin: ['#e8b894', '#d9a47c', '#c68a63', '#f0c8a8', '#a8704a'][Math.floor(rnd(0, 5))], hair: ['#1a1410', '#2a1d12', '#4a3a2c', '#8a8478', '#0e0e10', '#3a2616'][Math.floor(rnd(0, 6))], hue: Math.floor(rnd(0, 360)), sat: rnd(8, 45), lum: rnd(14, 34), ph: rnd(0, 6.28), sp: rnd(0.7, 1.5), act: 'idle', at: rnd(0, 3), flag: Math.random() < flagRate * 0.45, phone: Math.random() < 0.1, sign: Math.random() < 0.03, st: 0, sj: rnd(0.8, 1.2), flash: 0 });
    this.p.sort((a, b) => a.row - b.row);
  }
  burst(n = 160) { for (let i = 0; i < n; i++) this.conf.push({ x: rnd(0.05, 0.95), y: rnd(-0.2, 0.1), vx: rnd(-0.08, 0.08), vy: rnd(0.12, 0.38), r: rnd(0, 6), vr: rnd(-8, 8), w: rnd(0.006, 0.014), c: [this.partyCol, '#ffc400', '#ffffff', '#e4002b', '#35c46f'][Math.floor(rnd(0, 5))] }); }
  update(dt, t) {
    for (const k of ['y0', 'y1', 'smin', 'smax']) this.v[k] += (this.tv[k] - this.v[k]) * Math.min(1, dt * 1.6); this.v.mode = this.tv.mode;
    const e = this.excite, ps = this.p;
    for (const q of ps) {
      q.st += ((this.stand > q.row * 0.5 + 0.1 ? 1 : 0) - q.st) * Math.min(1, dt * (1.2 + q.sp)); q.at -= dt;
      if (q.at <= 0) {
        const r = Math.random(); q.at = rnd(1.5, 5) / (0.5 + e);
        q.act = this.boo > 0.4 && r < this.boo ? 'boo' : r < 0.15 + e * 0.5 ? 'clap' : r < 0.25 + e * 0.35 ? 'up' : q.phone && r < 0.55 ? 'phone' : q.flag && r < 0.8 ? 'flag' : q.sign && r < 0.7 ? 'sign' : r < 0.5 ? 'talk' : 'idle';
      }
      if (q.phone && Math.random() < 0.0009 + e * 0.002) q.flash = 0.18;
      if (q.flash > 0) q.flash -= dt;
    }
    for (const c of this.conf) { c.x += c.vx * dt; c.y += c.vy * dt; c.r += c.vr * dt; c.vx += Math.sin(c.r) * 0.01 * dt; } this.conf = this.conf.filter(c => c.y < 1.1);
  }
  draw(t) {
    const { ctx, W, H, v } = this; ctx.clearRect(0, 0, W, H); if (!this.alpha) return; ctx.globalAlpha = this.alpha;
    const flags = [], front = v.mode === 'front';
    for (const q of this.p) {
      const x = q.u * W, rowT = q.row, y = (v.y0 + (v.y1 - v.y0) * rowT) * H, sc = (v.smin + (v.smax - v.smin) * rowT) * H * 0.2 * q.sj, st = 0.55 + 0.45 * q.st;
      const bob = Math.sin(t * 2.2 * q.sp + q.ph) * sc * 0.03 * (q.act === 'talk' ? 2.2 : 1) + (q.act === 'up' ? -Math.abs(Math.sin(t * 5 * q.sp + q.ph)) * sc * 0.08 * this.excite : 0);
      const hy = y - sc * 1.05 * st + bob, hr = sc * 0.3, sw = sc * 1.15;
      const cloth = front ? `hsl(${q.hue},${q.sat}%,${q.lum}%)` : `hsl(${q.hue},${q.sat * 0.6}%,${q.lum * 0.42}%)`;
      // hombros
      ctx.fillStyle = cloth; ctx.beginPath(); ctx.moveTo(x - sw, y + sc * 0.9); ctx.quadraticCurveTo(x - sw * 1.05, hy + hr * 1.5, x - sw * 0.35, hy + hr * 1.35); ctx.lineTo(x + sw * 0.35, hy + hr * 1.35); ctx.quadraticCurveTo(x + sw * 1.05, hy + hr * 1.5, x + sw, y + sc * 0.9); ctx.closePath(); ctx.fill();
      // brazos
      const ph = t * 5.5 * q.sp + q.ph; ctx.lineCap = 'round'; ctx.strokeStyle = cloth; ctx.lineWidth = sc * 0.3;
      const arm = (sx, ex, ey) => { ctx.beginPath(); ctx.moveTo(x + sx * sw * 0.85, hy + hr * 1.9); ctx.lineTo(ex, ey); ctx.stroke(); };
      const handCol = front ? q.skin : '#1a1d28';
      if (q.act === 'clap') { const o = (Math.sin(ph * 1.6) * 0.5 + 0.5) * sc * 0.3; arm(-1, x - o, hy + hr * 2.6); arm(1, x + o, hy + hr * 2.6); }
      else if (q.act === 'up' || q.act === 'flag') { const w = Math.sin(ph) * sc * 0.15; arm(-1, x - sw * 0.7 + w, hy - hr * 1.5); arm(1, x + sw * 0.7 - w, hy - hr * (q.act === 'up' ? 1.8 : 3)); if (q.act === 'flag') flags.push([x + sw * 0.7 - w, hy - hr * 3, sc, q]); }
      else if (q.act === 'phone') { arm(-1, x - sw * 0.5, y + sc * 0.2); arm(1, x + sw * 0.35, hy - hr * 0.6); ctx.fillStyle = '#10131c'; ctx.fillRect(x + sw * 0.28, hy - hr * 1.25, sc * 0.2, sc * 0.34); ctx.fillStyle = q.flash > 0 ? '#ffffff' : '#7ab6ff55'; ctx.fillRect(x + sw * 0.3, hy - hr * 1.2, sc * 0.16, sc * 0.26); if (q.flash > 0) { ctx.fillStyle = '#fff8'; ctx.beginPath(); ctx.arc(x + sw * 0.38, hy - hr * 1.1, sc * 0.5, 0, 7); ctx.fill(); } }
      else if (q.act === 'sign') { arm(-1, x - sw * 0.5, hy - hr * 2.2); arm(1, x + sw * 0.5, hy - hr * 2.2); ctx.save(); ctx.translate(x, hy - hr * 3.1 + Math.sin(ph * 0.6) * sc * 0.05); ctx.rotate(Math.sin(ph * 0.5) * 0.06); ctx.fillStyle = '#f4f0e4'; ctx.fillRect(-sc * 0.7, -sc * 0.45, sc * 1.4, sc * 0.9); ctx.fillStyle = this.partyCol; ctx.fillRect(-sc * 0.55, -sc * 0.28, sc * 1.1, sc * 0.16); ctx.fillRect(-sc * 0.4, sc * 0.02, sc * 0.8, sc * 0.14); ctx.restore(); }
      else if (q.act === 'boo') { arm(-1, x - sw * 0.6, hy + hr * 1.2); arm(1, x + sw * 0.6, hy + hr * 1.2); ctx.fillStyle = handCol; ctx.fillRect(x + sw * 0.6 - sc * 0.08, hy + hr * 1.2, sc * 0.16, sc * 0.3); }
      else { arm(-1, x - sw * 0.55, y + sc * 0.15); arm(1, x + sw * 0.55, y + sc * 0.15); }
      // cabeza
      const tilt = Math.sin(t * 0.9 * q.sp + q.ph) * 0.12 * (q.act === 'talk' ? 2 : 1);
      ctx.save(); ctx.translate(x, hy); ctx.rotate(tilt);
      const gr = ctx.createRadialGradient(-hr * 0.3, -hr * 0.4, hr * 0.1, 0, 0, hr * 1.1);
      if (front) { gr.addColorStop(0, q.skin); gr.addColorStop(1, '#00000055'); ctx.fillStyle = gr; ctx.beginPath(); ctx.ellipse(0, 0, hr * 0.92, hr, 0, 0, 7); ctx.fill(); ctx.fillStyle = q.hair; ctx.beginPath(); ctx.ellipse(0, -hr * 0.42, hr * 0.95, hr * 0.62, 0, Math.PI, 0); ctx.fill(); }
      else { ctx.fillStyle = '#080a12'; ctx.beginPath(); ctx.ellipse(0, 0, hr * 0.9, hr * 1.05, 0, 0, 7); ctx.fill(); ctx.strokeStyle = this.tint + 'aa'; ctx.lineWidth = Math.max(1, hr * 0.12); ctx.beginPath(); ctx.ellipse(0, 0, hr * 0.9, hr * 1.05, 0, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke(); }
      ctx.restore();
    }
    // banderas (cola con ondulación)
    for (const [fx, fy, sc, q] of flags) {
      ctx.strokeStyle = '#d8d0c0'; ctx.lineWidth = sc * 0.06; ctx.beginPath(); ctx.moveTo(fx, fy + sc * 1.0); ctx.lineTo(fx, fy - sc * 1.1); ctx.stroke();
      const fw = sc * 1.15, fh = sc * 0.72, seg = 7; const cols = q.u > 0.5 ? this.flagCol : [this.partyCol, '#fff', this.partyCol];
      for (let i = 0; i < seg; i++) { const x0 = fx + (i / seg) * fw, x1 = fx + ((i + 1) / seg) * fw, w0 = Math.sin(t * 6 + i * 0.7 + q.ph) * sc * 0.18 * (i / seg), w1 = Math.sin(t * 6 + (i + 1) * 0.7 + q.ph) * sc * 0.18 * ((i + 1) / seg); for (let b = 0; b < 3; b++) { ctx.fillStyle = cols[b % cols.length]; const ya = fy - sc * 1.1 + (b * fh) / 3, yb = ya + fh / 3 + 0.5; ctx.beginPath(); ctx.moveTo(x0, ya + w0); ctx.lineTo(x1, ya + w1); ctx.lineTo(x1, yb + w1); ctx.lineTo(x0, yb + w0); ctx.fill(); } }
    }
    // luz de escenario sobre las siluetas
    ctx.globalCompositeOperation = 'source-atop'; const lg = ctx.createLinearGradient(0, 0, 0, H); lg.addColorStop(0, this.tint + '40'); lg.addColorStop(0.6, this.tint + '14'); lg.addColorStop(1, '#00000000'); ctx.fillStyle = lg; ctx.fillRect(0, 0, W, H); ctx.globalCompositeOperation = 'source-over';
    // confeti
    for (const c of this.conf) { ctx.save(); ctx.translate(c.x * W, c.y * H); ctx.rotate(c.r); ctx.fillStyle = c.c; ctx.fillRect(-c.w * W, -c.w * W * 0.4, c.w * W * 2, c.w * W * 0.8); ctx.restore(); }
    ctx.globalAlpha = 1;
  }
}

// ---------- Utilidades de escena ----------
const el = (cls, html = '') => { const d = document.createElement('div'); d.className = cls; d.innerHTML = html; return d; };
const decode = src => new Promise(res => { const i = new Image(); i.onload = i.onerror = () => res(); i.src = src; setTimeout(res, 1800); });
function candHTML(g, h = 70) {
  const nm = g.player.name;
  if (hasFigure(nm, 'body')) return figure(nm, { view: 'body', act: 'mitin', expr: 'confianza', outfit: 'campana', color: g.defs[g.pid].color, height: 400, speaking: true });
  const u = cutUrl(nm); if (u) return `<img class="cutfig" src="${u}" alt="">`;
  return `<div class="cn-bust"><span style="background:${g.defs[g.pid].color}"></span>${portrait(nm, g.defs[g.pid].color, { size: 220, ring: false })}</div>`;
}
function showRig(o) {
  const rig = cine.rigs[cine.next]; cine.next ^= 1; const old = cine.rigs[cine.next], img = rig.querySelector('img');
  img.src = ASSETS[o.plate]; rig.style.filter = o.blur ? `blur(${o.blur}px)` : 'none'; rig.style.zIndex = ++cine.z;
  rig.querySelector('.led').style.display = o.led ? '' : 'none'; rig.querySelector('.beams').style.display = o.beams ? '' : 'none'; rig.querySelector('.beams').style.opacity = cine.lights;
  const ci = rig.querySelector('.cand-in'); ci.innerHTML = o.cand ? o.cand : ''; if (o.candPos) ci.style.cssText = o.candPos;
  rig.getAnimations().forEach(a => a.cancel()); cine.cur = rig; const fade = o.fade ?? 900;
  rig.animate([{ transform: T(o.from), opacity: fade ? 0 : 1 }, { transform: T(o.from), opacity: 1, offset: fade ? fade / (o.dur + fade) : 0 }, { transform: T(o.to || o.from), opacity: 1 }], { duration: o.dur + fade, easing: 'cubic-bezier(.35,.1,.25,1)', fill: 'forwards' });
  setTimeout(() => { if (cine && cine.cur !== old) { old.getAnimations().forEach(a => a.cancel()); old.style.opacity = 0; } }, fade + 60);
}
const setView = (name, blurCrowd) => { const v = SHOT_VIEW[name]; if (!v) { cine.crowd.alpha = 0; cine.cv.style.opacity = 0; return; } cine.crowd.tv = { ...cine.crowd.tv, ...v }; cine.cv.style.opacity = 1; cine.crowd.alpha = 1; cine.cv.style.filter = `blur(${blurCrowd ?? v.blur}px)`; };
function setCand(o) { const c = cine.cand; if (!o) { c.style.opacity = 0; return; } c.style.opacity = 1; c.style.left = o.x + '%'; c.style.bottom = (o.y ?? -2) + 'vh'; c.style.setProperty('--ch', o.h + 'vh'); c.style.transform = `translateX(-50%) scaleX(${o.flip ? -1 : 1})`; c.style.filter = o.blur ? `blur(${o.blur}px)` : 'none'; }
function flashes(n, spread = 1) { for (let i = 0; i < n; i++) setTimeout(() => { if (!cine) return; const f = el('cn-flash'); f.style.left = rnd(4, 96) + '%'; f.style.top = rnd(52, 94) / spread + '%'; cine.fx.appendChild(f); RA.flash(); setTimeout(() => f.remove(), 420); }, rnd(0, 1400)); }
function bigFlash() { const f = el('cn-bigflash'); cine.fx.appendChild(f); setTimeout(() => f.remove(), 260); RA.flash(); }
async function typeText(node, text, cps = 52) { node.textContent = ''; const step = 2; for (let i = 0; i <= text.length && cine && !cine.skip; i += step) { node.textContent = text.slice(0, i); await sleepMs(1000 / cps * step); } node.textContent = text; }
function caption(html, ms = 2600) { const c = el('cn-cap', html); cine.ui.appendChild(c); setTimeout(() => c.classList.add('out'), ms); setTimeout(() => c.remove(), ms + 500); }
function lowerThird(g) { const d = g.defs[g.pid], p = g.player; const l = el('cn-l3', `<i style="background:${d.color}"></i><div>${partyLogo(g.pid, 40)}<span><b>${esc(p.name)}</b><small>${esc(d.short)} · Candidato${/a$/.test(p.name.split(' ')[0]) ? 'a' : '/a'} · <em>Escena de ficción</em></small></span></div>`); cine.ui.appendChild(l); setTimeout(() => l.classList.add('out'), 4800); setTimeout(() => l.remove(), 5400); }
function setLights(v, ms = 1500) { cine.lights = v; cine.rigs.forEach(r => { r.querySelector('.beams').style.opacity = v; r.style.setProperty('--lt', v); }); cine.root.style.setProperty('--lt', v); }
function setAmbient(o) { RA.level(o); }

// ---------- Fases del discurso ----------
function phaseOptions(g, sc, k) {
  const d = g.defs[g.pid], prov = PROVS.find(x => x.id === sc.plan.prov), T0 = TOPIC[sc.plan.theme], att = sc.pre.att;
  const issues = Object.entries(g.issues).sort((a, b) => b[1].sal - a[1].sal).slice(0, 3).map(([id]) => id);
  if (k === 0) return { q: 'Apertura · ¿cómo empiezas?', o: [
    { t: `Saludar y agradecer a ${prov.n}`, text: `Buenas tardes, ${prov.n}. Gracias por estar aquí, de verdad. Sin vosotros nada de esto tendría sentido.`, bonus: 0.04 },
    { t: 'Abrir con un dato contundente', text: `Empiezo con un dato: la intención de voto de ${d.short} ya es del ${f1(g.parties[g.pid].poll).replace('.', ',')}%. Y vamos a más.`, bonus: 0.02 },
    { t: 'Recordar de dónde venimos', text: `Recordad de dónde venimos: cuando empezamos nadie daba nada por nosotros y hoy estáis aquí ${fmtN(att)} personas.`, bonus: 0.05 }] };
  if (k === 1) {
    const o = issues.map(id => ({ t: `Hablar de ${TOPIC[id].label}`, text: `Sobre ${TOPIC[id].label}: propuestas concretas, con plazos y presupuesto. Esto es lo que vamos a hacer.`, bonus: id === sc.plan.theme ? 0.06 : 0 }));
    if (g.crises[0]) o.push({ t: `Responder a «${trunc(g.crises[0].title, 34)}»`, text: `Sobre ${g.crises[0].title}: no vamos a mirar hacia otro lado. Asumo mi responsabilidad y propongo soluciones.`, bonus: 0.03 });
    else { const s = g.stories[g.stories.length - 1]; if (s) o.push({ t: `Salir al paso de «${trunc(s.title, 34)}»`, text: `Se ha dicho que ${s.title}. Os respondo aquí, mirándoos a los ojos: con datos y sin excusas.`, bonus: 0 }); }
    return { q: `Tema central · ${T0.label} y lo que preocupa hoy`, o: o.slice(0, 4) };
  }
  return { q: 'Cierre · ¿cómo terminas?', o: [
    { t: 'Lema y llamada a movilizarse', text: 'Votad, movilizaos, traed a un amigo: el cambio depende de nosotros. ¡Vamos a ganar!', bonus: 0.06 },
    { t: `Comprometerme con ${T0.label}`, text: `Me comprometo hoy aquí: en los primeros cien días presentaré una ley sobre ${T0.label}. Que me lo exijan.`, bonus: 0.04 },
    { t: 'Tender la mano a otros partidos', text: 'Tendemos la mano a todos los que quieran sumar: gobernar es pactar, escuchar y cumplir.', bonus: 0.01 },
    { t: 'Atacar con firmeza a los rivales', text: 'Basta de excusas: quienes llevan años mirando hacia otro lado deben dar explicaciones. Aquí hay alternativa.', bonus: -0.02 }] };
}
function choose(pk) {
  return new Promise(res => {
    const box = el('cn-dec', `<small>${esc(pk.q)}</small><div class="cn-chips">${pk.o.map((o, i) => `<button data-i="${i}">${esc(o.t)}</button>`).join('')}</div><form class="cn-free"><input placeholder="…o escribe tu propia frase" maxlength="220"><button type="submit" aria-label="Decir">➤</button></form>`);
    cine.ui.appendChild(box); requestAnimationFrame(() => box.classList.add('on'));
    const done = o => { box.classList.remove('on'); setTimeout(() => box.remove(), 400); res(o); };
    box.querySelectorAll('.cn-chips button').forEach(b => b.addEventListener('click', () => done(pk.o[+b.dataset.i])));
    box.querySelector('form').addEventListener('submit', e => { e.preventDefault(); const t = box.querySelector('input').value.trim(); if (t.length >= 4) done({ t, text: t, bonus: 0, free: true }); });
  });
}
function reaction(g, sc, phrase) {
  const r = new R(g), A = analyze(phrase.text); if (!A.topics.length) { A.topics = [sc.plan.theme]; A.stance[sc.plan.theme] = 0; }
  const ev = evaluate(g, A, r, { scale: 0.9 }), G = GUESTS.find(x => x.id === sc.plan.guest);
  return { lv: clamp(0.45 + ev.sentiment * 0.35 + cine.fill * 0.25 + G.boost * 0.3 + (phrase.bonus || 0), 0.05, 1), sentiment: ev.sentiment };
}
function crowdReact(lv, label) {
  const C = cine.crowd; C.excite = clamp(lv * 1.1, 0.1, 1); C.boo = lv < 0.33 ? 0.7 : lv < 0.45 ? 0.25 : 0;
  setAmbient({ murmur: 0.5 - lv * 0.2, clap: lv > 0.45 ? lv : lv * 0.4, cheer: lv > 0.62 ? lv : 0, boo: C.boo });
  flashes(Math.round(lv * 9));
  cine.meter.style.setProperty('--ap', Math.round(lv * 100) + '%'); cine.meter.querySelector('b').textContent = lv > 0.72 ? 'Ovación' : lv > 0.5 ? 'Aplausos' : lv > 0.33 ? 'Murmullos' : 'Abucheos';
  if (label) caption(label);
}
const SHOTS = {
  front: (g, v) => ({ plate: v.wide, from: { s: 1.45, x: 0, y: 2 }, to: { s: 1.55, x: -1.5, y: 1 }, dur: 9000, blur: 2.5, led: true, beams: true }),
  side: (g, v) => ({ plate: v.wide, from: { s: 1.3, x: 6, y: 1, r: -2 }, to: { s: 1.38, x: -4, y: 0, r: 1.5 }, dur: 9000, blur: 1.5, led: true, beams: true }),
  wide: (g, v) => ({ plate: v.wide, from: { s: 1.0 }, to: { s: 1.08, y: -1 }, dur: 9000, led: true, beams: true, cand: candHTML(g), candPos: `left:${v.pod[0]}%;top:${v.pod[1]}%;--ph:32%` }),
  pov: (g, v) => ({ plate: v.pov || v.wide, from: { s: 1.08, y: 2 }, to: { s: 1.16, y: 0.5 }, dur: 9000, beams: false }),
  crowd: (g, v) => ({ plate: 'mitin_banderas_dia', from: { s: 1.4, x: -3 }, to: { s: 1.55, x: 3 }, dur: 8000, blur: 4 }),
  aerial: (g, v) => ({ plate: v.wide, from: { s: 0.92, rx: 22, y: 6, r: -2 }, to: { s: 1.0, rx: 18, y: 3, r: 2 }, dur: 9000, led: true, beams: true }),
  tv: (g, v) => ({ plate: 'fotografos_prensa', from: { s: 1.12, x: -2 }, to: { s: 1.2, x: 2 }, dur: 8000, blur: 1 }),
};
const CAND = { front: { x: 50, h: 72, y: -3 }, side: { x: 66, h: 64, y: -2, flip: 1 }, wide: null, pov: null, crowd: null, aerial: null, tv: { x: 76, h: 70, y: -2 } };
async function doShot(g, name, dur) {
  const v = VC[cine.venue], f = SHOTS[name](g, v); if (dur) f.dur = dur; cine.shotName = name;
  showRig(f); setView(name); setCand(CAND[name]); cine.root.classList.toggle('tvmode', name === 'tv'); cine.root.classList.toggle('povmode', name === 'pov'); cine.root.dataset.shot = name;
}

// ---------- Guion principal ----------
async function runIntro(g, sc, v) {
  const P = PROVS.find(x => x.id === sc.plan.prov);
  // 1. Llegada exterior
  cine.root.classList.add('exterior'); setView('arrive'); cine.crowd.populate(70, 0.55, g.defs[g.pid].color); cine.crowd.stand = 1; cine.crowd.excite = 0.5; setCand(null);
  showRig({ plate: v.ext, from: { s: 1.3, x: 5 }, to: { s: 1.05, x: -3 }, dur: 9000, fade: 700 }); setAmbient({ murmur: 0.5, clap: 0.15, cheer: 0.2, muffle: 0 }); RA.car();
  cine.ui.appendChild(el('cn-title', `<small>ACTO ELECTORAL · ${esc(VC[cine.venue].kind.toUpperCase())}</small><h1>${esc(P.n)}</h1><span>Contenido de ficción · personas y declaraciones ficticias</span>`));
  cine.car.classList.add('go'); flashes(12, 1); await sleepMs(2200); if (cine.skip) return; flashes(14); await sleepMs(2600); if (cine.skip) return; bigFlash(); flashes(10); await sleepMs(2300); if (cine.skip) return;
  // 2. Antesala
  cine.root.classList.remove('exterior'); cine.car.classList.remove('go'); cine.ui.querySelector('.cn-title')?.classList.add('out'); RA.level({ muffle: 1, murmur: 0.45, clap: 0.1, cheer: 0 });
  cine.root.classList.add('backstage'); showRig({ plate: 'camerino', from: { s: 1.2, x: -3 }, to: { s: 1.1, x: 1 }, dur: 5200, fade: 900 }); cine.crowd.alpha = 0; cine.cv.style.opacity = 0;
  setCand({ x: 36, h: 66, y: -4 }); cine.cand.classList.add('breath'); await sleepMs(900);
  caption(`${esc(g.party.exec[2].who)}: «Hay ${fmtN(sc.pre.att)} personas dentro de un aforo de ${fmtN(VENUES.find(x => x.id === sc.plan.venue).cap)}.»`, 3400); await sleepMs(3800); if (cine.skip) return;
  // 3. Entrada al escenario
  await enterStage(g, sc, v, false);
}
async function enterStage(g, sc, v, instant) {
  cine.ui.querySelectorAll('.cn-title,.cn-l3,.cn-cap').forEach(x => x.remove());
  cine.root.classList.remove('backstage', 'exterior'); setView('wide'); setLights(0.1); cine.crowd.populate(Math.round(cine.n), 0.22, g.defs[g.pid].color); cine.crowd.stand = instant ? 1 : 0; cine.crowd.excite = 0.2; cine.cv.style.opacity = 1;
  const wideShot = SHOTS.wide(g, v); wideShot.cand = ''; wideShot.dur = 11000; wideShot.fade = instant ? 0 : 900; wideShot.from = { s: 1.0 }; wideShot.to = { s: 1.5, y: -2 }; showRig(wideShot); setCand(null);
  RA.level({ muffle: 0, murmur: 0.55, clap: 0, cheer: 0 });
  if (instant) { cine.curtains.classList.add('open', 'inst'); setLights(1); return; }
  cine.curtains.classList.remove('open'); cine.curtains.classList.add('closed'); await sleepMs(700); if (cine.skip) return;
  RA.music('entrada', 0.55); cine.curtains.classList.add('open'); cine.curtains.classList.remove('closed'); await sleepMs(1500); if (cine.skip) return;
  setLights(0.55); flashes(6); await sleepMs(900); setLights(1); cine.crowd.stand = 1; RA.level({ clap: 0.4, cheer: 0.3, murmur: 0.5 }); flashes(10);
  await sleepMs(1100); if (cine.skip) return;
  // el candidato entra caminando
  const c = cine.cand; c.classList.remove('breath'); c.classList.add('walk'); setCand({ x: -20, h: 60, y: -2 }); await sleepMs(60); lowerThird(g);
  const z = SHOTS.front(g, v); z.from = { s: 1.35, x: 4 }; z.to = { s: 1.5, x: 0, y: 1 }; z.dur = 8000; z.fade = 1200; showRig(z); setView('front'); await sleepMs(500);
  c.style.transition = 'left 4s cubic-bezier(.3,.1,.3,1),height 4s'; setCand({ x: 50, h: 72, y: -3 }); RA.level({ clap: 0.8, cheer: 0.7 }); cine.crowd.excite = 0.9; flashes(16); await sleepMs(2800); if (cine.skip) return;
  c.classList.remove('walk'); RA.mic(); caption('Saludas al público', 1800); c.classList.add('greet'); bigFlash(); await sleepMs(2200); c.classList.remove('greet'); c.style.transition = '';
  RA.level({ clap: 0.3, cheer: 0.2 }); RA.fadeMusic(0.12); await sleepMs(900);
}
function afterIntro(g, sc, v) {
  cine.curtains.classList.add('open', 'inst'); setLights(1); cine.root.classList.remove('backstage', 'exterior'); cine.ui.querySelectorAll('.cn-title,.cn-l3').forEach(x => x.remove());
  if (!cine.cand.style.opacity || cine.cand.style.opacity === '0' || !cine.cand.classList.contains('ready')) { cine.cand.classList.remove('walk', 'greet'); }
}
async function speech(g, sc, v) {
  cine.ui.querySelector('.cn-skip')?.classList.add('hide'); cine.skipped = false; cine.skip = false; cine.cand.classList.remove('walk', 'greet', 'breath'); cine.cand.style.transition = '';
  const order = ['front', 'pov', 'side', 'wide', 'crowd', 'aerial', 'tv'].filter(s => v.shots.includes(s)), phrases = [];
  const rotate = async (first) => { const pick = order.filter(s => s !== cine.shotName); await doShot(g, first || pick[Math.floor(Math.random() * pick.length)]); };
  RA.fadeMusic(0.05); RA.level({ clap: 0.1, cheer: 0, murmur: 0.5 }); cine.cand.classList.add('speak'); cine.cand.classList.remove('hide');
  await doShot(g, 'front');
  for (let k = 0; k < 3; k++) {
    const pk = phaseOptions(g, sc, k); await sleepMs(500); cine.root.dataset.phase = k; const pick = await choose(pk); phrases.push(pick.text);
    RA.mic(); await rotate(); cine.sub.classList.add('on'); cine.subT.textContent = ''; await typeText(cine.subT, '«' + pick.text + '»', 44); cine.cand.classList.add('emph');
    const rea = reaction(g, sc, pick); await sleepMs(700); crowdReact(rea.lv, rea.lv > 0.72 ? '<b>Ovación del público</b>' : rea.lv < 0.33 ? '<b>Abucheos en parte del recinto</b>' : rea.lv > 0.5 ? 'Aplausos' : 'Murmullos y dudas'); await sleepMs(2600);
    cine.cand.classList.remove('emph'); cine.sub.classList.remove('on'); if (k < 2) { await rotate(); await sleepMs(1600); }
    setAmbient({ clap: 0.12, cheer: 0, boo: 0, murmur: 0.5 }); cine.crowd.excite = 0.35; cine.crowd.boo = 0;
  }
  return phrases;
}
async function finale(g, sc, v, phrases) {
  let res; act((gg, r) => { res = perform(gg, r, sc, phrases.join(' '), 'cercano'); }); sc.res = res;
  const ap = res.applause; cine.root.dataset.phase = 'fin'; await doShot(g, 'front');
  cine.cand.classList.add('greet'); RA.mic(); caption(ap > 0.65 ? '<b>El público se pone en pie</b>' : ap < 0.35 ? '<b>Un cierre frío en el recinto</b>' : 'El acto termina entre aplausos', 3200);
  crowdReact(ap, null); cine.crowd.excite = Math.max(0.3, ap); cine.crowd.stand = 1; setAmbient({ clap: Math.max(0.4, ap), cheer: ap > 0.6 ? ap : 0.1, boo: ap < 0.35 ? 0.6 : 0, murmur: 0.5 });
  RA.music('despedida', 0.45); flashes(18); await sleepMs(1800);
  if (ap > 0.6 || cine.venue === 'cierre') { cine.crowd.burst(ap > 0.8 || cine.venue === 'cierre' ? 240 : 140); RA.shout(1); }
  await doShot(g, v.shots.includes('aerial') ? 'aerial' : 'wide'); await sleepMs(2600); flashes(12);
  await doShot(g, 'front'); cine.cand.classList.remove('greet'); cine.cand.classList.add('clap'); await sleepMs(2200); cine.cand.classList.remove('clap');
  const c = cine.cand; c.style.transition = 'left 3s ease-in,opacity 2.4s'; setCand({ x: 130, h: 72, y: -3 }); c.classList.add('walk'); RA.level({ clap: 0.3, cheer: 0.3 }); await sleepMs(2400);
  summary(g, sc, res);
}
function summary(g, sc, R0) {
  RA.fadeMusic(0.2); RA.level({ clap: 0.1, cheer: 0, boo: 0, murmur: 0.3 }); cine.sub.classList.remove('on');
  const d = el('cn-sum', `<small>ESCENA DE FICCIÓN · REPERCUSIÓN</small><h2>${esc(R0.head)}</h2><div class="cn-stats"><div><small>Asistencia</small><b>${fmtN(R0.att)}</b><i style="--p:${Math.round(R0.fill * 100)}%"></i></div><div><small>Aplausos</small><b>${Math.round(R0.applause * 100)}%</b><i class="ok" style="--p:${Math.round(R0.applause * 100)}%"></i></div><div><small>Abucheos</small><b>${Math.round((1 - R0.applause) * 40)}%</b><i class="bad" style="--p:${Math.round((1 - R0.applause) * 40)}%"></i></div></div>${R0.incident ? `<p class="warnb">${esc(R0.incident.text)}</p>` : ''}<div class="fxs">${fxChips(R0.fx)}</div><h4>Retransmisión y redes (ficticias)</h4><div class="cn-posts">${R0.posts.slice(0, 3).map((x, i) => `<div class="${x.sentiment > 0 ? 'pos' : x.sentiment < 0 ? 'neg' : ''}" style="animation-delay:${0.15 * i}s"><b>${esc(x.name)}</b> <small>${esc(x.handle)}</small><p>${esc(trunc(x.text, 120))}</p></div>`).join('')}</div><div class="cn-actions"><button class="cn-go" data-a="ry-close">Volver al despacho</button></div>`);
  cine.ui.appendChild(d); requestAnimationFrame(() => d.classList.add('on'));
}

// ---------- Ciclo de vida ----------
export async function startCine(g, sc) {
  stopCine(true); const vk = VC[sc.plan.venue] ? sc.plan.venue : 'plaza', v = VC[vk], V = VENUES.find(x => x.id === sc.plan.venue);
  const root = el('cine', `<div class="cn-rigs"></div><canvas class="cn-crowd"></canvas><div class="cn-cand"></div><div class="cn-podium"><i></i><b></b></div><div class="cn-curtains"><i class="l"></i><i class="r"></i></div><div class="cn-fx"></div><div class="cn-ui"></div><div class="cn-load"><span></span>Preparando el acto…</div>`);
  document.body.appendChild(root);
  const q = S.settings.gfx || 'alta'; const fill = sc.pre.att / V.cap;
  cine = { root, rigs: [], next: 0, z: 1, waiters: [], skip: false, venue: vk, lights: 0, shotName: '', q, fill, n: clamp((q === 'alta' ? 520 : q === 'media' ? 300 : 150) * (0.12 + Math.min(1, fill) * 0.88) * v.dens, 30, 560) };
  const rigs = root.querySelector('.cn-rigs'); for (let i = 0; i < 2; i++) { const r = el('rig', `<div class="plate"><img alt="" decoding="async"><div class="led"><b>${esc(g.defs[g.pid].short)}</b><small>${esc(g.player.name)}</small></div><div class="beams">${[0, 1, 2, 3, 4, 5].map(k => `<i style="--i:${k}"></i>`).join('')}</div><div class="cand-in"></div></div>`); r.style.opacity = 0; rigs.appendChild(r); cine.rigs.push(r); }
  const led = [...root.querySelectorAll('.led')]; led.forEach(l => { const r = v.led; l.style.cssText = `left:${r[0]}%;top:${r[1]}%;width:${r[2]}%;height:${r[3]}%;--pc:${g.defs[g.pid].color}`; });
  cine.cv = root.querySelector('.cn-crowd'); cine.cand = root.querySelector('.cn-cand'); cine.fx = root.querySelector('.cn-fx'); cine.ui = root.querySelector('.cn-ui'); cine.curtains = root.querySelector('.cn-curtains');
  cine.cand.innerHTML = candHTML(g); cine.cand.style.opacity = 0; root.style.setProperty('--pc', g.defs[g.pid].color);
  cine.car = el('cn-car', '<svg viewBox="0 0 420 130"><defs><linearGradient id="cg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3a4254"/><stop offset="1" stop-color="#0c0f16"/></linearGradient></defs><path d="M20 98 Q24 62 70 56 L150 30 Q190 18 250 20 L320 36 Q392 48 400 96 L402 106 L18 106Z" fill="url(#cg)"/><path d="M160 36 L250 28 L300 42 L170 52Z" fill="#8ab4d8" opacity=".55"/><ellipse cx="96" cy="108" rx="28" ry="28" fill="#06070a"/><ellipse cx="330" cy="108" rx="28" ry="28" fill="#06070a"/><circle cx="96" cy="108" r="13" fill="#7b8194"/><circle cx="330" cy="108" r="13" fill="#7b8194"/><rect x="388" y="70" width="16" height="9" rx="3" fill="#fff"/><rect x="14" y="72" width="14" height="8" rx="3" fill="#ff3b30"/></svg><i></i>');
  cine.ui.appendChild(cine.car);
  cine.sub = el('cn-sub', '<div class="cn-subb"><small>' + esc(g.player.name) + ' · discurso (ficción)</small><p></p></div>'); cine.subT = cine.sub.querySelector('p'); cine.ui.appendChild(cine.sub);
  cine.meter = el('cn-meter', '<small>Ambiente</small><i></i><b>—</b>'); cine.ui.appendChild(cine.meter);
  cine.ui.appendChild(el('cn-tvbug', `<b>● DIRECTO</b><span>ACTO ELECTORAL · ${esc(g.defs[g.pid].short)} · ${esc(PROVS.find(x => x.id === sc.plan.prov).n)}</span><em>${esc(trunc(g.stories[g.stories.length - 1] ? g.stories[g.stories.length - 1].title : 'Última hora de la campaña', 90))}</em>`));
  cine.ui.appendChild(el('cn-fic', 'ESCENA DE FICCIÓN · Simulación: personas, cifras y declaraciones ficticias'));
  const tools = el('cn-tools', `<button class="cn-skip" title="Saltar la introducción">Saltar introducción ▸▸</button><button class="cn-snd" title="Sonido">${S.settings.sound ? '🔊' : '🔈'}</button><button class="cn-q" title="Calidad gráfica">${q}</button>`); cine.ui.appendChild(tools);
  tools.querySelector('.cn-skip').onclick = () => skipIntro(g, sc, v);
  tools.querySelector('.cn-snd').onclick = e => { setSetting('sound', !S.settings.sound); e.target.textContent = S.settings.sound ? '🔊' : '🔈'; if (S.settings.sound) RA.begin(v.rev, v.outdoor); else RA.end(); };
  tools.querySelector('.cn-q').onclick = e => { const o = ['alta', 'media', 'baja']; cine.q = o[(o.indexOf(cine.q) + 1) % 3]; setSetting('gfx', cine.q); e.target.textContent = cine.q; cine.crowd.resize(); cine.crowd.populate(Math.round(clamp((cine.q === 'alta' ? 520 : cine.q === 'media' ? 300 : 150) * (0.12 + Math.min(1, cine.fill) * 0.88) * v.dens, 30, 560)), 0.22, g.defs[g.pid].color); };
  cine.keyh = e => { if (e.key === 'Escape' && cine && !cine.ready) skipIntro(g, sc, v); }; addEventListener('keydown', cine.keyh);
  cine.crowd = new Crowd(cine.cv); cine.crowd.tint = v.tint; cine.crowd.flagCol = ['#c60b1e', '#ffc400', '#c60b1e']; cine.crowd.partyCol = g.defs[g.pid].color; cine.ro = new ResizeObserver(() => cine && cine.crowd.resize()); cine.ro.observe(cine.cv); cine.crowd.resize(); cine.crowd.populate(70, 0.5, g.defs[g.pid].color);
  // bucle de animación con calidad adaptativa
  let last = performance.now(); const t0 = last, loop = now => { if (!cine) return; cine.raf = requestAnimationFrame(loop); const dt = Math.min(0.05, (now - last) / 1000); last = now; const C = cine.crowd; C.update(dt, (now - t0) / 1000); C.draw((now - t0) / 1000); C.fps = C.fps * 0.95 + (1 / Math.max(dt, 0.001)) * 0.05; if (C.fps < 28 && cine.q !== 'baja' && now - t0 > 4000 && !cine.dg) { cine.dg = true; cine.q = cine.q === 'alta' ? 'media' : 'baja'; setSetting('gfx', cine.q); const qb = cine.ui.querySelector('.cn-q'); if (qb) qb.textContent = cine.q; C.populate(Math.round(C.p.length * 0.6), 0.22, g.defs[g.pid].color); setTimeout(() => { if (cine) cine.dg = false; C.fps = 60; }, 4000); } };
  cine.raf = requestAnimationFrame(loop);
  // precarga de planos
  await Promise.all([v.ext, v.wide, v.pov, 'camerino', 'mitin_banderas_dia', 'fotografos_prensa'].filter(Boolean).map(k => decode(ASSETS[k]))); if (!cine) return;
  root.querySelector('.cn-load').remove(); RA.begin(v.rev, v.outdoor);
  if (S.settings.skipCine) cine.skip = true;
  try { await runIntro(g, sc, v); if (!cine) return; if (cine.skip) { await enterStage(g, sc, v, true); } cine.ready = true; const ph = await speech(g, sc, v); if (!cine) return; await finale(g, sc, v, ph); }
  catch (e) { if (cine) console.error('mitin', e); }   // si la escena ya se cerró, el error es esperado
}
function skipIntro(g, sc, v) { if (!cine || cine.ready) return; cine.skip = true; RA.stopMusic(0.3); cine.waiters.slice().forEach(w => w()); cine.root.classList.add('skipping'); }
export function stopCine(now) {
  if (!cine) return; const c = cine; cine = null; cancelAnimationFrame(c.raf); removeEventListener('keydown', c.keyh); c.ro && c.ro.disconnect(); RA.end();
  c.waiters.forEach(w => w()); if (now) c.root.remove(); else { c.root.classList.add('leave'); setTimeout(() => c.root.remove(), 600); }
}
