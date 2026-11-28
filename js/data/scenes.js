// Registro de escenarios: asigna automáticamente el fondo adecuado a cada actividad, localización o escena.
import { ASSETS } from './assets.js';

/** Tipos de escena genéricos (usados por backdrop('kind')). */
export const SCENE_IMG = {
  sede: 'sede_interior', moncloa: 'despacho_presidencial', congreso: 'hemiciclo_congreso', plato: 'plato_noticias', rueda: 'rueda_prensa_banderas', calle: 'fotografos_prensa',
  radio: 'radio_entrevista', mitin: 'mitin_multitud', despacho: 'despacho_biblioteca', exterior: 'congreso_exterior', aeropuerto: 'aeropuerto_avion', debate: 'debate_atriles',
  crisis: 'sala_crisis', negociacion: 'sala_negociaciones', noche: 'estudio_noche_electoral', recuento: 'recuento_noche', campana: 'centro_campana', redaccion: 'redaccion_noche',
};

/** Actividad -> fondo. */
export const ACTIVITY_IMG = {
  rueda: 'rueda_prensa_banderas', tv: 'plato_noticias', tv_larga: 'camara_estudio', radio: 'radio_entrevista', calle: 'fotografos_prensa', control: 'hemiciclo_congreso', votacion: 'hemiciclo_clasico',
  debate: 'debate_atriles', consejo: 'sala_reuniones', ejecutiva: 'sede_interior', mitin_vacio: 'escenario_vacio', mitin_medio: 'escenario_atardecer', mitin_lleno: 'mitin_multitud', mitin_banderas: 'mitin_banderas_dia',
  noche: 'estudio_noche_electoral', recuento: 'recuento_sala', colegio: 'colegio_electoral', crisis: 'sala_crisis', negociacion: 'sala_negociaciones', viaje: 'aeropuerto_avion', protesta: 'protesta_policia', telediario: 'redaccion_grande',
};

export const imgPath = key => ASSETS[key] || null;
/** Fondo de mitin según el nivel de asistencia (0..1): un partido pequeño no llena un estadio. */
export const rallyImg = fill => (fill < 0.2 ? 'escenario_vacio' : fill < 0.5 ? 'escenario_atardecer' : fill < 0.8 ? 'mitin_banderas_dia' : 'mitin_multitud');
const pre = new Set();
/** Precarga los escenarios próximos; el resto se carga bajo demanda al mostrarse. */
export function preload(keys) { for (const k of keys) { const p = ASSETS[k]; if (p && !pre.has(p)) { pre.add(p); const i = new Image(); i.decoding = 'async'; i.src = p; } } }
