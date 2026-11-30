// REPARTO: capa de personajes sobre el estado de la partida. Cada personaje tiene ficha (edad, cargo, partido), rasgos
// (ambición, lealtad, ideología, comunicación, negociación), ánimo, opinión sobre el jugador, un objetivo propio y MEMORIA
// de hechos concretos de la partida (decisiones, promesas incumplidas, pactos, debates). No hay frases al azar sin contexto:
// cada iniciativa nace de una condición del estado y cita el recuerdo que la motiva. Todo efecto pasa por applyFx/notify/story.
import { uid, hash, clamp, trunc } from '../util.js';
import { applyFx, notify, story, leaderName, rivalsOf } from './model.js';
import { TOPIC } from '../data/topics.js';

const H = s => hash(String(s));
const pick = (s, arr) => arr[H(s) % arr.length];
const age = (name, lo = 34, span = 30) => lo + (H(name + 'e') % span);
const GOALS = {
  exec: ['Ganar peso en la próxima ejecutiva', 'Asegurarse un puesto en las listas', 'Que el partido no se rompa', 'Controlar el aparato territorial'],
  adv: ['Que le escuches antes de decidir', 'Ganar unas elecciones contigo', 'Proteger tu imagen a cualquier precio', 'Que la estrategia sea coherente'],
  rival: ['Sustituirte al frente del partido', 'Liderar a los críticos', 'Ser la alternativa si fracasas'],
  leader: ['Ganar las próximas generales', 'Ser decisivo en cualquier mayoría', 'Arrancar compromisos para su territorio', 'Desgastar al Gobierno'],
};

function base(id, name, extra) {
  return { id, name, age: age(name), mood: 0, op: 0, mem: [], status: 'activo', last: {}, ...extra };
}
/** Sincroniza el reparto con el estado (altas, bajas y cambios de cargo) y lo devuelve. */
export function castOf(g) {
  const C = (g.cast ||= { list: {}, t: g.t, seenCareer: g.career.length, seenProm: 0, log: [] });
  const L = C.list, keep = new Set();
  for (const m of g.party.exec || []) {
    const id = 'x:' + m.who; keep.add(id);
    L[id] ||= base(id, m.who, { kind: 'exec', party: g.pid, role: m.n, amb: 30 + (H(m.who) % 50), loy: m.loy, ideo: ((H(m.who + 'i') % 100) - 50) / 100, comm: m.skill, nego: 40 + (H(m.who + 'n') % 50), op: Math.round((m.loy - 50) * 0.8), goal: pick(m.who, GOALS.exec) });
    L[id].role = m.n; L[id].loy = m.loy;
  }
  if (g.party.rival) {
    const r = g.party.rival, id = 'r:' + r.name; keep.add(id);
    L[id] ||= base(id, r.name, { kind: 'rival', party: g.pid, role: 'Líder de los críticos', amb: 82, loy: 22, ideo: ((H(r.name) % 100) - 50) / 100, comm: 68, nego: 55, op: -25, goal: pick(r.name, GOALS.rival) });
    L[id].sup = r.sup;
  }
  for (const t of g.team || []) if (t.hired) {
    const id = 'a:' + t.id; keep.add(id);
    L[id] ||= base(id, t.name, { kind: 'adv', party: g.pid, role: `Asesor${/a$/.test(t.name.split(' ')[0]) ? 'a' : ''} · ${t.role}`, amb: 25 + (H(t.name) % 40), loy: 60 + (H(t.name + 'l') % 30), ideo: 0, comm: t.skill, nego: t.skill - 10, op: 30, mood: 20, goal: pick(t.name, GOALS.adv), style: t.style, tid: t.id });
  }
  for (const pid of rivalsOf(g).slice(0, 6)) {
    const nm = leaderName(g, pid); if (!nm) continue; const id = 'p:' + pid; keep.add(id);
    if (L[id] && L[id].name !== nm) { L[id].status = 'relevado'; delete L[id]; }
    L[id] ||= base(id, nm, { kind: 'leader', party: pid, role: 'Líder de ' + g.defs[pid].short, amb: 60 + (H(nm) % 35), loy: 0, ideo: g.defs[pid].ideo?.[0] ?? 0, comm: g.defs[pid].attrs?.oratoria ?? 60, nego: g.defs[pid].attrs?.negociacion ?? 60, goal: pick(nm, GOALS.leader) });
    L[id].op = clamp(g.parties[pid].rel ?? 0, -100, 100);
  }
  for (const id of Object.keys(L)) if (!keep.has(id) && L[id].status === 'activo') L[id].status = 'fuera';
  return C;
}
export const people = g => Object.values(castOf(g).list).filter(c => c.status === 'activo');

/** Añade un recuerdo a un personaje (y mueve su opinión). */
export function remember(g, c, text, d = 0, w = 1) {
  c.mem.push({ t: g.t, text: trunc(text, 140), d, w }); if (c.mem.length > 14) c.mem.shift();
  c.op = clamp(c.op + d, -100, 100);
  if (c.kind === 'leader' && g.parties[c.party]) g.parties[c.party].rel = clamp((g.parties[c.party].rel ?? 0) + d * 0.6, -100, 100);
}
const closeTo = (c, g) => 1 - Math.min(1, Math.abs((c.ideo ?? 0) - (g.defs[g.pid].ideo?.[0] ?? 0)));

/** Lee lo que ha pasado desde el último día y lo convierte en recuerdos para quien le afecta. */
function absorb(g, C) {
  const P = g.player, L = people(g);
  // decisiones nuevas del jugador (registro de carrera)
  for (const e of g.career.slice(C.seenCareer)) {
    const txt = e.text || '';
    if (/Rechazarla|No salir|Restarle importancia|Delegar/i.test(txt)) for (const c of L.filter(x => x.kind === 'adv' || x.kind === 'exec')) remember(g, c, `Le vio evitar un asunto: «${txt}»`, -2);
    if (/Salir y hablar|Recibirle ahora|Presidir|Aceptar/i.test(txt)) for (const c of L.filter(x => x.kind !== 'leader')) remember(g, c, `Valoró que diera la cara: «${txt}»`, 2);
  }
  C.seenCareer = g.career.length;
  // promesas incumplidas: los rivales y los críticos lo apuntan
  const broken = g.promises.filter(p => p.status === 'incumplida');
  for (const p of broken.slice(C.seenProm)) for (const c of L.filter(x => x.kind === 'leader' || x.kind === 'rival')) remember(g, c, `Incumpliste tu promesa: «${p.text}»`, -6, 2);
  C.seenProm = broken.length;
}

const pending = (g, c, kind, title, text, opts) => {
  g.pending.push({ id: uid(), kind: 'cast', cid: c.id, ck: kind, title, text, opts });
  c.last[kind] = g.t; story(g, title, { type: 'event', tone: -0.2, w: 1.2, party: c.party });
  return true;
};
const cd = (c, k, d, g) => g.t - (c.last[k] ?? -999) > d;
const lastBad = c => c.mem.slice().reverse().find(m => m.d < 0);

/** Iniciativas propias. Una como mucho por día, solo si no hay ya algo pendiente. */
function initiative(g, r, C) {
  if (g.pending.length > 1) return;
  const P = g.player, par = g.party, L = people(g);
  const try_adv = () => {
    // 1. Asesor desmotivado: amenaza con dimitir
    for (const c of L.filter(x => x.kind === 'adv')) {
      c.mood = clamp(c.mood + (P.pop - 50) / 40 - (P.fatigue > 70 ? 1.5 : 0) + c.op / 80 - 0.15, -100, 100);
      if (c.mood < -35 && cd(c, 'dimite', 40, g)) {
        const why = lastBad(c);
        return pending(g, c, 'dimite', `${c.name} pone su cargo a disposición`, `«No me estás escuchando.${why ? ` ${why.text}.` : ''} Si esto sigue así, prefiero irme antes de que me echen.»`, [
          { t: 'Pedirle que se quede y darle más peso', fx: { fat: 0.6 }, op: 18, mood: 40, res: 'Acepta quedarse. Espera que lo cumplas.' },
          { t: 'Aceptar su dimisión', fx: { press: 1.2, rep: -0.6 }, op: -10, quit: true, res: 'Recoge sus cosas. La salida se filtra a la prensa.' },
          { t: 'Recordarle quién decide aquí', fx: { coh: -0.5 }, op: -15, mood: -5, res: 'Se queda, pero algo se ha roto.' }]);
      }
    }
    return null;
  };
  const try_exec = () => {
    for (const c of L.filter(x => x.kind === 'exec')) {
      if (c.loy + c.op / 2 < 40 && P.pop < 50 && cd(c, 'filtra', 45, g) && r.chance(0.35)) {
        return pending(g, c, 'filtra', `Filtración desde tu propia ejecutiva`, `Un diario publica conversaciones internas. Todo apunta a ${c.name} (${c.role}), que lleva semanas molesto${lastBad(c) ? `: ${lastBad(c).text.toLowerCase()}` : ''}.`, [
          { t: `Cesar a ${c.name.split(' ')[0]}`, fx: { coh: -2, cred: 1, press: 0.8 }, op: -40, fire: true, res: 'El cese demuestra autoridad, pero sus apoyos no lo olvidarán.' },
          { t: 'Reunirte en privado y reconducirlo', fx: { coh: 1, fat: 0.8 }, op: 20, loy: 10, res: 'Sales con un compromiso de lealtad… por ahora.' },
          { t: 'Hacer como si nada', fx: { press: 1.2, coh: -1 }, op: -5, res: 'La prensa interpreta tu silencio como debilidad.' }]);
      }
    }
    return null;
  };
  const try_rival = () => {
    const rv = L.find(x => x.kind === 'rival');
    if (rv && P.leaderOf && par.leaderSup < 55 && cd(rv, 'critica', 45, g)) {
      const why = lastBad(rv) || { text: 'Las encuestas no remontan' };
      return pending(g, rv, 'critica', `${rv.name} te critica en público`, `«${why.text}. El partido merece un debate sobre el rumbo.» Sus apoyos internos rondan el ${Math.round(par.rival?.sup ?? 20)}%.`, [
        { t: 'Responderle con dureza', fx: { mob: 1, coh: -1.5 }, op: -12, res: 'Los tuyos se crecen; los críticos se enrocan.' },
        { t: 'Ofrecerle un puesto en la dirección', fx: { coh: 2, cred: -0.5 }, op: 25, sup: -6, res: 'Acepta. Ahora tienes a tu rival dentro… y vigilándote.' },
        { t: 'Ignorarlo y hablar de propuestas', fx: { cred: 0.6 }, op: -3, sup: 2, res: 'La polémica se apaga despacio.' }]);
    }
    return null;
  };
  const try_leader = () => {
    for (const c of L.filter(x => x.kind === 'leader')) {
      const pol = g.parties[c.party];
      const bad = c.mem.slice().reverse().find(m => /promesa/i.test(m.text));
      if (bad && c.op < -10 && cd(c, 'ataque', 25, g)) {
        return pending(g, c, 'ataque', `${c.name} te saca la hemeroteca`, `En una entrevista, ${c.name} (${g.defs[c.party].short}) recuerda: «${bad.text}». El vídeo circula en redes.`, [
          { t: 'Reconocerlo y explicar por qué', fx: { cred: 1, pop: -0.5 }, op: 4, res: 'Te cuesta en el corto plazo, pero apaga la polémica.' },
          { t: 'Contraatacar con sus propias contradicciones', fx: { mob: 1.2, press: 1, trust: -0.6 }, op: -10, res: 'Bronca en los platós. Tus votantes aplauden; los indecisos, no.' },
          { t: 'No entrar al trapo', fx: { press: 0.8 }, op: 0, res: 'El vídeo sigue circulando unos días.' }]);
      }
      if (c.op > 20 && pol.poll < 12 && cd(c, 'oferta', 50, g) && P.leaderOf) {
        return pending(g, c, 'oferta', `${c.name} te propone un acuerdo discreto`, `«Nos necesitamos. Si apoyas una medida para ${pick(c.name, ['nuestro territorio', 'la financiación autonómica', 'las infraestructuras', 'la vivienda'])}, te daré estabilidad cuando haga falta.»`, [
          { t: 'Aceptar el compromiso', fx: { cred: 0.5 }, op: 15, promise: true, res: 'Queda anotado. Lo recordará en cada votación.' },
          { t: 'Pedir algo más a cambio', fx: {}, op: -4, res: 'Lo estudiarán. Aprecian que no regales nada.' },
          { t: 'Rechazarlo', fx: {}, op: -12, res: 'Sonríe con frialdad. No olvidará la negativa.' }]);
      }
    }
    return null;
  };
  // Se prueban en un orden que rota, y el último tipo que actuó va al final: así no acapara nadie la escena.
  const order = ['adv', 'exec', 'rival', 'leader'], tries = { adv: try_adv, exec: try_exec, rival: try_rival, leader: try_leader };
  const rot = order.slice(g.t % 4).concat(order.slice(0, g.t % 4)).sort((x, y) => (x === C.lastKind) - (y === C.lastKind));
  for (const k of rot) { const done = tries[k](); if (done !== null && done !== undefined) { C.lastKind = k; return; } }
}

/** Resolución de una iniciativa de personaje. */
export function resolveCast(g, r, p, i) {
  const C = castOf(g), c = C.list[p.cid], o = p.opts[i];
  g.pending = g.pending.filter(x => x.id !== p.id);
  if (o.fx && Object.keys(o.fx).length) applyFx(g, o.fx);
  if (c) {
    remember(g, c, `Ante «${p.title}», elegiste «${o.t}»`, o.op || 0, 2);
    if (o.mood) c.mood = clamp(c.mood + o.mood, -100, 100);
    if (o.loy) { const m = g.party.exec.find(x => x.who === c.name); if (m) m.loy = clamp(m.loy + o.loy, 0, 100); }
    if (o.sup && g.party.rival) g.party.rival.sup = clamp(g.party.rival.sup + o.sup, 0, 100);
    if (o.quit) { const t = g.team.find(x => x.id === c.tid); if (t) t.hired = false; c.status = 'dimitido'; }
    if (o.fire) { const m = g.party.exec.find(x => x.who === c.name); if (m) { m.who = pick(c.name + g.t, ['Rocío Lanza', 'Andrés Quiroga', 'Nuria Vega', 'Pablo Etxeberria', 'Celia Montoro']); m.loy = 70; } c.status = 'cesado'; }
    if (o.promise) g.promises.push({ id: uid(), t: g.t, text: `Apoyar la petición de ${g.defs[c.party].short}`, topic: 'territorial', due: g.t + 90, status: 'pendiente', by: 'pacto', party: c.party });
    // los demás también se enteran
    for (const x of people(g).filter(x => x !== c && x.kind === 'exec')) if (o.fire) remember(g, x, `Cesaste a ${c.name}`, x.loy > 60 ? 2 : -4);
  }
  C.log.push({ t: g.t, text: `${p.title} — ${o.t}` });
  return { title: p.title, text: o.res, fx: o.fx || {} };
}

// Publicaciones propias: cada personaje escribe sobre algo concreto que recuerda de los últimos días, con su tono.
const slug = n => '@' + n.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z]+/g, '_').replace(/^_|_$/g, '').slice(0, 18);
function castPosts(g, r) {
  if (!g.feed) return;
  const fresh = people(g).filter(c => c.mem.length && g.t - c.mem[c.mem.length - 1].t <= 3 && g.t - (c.last.post ?? -99) >= 5 && c.kind !== 'adv');
  if (!fresh.length) return;
  const c = fresh.sort((a, b) => Math.abs(b.mem[b.mem.length - 1].d) - Math.abs(a.mem[a.mem.length - 1].d))[0];
  const m = c.mem[c.mem.length - 1], me = g.defs[g.pid].short, P = g.player.name;
  const quote = m.text.replace(/^Ante «(.+?)», elegiste «(.+?)»$/, '$2').replace(/^Incumpliste tu promesa: /, '');
  let text, s;
  if (c.kind === 'leader') {
    if (m.d < 0) { s = -1; text = r.pick([`${P} prometió ${quote.toLowerCase()} y aquí seguimos esperando. Así no se gobierna.`, `Hay quien firma una cosa y hace otra. Lo de ${me} esta semana lo explica todo.`, `Tomamos nota. Cuando ${me} necesite nuestros votos, recordaremos esto.`]); }
    else { s = 1; text = r.pick([`Buena reunión con ${P}. Diferencias, muchas; voluntad de acuerdo, también.`, `Cuando hay respeto se puede hablar. Seguiremos trabajando, con nuestras prioridades por delante.`]); }
  } else if (c.kind === 'rival') { s = -1; text = r.pick([`Liderar no es mandar. El partido merece debatir el rumbo, no recibir órdenes.`, `Muchos compañeros me escriben estos días. No estamos solos.`, `Respeto a ${P}, pero los datos son tozudos. Hace falta un cambio.`]); }
  else { s = m.d >= 0 ? 1 : 0; text = m.d >= 0 ? r.pick([`Orgullo de equipo. ${me} da la cara cuando toca.`, `Así se hace: escuchar, decidir y explicar. Seguimos.`]) : r.pick([`Hay semanas difíciles. Toca hablar menos y trabajar más.`, `En política las formas también importan. Lo hablaremos dentro.`]); }
  c.last.post = g.t;
  g.feed.unshift({ id: uid(), t: g.t, m: r.int(540, 1260), persona: c.kind === 'leader' ? 'rival' : 'politico', name: c.name, handle: slug(c.name), text, likes: Math.round(200 + (c.comm || 50) * 40 * (0.6 + r.next())), sentiment: s, verified: true, cast: c.id });
}

export function castTick(g, r) {
  const C = castOf(g); absorb(g, C); castPosts(g, r);
  // la ejecutiva sigue la marea: popularidad y cohesión mueven su opinión poco a poco
  for (const c of people(g)) if (c.kind === 'exec') c.op = clamp(c.op + (g.party.coh - 55) / 60 + (g.player.pop - 50) / 80, -100, 100);
  initiative(g, r, C);
}

/** Texto de actitud para la interfaz. */
export const attitude = op => (op <= -50 ? 'Hostil' : op <= -15 ? 'Desconfía de ti' : op < 15 ? 'Neutral' : op < 50 ? 'Te respeta' : 'Te es fiel');
export const moodTxt = m => (m <= -40 ? 'Quemado' : m <= -10 ? 'Tenso' : m < 15 ? 'Tranquilo' : m < 45 ? 'Animado' : 'Entusiasmado');
