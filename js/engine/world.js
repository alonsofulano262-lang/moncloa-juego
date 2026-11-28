// Mundo visitable: localizaciones con acceso según el cargo, personajes presentes, actividades contextuales y «foco» del momento.
import { fmtDate, fmtTime, weekday, hash, monthOf } from '../util.js';
import { TOPIC } from '../data/topics.js';
import { playerIsPM, playerInGov, rivalsOf, leaderName } from './model.js';
import { eName } from './time.js';
import { sagaDef } from './stories.js';

const lead = g => g.player.leaderOf;
export const LOCS = [
  { id: 'sede', n: 'Sede del partido', bd: 'img:sede_interior', alt: ['sede_exterior'], x: 26, y: 62, tag: 'Tu base de operaciones', req: () => null },
  { id: 'moncloa', n: 'Palacio de la Moncloa', bd: 'img:despacho_presidencial', alt: ['moncloa_exterior', 'despacho_biblioteca'], x: 66, y: 22, tag: 'Poder ejecutivo', req: g => (playerIsPM(g) ? null : 'Se desbloquea al llegar a la presidencia del Gobierno') },
  { id: 'ministerios', n: 'Ministerios', bd: 'img:despacho_biblioteca', alt: ['pasillo_institucional'], x: 52, y: 34, tag: 'Gestión de departamentos', req: g => (playerIsPM(g) ? null : 'Solo accesible para el presidente del Gobierno') },
  { id: 'congreso', n: 'Congreso de los Diputados', bd: 'img:hemiciclo_congreso', alt: ['congreso_exterior', 'hemiciclo_clasico'], x: 46, y: 50, tag: 'Plenos, pasillos y votaciones', req: g => (g.parties[g.pid].seats > 0 ? null : 'Necesitas al menos un escaño en el Congreso') },
  { id: 'senado', n: 'Senado', bd: 'img:senado_sala', alt: ['senado_exterior'], x: 36, y: 56, tag: 'Cámara territorial', req: g => (g.parties[g.pid].seats >= 3 ? null : 'Tu partido necesita presencia parlamentaria (3+ escaños)') },
  { id: 'prensa', n: 'Sala de prensa', bd: 'img:sala_prensa_azul', alt: ['rueda_prensa_banderas', 'fotografos_prensa'], x: 58, y: 40, tag: 'Ruedas de prensa', req: () => null },
  { id: 'tv', n: 'Estudios de televisión', bd: 'img:plato_noticias', alt: ['tv_exterior', 'camara_estudio'], x: 80, y: 58, tag: 'Entrevistas y debates', req: g => (g.player.pop >= 22 || lead(g) ? null : 'Los platós solo invitan a figuras con algo de notoriedad') },
  { id: 'radio', n: 'Estudio de radio', bd: 'img:estudio_radio_cabina', alt: ['radio_exterior', 'radio_entrevista'], x: 18, y: 32, tag: 'Tertulias y entrevistas', req: () => null },
  { id: 'calle', n: 'Calle', bd: 'img:fotografos_prensa', alt: ['congreso_exterior', 'protesta_policia'], x: 38, y: 76, tag: 'Contacto con los ciudadanos', req: () => null },
  { id: 'recinto', n: 'Recinto electoral', bd: 'img:escenario_atardecer', alt: ['escenario_vacio', 'mitin_multitud'], x: 60, y: 84, tag: 'Actos y discursos', req: g => (lead(g) ? null : 'Solo los líderes de partido organizan mítines') },
  { id: 'campana', n: 'Centro de campaña', bd: 'img:centro_campana', alt: ['centro_datos'], x: 74, y: 74, tag: 'Seguimiento electoral', req: g => (lead(g) ? null : 'Solo los líderes de partido tienen centro de campaña') },
  { id: 'negociaciones', n: 'Sala de negociaciones', bd: 'img:sala_negociaciones', alt: ['sala_reuniones', 'sala_reuniones_roja'], x: 48, y: 66, tag: 'Pactos y acuerdos', req: () => null },
  { id: 'crisis', n: 'Sala de crisis', bd: 'img:sala_crisis', alt: ['sala_reuniones_roja'], x: 56, y: 12, tag: 'Gestión de emergencias', req: g => (g.crises.length || playerIsPM(g) ? null : 'Se activa cuando hay una crisis abierta o gobiernas') },
  { id: 'zarzuela', n: 'Palacio de la Zarzuela', bd: 'img:pasillo_institucional', alt: ['sala_reuniones'], x: 10, y: 12, tag: 'Jefatura del Estado', req: g => (playerIsPM(g) || (g.congress.phase === 'investidura' && lead(g)) ? null : 'Solo con audiencia: presidente del Gobierno o durante la ronda de consultas') },
  { id: 'aeropuerto', n: 'Aeropuerto de Barajas', bd: 'img:aeropuerto_avion', alt: ['aeropuerto_lounge'], x: 90, y: 28, tag: 'Viajes oficiales', req: g => (playerIsPM(g) ? null : 'Los viajes oficiales requieren ser presidente del Gobierno') },
  { id: 'ayto', n: 'Ayuntamiento', bd: 'img:ayuntamiento_fachada', alt: ['ayuntamiento_plaza'], x: 70, y: 44, tag: 'Gobierno local', req: () => 'Se desbloquea al obtener una alcaldía (carrera municipal: pendiente)' },
  { id: 'parlauto', n: 'Parlamento autonómico', bd: 'img:hemiciclo_clasico', alt: [], x: 30, y: 42, tag: 'Gobierno regional', req: () => 'Requiere escaño autonómico (carrera autonómica: pendiente)' },
  { id: 'europeo', n: 'Parlamento Europeo', bd: 'img:europarlamento_hemiciclo', alt: ['europarlamento_exterior'], x: 92, y: 80, tag: 'Instituciones europeas', req: g => (playerIsPM(g) ? 'Se accede en cumbres europeas (pendiente de implementar)' : 'Requiere escaño europeo (pendiente)') },
];
export const LOC = Object.fromEntries(LOCS.map(l => [l.id, l]));
export const canEnter = (g, id) => LOC[id].req(g);
export function travelMins(a, b) { if (a === b) return 0; const A = LOC[a], B = LOC[b]; return Math.round(10 + (Math.abs(A.x - B.x) + Math.abs(A.y - B.y)) * 0.55 + (b === 'aeropuerto' ? 30 : 0)); }

const C = { adv: '#2f7bbf', sec: '#c9a24b', min: '#7a4fb5', press: '#b5503a', cit: '#5b7a4a' };
export function people(g, id) {
  const out = [], day = g.t;
  const adv = g.team.filter(t => t.hired);
  const pol = pid => ({ id: 'p:' + pid, name: leaderName(g, pid), role: 'Líder de ' + g.defs[pid].short, color: g.defs[pid].color, pid, kind: 'pol' });
  const rv = rivalsOf(g).slice(0, 6);
  if (id === 'sede') { out.push({ id: 'sec', name: g.party.exec[0].who, role: 'Secretaría de Organización', color: C.sec, kind: 'adv' }); adv.slice(0, 3).forEach(a => out.push({ id: 'adv:' + a.id, name: a.name, role: a.role, color: C.adv, kind: 'adv' })); }
  if (id === 'moncloa' || id === 'ministerios') { Object.keys(g.gov.ministers).slice(day % 4, (day % 4) + 3).forEach(a => out.push({ id: 'min:' + a, name: g.gov.ministers[a].name, role: 'Ministro/a · ' + a, color: C.min, kind: 'min', area: a })); }
  if (id === 'congreso' || id === 'senado') rv.slice(0, 4).forEach(p => out.push(pol(p)));
  if (id === 'tv') { out.push({ id: 'press:' + (day % 12), name: ['Lidia Cordero', 'Elena Soriano', 'Bea Quintana', 'Íñigo Larrea'][day % 4], role: 'Presentadora/or', color: C.press, kind: 'press' }); out.push(pol(rv[day % Math.max(1, rv.length)] || rv[0])); }
  if (id === 'radio') out.push({ id: 'press:r', name: 'Marcos Ibáñez', role: 'Radio Ágora', color: C.press, kind: 'press' });
  if (id === 'calle') { const t = Object.entries(g.issues).sort((a, b) => b[1].sal - a[1].sal); [0, 1].forEach(i => out.push({ id: 'cit:' + t[i][0], name: ['Marta, 34 años', 'Don Evaristo, 71 años', 'Nuria, autónoma', 'Javi, 24 años'][(day + i) % 4], role: 'Preocupado/a por ' + TOPIC[t[i][0]].label, color: C.cit, kind: 'cit', topic: t[i][0] })); }
  if (id === 'recinto' || id === 'campana') out.push({ id: 'sec', name: g.party.exec[2].who, role: 'Acción Electoral', color: C.sec, kind: 'adv' });
  if (id === 'negociaciones') rv.slice(0, 4).forEach(p => out.push(pol(p)));
  if (id === 'prensa') { out.push({ id: 'press:p1', name: 'Clara Montoya', role: 'Diario Meridiano', color: C.press, kind: 'press' }); out.push({ id: 'press:p2', name: 'Raúl Beltrán', role: 'El Atlántico', color: C.press, kind: 'press' }); }
  if (id === 'crisis') { adv.slice(0, 2).forEach(a => out.push({ id: 'adv:' + a.id, name: a.name, role: a.role, color: C.adv, kind: 'adv' })); if (playerIsPM(g)) Object.keys(g.gov.ministers).slice(0, 2).forEach(a => out.push({ id: 'min:' + a, name: g.gov.ministers[a].name, role: 'Ministro/a · ' + a, color: C.min, kind: 'min', area: a })); }
  return out;
}

/** Actividades contextuales del lugar (lo que se puede hacer aquí y ahora). */
export function activities(g, id) {
  const A = [];
  const today = g.agenda.filter(a => !a.done && a.t === g.t);
  const has = type => today.find(a => a.type === type);
  const add = (aid, t, d, mins, ic = 'spark', primary = false) => A.push({ id: aid, t, d, mins, ic, primary });
  if (id === 'sede') {
    add('comite', 'Reunir al comité ejecutivo', 'Calma o enciende el partido. Alguien tiene algo que decir.', 60, 'users', !!has('ejecutiva'));
    add('preparar', 'Preparar una intervención', 'Ensaya con tu equipo: mejora tus próximas respuestas.', 90, 'pen');
    add('ordenador', 'Ordenador del partido', 'Finanzas, afiliados, corrientes y programa.', 0, 'chart');
    add('asesores', 'Consejo de asesores', 'Opiniones enfrentadas sobre el asunto del momento.', 0, 'brief');
    add('descanso', 'Descansar hasta mañana', 'Recupera fuerzas. La política no se detiene.', 0, 'moon');
  }
  if (id === 'moncloa') {
    add('consejo', 'Presidir el Consejo de Ministros', 'Tres ministros traen problemas. No todos dicen toda la verdad.', 90, 'users', true);
    add('leyes', 'Mesa de leyes y presupuestos', 'Proponer reformas y votar presupuestos.', 0, 'scale');
    add('economia', 'Informe económico', 'Indicadores y presión fiscal.', 0, 'chart');
  }
  if (id === 'ministerios') add('consejo', 'Visitar un ministerio problemático', 'Inspección sorpresa: sale a la luz lo que no cuentan.', 90, 'bld', true);
  if (id === 'congreso') {
    add('control', has('control') ? 'Sesión de control (hoy)' : 'Intervenir en el pleno', has('control') ? 'Cara a cara con el Gobierno en directo.' : 'Hoy no hay sesión de control, pero puedes preguntar en el pleno.', 90, 'scale', !!has('control'));
    if (has('votacion')) add('votacion', 'Votación de iniciativas (hoy)', 'Tu grupo vota. Tus palabras anteriores cuentan.', 45, 'scale', true);
    add('iniciativas', 'Registrar iniciativas y mociones', 'Leyes, mociones de censura, investidura.', 0, 'pen');
    add('pasillos', 'Pasillos del Congreso', 'Habla con diputados de otros grupos: se cuece todo aquí.', 0, 'users');
  }
  if (id === 'senado') add('pasillos', 'Pasillos del Senado', 'Tiempo para conversar sin cámaras.', 0, 'users');
  if (id === 'tv') {
    const deb = today.find(a => a.type === 'debate') || g.agenda.find(a => a.type === 'debate' && !a.done && a.t - g.t <= 1);
    if (deb) add('debate', 'Debate televisado', 'Esta noche: rivales, atriles y millones de espectadores.', 100, 'tv', true);
    add('tv_larga', 'Entrevista larga en televisión', 'Hasta doce preguntas. Te repreguntan si esquivas.', 90, 'mic', !deb);
    add('informativo', 'Ver el informativo', 'Cómo cuentan tu semana los distintos canales.', 10, 'tv');
    add('entrenar', 'Entrenar un debate', 'Ensayo contra un sparring: gana preparación.', 100, 'pen');
  }
  if (id === 'radio') { add('radio', 'Entrevista en radio', 'Más tiempo y preguntas más afiladas.', 60, 'radio', true); add('tertulia', 'Tertulia matinal', 'Tres contertulios, tres opiniones.', 50, 'users'); }
  if (id === 'calle') { add('paseo', 'Atender a la prensa en la calle', 'Respuestas rápidas con micrófonos al paso.', 30, 'mic', true); add('ciudadano', 'Hablar con un ciudadano', 'Escucha a quien tienes delante.', 15, 'user'); }
  if (id === 'recinto') add('mitin', 'Organizar un mitin', 'Ciudad, recinto, aforo e invitados; después, tu discurso ante el público.', 0, 'mega', g.campaign.active);
  if (id === 'campana') { add('mitin', 'Preparar un mitin', 'Un partido pequeño no llena un estadio: elige bien el aforo.', 0, 'mega', g.campaign.active); add('planificar', 'Planificar la campaña', 'Presupuesto, eslogan, carteles y programa.', 0, 'pen'); add('seguimiento', 'Seguimiento electoral', 'Mapa y proyección de escaños.', 0, 'map'); }
  if (id === 'prensa') { add('rueda', 'Convocar una rueda de prensa', 'Cinco preguntas y repreguntas sobre lo que ocurre en tu partida.', 55, 'mic', true); add('declaracion', 'Realizar una declaración', 'Escribe tu acción libremente: «¿Qué quieres hacer?».', 0, 'spark'); }
  if (id === 'negociaciones') { add('mesa', 'Mesa de negociación formal', 'Ofertas, contraofertas y pactos registrados.', 0, 'users', g.congress.phase === 'investidura'); add('pactos', 'Revisar pactos vigentes', 'Lo que prometiste, ellos lo recuerdan.', 0, 'book'); }
  if (id === 'crisis') add('sala_crisis', 'Reunión de crisis', g.crises.length ? 'Información incompleta, tres rondas de decisiones y consecuencias.' : 'No hay crisis abierta: simulacro con tu equipo.', 80, 'alert', g.crises.length > 0);
  if (id === 'zarzuela') add('audiencia', 'Audiencia con Su Majestad el Rey', 'Acto institucional: la Corona escucha y propone; no decide.', 60, 'crown', true);
  if (id === 'aeropuerto') add('viaje', 'Viaje oficial', 'Cumbre o visita bilateral: dos días fuera del país.', 0, 'plane', true);
  return A;
}

/** El acontecimiento más importante ahora mismo: la pantalla principal se adapta a él. */
export function focus(g) {
  const nx = g.elections.next[0], dEl = nx ? nx.t - g.t : 999;
  const sevCr = g.crises.slice().sort((a, b) => b.sev - a.sev)[0];
  const deb = g.agenda.find(a => a.type === 'debate' && !a.done && a.t - g.t <= 3);
  const sag = (g.sagas || [])[0];
  if (sevCr && sevCr.sev > 40) return { kind: 'crisis', img: 'sala_crisis', loc: 'crisis', title: `Crisis: ${sevCr.title}`, text: `Gravedad ${Math.round(sevCr.sev)}/100 desde el ${fmtDate(sevCr.since, true)}. No se resolverá sola.`, acts: [{ t: 'Ir a la sala de crisis', go: 'crisis' }, { t: 'Comparecer ante la prensa', go: 'prensa' }] };
  if (g.congress.phase === 'investidura') return { kind: 'invest', img: 'congreso_exterior', loc: 'congreso', title: 'Se abre la investidura', text: 'Ronda de consultas: cada voto se negocia. El plazo corre.', acts: [{ t: 'Ir al Congreso', go: 'congreso' }, { t: 'Sala de negociaciones', go: 'negociaciones' }] };
  if (g.campaign.active && nx) return { kind: 'elec', img: 'centro_campana', loc: 'campana', title: `Campaña: ${eName(nx.type)}`, text: `Faltan ${dEl} días. Cada acto, cada frase y cada error cuentan.`, acts: [{ t: 'Centro de campaña', go: 'campana' }, { t: 'Preparar un mitin', go: 'recinto' }, { t: 'Entrevista en televisión', go: 'tv' }] };
  if (deb) return { kind: 'debate', img: 'debate_atriles', loc: 'tv', title: 'Debate a la vista', text: `${deb.title} el ${fmtDate(deb.t, true)} a las ${fmtTime(deb.m)}. Prepararte cambia tu rendimiento.`, acts: [{ t: 'Preparar con el equipo', go: 'sede' }, { t: 'Ir al plató', go: 'tv' }] };
  const clash = g.flags.clash && g.t - g.flags.clash.t <= 4;
  if (clash) return { kind: 'polemica', img: 'fotografos_prensa', loc: 'prensa', title: 'Tu declaración genera polémica', text: `La respuesta de ${g.defs[g.flags.clash.pid].short} y los medios no se han hecho esperar. Puedes aclarar, rectificar o redoblar.`, acts: [{ t: 'Convocar rueda de prensa', go: 'prensa' }, { t: 'Revisar las redes', go: 'sede' }] };
  if (sag) return { kind: 'saga', img: 'sala_reuniones_roja', loc: 'sede', title: sag.title, text: sag.log[sag.log.length - 1] || sagaDef(sag.key).intro, acts: [{ t: 'Ver la situación', go: 'sede' }] };
  const hot = Object.entries(g.issues).sort((a, b) => b[1].sal - a[1].sal)[0][0];
  return { kind: 'calm', img: 'congreso_exterior', loc: 'calle', title: 'Una jornada abierta', text: `Lo que más se comenta hoy: ${TOPIC[hot].label}. Tú decides dónde estar.`, acts: [{ t: 'Salir a la calle', go: 'calle' }, { t: 'Pasar por el Congreso', go: 'congreso' }] };
}
