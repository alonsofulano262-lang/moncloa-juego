// Partidos, dirigentes y escenarios de inicio.
// AVISO: atributos, encuestas e ideología son ESTIMACIONES propias del videojuego, no afirmaciones sobre personas reales.
import { dayNum } from '../util.js';

export const ATTRS = [
  ['carisma', 'Carisma'], ['popularidad', 'Popularidad'], ['negociacion', 'Negociación'], ['oratoria', 'Oratoria'],
  ['experiencia', 'Experiencia política'], ['reputacion', 'Reputación'], ['disciplina', 'Disciplina interna'], ['movilizacion', 'Capacidad de movilización'],
];
const A = a => Object.fromEntries(ATTRS.map(([k], i) => [k, a[i]]));

// ideo = [económico (-1 izq … 1 der), social (-1 progresista … 1 conservador), territorial (-1 soberanista … 1 centralista)]
export const PARTIES = {
  PSOE: { id: 'PSOE', name: 'Partido Socialista Obrero Español', short: 'PSOE', color: '#e4002b', ideo: [-0.35, -0.45, 0.0], scope: 'nacional', style: 'firme',
    leaders: [{ name: 'Pedro Sánchez', a: A([78, 52, 93, 74, 95, 52, 86, 72]) }, { name: 'María Jesús Montero', a: A([62, 45, 70, 66, 80, 55, 80, 60]) }] },
  PP: { id: 'PP', name: 'Partido Popular', short: 'PP', color: '#1d84ce', ideo: [0.55, 0.4, 0.6], scope: 'nacional', style: 'tecnico',
    leaders: [{ name: 'Alberto Núñez Feijóo', a: A([58, 48, 72, 62, 90, 56, 84, 65]) }, { name: 'Isabel Díaz Ayuso', a: A([88, 66, 50, 84, 68, 52, 70, 85]) }] },
  VOX: { id: 'VOX', name: 'Vox', short: 'VOX', color: '#5fb11f', ideo: [0.65, 0.9, 0.95], scope: 'nacional', style: 'combativo',
    leaders: [{ name: 'Santiago Abascal', a: A([76, 38, 40, 72, 70, 30, 92, 82]) }, { name: 'Jorge Buxadé', a: A([45, 25, 35, 60, 55, 28, 80, 55]) }] },
  SUMAR: { id: 'SUMAR', name: 'Sumar', short: 'SUMAR', color: '#e5007d', ideo: [-0.7, -0.8, -0.2], scope: 'nacional', style: 'conciliador',
    leaders: [{ name: 'Yolanda Díaz', a: A([82, 50, 85, 80, 78, 66, 70, 68]) }] },
  PODEMOS: { id: 'PODEMOS', name: 'Podemos', short: 'PODEMOS', color: '#7b2d8e', ideo: [-0.85, -0.85, -0.3], scope: 'nacional', style: 'combativo',
    leaders: [{ name: 'Ione Belarra', a: A([60, 28, 48, 66, 62, 38, 78, 68]) }, { name: 'Irene Montero', a: A([72, 30, 45, 78, 58, 35, 76, 72]) }] },
  SALF: { id: 'SALF', name: 'Se Acabó La Fiesta', short: 'SALF', color: '#c9a227', ideo: [0.8, 0.5, 0.3], scope: 'nacional', style: 'combativo',
    leaders: [{ name: 'Alvise Pérez', a: A([70, 22, 25, 60, 25, 25, 50, 75]) }] },
  CS: { id: 'CS', name: 'Ciudadanos', short: 'Cs', color: '#ff6a13', ideo: [0.4, -0.1, 0.5], scope: 'nacional', style: 'tecnico',
    leaders: [{ name: 'Portavoz de Ciudadanos', a: A([40, 15, 50, 50, 48, 45, 60, 30]) }] },
  ERC: { id: 'ERC', name: 'Esquerra Republicana de Catalunya', short: 'ERC', color: '#f2a900', ideo: [-0.5, -0.55, -0.95], scope: 'regional', regions: ['cat'], tx: 0.3, style: 'conciliador',
    leaders: [{ name: 'Oriol Junqueras', a: A([66, 40, 78, 74, 80, 55, 85, 75]) }, { name: 'Gabriel Rufián', a: A([74, 44, 70, 86, 70, 50, 80, 70]) }] },
  JUNTS: { id: 'JUNTS', name: 'Junts per Catalunya', short: 'JUNTS', color: '#00b5a8', ideo: [0.2, 0.1, -0.95], scope: 'regional', regions: ['cat'], tx: 0.3, style: 'firme',
    leaders: [{ name: 'Carles Puigdemont', a: A([68, 36, 66, 70, 78, 40, 90, 78]) }, { name: 'Míriam Nogueras', a: A([58, 34, 76, 66, 62, 52, 86, 60]) }] },
  PNV: { id: 'PNV', name: 'Partido Nacionalista Vasco', short: 'PNV', color: '#2b8a3e', ideo: [0.2, 0.2, -0.7], scope: 'regional', regions: ['pv', 'nav'], tx: 0.3, style: 'tecnico',
    leaders: [{ name: 'Aitor Esteban', a: A([60, 52, 92, 80, 84, 76, 94, 55]) }, { name: 'Andoni Ortuzar', a: A([58, 50, 88, 76, 86, 70, 92, 55]) }] },
  BILDU: { id: 'BILDU', name: 'EH Bildu', short: 'BILDU', color: '#a8c71e', ideo: [-0.7, -0.7, -0.9], scope: 'regional', regions: ['pv', 'nav'], tx: 0.3, style: 'firme',
    leaders: [{ name: 'Arnaldo Otegi', a: A([72, 34, 76, 76, 88, 42, 95, 80]) }, { name: 'Mertxe Aizpurua', a: A([56, 34, 68, 72, 66, 50, 90, 65]) }] },
  BNG: { id: 'BNG', name: 'Bloque Nacionalista Galego', short: 'BNG', color: '#6bb9e8', ideo: [-0.65, -0.6, -0.85], scope: 'regional', regions: ['gal'], tx: 0.3, style: 'conciliador',
    leaders: [{ name: 'Ana Pontón', a: A([74, 56, 70, 78, 66, 66, 92, 70]) }] },
  CC: { id: 'CC', name: 'Coalición Canaria', short: 'CC', color: '#e6c200', ideo: [0.1, 0.1, -0.4], scope: 'regional', regions: ['can'], tx: 0.35, style: 'conciliador',
    leaders: [{ name: 'Fernando Clavijo', a: A([60, 50, 74, 62, 72, 62, 82, 50]) }] },
  OTROS: { id: 'OTROS', name: 'UPN y otros regionales', short: 'UPN y otros', color: '#8a8f9c', ideo: [0.3, 0.3, 0.2], scope: 'regional', regions: ['nav', 'arag', 'cant', 'cyl'], tx: 0.2, style: 'tecnico',
    leaders: [{ name: 'Javier Esparza', a: A([50, 40, 60, 55, 70, 55, 80, 45]) }] },
};

export const SEATS0 = { PP: 137, PSOE: 121, VOX: 33, SUMAR: 27, PODEMOS: 4, ERC: 7, JUNTS: 7, BILDU: 6, PNV: 5, BNG: 1, CC: 1, OTROS: 1, SALF: 0, CS: 0 };

export const PRESETS = [
  {
    id: 'dic2023', label: 'Diciembre 2023', sub: 'Arranca la XV Legislatura. Gobierno de coalición PSOE–Sumar con socios regionales.',
    t: dayNum(2023, 12, 1), gov: 'PSOE', partners: ['SUMAR'], pm: 'Pedro Sánchez', leaders: { ERC: 'Gabriel Rufián' },
    polls: { PP: 33.2, PSOE: 31.8, VOX: 12.2, SUMAR: 9.6, PODEMOS: 3.0, SALF: 0.2, CS: 0.4, ERC: 1.9, JUNTS: 1.6, PNV: 1.1, BILDU: 1.4, BNG: 0.6, CC: 0.5, OTROS: 2.5 },
    econ: { gdp: 2.0, debt: 107, infl: 3.2, unemp: 11.8, def: 3.6, house: 6.5, wages: 0.8, invest: 19.5 },
    issues: { vivienda: 0.8, economia: 0.7, sanidad: 0.6, territorial: 0.8, inmigracion: 0.45, corrupcion: 0.5 },
  },
  {
    id: 'ene2025', label: 'Enero 2025', sub: 'Legislatura bloqueada, presupuestos prorrogados y vivienda como primera preocupación.',
    t: dayNum(2025, 1, 13), gov: 'PSOE', partners: ['SUMAR'], pm: 'Pedro Sánchez', leaders: { ERC: 'Oriol Junqueras' },
    polls: { PP: 33.5, PSOE: 27.5, VOX: 14.5, SUMAR: 6.5, PODEMOS: 4.0, SALF: 2.3, CS: 0.5, ERC: 1.8, JUNTS: 1.5, PNV: 1.1, BILDU: 1.5, BNG: 0.7, CC: 0.5, OTROS: 2.1 },
    econ: { gdp: 3.2, debt: 102, infl: 2.8, unemp: 10.6, def: 3.0, house: 11, wages: 1.3, invest: 20 },
    issues: { vivienda: 0.95, economia: 0.6, sanidad: 0.6, inmigracion: 0.6, corrupcion: 0.65, territorial: 0.5 },
  },
  {
    id: 'hoy', label: 'Hoy (estimación)', sub: 'Escenario actual con datos estimados por el juego: fragmentación creciente y elecciones a la vista.',
    t: dayNum(2026, 11, 30), gov: 'PSOE', partners: ['SUMAR'], pm: 'Pedro Sánchez', leaders: { ERC: 'Oriol Junqueras' },
    polls: { PP: 31.5, PSOE: 26.5, VOX: 17.5, SUMAR: 5.8, PODEMOS: 4.2, SALF: 2.5, CS: 0.5, ERC: 1.8, JUNTS: 1.5, PNV: 1.1, BILDU: 1.5, BNG: 0.7, CC: 0.5, OTROS: 2.4 },
    econ: { gdp: 2.5, debt: 101, infl: 2.6, unemp: 10.1, def: 2.7, house: 10, wages: 1.0, invest: 20.5 },
    issues: { vivienda: 0.95, economia: 0.65, sanidad: 0.6, inmigracion: 0.7, corrupcion: 0.6, seguridad: 0.5 },
  },
];

/** Orden izquierda → derecha para el hemiciclo. */
export const hemiOrder = defs => Object.values(defs).sort((a, b) => a.ideo[0] - b.ideo[0] || a.id.localeCompare(b.id)).map(d => d.id);
