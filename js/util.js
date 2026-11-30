// Utilidades generales: aleatoriedad reproducible, fechas, formato.
export const clamp = (v, a = 0, b = 100) => (v < a ? a : v > b ? b : v);
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const sum = a => a.reduce((x, y) => x + y, 0);
export const avg = a => (a.length ? sum(a) / a.length : 0);
export const uid = () => Math.random().toString(36).slice(2, 9);
export const trunc = (s, n) => (s.length > n ? s.slice(0, n - 1).trimEnd() + '…' : s);
export const normTxt = s => String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

export function hash(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** Generador pseudoaleatorio (mulberry32) cuyo estado vive en g.rng => partidas reproducibles por semilla. */
export class R {
  constructor(g) { this.g = g; }
  next() {
    let a = (this.g.rng = (this.g.rng + 0x6d2b79f5) | 0);
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  range(a, b) { return a + (b - a) * this.next(); }
  int(a, b) { return Math.floor(this.range(a, b + 1)); }
  pick(arr) { return arr[Math.floor(this.next() * arr.length)]; }
  chance(p) { return this.next() < p; }
  norm() {
    const u = Math.max(1e-9, this.next()), v = this.next();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  }
  shuffle(a) {
    const b = a.slice();
    for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(this.next() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; }
    return b;
  }
  weighted(items, w) {
    const ws = items.map(w); const tot = sum(ws);
    if (tot <= 0) return items[0];
    let x = this.next() * tot;
    for (let i = 0; i < items.length; i++) { x -= ws[i]; if (x <= 0) return items[i]; }
    return items[items.length - 1];
  }
  /** Elige sin repetir lo usado recientemente (memoria g.used[key]). */
  fresh(arr, key = 'x') {
    const used = (this.g.used ||= {})[key] ||= [];
    let pool = arr.filter(x => !used.includes(typeof x === 'string' ? x : JSON.stringify(x)));
    if (!pool.length) { used.length = 0; pool = arr; }
    const v = this.pick(pool);
    used.push(typeof v === 'string' ? v : JSON.stringify(v));
    if (used.length > Math.max(6, Math.floor(arr.length * 0.7))) used.shift();
    return v;
  }
}
export const seeded = seed => new R({ rng: seed | 0 });

// ---- Fechas (t = días desde 1970-01-01, m = minutos del día) ----
export const DAY = 86400000;
export const dayNum = (y, m, d) => Math.floor(Date.UTC(y, m - 1, d) / DAY);
export const toDate = t => new Date(t * DAY);
export const fmtDate = (t, short) => toDate(t).toLocaleDateString('es-ES', { day: 'numeric', month: short ? 'short' : 'long', year: 'numeric', timeZone: 'UTC' });
export const monthYear = t => toDate(t).toLocaleDateString('es-ES', { month: 'long', year: 'numeric', timeZone: 'UTC' });
export const WD = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
export const weekday = t => (t + 4) % 7; // 0 = domingo
export const fmtTime = m => String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
export const dom = t => toDate(t).getUTCDate();
export const monthOf = t => toDate(t).getUTCMonth() + 1;
export const yearOf = t => toDate(t).getUTCFullYear();

// ---- Formato ----
export const f1 = n => (Math.round(n * 10) / 10).toFixed(1).replace('.', ',');
export const f0 = n => String(Math.round(n));
export const sgn = (n, d = 1) => (n > 0 ? '+' : n < 0 ? '−' : '') + Math.abs(n).toFixed(d).replace('.', ',');
export const fmtN = n => {
  n = Math.round(n);
  if (n >= 1e6) return (n / 1e6).toFixed(1).replace('.', ',') + ' M';
  if (n >= 1e4) return Math.round(n / 1e3) + ' k';
  if (n >= 1e3) return (n / 1e3).toFixed(1).replace('.', ',') + ' k';
  return String(n);
};
export const fmtK = k => (Math.abs(k) >= 1000 ? (k / 1000).toFixed(2).replace('.', ',') + ' M€' : Math.round(k) + ' k€');
export const pct = n => f1(n) + '%';

// Género gramatical de los personajes (para concordancias como «dispuesto/dispuesta»). Personas reales: lista explícita;
// personajes inventados del juego: nombres de pila femeninos de sus propias listas. El jugador lo elige al crear la partida.
const FEM_FULL = new Set(['Yolanda Díaz', 'Ione Belarra', 'Ana Pontón', 'María Jesús Montero', 'Mertxe Aizpurua', 'Irene Montero', 'Isabel Díaz Ayuso', 'Cuca Gamarra', 'Míriam Nogueras', 'Inés Arrimadas', 'Teresa Ribera', 'Nadia Calviño', 'Margarita Robles', 'Pilar Alegría']);
const FEM_FIRST = new Set(['Ana', 'Bea', 'Berta', 'Carlota', 'Carmen', 'Celia', 'Clara', 'Elena', 'Gloria', 'Herminia', 'Inma', 'Inés', 'Irene', 'Leocadia', 'Lidia', 'Lucía', 'Marina', 'Marta', 'Mercedes', 'Natalia', 'Noa', 'Nuria', 'Paloma', 'Rocío', 'Sofía', 'María', 'Laura', 'Paula', 'Sara', 'Elisa', 'Julia', 'Alba', 'Raquel', 'Teresa', 'Isabel', 'Pilar', 'Silvia', 'Cristina', 'Lorena', 'Aitana', 'Carla', 'Eva', 'Rosa', 'Begoña', 'Amaia', 'Ainhoa', 'Itziar', 'Montse', 'Núria', 'Mireia', 'Esther', 'Olga', 'Soledad', 'Dolores', 'Beatriz', 'Carolina', 'Victoria', 'Andrea', 'Lourdes', 'Susana', 'Marisa', 'Patricia']);
export const isFem = name => !!name && (FEM_FULL.has(name) || FEM_FIRST.has(String(name).trim().split(/\s+/)[0]));
/** Resuelve «o/a», «e/a», «/a» y «(a)» según el género. */
export const gtxt = (s, fem) => String(s ?? '')
  .replace(/([A-Za-zÁÉÍÓÚáéíóúñÑ]+?)(o|e)\/a\b/g, (m, st, e) => st + (fem ? 'a' : e))
  .replace(/([A-Za-zÁÉÍÓÚáéíóúñÑ]+?)\/a\b/g, (m, st) => st + (fem ? 'a' : ''))
  .replace(/([A-Za-zÁÉÍÓÚáéíóúñÑ]+)\(a\)/g, (m, st) => st + (fem ? 'a' : ''));
/** Forma masculina o femenina de un título («Ministro» → «Ministra»). */
export const gtitle = (t, fem) => (!fem ? t : t.replace(/\b(Diputad|Ministr|Secretari|Candidat|Presidente|Vicepresidente|Portavoz|Líder|Concejal|Alcalde|Asesor)(o|e|)\b/g, (m, st, e) => ({ Presidente: 'Presidenta', Vicepresidente: 'Vicepresidenta', Portavoz: 'Portavoz', 'Líder': 'Líder', Concejal: 'Concejala', Alcalde: 'Alcaldesa', Asesor: 'Asesora' }[st] || st + 'a')));
