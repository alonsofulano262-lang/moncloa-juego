// Perfil del personaje y modos de partida. Todo lo que se elige aquí tiene efectos reales en el motor:
//  · trayectoria → atributos y relaciones de partida · estilo → multiplica el efecto de ciertos tonos en prensa y debates
//  · personalidad → riesgo y premio de las decisiones guiadas, relaciones · comunidad → apoyo y asistencia en su territorio.
import { isFem } from '../util.js';
import { REGIONS } from '../data/geo.js';

export const MODES = [
  { id: 'carrera', role: 'diputado', title: 'Carrera política', tag: 'Desde abajo', img: 'hemiciclo_congreso', text: 'Eres un diputado sin cargo orgánico. Tendrás que ganarte al partido, conquistar las primarias y llegar a liderar.' },
  { id: 'lider', role: 'oposicion', title: 'Líder de partido', tag: 'Al frente', img: 'sede_interior', text: 'Diriges tu formación fuera del Gobierno: sesiones de control, pactos, encuestas y un partido que no siempre te sigue.' },
  { id: 'camino', role: 'candidato', title: 'Camino a Moncloa', tag: 'En campaña', img: 'escenario_mitin_noche', text: 'Las elecciones generales son en 54 días. Mítines, debates y una noche electoral que lo decide todo.' },
  { id: 'presidente', role: 'presidente', title: 'Presidente del Gobierno', tag: 'En el poder', img: 'despacho_presidencial', text: 'Gobiernas desde el primer día: Consejo de Ministros, presupuestos, socios exigentes y desgaste.' },
  { id: 'libre', role: null, title: 'Modo libre', tag: 'A tu medida', img: 'moncloa_exterior', text: 'Eliges punto de partida, cargo inicial y la intención de voto de cada partido.' },
];
export const modeOf = id => MODES.find(m => m.id === id) || MODES[1];

export const CAREERS = {
  economista: { n: 'Economista', d: 'Datos y gestión', attrs: { experiencia: 8, reputacion: 3 }, fx: { cred: 4 } },
  abogado: { n: 'Abogado/a', d: 'Negociación y leyes', attrs: { negociacion: 9 }, fx: {} },
  periodista: { n: 'Periodista', d: 'Medios y oratoria', attrs: { oratoria: 7, carisma: 3 }, media: 6 },
  sindicalista: { n: 'Sindicalista', d: 'Calle y movilización', attrs: { movilizacion: 9 }, fx: { mob: 5 } },
  empresario: { n: 'Empresario/a', d: 'Patronal y financiación', attrs: { experiencia: 4 }, lobby: 15, fx: { cred: -2 } },
  docente: { n: 'Docente', d: 'Cercanía y confianza', attrs: { carisma: 6 }, fx: { trust: 5 } },
};
// Estilo de comunicación: multiplicador del efecto de cada tono (prensa y debates).
export const STYLES = {
  cercano: { n: 'Cercano', d: 'Conecta, pero puede parecer blando', mult: { empatico: 1.2, humor: 1.15, ataque: 0.85 } },
  contundente: { n: 'Contundente', d: 'Moviliza, pero genera rechazo', mult: { ataque: 1.2, firme: 1.15, empatico: 0.85, acuerdo: 0.85 } },
  tecnico: { n: 'Técnico', d: 'Riguroso, pero frío', mult: { datos: 1.25, firme: 1.05, humor: 0.8, empatico: 0.9 } },
  moderado: { n: 'Moderado', d: 'Tiende puentes, poco épico', mult: { acuerdo: 1.25, rectificar: 1.2, ataque: 0.85 } },
};
// Personalidad: cambia el riesgo de las decisiones guiadas y el punto de partida con los demás.
export const PERSONAS = {
  audaz: { n: 'Audaz', d: 'Más premio y más riesgo', risk: 1.35, gain: 1.2 },
  prudente: { n: 'Prudente', d: 'Menos riesgo, menos premio', risk: 0.6, gain: 0.88 },
  conciliador: { n: 'Conciliador', d: 'Mejores relaciones iniciales', risk: 1, gain: 1, rel: 6 },
  ambicioso: { n: 'Ambicioso', d: 'Moviliza, pero inquieta al partido', risk: 1.1, gain: 1.08, lead: -6, mob: 4 },
};
export const HOMES = Object.fromEntries(Object.entries(REGIONS).map(([k, v]) => [k, v.n]));

export const defaultProfile = () => ({ career: 'economista', style: 'cercano', persona: 'conciliador', home: 'mad' in REGIONS ? 'mad' : Object.keys(REGIONS)[0], fem: null });
export const GENDERS = { m: { n: 'Él', d: 'Diputado, ministro, presidente' }, f: { n: 'Ella', d: 'Diputada, ministra, presidenta' } };

/** Aplica el perfil a una partida recién creada. */
export function applyProfile(g, prof) {
  const P = g.player, pr = { ...defaultProfile(), ...(prof || {}) };
  P.profile = pr; P.fem = pr.fem === null || pr.fem === undefined ? isFem(P.name) : pr.fem === 'f';
  const C = CAREERS[pr.career], Pe = PERSONAS[pr.persona];
  for (const [k, v] of Object.entries(C.attrs || {})) P.attrs[k] = Math.min(98, (P.attrs[k] || 50) + v);
  for (const [k, v] of Object.entries(C.fx || {})) P[k] = Math.max(0, Math.min(100, (P[k] || 50) + v));
  if (C.lobby) P.lobby = Math.min(100, (P.lobby ?? 50) + C.lobby);
  if (C.media && g.outlets) for (const o of Object.values(g.outlets)) o.favor = (o.favor || 0) + C.media;
  if (Pe.rel) for (const [id, p] of Object.entries(g.parties)) if (id !== g.pid) p.rel = (p.rel || 0) + Pe.rel;
  if (Pe.lead && g.party) g.party.leaderSup = Math.max(10, (g.party.leaderSup ?? 60) + Pe.lead);
  if (Pe.mob) P.mob = Math.min(100, P.mob + Pe.mob);
  return g;
}
/** Multiplicador del estilo para un tono (1 si no aplica). */
export const styleMult = (g, tone) => STYLES[g.player.profile?.style]?.mult?.[tone] ?? 1;
/** Riesgo y premio según personalidad. */
export const personaOf = g => PERSONAS[g.player.profile?.persona] || { risk: 1, gain: 1 };
/** Bonificación territorial (asistencia, apoyo) en la comunidad de origen. */
export const homeBonus = (g, reg) => (g.player.profile?.home === reg ? 1.3 : 1);
