// Geografía electoral: 50 provincias + Ceuta y Melilla, reparto de escaños del Congreso (350) y bases orientativas de 2023.
// Las bases por comunidad son estimaciones redondeadas para el modelo; editables en el propio juego.
export const REGIONS = {
  and: { n: 'Andalucía', unemp: 17, turn: 0.64, seats: 109, thr: 3, rent: 1900, tag: 'Empleo y sanidad' },
  arag: { n: 'Aragón', unemp: 8.5, turn: 0.7, seats: 67, thr: 3, rent: 1900, tag: 'Despoblación' },
  ast: { n: 'Asturias', unemp: 11, turn: 0.64, seats: 45, thr: 3, rent: 1600, tag: 'Reconversión industrial' },
  bal: { n: 'Illes Balears', unemp: 8, turn: 0.6, seats: 59, thr: 3, rent: 3800, tag: 'Vivienda y turismo' },
  can: { n: 'Canarias', unemp: 17, turn: 0.58, seats: 70, thr: 5, rent: 1800, tag: 'Vivienda y migración' },
  cant: { n: 'Cantabria', unemp: 8.5, turn: 0.71, seats: 35, thr: 3, rent: 2100, tag: 'Infraestructuras' },
  clm: { n: 'Castilla-La Mancha', unemp: 12, turn: 0.72, seats: 33, thr: 3, rent: 1400, tag: 'Agua y despoblación' },
  cyl: { n: 'Castilla y León', unemp: 9.5, turn: 0.71, seats: 81, thr: 3, rent: 1500, tag: 'Despoblación' },
  cat: { n: 'Cataluña', unemp: 8.5, turn: 0.68, seats: 135, thr: 3, rent: 3100, tag: 'Financiación y vivienda' },
  val: { n: 'C. Valenciana', unemp: 11, turn: 0.68, seats: 99, thr: 5, rent: 1900, tag: 'Agua y vivienda' },
  ext: { n: 'Extremadura', unemp: 15, turn: 0.68, seats: 65, thr: 5, rent: 1100, tag: 'Empleo y trenes' },
  gal: { n: 'Galicia', unemp: 9.5, turn: 0.64, seats: 75, thr: 5, rent: 1800, tag: 'Envejecimiento' },
  mad: { n: 'C. de Madrid', unemp: 8, turn: 0.72, seats: 135, thr: 5, rent: 3900, tag: 'Vivienda' },
  mur: { n: 'R. de Murcia', unemp: 11.5, turn: 0.66, seats: 45, thr: 3, rent: 1500, tag: 'Agua y agricultura' },
  nav: { n: 'Navarra', unemp: 7, turn: 0.72, seats: 50, thr: 3, rent: 2200, tag: 'Identidad foral' },
  pv: { n: 'País Vasco', unemp: 7.5, turn: 0.66, seats: 75, thr: 3, rent: 3000, tag: 'Autogobierno' },
  rio: { n: 'La Rioja', unemp: 8, turn: 0.73, seats: 33, thr: 5, rent: 1700, tag: 'Agricultura' },
  ceu: { n: 'Ceuta', unemp: 24, turn: 0.55, seats: 25, thr: 5, rent: 1700, tag: 'Frontera' },
  mel: { n: 'Melilla', unemp: 22, turn: 0.55, seats: 25, thr: 5, rent: 1600, tag: 'Frontera' },
};

// [id, nombre, comunidad, escaños, electores (miles), x, y, urbanidad]
const raw = [
  ['coruna', 'A Coruña', 'gal', 8, 920, 0, 0, .65], ['lugo', 'Lugo', 'gal', 4, 270, 1, 0, .25], ['asturias', 'Asturias', 'ast', 7, 880, 2, 0, .65],
  ['cantabria', 'Cantabria', 'cant', 5, 480, 3, 0, .55], ['bizkaia', 'Bizkaia', 'pv', 8, 930, 4, 0, .8], ['gipuzkoa', 'Gipuzkoa', 'pv', 6, 570, 5, 0, .7],
  ['navarra', 'Navarra', 'nav', 5, 520, 6, 0, .5], ['huesca', 'Huesca', 'arag', 3, 190, 7, 0, .2], ['lleida', 'Lleida', 'cat', 4, 340, 8, 0, .35], ['girona', 'Girona', 'cat', 6, 600, 9, 0, .5],
  ['pontevedra', 'Pontevedra', 'gal', 7, 780, 0, 1, .6], ['ourense', 'Ourense', 'gal', 4, 260, 1, 1, .25], ['leon', 'León', 'cyl', 4, 380, 2, 1, .4], ['palencia', 'Palencia', 'cyl', 3, 130, 3, 1, .25],
  ['burgos', 'Burgos', 'cyl', 4, 290, 4, 1, .45], ['alava', 'Álava', 'pv', 4, 270, 5, 1, .65], ['larioja', 'La Rioja', 'rio', 4, 260, 6, 1, .5], ['zaragoza', 'Zaragoza', 'arag', 7, 750, 7, 1, .8],
  ['tarragona', 'Tarragona', 'cat', 6, 640, 8, 1, .6], ['barcelona', 'Barcelona', 'cat', 32, 4000, 9, 1, 1],
  ['zamora', 'Zamora', 'cyl', 3, 140, 2, 2, .15], ['valladolid', 'Valladolid', 'cyl', 5, 430, 3, 2, .6], ['segovia', 'Segovia', 'cyl', 3, 130, 4, 2, .25], ['soria', 'Soria', 'cyl', 2, 75, 5, 2, .1],
  ['guadalajara', 'Guadalajara', 'clm', 3, 210, 6, 2, .35], ['teruel', 'Teruel', 'arag', 3, 105, 7, 2, .1], ['castellon', 'Castellón', 'val', 5, 430, 8, 2, .55],
  ['salamanca', 'Salamanca', 'cyl', 4, 270, 2, 3, .4], ['avila', 'Ávila', 'cyl', 3, 125, 3, 3, .2], ['madrid', 'Madrid', 'mad', 37, 5400, 4, 3, 1], ['cuenca', 'Cuenca', 'clm', 3, 160, 6, 3, .15],
  ['valencia', 'Valencia', 'val', 16, 1950, 7, 3, .9], ['baleares', 'Illes Balears', 'bal', 8, 900, 9, 3, .7],
  ['caceres', 'Cáceres', 'ext', 4, 330, 2, 4, .3], ['toledo', 'Toledo', 'clm', 6, 560, 4, 4, .5], ['ciudadreal', 'Ciudad Real', 'clm', 5, 400, 5, 4, .4], ['albacete', 'Albacete', 'clm', 4, 320, 6, 4, .5], ['alicante', 'Alicante', 'val', 12, 1500, 7, 4, .8],
  ['badajoz', 'Badajoz', 'ext', 5, 540, 2, 5, .4], ['cordoba', 'Córdoba', 'and', 6, 640, 4, 5, .6], ['jaen', 'Jaén', 'and', 5, 520, 5, 5, .4], ['murcia', 'Murcia', 'mur', 10, 1200, 6, 5, .75],
  ['huelva', 'Huelva', 'and', 5, 420, 2, 6, .5], ['sevilla', 'Sevilla', 'and', 12, 1550, 3, 6, .85], ['malaga', 'Málaga', 'and', 11, 1350, 4, 6, .85], ['granada', 'Granada', 'and', 7, 740, 5, 6, .65], ['almeria', 'Almería', 'and', 6, 520, 6, 6, .55],
  ['cadiz', 'Cádiz', 'and', 9, 950, 3, 7, .7], ['ceuta', 'Ceuta', 'ceu', 1, 55, 4, 7, 1], ['melilla', 'Melilla', 'mel', 1, 55, 6, 7, 1],
  ['laspalmas', 'Las Palmas', 'can', 8, 880, 0, 8, .8], ['tenerife', 'S. C. Tenerife', 'can', 7, 800, 1, 8, .7],
];
export const PROVS = raw.map(([id, n, reg, seats, el, x, y, urb]) => ({ id, n, reg, seats, el, x, y, urb }));
export const provById = Object.fromEntries(PROVS.map(p => [p.id, p]));
export const provsOf = reg => PROVS.filter(p => p.reg === reg);

// Resultados orientativos 23-J por comunidad (% de voto) — base del modelo
export const BASE2023 = {
  and: { PP: 39, PSOE: 32, VOX: 12, SUMAR: 11 }, arag: { PP: 38, PSOE: 28, VOX: 15, SUMAR: 9, OTROS: 3 }, ast: { PP: 30, PSOE: 32, VOX: 11, SUMAR: 16, OTROS: 1 },
  bal: { PP: 33, PSOE: 30, VOX: 14, SUMAR: 12 }, can: { PP: 30, PSOE: 29, VOX: 9, SUMAR: 15, CC: 8 }, cant: { PP: 38, PSOE: 30, VOX: 11, SUMAR: 9, OTROS: 4 },
  clm: { PP: 38, PSOE: 36, VOX: 15, SUMAR: 7 }, cyl: { PP: 43, PSOE: 28, VOX: 14, SUMAR: 7, OTROS: 2 },
  cat: { PP: 15, PSOE: 34, VOX: 8, SUMAR: 15, ERC: 11, JUNTS: 12 }, val: { PP: 36, PSOE: 28, VOX: 14, SUMAR: 13, OTROS: 1 },
  ext: { PP: 41, PSOE: 36, VOX: 13, SUMAR: 5 }, gal: { PP: 43, PSOE: 29, VOX: 6, SUMAR: 9, BNG: 9 }, mad: { PP: 41, PSOE: 27, VOX: 12, SUMAR: 15 },
  mur: { PP: 41, PSOE: 25, VOX: 22, SUMAR: 7 }, nav: { PP: 22, PSOE: 33, VOX: 6, SUMAR: 12, BILDU: 12, PNV: 3, OTROS: 12 },
  pv: { PP: 12, PSOE: 24, VOX: 5, SUMAR: 12, PNV: 28, BILDU: 22 }, rio: { PP: 43, PSOE: 33, VOX: 12, SUMAR: 7 },
  ceu: { PP: 40, PSOE: 25, VOX: 28, SUMAR: 3 }, mel: { PP: 47, PSOE: 25, VOX: 22, SUMAR: 3 },
};
export const NAT2023 = { PP: 33.1, PSOE: 31.7, VOX: 12.4, SUMAR: 12.3, ERC: 1.9, JUNTS: 1.6, PNV: 1.1, BILDU: 1.4, BNG: 0.6, CC: 0.5, OTROS: 1.4 };

export const REGION_PROBLEMS = { vivienda: 'Vivienda', empleo: 'Desempleo', sanidad: 'Sanidad', despob: 'Despoblación', agua: 'Agua e infraestructuras', identidad: 'Autogobierno' };
