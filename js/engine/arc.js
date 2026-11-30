// MODO HISTORIA «Camino a la Moncloa»: capítulos derivados del estado real de la partida, objetivos con progreso, acontecimientos guiados
// (asesor, llamada, entrevista, reuniones, mitin, Consejo…) y finales con evaluación de la trayectoria. Todo efecto pasa por applyFx y el resto del motor.
import { personaOf } from './profile.js';
import { uid, clamp, fmtDate, f1, fmtN } from '../util.js';
import { story, notify, applyFx, playerIsPM, rivalsOf, leaderName, career } from './model.js';
import { rollEvent } from './events.js';
import { TOPIC } from '../data/topics.js';

const snap = g => ({ rallies: g.stats.rallies, debates: g.stats.debates, votes: g.stats.votes, press: g.stats.press, posts: g.stats.posts, laws: g.laws.length, t: g.t, poll: g.parties[g.pid].poll, pop: g.player.pop });
export const arcOf = g => (g.arc ||= {
  ch: 0, chT: g.t, snap: snap(g), start: snap(g), script: g.t - g.player.startT > 20 ? [] : ['asesor', 'llamada', 'entrevista', 'imprevisto', 'resumen'],
  due: [], flags: {}, quiet: 0, free: false, end: null, wasLeader: !!g.player.leaderOf, pmNow: playerIsPM(g), pmTerms: playerIsPM(g) ? 1 : 0, gens: g.elections.history.filter(h => h.type === 'generales').length, aspired: false, wasInv: false,
});

// ---------- capítulos ----------
const P_ = g => g.parties[g.pid];
const gapTxt = g => { const first = Object.keys(g.parties).sort((a, b) => g.parties[b].poll - g.parties[a].poll)[0]; return first === g.pid ? 'lideras las encuestas' : `vas ${f1(g.parties[first].poll - P_(g).poll).replace('.', ',')} puntos por detrás de ${g.defs[first].short}`; };
const since = (g, k) => g.stats[k] - arcOf(g).snap[k];
export const CHAPTERS = [
  null,
  { n: 1, title: 'El comienzo', img: 'despacho_fp', tag: 'Tu primera semana', intro: g => `Despacho de ${g.defs[g.pid].short}. Tu equipo te espera, el teléfono no deja de sonar y todo el mundo quiere saber qué harás. Vas a vivir tus primeros acontecimientos como ${g.player.leaderOf ? 'líder' : 'dirigente'}.`, goals: g => [{ t: 'Atender a tu asesora, la primera llamada y la primera entrevista', ok: arcOf(g).script.length === 0 }] },
  { n: 2, title: 'El ascenso político', img: 'sede_interior', tag: 'Ganarte el liderazgo', intro: g => (g.player.leaderOf ? 'Eres el rostro del partido, pero el liderazgo hay que consolidarlo: sin cohesión interna y sin apoyo popular, cualquier tropiezo te costará el cargo.' : 'Aún no diriges el partido. Gana popularidad, apoyos internos y demuestra que puedes ser el candidato.'), goals: g => [{ t: 'Popularidad personal del 50 %', ok: g.player.pop >= 50, prog: clamp(g.player.pop / 50, 0, 1) }, { t: 'Cohesión del partido del 60 %', ok: g.party.coh >= 60, prog: clamp(g.party.coh / 60, 0, 1) }] },
  { n: 3, title: 'La oposición', img: 'hemiciclo_congreso', tag: 'Hacerte oír', intro: g => `Estás en la oposición: ${gapTxt(g)}. Tu trabajo es marcar la agenda, ganarte a los medios y llegar a las elecciones como alternativa creíble.`, goals: g => [{ t: 'Ser la primera fuerza en las encuestas', ok: Object.keys(g.parties).every(k => k === g.pid || P_(g).poll >= g.parties[k].poll), prog: clamp(P_(g).poll / (Math.max(...Object.keys(g.parties).filter(k => k !== g.pid).map(k => g.parties[k].poll)) || 1), 0, 1) }, { t: 'Presentar tu discurso en un mitin', ok: since(g, 'rallies') >= 1, prog: clamp(since(g, 'rallies'), 0, 1) }, { t: 'Participar en una votación o debate', ok: since(g, 'votes') + since(g, 'debates') >= 1, prog: clamp(since(g, 'votes') + since(g, 'debates'), 0, 1) }] },
  { n: 4, title: 'La campaña electoral', img: 'mitin_banderas_dia', tag: 'Quince días para convencer', intro: g => 'Arranca la campaña. Mítines, debates y entrevistas decidirán cuántos escaños consigues. Cada frase queda en la hemeroteca.', goals: g => [{ t: 'Celebrar dos mítines', ok: since(g, 'rallies') >= 2, prog: clamp(since(g, 'rallies') / 2, 0, 1) }, { t: 'Participar en un debate', ok: since(g, 'debates') >= 1, prog: clamp(since(g, 'debates'), 0, 1) }, { t: 'Subir al menos un punto en las encuestas', ok: P_(g).poll - arcOf(g).snap.poll >= 1, prog: clamp((P_(g).poll - arcOf(g).snap.poll) / 1, 0, 1) }] },
  { n: 5, title: 'La batalla electoral', img: 'estudio_noche_electoral', tag: 'La noche decisiva', intro: g => 'Cierran los colegios. Todo lo que has hecho —y dicho— se juega esta noche. Vive el escrutinio y reacciona a lo que pase.', goals: g => [{ t: 'Superar la noche electoral', ok: false }] },
  { n: 6, title: 'La investidura', img: 'congreso_exterior', tag: 'Sumar mayorías', intro: g => `Las urnas han hablado y tu partido tiene ${P_(g).seats} escaños. Ahora hay que sumar apoyos en el Congreso: cada pacto tendrá condiciones y consecuencias.`, goals: g => [{ t: 'Ser investido presidente del Gobierno', ok: playerIsPM(g) }] },
  { n: 7, title: 'La Moncloa', img: 'moncloa_exterior', tag: 'Los primeros cien días', intro: g => 'Entras en la Moncloa. El despacho es nuevo, los ministros esperan instrucciones y la oposición no te dará tregua.', goals: g => [{ t: 'Nombrar a tu equipo de ministros', ok: Object.keys(g.gov.ministers || {}).length >= 3 }, { t: 'Presidir tu primer Consejo de Ministros', ok: !!g.flags.firstConsejo }, { t: 'Mantener una aprobación del 40 %', ok: g.player.pop >= 40, prog: clamp(g.player.pop / 40, 0, 1) }] },
  { n: 8, title: 'Gobernar España', img: 'despacho_presidencial', tag: 'Cumplir lo prometido', intro: g => 'Gobernar es decidir bajo presión: presupuestos, reformas, crisis y un Congreso que puede dejarte sin mayoría. Los ministros llevan la gestión; tú decides lo importante.', goals: g => [{ t: 'Aprobar al menos dos reformas', ok: g.laws.length - arcOf(g).snap.laws >= 2, prog: clamp((g.laws.length - arcOf(g).snap.laws) / 2, 0, 1) }, { t: 'Mantener la aprobación por encima del 40 %', ok: g.player.pop >= 40, prog: clamp(g.player.pop / 40, 0, 1) }, { t: 'Llegar a las próximas elecciones gobernando', ok: false }] },
  { n: 9, title: 'La reelección', img: 'mitin_multitud', tag: 'Defender tu legislatura', intro: g => 'Se acaba la legislatura. Los españoles juzgarán lo que has hecho: promesas cumplidas, economía y estilo de gobierno.', goals: g => [{ t: 'Ganar las elecciones y ser investido de nuevo', ok: false }] },
  { n: 10, title: 'El legado', img: 'hemiciclo_clasico', tag: 'La historia te juzgará', intro: g => 'Tu trayectoria política llega a su balance final.', goals: g => [] },
];
const nxGen = g => g.elections.next.find(e => e.type === 'generales');
function derive(g) {
  const A = arcOf(g), P = g.player, nx = nxGen(g), days = nx ? nx.t - g.t : 999, pm = playerIsPM(g);
  if (A.end && !A.free) return 10;
  if (A.script.length) return 1;
  if (g.congress.phase === 'investidura') return 6;
  if (pm) { if (g.campaign.active && days <= 30) return 9; return g.t - (g.gov.since ?? g.t) < 75 ? 7 : 8; }
  if (g.pending.some(p => p.kind === 'eleccion' && p.etype === 'generales') || (nx && days <= 0)) return 5;
  if (g.campaign.active && nx) return 4;
  if (!P.leaderOf) return 2;
  return A.flags.ch2done || A.ch >= 3 ? 3 : 2;
}
export const goalsOf = g => { const c = CHAPTERS[arcOf(g).ch]; return c ? c.goals(g) : []; };
export const chapterInfo = g => CHAPTERS[arcOf(g).ch] || null;

// ---------- legado y finales ----------
export function legacy(g) {
  const A = arcOf(g), P = g.player, years = Math.max(0, (g.t - (g.gov.since ?? g.t)) / 365), pr = g.promises, kept = pr.filter(p => p.status === 'cumplida').length, tot = pr.filter(p => p.status !== 'pendiente').length || 1;
  const parts = { 'Mandatos de gobierno': A.pmTerms * 20, 'Años en la Moncloa': playerIsPM(g) || A.pmTerms ? Math.min(25, years * 6) : 0, 'Aprobación ciudadana': P.pop / 100 * 15, 'Reformas aprobadas': Math.min(15, g.laws.length * 3), 'Promesas cumplidas': kept / tot * 15, 'Credibilidad': (P.cred ?? 50) / 100 * 10, 'Escándalos': -(P.scandal ?? 8) / 10 };
  const score = clamp(Math.round(Object.values(parts).reduce((a, b) => a + b, 0)), 0, 100);
  return { score, parts, rank: score >= 85 ? 'Carrera excepcional' : score >= 65 ? 'Trayectoria sólida' : score >= 40 ? 'Paso discreto por la política' : 'Legado frágil' };
}
export const ENDINGS = {
  reelegido: { title: 'Presidente reelegido', text: g => 'Los españoles te renuevan la confianza. Has gobernado una legislatura completa y has ganado las siguientes elecciones.' },
  excepcional: { title: 'Carrera política excepcional', text: g => 'Fundaste un proyecto, llegaste a la Moncloa y revalidaste la presidencia con un balance que se estudiará durante años.' },
  derrota: { title: 'Derrota electoral', text: g => 'Las urnas no te han dado la mayoría necesaria. Sigue habiendo política después de una derrota, pero esta etapa termina aquí.' },
  liderazgo: { title: 'Pérdida del liderazgo', text: g => 'Tu partido te retira la confianza. Alguien más dirigirá el proyecto desde mañana.' },
  ruptura: { title: 'Ruptura del Gobierno', text: g => 'Tu mayoría se desmorona y una moción de censura te saca de la Moncloa antes de tiempo.' },
  retirada: { title: 'Retirada política', text: g => 'Decides apartarte. Tu legado queda escrito.' },
};
function conclude(g, id) {
  const A = arcOf(g), L = legacy(g); A.end = { id, t: g.t, score: L.score }; career(g, `Final: ${ENDINGS[id].title} (${L.score}/100).`, 'final');
  g.pending.push({ id: uid(), kind: 'final', end: id });
}
function endingCheck(g) {
  const A = arcOf(g); if (A.end) return;
  const P = g.player, pm = playerIsPM(g), inv = g.congress.phase === 'investidura', nGen = g.elections.history.filter(h => h.type === 'generales').length;
  if (inv) A.wasInv = true;
  if (pm && !A.pmNow) A.pmTerms++;
  if (g.over && g.over.kind === 'retirada') return conclude(g, 'retirada');
  if (A.wasLeader && !P.leaderOf && !g.over) return conclude(g, 'liderazgo');
  if (A.pmNow && !pm && g.gov.party !== g.pid && nGen === A.gens && !inv) return conclude(g, 'ruptura');
  if (A.wasInv && !inv) {
    A.wasInv = false;
    if (pm && A.pmTerms >= 2) return conclude(g, legacy(g).score >= 85 ? 'excepcional' : 'reelegido');
    if (!pm && A.aspired) return conclude(g, 'derrota');
  }
  A.pmNow = pm; A.gens = nGen;
}

// ---------- acontecimientos guiados ----------
const adv = g => g.team.find(t => t.hired) || { name: 'Tu asesora', role: 'Asesora', color: '#2980b9' };
const sec = g => ({ name: g.party.exec[0].who, role: 'Secretaría de Organización', color: '#c9a24b' });
const journo = g => ({ name: ['Lidia Cordero', 'Elena Soriano', 'Bea Quintana', 'Íñigo Larrea'][g.t % 4], role: 'Periodista · Nacional TV', color: '#4a6a8a' });
const topTopic = g => TOPIC[Object.entries(g.issues).sort((a, b) => b[1].sal - a[1].sal)[0][0]].label;
const rivalOf = g => rivalsOf(g)[g.t % Math.max(1, Math.min(4, rivalsOf(g).length))] || rivalsOf(g)[0];
export const GUIDED = {
  asesor: { label: 'Recibir al asesor', ic: 'users', who: adv, title: g => `${adv(g).name} entra en el despacho`, text: g => `«Estamos al ${f1(P_(g).poll).replace('.', ',')}% y ${gapTxt(g)}. Antes de nada: ¿qué quieres que sea la prioridad de esta semana?»`, opts: [
    { t: 'Subir en las encuestas', fx: { mob: 1.5, fat: 0.4 }, flag: { focus: 'encuestas' }, res: 'Se pondrán a trabajar en el mensaje y en la calle: «Los números hablan».' },
    { t: 'Cuidar la imagen en los medios', fx: { press: -1.2, rep: 0.8 }, flag: { focus: 'prensa' }, res: '«Menos titulares negativos y más presencia en televisión», anota.' },
    { t: 'Cerrar filas en el partido', fx: { coh: 2.5 }, flag: { focus: 'partido' }, res: '«Un partido unido es la mejor campaña. Hablaré con la ejecutiva hoy mismo.»' }] },
  llamada: { label: 'Atender llamada', ic: 'phone', who: sec, title: () => 'Suena el teléfono: Organización', text: g => `${sec(g).name}: «Un diario publicará mañana una filtración sobre un debate interno del partido. Piden tu reacción antes de las ocho.»`, opts: [
    { t: 'Desmentirlo con firmeza', fx: { press: -0.5, cred: 0.3 }, risk: 0.35, bad: { cred: -2.5, press: 2 }, flag: { filt: 'firme' }, late: { d: 2, id: 'filt' }, res: 'Tu desmentido sale en portada junto a la filtración.', ko: 'El diario publica documentos que contradicen tu desmentido.' },
    { t: 'Reconocer el debate y restarle importancia', fx: { cred: 1, press: 0.4 }, flag: { filt: 'matiz' }, late: { d: 2, id: 'filt' }, res: 'Controlas el relato: «debatir no es dividir».' },
    { t: 'No comentar', fx: { press: 1.2, cred: -0.4 }, flag: { filt: 'nada' }, late: { d: 2, id: 'filt' }, res: 'El silencio se interpreta como una confirmación.' }] },
  entrevista: { label: 'Aceptar entrevista', ic: 'mic', who: journo, title: g => `${journo(g).name} pide una entrevista`, text: g => `La periodista de Nacional TV quiere entrevistarte esta noche en el informativo: «Hablaremos de ${topTopic(g)} y de lo último que ha pasado».`, opts: [
    { t: 'Aceptar: voy al plató', fx: { fat: 0.8 }, scene: 'press:tv', trans: ['Nacional TV', 'De camino al plató'], res: 'Te llevan al plató: luces, maquillaje y tres minutos para pensar.' },
    { t: 'Aplazarla unos días', fx: { press: 0.5 }, late: { d: 3, id: 'entrevista2' }, res: '«Entendido, insistiremos el jueves.»' },
    { t: 'Rechazar', fx: { press: 1.4, rep: -0.5 }, res: 'El programa dejará una silla vacía con tu nombre.' }] },
  reunion: { label: 'Recibir al líder rival', ic: 'users', who: g => { const p = rivalOf(g); return { name: leaderName(g, p), role: 'Líder de ' + g.defs[p].short, color: g.defs[p].color, pid: p }; }, title: g => `${g.defs[rivalOf(g)].short} pide reunirse contigo`, text: g => { const p = rivalOf(g), rel = g.parties[p].rel; return `${leaderName(g, p)} quiere hablar ${rel > 15 ? 'de un posible acuerdo' : rel > -15 ? 'de la situación política' : 'y dejar clara su posición'}. Su equipo propone verse hoy.`; }, opts: [
    { t: 'Recibirle ahora', scene: 'talk', trans: ['Sala de reuniones', 'Una conversación a puerta cerrada'], fx: { fat: 0.5 }, res: 'Os sentáis uno frente al otro.' },
    { t: 'Aplazar la reunión', fx: { rel: 'rid:-1' }, res: 'Aceptan esperar, aunque lo anotan.' },
    { t: 'Rechazarla', fx: { rel: 'rid:-4', press: 0.4 }, res: 'La negativa se filtra a la prensa.' }] },
  sondeo: { label: 'Ver la encuesta', ic: 'bars', who: adv, title: g => 'Nueva encuesta sobre la mesa', text: g => { const d = P_(g).poll - arcOf(g).flags.lastPoll; return `${adv(g).name}: «${d >= 0 ? 'Subimos' : 'Bajamos'} ${f1(Math.abs(d)).replace('.', ',')} puntos y estamos en el ${f1(P_(g).poll).replace('.', ',')}%. ¿Cómo lo gestionamos?»`; }, opts: [
    { t: 'Reaccionar hoy en redes', fx: { press: -0.4, mob: 0.8, fat: 0.3 }, res: 'El mensaje corre rápido y marca la conversación del día.' },
    { t: 'Convocar una reunión de campaña', fx: { coh: 1, fat: 0.8 }, res: 'El equipo sale con una hoja de ruta para la semana.' },
    { t: 'Restarle importancia', fx: { cred: 0.4 }, res: 'Ni euforia ni drama: «lo que importa son las urnas».' }] },
  mitin: { label: 'Celebrar mitin', ic: 'mega', who: g => ({ name: g.party.exec[2].who, role: 'Jefa de campaña', color: '#7a4fb5' }), title: () => 'La campaña pide un mitin', text: g => `${g.party.exec[2].who}: «Tenemos un hueco en el pabellón de Madrid. Un buen acto movilizaría a los nuestros y saldría en todos los informativos.»`, opts: [
    { t: 'Celebrar el mitin', scene: 'rally', trans: ['Camino al recinto', 'Se oye al público desde fuera'], res: 'Salís hacia el recinto.' },
    { t: 'Mejor mañana', fx: { fat: -0.3 }, res: 'Se reprograma, aunque el hueco es menor.' },
    { t: 'Prefiero una entrevista', fx: { press: -0.3 }, res: 'Cambia el formato por una aparición en televisión.' }] },
  consejo: { label: 'Presidir el Consejo de Ministros', ic: 'users', who: g => ({ name: 'Secretaría del Gobierno', role: 'Moncloa', color: '#4a6a8a' }), title: () => 'Consejo de Ministros', text: g => 'Los ministros esperan en la sala. Hay informes sobre economía, política exterior y una crisis abierta que requiere tu decisión.', opts: [
    { t: 'Presidir el Consejo', scene: 'consejo', trans: ['Palacio de la Moncloa', 'Sala del Consejo de Ministros'], flag: { firstConsejo: true }, res: 'Entras en la sala; todos se ponen en pie.' },
    { t: 'Delegar en la vicepresidencia', fx: { cred: -0.6, fat: -1 }, res: 'El Consejo se celebra sin ti: se nota en las portadas.' }] },
  economia: { label: 'Recibir al asesor económico', ic: 'chart', who: g => ({ name: 'Julián Arce', role: 'Asesor económico', color: '#2980b9' }), title: () => 'El asesor económico pide verte', text: g => `Paro ${f1(g.econ.unemp).replace('.', ',')}% · inflación ${f1(g.econ.infl).replace('.', ',')}% · déficit ${f1(g.econ.def).replace('.', ',')}%. «Presidente, hay que decidir qué prioridad damos esta semana.»`, opts: [
    { t: 'Plan contra la inflación', fx: { econ: { infl: -0.25, def: 0.1 }, pop: 0.3 }, res: 'Se aprueban medidas de contención de precios; costarán dinero público.' },
    { t: 'Plan de empleo', fx: { econ: { unemp: -0.3, def: 0.25 }, pop: 0.5 }, res: 'Se lanzan ayudas a la contratación; el déficit sube algo.' },
    { t: 'Esperar y no tocar nada', fx: { cred: -0.3 }, res: 'El asesor lo anota con cara de preocupación.' }] },
  resumen: { label: 'Ver el balance', ic: 'bars', who: adv, title: () => 'Una semana después', text: g => { const A = arcOf(g), d = P_(g).poll - A.start.poll, dp = g.player.pop - A.start.pop; return `${adv(g).name}: «La encuesta pasa del ${f1(A.start.poll).replace('.', ',')}% al ${f1(P_(g).poll).replace('.', ',')}% (${d >= 0 ? '+' : ''}${f1(d).replace('.', ',')}). Tu popularidad, del ${Math.round(A.start.pop)} al ${Math.round(g.player.pop)} (${dp >= 0 ? '+' : ''}${Math.round(dp)}). Ahora empieza lo importante: ${g.player.leaderOf ? 'convertir esto en una alternativa de Gobierno' : 'ganarte el liderazgo'}.»`; }, opts: [{ t: 'Entendido: ¿y ahora?', res: 'Se abre el siguiente capítulo de tu carrera.' }] },
  protesta: { label: 'Atender urgencia', ic: 'alert', who: sec, title: () => 'Protesta frente a la sede', text: g => `${sec(g).name}: «Un centenar de personas protesta ante la sede por ${topTopic(g)}. Hay cámaras y quieren saber si vas a salir.»`, opts: [
    { t: 'Salir y hablar con ellos', fx: { pop: 0.6, fat: 0.8 }, risk: 0.3, bad: { press: 1.5, rep: -1 }, res: 'Escuchas, tomas notas y las cámaras lo recogen.', ko: 'Te increpan y la imagen vuelve a todos los informativos.' },
    { t: 'Enviar a un portavoz', fx: { press: 0.3 }, res: 'El portavoz cumple, pero se nota tu ausencia.' },
    { t: 'No salir', fx: { press: 1, rep: -0.5 }, res: 'La puerta cerrada es la imagen del día.' }] },
};
const LATE = {
  filt: g => { const f = arcOf(g).flags.filt; const m = { firme: ['La filtración se desinfla', 'Dos días después, nadie habla ya del asunto. Tu firmeza ha dejado el debate cerrado.', { cred: 0.6 }], matiz: ['El debate interno se normaliza', 'El partido sale reforzado: «hablar claro no es romperse».', { coh: 1, press: -0.5 }], nada: ['El silencio pasa factura', 'Los medios siguen preguntando y el partido nota que nadie da la cara.', { press: 1, coh: -0.8 }] }[f]; return m && { title: m[0], text: m[1], fx: m[2] }; },
  entrevista2: g => { queue(g, 'entrevista'); return null; },
};
export function queue(g, id, auto = false) {
  if (g.pending.some(p => p.kind === 'guided' && p.gid === id)) return null;
  arcOf(g).flags['t_' + id] = g.t; const p = { id: uid(), kind: 'guided', gid: id, t: g.t, auto }; g.pending.push(p); notify(g, GUIDED[id].title(g), 'urgent'); return p;
}
/** Resuelve una opción de un acontecimiento guiado. Devuelve texto, escena a lanzar y si salió mal. */
export function resolveGuided(g, r, pend, idx) {
  const A = arcOf(g), d = GUIDED[pend.gid], op = d.opts[idx], who = d.who(g);
  const PE = personaOf(g), bad = op.risk && r.chance(Math.min(0.9, op.risk * PE.risk)); const fx = { ...(bad ? { ...op.fx, ...op.bad } : op.fx || {}) };
  if (!bad && PE.gain !== 1) for (const k of Object.keys(fx)) if (typeof fx[k] === 'number' && fx[k] > 0 && k !== 'fat') fx[k] *= PE.gain;
  if (typeof fx.rel === 'string') { const [, n] = fx.rel.split(':'); fx.rel = who.pid ? { [who.pid]: +n } : {}; }
  if (Object.keys(fx).length) applyFx(g, fx);
  if (op.flag) Object.assign(A.flags, op.flag);
  if (op.late) A.due.push({ t: g.t + op.late.d, id: op.late.id });
  g.pending = g.pending.filter(p => p.id !== pend.id);
  const text = bad && op.ko ? op.ko : op.res;
  career(g, `${d.title(g)} — ${op.t}`, 'historia'); story(g, `${d.title(g)}: ${op.t}`, { type: 'player', tone: bad ? -0.4 : 0.2, w: 1.3, party: g.pid });
  if (pend.gid === 'sondeo') A.flags.lastPoll = P_(g).poll;
  A.last = { gid: pend.gid, t: g.t }; A.quiet = 0;
  return { text, scene: op.scene || null, trans: op.trans || null, bad: !!bad, who, title: d.title(g), fx };
}
/** Avanza el guion de los primeros minutos. */
export function scriptBeat(g, r) {
  const A = arcOf(g); const id = A.script[0]; if (!id) return null;
  if (g.pending.length) return null;
  A.script.shift();
  if (id === 'imprevisto') { const p = rollEvent(g, r); if (!p) return queue(g, 'protesta', true); return p; }
  if (id === 'resumen') A.flags.lastPoll = P_(g).poll;
  return queue(g, id, true);
}

// ---------- tick diario ----------
export function arcTick(g, r) {
  const A = arcOf(g);
  if (A.flags.lastPoll === undefined) A.flags.lastPoll = P_(g).poll;
  // consecuencias diferidas
  for (const d of A.due.filter(x => x.t <= g.t)) { const L = LATE[d.id] && LATE[d.id](g); if (L) { applyFx(g, L.fx || {}); g.pending.push({ id: uid(), kind: 'noticia', title: L.title, text: L.text }); story(g, L.title, { type: 'event', w: 1.2, party: g.pid }); } }
  A.due = A.due.filter(x => x.t > g.t);
  if (!A.free) {
    // capítulo
    if (A.ch === 2 && g.player.leaderOf && ((g.player.pop >= 50 && g.party.coh >= 60) || g.t - A.chT > 28)) A.flags.ch2done = true;
    if (A.ch >= 4) A.aspired = true;
    const c = derive(g);
    if (c !== A.ch && !g.pending.some(p => p.kind === 'capitulo')) { const prev = A.ch, ps = A.snap, sm = prev ? summaryOf(g, prev, ps) : null; if (prev === 8 && c === 9) sm && (sm.legacy = legacy(g)); A.ch = c; A.chT = g.t; A.snap = snap(g); g.pending.push({ id: uid(), kind: 'capitulo', ch: c, prev, sum: sm }); }
    endingCheck(g);
  }
  // ritmo: que siempre ocurra algo
  if (g.pending.length) A.quiet = 0; else A.quiet++;
  if (A.script.length && !g.pending.length && A.quiet >= 1) { scriptBeat(g, r); return; }
  if (!A.script.length && !g.pending.length && A.quiet >= 2 && !g.congress.inv && g.congress.phase !== 'investidura') {
    const pm = playerIsPM(g), pool = [], cd = (id, d) => g.t - (A.flags['t_' + id] ?? -99) > d;
    if (g.campaign.active && nxGen(g) && since(g, 'rallies') < 3 && cd('mitin', 4)) pool.push('mitin', 'mitin');
    if (cd('sondeo', 7) && Math.abs(P_(g).poll - A.flags.lastPoll) >= 1.2) pool.push('sondeo', 'sondeo');
    if (pm && cd('consejo', 14)) pool.push('consejo');
    if (pm && (g.econ.infl > 3.5 || g.econ.unemp > 11) && cd('economia', 25)) pool.push('economia');
    if (rivalsOf(g).length && cd('reunion', 16)) pool.push('reunion');
    if (cd('entrevista', 18) && cd('entrevista2', 0)) pool.push('entrevista');
    if (!pool.length || r.chance(0.35)) { if (!rollEvent(g, r) && pool.length) queue(g, r.pick(pool)); }
    else queue(g, r.pick(pool));
  }
}
function summaryOf(g, prev, s0) {
  const L = [`${g.t - s0.t} días`, `Encuesta: ${f1(s0.poll).replace('.', ',')}% → ${f1(P_(g).poll).replace('.', ',')}%`, `Popularidad: ${Math.round(s0.pop)} → ${Math.round(g.player.pop)}`];
  const rl = g.stats.rallies - s0.rallies, db = g.stats.debates - s0.debates; if (rl) L.push(`${rl} mitin${rl > 1 ? 'es' : ''}`); if (db) L.push(`${db} debate${db > 1 ? 's' : ''}`);
  return { lines: L };
}
