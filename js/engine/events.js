// Acontecimientos dinámicos: decisiones con consecuencias a corto y largo plazo, crisis que evolucionan y escándalos con personajes ficticios.
import { clamp, uid, fmtDate, sum } from '../util.js';
import { TOPIC } from '../data/topics.js';
import { FICT_PEOPLE, FICT_SCANDAL, ENEMY_NAMES } from '../data/content.js';
import { applyFx, notify, story, career, playerInGov, playerIsPM, rivalsOf, leaderName, normalizePolls, shiftPoll } from './model.js';
import { motionOfCensure } from './congress.js';
import { PARTIES } from '../data/parties.js';

const gov = g => playerInGov(g), opp = g => !playerInGov(g);
const rivalName = g => g.defs[rivalsOf(g)[0]].short;

// Opciones: t = texto, fx = efectos, risk = prob. de giro adverso (bad), ok/ko = texto del resultado, follow = {id, d}
export const EVENTS = [
  {
    id: 'econ_shock', topic: 'economia', w: g => 0.7 + Math.max(0, g.econ.cycle) * 0.2, crisis: { title: 'la sacudida en los mercados', sev: 55 },
    title: () => 'Sacudida en los mercados', text: g => `La prima de riesgo se dispara y la bolsa cae un 4% en una sola sesión. Los analistas hablan de incertidumbre global. ${gov(g) ? 'Todos miran al Gobierno.' : 'El Gobierno guarda silencio.'}`,
    opts: [
      { t: 'Comparecer y garantizar estabilidad', fx: { cred: 2, trust: 1.5, press: -1 }, risk: .2, bad: { cred: -2, press: 2 }, ok: 'Tu mensaje tranquiliza a los mercados.', ko: 'Se interpreta como minimizar la situación.' },
      { t: 'Plan de choque con gasto público', fx: { pop: 1.5, mob: 1, econ: { def: .3 }, wear: -2 }, risk: .3, bad: { cred: -2, econ: { def: .5, infl: .1 } }, if: gov, ok: 'El plan genera confianza a corto plazo.', ko: 'Los mercados dudan de la sostenibilidad.' },
      { t: 'Culpar a la gestión del Gobierno', fx: { mob: 1.5, press: 2, cred: -.5 }, if: opp, risk: .25, bad: { rep: -2 }, ok: 'Consigues marcar el relato.', ko: 'Te acusan de oportunismo en un mal momento.' },
      { t: 'Pedir calma y no comentar', fx: { cred: -1, press: 1 }, ok: 'Pasas de puntillas, pero se nota la ausencia.' },
    ],
  },
  {
    id: 'manif_vivienda', topic: 'vivienda', w: g => 0.5 + g.issues.vivienda.sal * 1.2, crisis: { title: 'las protestas por la vivienda', sev: 45 },
    title: () => 'Manifestación multitudinaria por la vivienda', text: () => 'Decenas de miles de personas toman las calles de las grandes ciudades: «Alquileres imposibles, futuro imposible». Los convocantes piden medidas urgentes.',
    opts: [
      { t: 'Unirte a la marcha', fx: { mob: 2.5, pop: 1.2, press: 1 }, if: opp, risk: .3, bad: { rep: -1.5, cred: -1 }, ok: 'Tu presencia es muy comentada y aplaudida.', ko: 'Te acusan de oportunismo y de politizar la protesta.' },
      { t: 'Recibir a los convocantes en la sede', fx: { trust: 2, rep: 1, mob: .5 }, ok: 'El diálogo te da imagen de escucha.' },
      { t: 'Anunciar un paquete de medidas', fx: { pop: 2, wear: -3, econ: { def: .2 }, mood: { vivienda: .05 } }, if: gov, risk: .3, bad: { cred: -2 }, ok: 'Las medidas desactivan parte de la protesta.', ko: 'Se consideran insuficientes y la protesta crece.' },
      { t: 'Criticar la politización de la protesta', fx: { mob: .5, trust: -1.5, press: 1.5, cred: -.5 }, risk: .5, bad: { pop: -2.5 }, ok: 'Tu base lo agradece.', ko: 'Te señalan por insensibilidad.' },
    ],
    follow: { id: 'crisis_escala', d: 21 },
  },
  {
    id: 'huelga_transporte', topic: 'empleo', w: () => 0.45, crisis: { title: 'la huelga del transporte', sev: 50 },
    title: () => 'Huelga general del transporte', text: () => 'Trenes, autobuses y aeropuertos sufren paros durante tres días. Los sindicatos exigen subidas salariales; la patronal advierte de pérdidas millonarias.',
    opts: [
      { t: 'Mediar entre sindicatos y patronal', fx: { rep: 1.5, cred: 1, press: -.5 }, risk: .35, bad: { cred: -1.5 }, ok: 'La mediación abre una vía de acuerdo.', ko: 'Ninguna parte se fía de tu papel.' },
      { t: 'Respaldar a los sindicatos', fx: { mob: 2, pop: .5, rep: -.5 }, risk: .3, bad: { pop: -2 }, ok: 'Reforzas tu perfil social.', ko: 'El caos del servicio se vuelve contra ti.' },
      { t: 'Exigir servicios mínimos estrictos', fx: { trust: 1, mob: -.5, press: 1 }, risk: .3, bad: { rep: -2, mob: -1.5 }, ok: 'Los viajeros te lo agradecen.', ko: 'Te acusan de criminalizar la protesta.' },
    ],
  },
  {
    id: 'dana', topic: 'clima', w: g => 0.35, crisis: { title: 'las inundaciones', sev: 75 },
    title: () => 'Inundaciones devastadoras', text: () => 'Una DANA descarga lluvias torrenciales: pueblos incomunicados, carreteras cortadas y cientos de evacuados. Las imágenes dan la vuelta al país.',
    opts: [
      { t: 'Visitar la zona cero y coordinar ayudas', fx: { rep: 2.5, trust: 2, pop: 1.5, fat: 4 }, risk: .3, bad: { rep: -2, press: 3 }, ok: 'Tu presencia sobre el terreno es valorada.', ko: 'Una escena mal gestionada te persigue en las redes.' },
      { t: 'Declarar zona catastrófica y activar fondos', fx: { cred: 2, trust: 2, econ: { def: .15 }, wear: -2 }, if: gov, ok: 'La respuesta institucional se percibe eficaz.', risk: .2, bad: { cred: -2 }, ko: 'Los fondos llegan tarde y se multiplican las críticas.' },
      { t: 'Delegar en técnicos y comparecer por vídeo', fx: { cred: -1, trust: -1.5, press: 2 }, ok: 'La ausencia no pasa desapercibida.' },
      { t: 'Pedir unidad y suspender la actividad política', fx: { rep: 1.5, trust: 1, press: -1 }, ok: 'El gesto es bien recibido.' },
    ],
    follow: { id: 'reconstruccion', d: 18 },
  },
  {
    id: 'incendios', topic: 'clima', w: g => (g.t % 365 > 170 && g.t % 365 < 260 ? 0.8 : 0.1), crisis: { title: 'la oleada de incendios', sev: 60 },
    title: () => 'Oleada de incendios forestales', text: () => 'Miles de hectáreas arden en varias comunidades. Las brigadas están desbordadas y hay desalojos de urbanizaciones.',
    opts: [
      { t: 'Reforzar medios y crear un plan nacional', fx: { cred: 1.5, trust: 1.5, econ: { def: .1 } }, risk: .2, bad: { cred: -1.5 }, ok: 'El plan tranquiliza a los afectados.', ko: 'Llega demasiado tarde.' },
      { t: 'Acudir a los puestos de mando', fx: { rep: 2, pop: 1, fat: 3 }, risk: .25, bad: { rep: -1.5 }, ok: 'Muestras cercanía con los equipos de extinción.', ko: 'La visita entorpece la operación, según los bomberos.' },
      { t: 'Culpar a la falta de prevención de otros', fx: { mob: 1, press: 2, trust: -1 }, risk: .4, bad: { rep: -2.5 }, ok: 'Marcas el debate sobre la prevención.', ko: 'La gente rechaza la bronca en plena tragedia.' },
    ],
  },
  {
    id: 'dimision_cargo', topic: 'corrupcion', w: () => 0.45,
    title: (g, c) => `Dimite ${c.who}`, text: (g, c) => `${c.who}, cargo ficticio de tu formación, presenta su dimisión por «motivos personales». La prensa sospecha que hay algo más y pregunta si lo sabías.`,
    ctx: (g, r) => ({ who: r.pick(FICT_PEOPLE) }),
    opts: [
      { t: 'Aceptar la dimisión y agradecer sus servicios', fx: { coh: .5, press: .5 }, ok: 'Cierras el asunto con discreción.' },
      { t: 'Abrir una investigación interna transparente', fx: { cred: 2, rep: 1.5, coh: -1 }, risk: .3, bad: { press: 3, cred: -1 }, ok: 'Ganas puntos por transparencia.', ko: 'La investigación revela más problemas de los previstos.' },
      { t: 'Defender su gestión y atacar la campaña', fx: { coh: 1, mob: 1, cred: -1.5, press: 1.5 }, risk: .4, bad: { cred: -3, rep: -2 }, ok: 'Tu partido cierra filas.', ko: 'Salen nuevos datos y quedas retratado.' },
    ],
  },
  {
    id: 'filtracion', topic: 'corrupcion', w: g => 0.4 + g.player.press / 120, crisis: { title: 'la filtración de audios', sev: 55 },
    title: (g, c) => `Filtración de audios de ${c.who}`, text: (g, c) => `Se filtran grabaciones atribuidas a ${c.who}, personaje ficticio vinculado a tu partido, hablando de comisiones en el «${c.case}». No hay imputación, pero el ruido es enorme.`,
    ctx: (g, r) => ({ who: r.pick(FICT_PEOPLE), case: r.pick(FICT_SCANDAL) }),
    opts: [
      { t: 'Apartarlo de inmediato y colaborar con la justicia', fx: { cred: 2.5, rep: 1.5, coh: -1.5, press: -1 }, risk: .2, bad: { coh: -3 }, ok: 'Cortas el problema de raíz.', ko: 'El apartado se rebela y airea más conflictos.', set: c => ({ scandal: { who: c.who, handled: 'apartado', sev: 30 } }) },
      { t: 'Esperar a conocer los hechos', fx: { cred: -1.5, press: 2.5, coh: .5 }, risk: .4, bad: { cred: -3, pop: -2 }, ok: 'La prudencia se tolera unos días.', ko: 'La demora se interpreta como encubrimiento.', set: c => ({ scandal: { who: c.who, handled: 'espera', sev: 60 } }) },
      { t: 'Denunciar una operación política en tu contra', fx: { mob: 1.5, coh: 1, cred: -2.5, press: 2 }, risk: .5, bad: { rep: -3, pop: -2.5 }, ok: 'Tu base se moviliza.', ko: 'Se considera una excusa y el caso crece.', set: c => ({ scandal: { who: c.who, handled: 'ataque', sev: 70 } }) },
    ],
  },
  {
    id: 'ruptura_coalicion', topic: 'corrupcion', w: g => (gov(g) && g.gov.partners.length && g.gov.wear > 30 ? 0.6 : 0),
    title: g => 'Tu socio de coalición amenaza con romper', text: g => `${g.defs[g.gov.partners[0]]?.short} advierte de que «no seguirá en un Gobierno que ignora sus prioridades». Se habla de ruptura inminente.`,
    opts: [
      { t: 'Ceder en sus reivindicaciones', fx: { coh: -1.5, rel: 'partner:12', cred: -1, press: -1 }, risk: .2, bad: { wear: 5 }, ok: 'La coalición se salva, pero tu partido protesta.', ko: 'El socio sube la apuesta.' },
      { t: 'Resistir y apelar a la responsabilidad', fx: { rel: 'partner:-8', press: 2, rep: .5 }, risk: .45, bad: { wear: 12, pop: -2 }, ok: 'El socio retrocede.', ko: 'La coalición se rompe parcialmente y el Gobierno queda en minoría.' },
      { t: 'Convocar elecciones anticipadas', fx: { mob: 2, press: 3, wear: -5 }, if: g => playerIsPM(g), elect: true, ok: 'Sorprendes a todos con un golpe de efecto.' },
    ],
  },
  {
    id: 'crisis_diplomatica', topic: 'exterior', w: () => 0.35, crisis: { title: 'la crisis diplomática', sev: 50 },
    title: () => 'Crisis diplomática con un país vecino', text: () => 'Un incidente fronterizo y unas declaraciones cruzadas provocan la llamada a consultas de embajadores. Europa pide moderación.',
    opts: [
      { t: 'Desescalada discreta por vía diplomática', fx: { cred: 1.5, rep: 1, press: -1 }, risk: .25, bad: { pop: -1.5 }, ok: 'Se enfría la tensión.', ko: 'Se interpreta como debilidad.' },
      { t: 'Respuesta firme y reclamar apoyo de la UE', fx: { mob: 1.5, pop: 1, press: 1.5 }, risk: .35, bad: { cred: -1.5, econ: { gdp: -.05 } }, ok: 'Proyectas autoridad.', ko: 'La tensión escala y afecta al comercio.' },
      { t: 'Convocar a los demás partidos a un pacto de Estado', fx: { rep: 1.5, trust: 1.5, rel: 'rivals:3' }, ok: 'La unidad es muy valorada.' },
    ],
  },
  {
    id: 'protesta_agricola', topic: 'agricultura', w: g => 0.35 + g.issues.agricultura.sal, crisis: { title: 'las tractoradas', sev: 40 },
    title: () => 'Tractoradas en las capitales', text: () => 'Miles de agricultores colapsan las carreteras con sus tractores: precios en origen, burocracia y competencia exterior.',
    opts: [
      { t: 'Reunirte con las organizaciones agrarias', fx: { trust: 1.5, rep: 1, mob: .5 }, risk: .2, bad: { cred: -1 }, ok: 'Sales con una hoja de ruta.', ko: 'Piden hechos, no reuniones.' },
      { t: 'Prometer una bajada de trámites y ayudas', fx: { pop: 1.5, mob: 1 }, prom: 'agricultura', risk: .25, bad: { cred: -2 }, ok: 'Calmas los ánimos... por ahora.', ko: 'No se ven resultados y te lo recuerdan.' },
      { t: 'Pedir que la protesta no bloquee las carreteras', fx: { trust: -1.5, press: 1, mob: -.5 }, ok: 'Te acusan de no entender el campo.' },
    ],
  },
  {
    id: 'huelga_medicos', topic: 'sanidad', w: g => 0.35 + g.issues.sanidad.sal * 0.8, crisis: { title: 'la huelga de médicos', sev: 50 },
    title: () => 'Huelga de médicos y personal sanitario', text: () => 'El colectivo sanitario inicia paros por salarios y falta de plantillas. Las consultas se retrasan y crece la tensión en los hospitales.',
    opts: [
      { t: 'Abrir una mesa de negociación con compromiso salarial', fx: { rep: 1.5, trust: 2, econ: { def: .1 } }, risk: .25, bad: { cred: -1.5 }, ok: 'Se desconvoca parte de los paros.', ko: 'Las exigencias se endurecen.' },
      { t: 'Exigir servicios mínimos', fx: { trust: -1.5, press: 2 }, risk: .4, bad: { rep: -2, pop: -2 }, ok: 'Se garantiza la atención básica.', ko: 'La confrontación indigna a los profesionales.' },
      { t: 'Acudir a un hospital y escuchar a los médicos', fx: { rep: 2, trust: 1.5, fat: 2 }, ok: 'La visita es muy comentada.', risk: .15, bad: { press: 2 } },
    ],
  },
  {
    id: 'caso_rival', topic: 'corrupcion', w: () => 0.4,
    title: (g, c) => `Escándalo en ${g.defs[c.rid].short}`, text: (g, c) => `Un cargo ficticio de ${g.defs[c.rid].short}, ${c.who}, aparece en una investigación sobre adjudicaciones del «${c.case}». Es una oportunidad... o una trampa.`,
    ctx: (g, r) => ({ rid: r.pick(rivalsOf(g).slice(0, 5)), who: r.pick(FICT_PEOPLE), case: r.pick(FICT_SCANDAL) }),
    opts: [
      { t: 'Exigir explicaciones y dimisiones', fx: { mob: 1.5, press: 1, poll: .12, heat: 'rid:8' }, risk: .3, bad: { cred: -1.5, rep: -1 }, ok: 'Consigues desgastar al rival.', ko: 'Te recuerdan tus propios casos.' },
      { t: 'Mostrar prudencia: presunción de inocencia', fx: { rep: 1.5, trust: 1, rel: 'rid:3' }, ok: 'Proyectas madurez.' },
      { t: 'Convertirlo en tema central de campaña', fx: { mob: 2, poll: .2, press: 2.5, trust: -1, heat: 'rid:14' }, risk: .45, bad: { rep: -3, pop: -1.5 }, ok: 'Dominas el relato durante días.', ko: 'La gente percibe barro.' },
    ],
  },
  {
    id: 'hemeroteca', topic: null, w: g => (g.hemeroteca.length > 8 ? 0.6 : 0),
    title: () => 'Un vídeo antiguo tuyo se hace viral', text: g => { const h = g.hemeroteca[Math.floor(g.hemeroteca.length / 2)]; return `Un usuario rescata una declaración tuya: «${h.text.slice(0, 110)}». Los rivales la comparten sin parar.`; },
    opts: [
      { t: 'Contextualizar con un hilo explicativo', fx: { cred: 1, trust: .5, press: -1 }, risk: .3, bad: { press: 1.5 }, ok: 'La explicación funciona.', ko: 'Se ve como una excusa elaborada.' },
      { t: 'Reírte de ti mismo con un meme', fx: { pop: 1.5, trust: 1, rep: .5 }, risk: .35, bad: { cred: -1.5, pop: -1 }, ok: 'El humor desactiva el ataque.', ko: 'La gente no te lo perdona.' },
      { t: 'Ignorarlo', fx: { press: 1.5, cred: -.5 }, ok: 'El tema se enfría por sí solo... o no.', risk: .3, bad: { press: 3 } },
    ],
  },
  {
    id: 'oferta_pacto', topic: 'territorial', w: () => 0.5,
    title: (g, c) => `${g.defs[c.pid].short} te propone un pacto`, text: (g, c) => `Fuentes de ${g.defs[c.pid].short} dejan caer que estarían dispuestos a hablar si ofreces «${c.want}».`,
    ctx: (g, r) => { const pid = r.pick(Object.keys(g.parties).filter(k => k !== g.pid && g.parties[k].seats > 0)); return { pid, want: r.pick(['inversiones', 'más peso político', 'una reforma concreta', 'un compromiso presupuestario']) }; },
    opts: [
      { t: 'Abrir una mesa de conversaciones', fx: { rel: 'pid:10', coh: -.3 }, ok: 'Se abre un canal estable de diálogo.' },
      { t: 'Rechazar públicamente: «no se compra apoyo»', fx: { rep: 1, cred: .5, rel: 'pid:-6', mob: .5 }, ok: 'Tu rechazo gusta a tu base.' },
      { t: 'Ignorar la oferta', fx: {}, ok: 'No pasa nada... por ahora.' },
    ],
  },
  {
    id: 'mocion_rival', topic: 'corrupcion', w: g => (gov(g) && g.gov.wear > 35 ? 0.5 : 0),
    title: g => 'La oposición registra una moción de censura', text: g => `${g.defs[rivalsOf(g)[0]].short} presenta una moción de censura con su líder como candidato. Todo depende de los socios.`,
    opts: [
      { t: 'Negociar con los socios para blindar la mayoría', fx: { rel: 'supporters:6', press: 1 }, mocion: true, ok: 'Intentas salvar la mayoría.' },
      { t: 'Desafiar: «que presenten alternativa de verdad»', fx: { mob: 1.5, press: 2 }, mocion: true, ok: 'Mantienes el tipo.' },
    ],
  },
  {
    id: 'crisis_migratoria', topic: 'inmigracion', w: g => 0.3 + g.issues.inmigracion.sal * 0.6, crisis: { title: 'la presión migratoria', sev: 55 },
    title: () => 'Llegada masiva de embarcaciones', text: () => 'En 48 horas llegan cientos de personas a costas y fronteras. Los recursos de acogida están al límite y se enfrentan las administraciones.',
    opts: [
      { t: 'Reforzar medios y repartir la acogida entre territorios', fx: { cred: 1, rep: 1, mob: .5, rel: 'regional:-3' }, risk: .35, bad: { press: 3, pop: -1.5 }, ok: 'Se ordena la acogida.', ko: 'Choques entre administraciones.' },
      { t: 'Control fronterizo y devoluciones inmediatas', fx: { mob: 1.5, pop: .5, rep: -1, trust: -1 }, risk: .35, bad: { rep: -3 }, ok: 'Tu base lo valora.', ko: 'Organizaciones y socios te critican duramente.' },
      { t: 'Apelar a la responsabilidad europea', fx: { rep: .8, press: -.5 }, risk: .2, bad: { cred: -1 }, ok: 'Proyectas visión de Estado.', ko: 'Se ve como una forma de eludir.' },
    ],
  },
  {
    id: 'apagon', topic: 'energia', w: () => 0.25, crisis: { title: 'el apagón', sev: 60 },
    title: () => 'Caída masiva del suministro eléctrico', text: () => 'Un fallo en la red deja a millones de personas sin luz durante horas. Trenes parados, comunicaciones caídas y mucha incertidumbre.',
    opts: [
      { t: 'Comparecer cada hora para informar', fx: { cred: 2, trust: 2, fat: 3 }, risk: .2, bad: { cred: -1.5 }, ok: 'Tu transparencia es muy valorada.', ko: 'La información contradictoria te perjudica.' },
      { t: 'Abrir una investigación independiente', fx: { cred: 1.5, rep: 1.5 }, ok: 'Ganas credibilidad a medio plazo.' },
      { t: 'Culpar a la gestión de las compañías', fx: { mob: 1, press: 1.5 }, risk: .4, bad: { rep: -2 }, ok: 'Señalas culpables.', ko: 'Se interpreta como una huida hacia delante.' },
    ],
  },
  {
    id: 'desahucios', topic: 'vivienda', w: g => g.issues.vivienda.sal * 0.8,
    title: () => 'Polémica por desahucios y ocupaciones', text: () => 'Dos casos contrapuestos copan los titulares: una familia desahuciada con menores y una propietaria que no consigue recuperar su vivienda ocupada.',
    opts: [
      { t: 'Proponer una ley para proteger a ambas partes', fx: { rep: 1.5, trust: 1, mob: .5 }, prom: 'vivienda', risk: .25, bad: { cred: -1.5 }, ok: 'Equilibras ambos relatos.', ko: 'Nadie queda satisfecho.' },
      { t: 'Defender a las familias vulnerables', fx: { mob: 1.5, pop: .5, trust: -.5 }, ok: 'Fortaleces tu perfil social.' },
      { t: 'Defender la propiedad y acelerar los desalojos de ocupas', fx: { mob: 1.5, pop: .5, trust: -.5, rep: -.5 }, ok: 'Conectas con un electorado preocupado.' },
    ],
  },
  {
    id: 'datos_paro', topic: 'empleo', kind: 'news', w: () => 0.55,
    title: g => g.econ.unemp < g.econ.u0 - 0.3 ? 'El paro baja' : 'El paro repunta', text: g => g.econ.unemp < g.econ.u0 - 0.3 ? `La tasa de paro se sitúa en el ${g.econ.unemp.toFixed(1).replace('.', ',')}%, la más baja desde que empezó la partida.` : `La tasa de paro asciende al ${g.econ.unemp.toFixed(1).replace('.', ',')}% y enciende las alarmas.`,
    news: g => { const good = g.econ.unemp < g.econ.u0 - 0.3; return { fx: good ? { wear: -2, pop: gov(g) ? 1 : -.2 } : { wear: 2, pop: gov(g) ? -1 : .3 }, topic: 'empleo' }; },
  },
  {
    id: 'ministro', topic: 'corrupcion', w: () => 0, hidden: true,
    title: (g, c) => `Polémica con ${g.gov.ministers[c.area]?.name || 'un ministro'}`, text: (g, c) => `El titular de ${c.areaName} se ve envuelto en una polémica por unos gastos ficticios en el «${c.case}». La oposición pide su cese.`,
    ctx: (g, r, d) => ({ area: d.area, areaName: d.area, case: r.pick(FICT_SCANDAL) }),
    opts: [
      { t: 'Cesarlo de inmediato', fx: { cred: 2, rep: 1.5, wear: -1, coh: -.5 }, dismiss: true, ok: 'Cortas la polémica con rapidez.' },
      { t: 'Respaldarlo públicamente', fx: { coh: .8, cred: -2, press: 2.5, wear: 3 }, risk: .5, bad: { pop: -2, rep: -2 }, ok: 'Cierras filas.', ko: 'Aparecen más pruebas y quedas expuesto.' },
      { t: 'Pedirle explicaciones en el Congreso', fx: { cred: .5, press: .5 }, risk: .3, bad: { press: 2.5 }, ok: 'Comparece y se calma el ambiente.', ko: 'Su comparecencia empeora las cosas.' },
    ],
  },
  {
    id: 'influencer', topic: null, w: () => 0.45,
    title: () => 'Un creador de contenido te invita a su programa', text: () => 'Un youtuber con 3 millones de seguidores quiere entrevistarte «sin filtros» en un formato largo. Puede ser una gran oportunidad o un campo de minas.',
    opts: [
      { t: 'Aceptar y jugártela sin guion', fx: { pop: 2.5, mob: 2, fat: 3, sat: 5 }, risk: .4, bad: { cred: -2, press: 3, pop: -1 }, ok: 'Conectas con un público joven.', ko: 'Un comentario desafortunado se hace viral.' },
      { t: 'Aceptar con preguntas pactadas', fx: { pop: 1, mob: .5, cred: -.5 }, ok: 'Sale bien, pero se nota el guion.' },
      { t: 'Declinar con elegancia', fx: {}, ok: 'Prefieres no arriesgar.' },
    ],
  },
  {
    id: 'precios_alimentos', topic: 'economia', w: g => 0.35 + Math.max(0, g.econ.infl - 2.5) * 0.2, crisis: { title: 'la subida de precios', sev: 40 },
    title: () => 'Alza de precios de los alimentos', text: g => `La cesta de la compra se encarece un 8% interanual. La inflación general está en el ${g.econ.infl.toFixed(1).replace('.', ',')}%.`,
    opts: [
      { t: 'Bajar el IVA de los alimentos básicos', fx: { pop: 1.8, econ: { def: .2, infl: -.1 }, wear: -2 }, if: gov, risk: .3, bad: { cred: -1.5 }, ok: 'Alivia el bolsillo de las familias.', ko: 'Los precios no bajan tanto como se prometió.' },
      { t: 'Pedir un pacto de rentas y vigilancia de márgenes', fx: { rep: 1, cred: .5 }, ok: 'Propones una vía de equilibrio.', risk: .2, bad: { cred: -1 } },
      { t: 'Atacar la política económica del Gobierno', fx: { mob: 1.5, press: 1.5 }, if: opp, risk: .3, bad: { rep: -1.5 }, ok: 'Marcas el debate económico.', ko: 'Te piden alternativas, no críticas.' },
    ],
  },
  {
    id: 'elecciones_anticipadas', topic: null, w: g => (playerIsPM(g) && g.elections.next[0]?.type === 'generales' && g.elections.next[0].t - g.t > 100 && g.parties[g.pid].poll > 28 ? 0.5 : 0),
    title: () => 'Presión para adelantar las elecciones', text: g => `Asesores y socios sugieren aprovechar el momento: las encuestas son buenas (${g.parties[g.pid].poll.toFixed(1).replace('.', ',')}%) y la oposición está dividida.`,
    opts: [
      { t: 'Disolver las Cortes y convocar elecciones', fx: { mob: 2.5, press: 2 }, elect: true, ok: 'Conviertes la iniciativa en un golpe de efecto.' },
      { t: 'Agotar la legislatura', fx: { cred: .5 }, ok: 'Mantienes la estabilidad.' },
    ],
  },
  {
    id: 'crisis_interna', topic: null, w: () => 0, hidden: true,
    title: g => `${g.party.rival.name} desafía tu liderazgo`, text: g => `${g.party.rival.name} y un sector del partido piden un congreso extraordinario: «Hace falta un cambio». El apoyo interno es del ${Math.round(g.party.leaderSup)}%.`,
    opts: [
      { t: 'Convocar primarias y someterte al voto', fx: { coh: 2 }, leadership: 'vote', ok: 'Tu militancia decidirá.' },
      { t: 'Negociar con los críticos: integrar a su sector', fx: { coh: 3, rep: .5 }, leadership: 'negotiate', ok: 'Se apaciguan las aguas.' },
      { t: 'Aplicar disciplina y destituir a los críticos', fx: { coh: -3, press: 3 }, leadership: 'purge', risk: .5, bad: { coh: -6, rep: -2 }, ok: 'Impones tu autoridad.', ko: 'La purga genera un enfrentamiento abierto.' },
      { t: 'Ignorar el desafío', fx: { coh: -2.5 }, leadership: 'ignore', ok: 'El malestar sigue.' },
    ],
  },
  {
    id: 'crisis_escala', topic: null, w: () => 0, hidden: true,
    title: (g, c) => `${c.title[0].toUpperCase() + c.title.slice(1)} se agrava`, text: (g, c) => `La crisis de ${c.title}, abierta desde el ${fmtDate(c.since, true)}, no se ha resuelto. Los medios piden respuestas y los ciudadanos pierden la paciencia.`,
    ctx: (g, r, d) => ({ cid: d.cid, title: d.title, since: d.since, topic: d.topic }),
    opts: [
      { t: 'Asumir el mando con un plan integral', fx: { cred: 1, rep: 1.5, press: -1.5, fat: 3 }, relief: 35, risk: .3, bad: { cred: -1.5, press: 2 }, ok: 'La crisis empieza a remitir.', ko: 'El plan se queda corto.' },
      { t: 'Pedir paciencia y tiempo', fx: { cred: -1.5, press: 1.5 }, relief: 10, ok: 'No convences, pero ganas unos días.' },
      { t: 'Cambiar el foco hacia otro asunto', fx: { press: 1, rep: -1 }, relief: 0, risk: .5, bad: { cred: -2, press: 2.5 }, ok: 'Logras desviar la atención un tiempo.', ko: 'Se interpreta como una cortina de humo.' },
    ],
  },
  {
    id: 'reconstruccion', topic: 'clima', w: () => 0, hidden: true,
    title: () => 'Reconstrucción: ¿llegan las ayudas?', text: () => 'Pasadas semanas del desastre, los afectados denuncian que las ayudas no llegan. Los alcaldes piden un calendario.',
    opts: [
      { t: 'Aprobar un fondo extraordinario', fx: { trust: 2, rep: 1, econ: { def: .1 }, wear: -1 }, ok: 'La respuesta se percibe a la altura.', risk: .2, bad: { cred: -1 }, ko: 'Los pagos se retrasan de nuevo.' },
      { t: 'Prometer un plan integral de prevención', fx: { cred: 1, pop: .5 }, prom: 'clima', ok: 'Te comprometes públicamente.' },
    ],
  },
  {
    id: 'nuevo_partido', topic: null, kind: 'news', w: g => (g.flags.newParty ? 0 : 0.12),
    title: () => 'Nace una nueva formación política', text: () => 'Un grupo de activistas y excargos presenta un nuevo partido con vocación estatal. Las primeras encuestas le dan un 3%.',
    news: g => ({ newParty: true }),
  },
  {
    id: 'conflicto_parl', topic: null, w: g => (gov(g) ? 0.4 : 0.15),
    title: () => 'Bloqueo parlamentario', text: () => 'Un bloque de partidos tumba la tramitación de varias leyes en Mesa y Junta de Portavoces. La legislatura se vuelve ingobernable por momentos.',
    opts: [
      { t: 'Negociar contrapartidas con los grupos bloqueantes', fx: { rel: 'rivals:4', coh: -.5, press: -.5 }, ok: 'Se desbloquea parte de la agenda.', risk: .3, bad: { cred: -1 }, ko: 'Te acusan de ceder a los chantajes.' },
      { t: 'Denunciar el bloqueo ante la opinión pública', fx: { mob: 1.5, press: 1.5 }, ok: 'Marcas el relato de la responsabilidad.', risk: .3, bad: { rep: -1.5 }, ko: 'El mensaje no cala.' },
      { t: 'Gobernar por decreto cuando sea posible', fx: { rep: -1.5, wear: 3, cred: .5 }, if: gov, risk: .4, bad: { rep: -3, press: 3 }, ok: 'Ganas tiempo.', ko: 'El Congreso tumba los decretos.' },
    ],
  },
  {
    id: 'huelga_educacion', topic: 'educacion', w: g => 0.3 + g.issues.educacion.sal * 0.6, crisis: { title: 'la huelga educativa', sev: 40 },
    title: () => 'Huelga indefinida en la educación pública', text: () => 'Docentes de varias comunidades paran por las ratios y los salarios. Las familias no saben qué hacer con sus hijos.',
    opts: [
      { t: 'Abrir una mesa con sindicatos y comunidades', fx: { rep: 1.5, trust: 1.5 }, risk: .3, bad: { cred: -1.5 }, ok: 'Se desconvoca parte del paro.', ko: 'Las comunidades se desmarcan de la mesa.' },
      { t: 'Prometer más profesores y menos alumnos por aula', fx: { pop: 1.5, mob: 1 }, prom: 'educacion', risk: .3, bad: { cred: -2 }, ok: 'Ganas aplausos entre el profesorado.', ko: 'Preguntan de dónde sale el dinero.' },
      { t: 'Exigir que se mantenga el servicio', fx: { trust: -1.5, press: 1.5 }, ok: 'Hay quien lo ve como falta de empatía.' },
    ],
  },
  {
    id: 'ola_calor', topic: 'clima', w: g => (g.t % 365 > 150 && g.t % 365 < 250 ? 0.6 : 0.05), crisis: { title: 'la ola de calor', sev: 35 },
    title: () => 'Ola de calor extrema', text: () => 'Temperaturas récord, hospitales saturados y restricciones de agua en varias regiones.',
    opts: [
      { t: 'Activar un plan de emergencia y de ayuda a mayores', fx: { trust: 2, cred: 1, econ: { def: .05 } }, risk: .2, bad: { cred: -1 }, ok: 'El plan reduce los casos graves.', ko: 'La coordinación falla en algunas comunidades.' },
      { t: 'Pedir responsabilidad ciudadana y consejos básicos', fx: { cred: .3, press: -.3 }, ok: 'Cumples sin destacar.' },
      { t: 'Reclamar un pacto nacional del agua', fx: { rep: 1.2, mob: .5 }, prom: 'clima', ok: 'Marcas agenda a medio plazo.' },
    ],
  },
  {
    id: 'subida_hipotecas', topic: 'economia', w: g => 0.2 + Math.max(0, g.econ.infl - 2.5) * 0.15,
    title: () => 'Se disparan las cuotas de las hipotecas', text: () => 'Miles de familias ven subir su cuota mensual. Las asociaciones piden medidas urgentes.',
    opts: [
      { t: 'Proponer ayudas y renegociación con la banca', fx: { pop: 1.5, trust: 1, econ: { def: .05 } }, risk: .3, bad: { cred: -1.5 }, ok: 'Alivias a parte de las familias.', ko: 'La banca frena la negociación.' },
      { t: 'Culpar a la política del Banco Central', fx: { mob: 1, press: 1 }, risk: .4, bad: { rep: -1.5 }, ok: 'Señalas un culpable lejano.', ko: 'Te acusan de eludir tu responsabilidad.' },
      { t: 'No intervenir: es el mercado', fx: { trust: -2, pop: -1 }, ok: 'Mantienes la coherencia, pero pagas el precio.' },
    ],
  },
  {
    id: 'exclusiva_hostil', topic: 'corrupcion', w: g => 0.2 + g.player.press / 150,
    title: () => 'Un medio hostil prepara una exclusiva sobre ti', text: () => 'Te avisan de que mañana se publicará un reportaje crítico sobre tu partido. Aún puedes reaccionar.',
    opts: [
      { t: 'Adelantarte con tu propia versión', fx: { cred: 1, press: -.5 }, risk: .35, bad: { press: 2.5 }, ok: 'Desactivas parte del golpe.', ko: 'Das más pistas de las necesarias.' },
      { t: 'Amenazar con acciones legales', fx: { press: 1.5, rep: -1 }, risk: .5, bad: { rep: -2.5 }, ok: 'Consigues que maticen el texto.', ko: 'El Streisand: el reportaje se vuelve viral.' },
      { t: 'Esperar y responder cuando salga', fx: { press: .5 }, risk: .3, bad: { press: 2 }, ok: 'Respondes con serenidad.', ko: 'Llegas tarde al relato.' },
    ],
  },
  {
    id: 'barones', topic: null, w: g => (g.party.coh < 60 ? 0.5 : 0.1),
    title: () => 'Dirigentes territoriales marcan distancias', text: () => 'Varios líderes regionales de tu partido discrepan en público de tu estrategia y piden más autonomía.',
    opts: [
      { t: 'Reunirte con ellos y ceder en algo', fx: { coh: 3, rep: .5 }, ok: 'Se calman los ánimos.' },
      { t: 'Reafirmar la dirección única', fx: { coh: -2, press: 1.5, mob: .5 }, risk: .4, bad: { coh: -5 }, ok: 'Impones tu criterio.', ko: 'El desacuerdo se hace público y crece.' },
      { t: 'Ignorarlo', fx: { coh: -1 }, ok: 'El malestar sigue.' },
    ],
  },
  {
    id: 'sentencia', topic: 'corrupcion', w: () => 0.3,
    title: () => 'Un tribunal tumba una ley del Gobierno', text: () => 'Una sentencia (ficticia) anula parte de una norma reciente por defectos de forma. Se abre el debate sobre la calidad legislativa.',
    opts: [
      { t: 'Acatar y corregir la norma', fx: { cred: 1.5, rep: 1 }, ok: 'Proyectas respeto institucional.' },
      { t: 'Criticar la sentencia', fx: { mob: 1.5, press: 2, rep: -1 }, risk: .4, bad: { rep: -2.5 }, ok: 'Tu base aplaude.', ko: 'Te acusan de atacar a los jueces.' },
    ],
  },
  {
    id: 'coalicion_electoral', topic: null, w: g => (g.elections.next[0] && g.elections.next[0].t - g.t < 300 && !g.flags.coal ? 0.5 : 0),
    title: (g, c) => `${g.defs[c.pid].short} propone una coalición electoral`, text: (g, c) => `${g.defs[c.pid].short} ofrece concurrir en una lista conjunta. Sumaríais votos, pero habrá que repartir candidaturas y tensiones.`,
    ctx: (g, r) => ({ pid: r.pick(Object.keys(g.parties).filter(k => k !== g.pid && g.defs[k].scope === 'nacional' && g.parties[k].poll < g.parties[g.pid].poll * 0.6)) || 'SUMAR' }),
    opts: [
      { t: 'Aceptar y formar una candidatura conjunta', fx: { poll: .9, coh: -1.5, rel: 'pid:15', mob: 1 }, risk: .3, bad: { poll: -.3, coh: -4 }, ok: 'La suma de siglas te da impulso.', ko: 'El reparto de listas genera un conflicto interno.', set: () => ({ coal: true }) },
      { t: 'Rechazar: cada uno por su lado', fx: { rel: 'pid:-5', cred: .3 }, ok: 'Mantienes tu identidad.' },
    ],
  },
  {
    id: 'rival_gaffe', topic: null, w: () => 0.35,
    title: () => 'Un rival comete un desliz en directo', text: () => 'El líder de un partido rival confunde una cifra clave en una entrevista y las redes se llenan de memes.',
    opts: [
      { t: 'Aprovecharlo con un meme', fx: { pop: 1.2, mob: 1, heat: 'rid:6' }, risk: .35, bad: { rep: -1.5 }, ok: 'Tu meme es el más compartido.', ko: 'Te critican por frivolidad.' },
      { t: 'Mostrar elegancia y no entrar', fx: { rep: 1.2, trust: .8 }, ok: 'Ganas puntos de madurez.' },
    ],
    ctx: (g, r) => ({ rid: r.pick(rivalsOf(g).slice(0, 4)) }),
  },
];
export const EVENT = Object.fromEntries(EVENTS.map(e => [e.id, e]));

function expandRel(g, v, c, r) {
  // 'partner:12' | 'rivals:3' | 'pid:10' | 'rid:-6' | 'supporters:6' | 'regional:-3'
  const [k, n] = v.split(':'); const d = +n; const out = {};
  if (k === 'partner') g.gov.partners.forEach(p => (out[p] = d));
  else if (k === 'rivals') rivalsOf(g).slice(0, 3).forEach(p => (out[p] = d));
  else if (k === 'pid' && c?.pid) out[c.pid] = d;
  else if (k === 'rid' && c?.rid) out[c.rid] = d;
  else if (k === 'supporters') (g.gov.supporters || []).forEach(p => (out[p] = d));
  else if (k === 'regional') Object.keys(g.parties).filter(p => g.defs[p].scope === 'regional').forEach(p => (out[p] = d));
  return out;
}

function resolveFx(g, fx, c, r) {
  const out = { ...fx };
  if (typeof out.rel === 'string') out.rel = expandRel(g, out.rel, c, r);
  if (typeof out.heat === 'string') { const [k, n] = out.heat.split(':'); out.heat = { [c[k]]: +n }; }
  return out;
}

/** Elige y encola un evento aleatorio. */
export function rollEvent(g, r, force = null) {
  const cands = EVENTS.filter(e => !e.hidden && (g.flags['ev_' + e.id] || 0) < g.t - 35);
  const pool = force ? [EVENT[force]] : cands;
  const ev = r.weighted(pool, e => (typeof e.w === 'function' ? e.w(g) : e.w) || 0.0001);
  if (!force && (typeof ev.w === 'function' ? ev.w(g) : ev.w) <= 0) return null;
  g.flags['ev_' + ev.id] = g.t;
  return queueEvent(g, r, ev.id);
}
export function queueEvent(g, r, id, data = {}) {
  const ev = EVENT[id];
  if (id === 'crisis_escala' && !g.crises.some(c => c.id === data.cid && c.sev > 8)) return null; // la crisis ya remitió
  const ctx = ev.ctx ? ev.ctx(g, r, data) : { ...data };
  if (ev.kind === 'news') {
    const n = ev.news(g);
    if (n.fx) applyFx(g, n.fx);
    if (n.newParty) createNewParty(g, r);
    story(g, ev.title(g, ctx), { type: 'event', topic: ev.topic, w: 0.9 });
    notify(g, ev.title(g, ctx), 'info');
    return null;
  }
  const p = { id: uid(), kind: 'evento', ev: id, ctx, t: g.t };
  g.pending.push(p);
  notify(g, ev.title(g, ctx), 'urgent');
  story(g, ev.title(g, ctx), { type: 'event', topic: ev.topic, w: 1.1 });
  return p;
}

/** Resuelve la decisión: aplica efectos con incertidumbre, abre crisis y programa consecuencias. */
export function resolveEvent(g, r, pending, idx) {
  const ev = EVENT[pending.ev], op = ev.opts[idx], c = pending.ctx || {};
  const bad = op.risk && r.chance(op.risk) && op.bad;
  const fx = resolveFx(g, bad ? { ...op.fx, ...op.bad } : op.fx, c, r);
  const jitter = 1 + r.norm() * 0.15;
  applyFx(g, fx, bad ? 1 : clamp(jitter, 0.6, 1.4));
  if (op.prom) {
    g.promises.push({ id: uid(), text: `${op.t} (${ev.title(g, c)})`, topic: op.prom, t: g.t, due: g.t + 180, status: 'pendiente', source: 'evento' });
  }
  if (op.set) Object.assign(g.flags, op.set(c));
  if (op.dismiss) g.gov.ministers[c.area] = { ...g.gov.ministers[c.area], scandal: false, name: g.gov.ministers[c.area].name + ' (cesado)' };
  let extra = '';
  if (op.relief !== undefined && c.cid) { const cr = g.crises.find(x => x.id === c.cid); if (cr) cr.sev = Math.max(0, cr.sev - op.relief); }
  if (ev.crisis && !c.cid) {
    const mitig = (fx.cred || 0) + (fx.trust || 0) + (fx.rep || 0);
    const cr = { id: uid(), key: ev.id, title: ev.crisis.title, topic: ev.topic || 'economia', sev: clamp(ev.crisis.sev - mitig * 4 + (bad ? 12 : 0), 15, 100), since: g.t, stage: 1 };
    g.crises.push(cr);
    if (ev.follow) (g.sched ||= []).push({ t: g.t + ev.follow.d, ev: ev.follow.id, data: ev.follow.id === 'crisis_escala' ? { cid: cr.id, title: cr.title, since: cr.since, topic: cr.topic } : {}, from: ev.id });
  } else if (ev.follow && !ev.crisis) (g.sched ||= []).push({ t: g.t + ev.follow.d, ev: ev.follow.id, data: {} });
  if (ev.topic && g.issues[ev.topic]) g.issues[ev.topic].sal = clamp(g.issues[ev.topic].sal + 0.2, 0.05, 1);
  if (op.elect) { const t = g.t + 54; g.elections.next = g.elections.next.filter(e => e.type !== 'generales'); g.elections.next.push({ type: 'generales', t }); g.elections.next.sort((a, b) => a.t - b.t); extra = `Elecciones convocadas para el ${fmtDate(t)}.`; career(g, 'Disuelves las Cortes y convocas elecciones.', 'elecciones'); story(g, 'Convocadas elecciones generales', { type: 'gov', w: 2.2 }); }
  if (op.mocion) {
    const cand = rivalsOf(g)[0];
    const res = motionOfCensure(g, r, cand);
    extra = res.ok ? `La moción prospera (${res.yes} votos): pierdes el Gobierno.` : `La moción fracasa (${res.yes} votos a favor).`;
    if (res.ok) { g.player.role = 'oposicion'; story(g, 'Triunfa la moción de censura', { type: 'gov', w: 2.5 }); }
    else story(g, 'El Gobierno supera la moción de censura', { type: 'gov', w: 1.6 });
  }
  if (op.leadership) extra = resolveLeadership(g, r, op.leadership);
  career(g, `${ev.title(g, c)}: ${op.t}.`, 'evento');
  return { text: bad ? op.ko || 'Sale peor de lo esperado.' : op.ok, bad: !!bad, extra, fx };
}

export function resolveLeadership(g, r, how) {
  const P = g.player, par = g.party;
  const base = 0.35 * par.coh + 0.2 * P.pop + 0.15 * P.cred + 0.1 * P.attrs.disciplina + 0.2 * (50 + (g.parties[g.pid].poll - g.parties[g.pid].fund) * 6);
  let sup = clamp(base + (how === 'negotiate' ? 6 : how === 'purge' ? -4 : how === 'ignore' ? -10 : 0) + r.norm() * 5);
  par.leaderSup = sup;
  if (how === 'ignore' || how === 'negotiate') { par.rival.sup = clamp(par.rival.sup + (how === 'ignore' ? 8 : -12)); return how === 'negotiate' ? 'Integras al sector crítico: el desafío se enfría.' : 'El desafío sigue vivo.'; }
  const win = sup > 48 + par.rival.sup * 0.25;
  if (win) { par.rival.sup = clamp(par.rival.sup - 25); applyFx(g, { coh: 4, rep: 2 }); career(g, 'Superas un desafío a tu liderazgo.', 'partido'); return `Ganas la votación interna con el ${Math.round(sup)}% de apoyo.`; }
  loseLeadership(g, r);
  return `Pierdes el liderazgo (${Math.round(sup)}% de apoyo).`;
}

export function loseLeadership(g, r) {
  const P = g.player, def = g.defs[g.pid];
  P.leaderOf = false; P.role = 'diputado';
  if (g.gov.party === g.pid) g.gov.pm = g.party.rival.name;
  def.leader = g.party.rival.name;
  g.party.rival = { name: r.pick(ENEMY_NAMES), sup: 15, since: g.t };
  g.party.coh = 55; g.party.leaderSup = 80;
  g.flags.exLeader = g.t;
  career(g, 'Pierdes el liderazgo del partido y pasas a ser diputado de a pie.', 'partido');
  story(g, `${P.name} pierde el control del partido`, { type: 'event', w: 2.4, party: g.pid });
  notify(g, 'Has perdido el liderazgo. Puedes intentar volver en unas primarias o retirarte.', 'urgent');
}

export function createNewParty(g, r) {
  const base = r.pick(Object.keys(g.parties).filter(k => g.defs[k].scope === 'nacional' && k !== g.pid));
  const id = 'NUEVO' + Object.keys(g.defs).length;
  const names = ['Alternativa Cívica', 'Movimiento Ciudadano 2.0', 'Frente Regeneración', 'Unidos Podemos Cambiar (ficticio)', 'Foro Futuro', 'Plataforma Horizonte'];
  const nm = r.pick(names);
  g.defs[id] = { id, name: nm, short: nm.split(' ')[0].slice(0, 7).toUpperCase(), color: '#' + Math.floor(r.range(0x555555, 0xdddddd)).toString(16), ideo: g.defs[base].ideo.map(v => clamp(v + r.norm() * 0.2, -1, 1)), scope: 'nacional', regions: null, tx: 0, style: 'conciliador', leader: 'Líder fundador (ficticio)', attrs: { carisma: 55, popularidad: 25, negociacion: 50, oratoria: 60, experiencia: 35, reputacion: 50, disciplina: 60, movilizacion: 55 }, alt: [], nuevo: true };
  g.parties[id] = { poll: 0.1, seats: 0, rel: 0, disc: 60, fund: 3, bonus: 0, heat: 0 };
  shiftPoll(g, id, 3);
  g.parties[id].fund = 3;
  g.flags.newParty = id;
  career(g, `Nace ${nm} y le quita votos a ${g.defs[base].short}.`, 'sistema');
}

/** Crisis abiertas: no desaparecen al responder; erosionan mientras sigan vivas y pueden escalar. */
export function tickCrises(g, r) {
  for (const c of g.crises) {
    c.sev = Math.max(0, c.sev - 1.1 + r.norm() * 0.6);
    const drag = c.sev / 900;
    if (c.sev > 20) {
      applyFx(g, { pop: playerInGov(g) ? -drag * 2 : 0, wear: playerInGov(g) ? c.sev / 600 : 0, sal: { [c.topic]: 0.01 } });
      if (g.issues[c.topic]) g.issues[c.topic].sal = clamp(g.issues[c.topic].sal + 0.006, 0.05, 1);
    }
    if (c.sev > 45 && g.t - c.since >= 14 * c.stage && c.stage < 3) {
      c.stage++;
      queueEvent(g, r, 'crisis_escala', { cid: c.id, title: c.title, since: c.since, topic: c.topic });
    }
  }
  const done = g.crises.filter(c => c.sev <= 8);
  for (const c of done) { notify(g, `La crisis de ${c.title} remite.`, 'info'); story(g, `Remite ${c.title}`, { type: 'event', tone: 0.3, w: 0.6 }); }
  g.crises = g.crises.filter(c => c.sev > 8);
  // eventos programados
  const due = (g.sched || []).filter(s => s.t <= g.t);
  g.sched = (g.sched || []).filter(s => s.t > g.t);
  for (const s of due) queueEvent(g, r, s.ev, s.data || {});
}
