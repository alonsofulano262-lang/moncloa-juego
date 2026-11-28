// «¿Qué quieres hacer?»: interpreta una acción escrita libremente, comprueba requisitos institucionales
// dentro de la simulación y ejecuta consecuencias reales. Motor local (sin IA); la IA nunca toca variables.
import { normTxt, fmtDate, trunc, uid } from '../util.js';
import { PROVS } from '../data/geo.js';
import { TOPIC } from '../data/topics.js';
import { applyFx, playerIsPM, playerInGov, rivalsOf, leaderName, story, career, notify, shiftPoll, normalizePolls } from './model.js';
import { analyze, publishPost } from './social.js';
import { REFORMS, AREA_DEF, proposeReform, dismissMinister } from './gov.js';
import { lawVote } from './congress.js';
import { runAct, canAfford, ACTS } from './campaign.js';
import { advance, sleep } from './time.js';

const no = (reason, alts = []) => ({ ok: false, title: 'No es posible', reason, alts });
const mainOpp = g => Object.keys(g.parties).filter(k => k !== g.gov.party && !g.gov.partners.includes(k) && k !== g.pid).sort((a, b) => g.parties[b].seats - g.parties[a].seats)[0];

function findParty(g, n) {
  if (/oposicion/.test(n)) return mainOpp(g) || rivalsOf(g)[0];
  for (const id of Object.keys(g.defs)) {
    if (id === g.pid) continue;
    const d = g.defs[id], s = normTxt(d.short);
    if (s.length >= 3 && new RegExp('\\b' + s.replace(/[^a-z0-9]/g, '') + '\\b').test(n.replace(/[^a-z0-9 ]/g, ''))) return id;
    const last = normTxt(d.leader.split(' ').pop());
    if (last.length > 4 && n.includes(last)) return id;
  }
  return null;
}
const findProv = n => PROVS.find(p => n.includes(normTxt(p.n)) || (p.id.length > 4 && n.includes(p.id)));

/** Devuelve un plan: {ok, title, effects, confirm, run(g,r)} o {ok:false, reason, alts}. */
export function interpret(g, text) {
  const n = normTxt(text).trim();
  if (n.length < 4) return no('Escribe una acción algo más concreta.', ['Quiero convocar un mitin en Sevilla', 'Quiero reunirme con el líder de la oposición', 'Quiero comparecer ante la prensa']);
  const pm = playerIsPM(g), inGov = playerInGov(g);

  // --- Elecciones anticipadas ---
  if (/(convoc|adelant|disol).*eleccion|eleccion.*(anticipad|adelant)/.test(n)) {
    if (!pm) return no('Solo el presidente del Gobierno puede disolver las Cortes y convocar elecciones anticipadas.', ['Presentar una moción de censura (Congreso → Mociones)', 'Reclamar elecciones en redes sociales', 'Esperar a la fecha prevista']);
    const t = g.t + 54;
    return { ok: true, title: 'Convocar elecciones generales anticipadas', confirm: true, effects: `Se disuelven las Cortes. Elecciones el ${fmtDate(t)} y campaña oficial 15 días antes. El resultado no está garantizado aunque las encuestas sean buenas.`,
      run(g) { g.elections.next = g.elections.next.filter(e => e.type !== 'generales'); g.elections.next.push({ type: 'generales', t }); g.elections.next.sort((a, b) => a.t - b.t); applyFx(g, { mob: 2.5, press: 2 }); career(g, 'Disuelves las Cortes y convocas elecciones.', 'elecciones'); story(g, 'Convocadas elecciones generales', { type: 'gov', w: 2.2 }); return `Elecciones convocadas para el ${fmtDate(t)}.`; } };
  }
  // --- Moción de censura ---
  if (/mocion de censura/.test(n)) return no('La moción de censura se presenta desde Congreso → Mociones, porque requiere elegir candidato y contar los apoyos.', ['Abrir Congreso → Mociones']);
  // --- Dimitir / retirarse ---
  if (/(dimit|dimision|retirar|retirada)/.test(n) && !/ministro/.test(n))
    return { ok: true, title: 'Anunciar tu dimisión y retirada', confirm: true, effects: 'Dejas el cargo y la política activa. Tu legado queda registrado y podrás volver más adelante como diputado.',
      run(g) { g.over = { kind: 'retirada', t: g.t }; g.player.leaderOf = false; g.player.role = 'diputado'; career(g, 'Anuncias tu dimisión y te retiras de la política.', 'retirada'); story(g, `${g.player.name} anuncia su retirada`, { type: 'event', w: 2.5, party: g.pid }); return 'Te retiras. Puedes volver desde Despacho → Legado.'; } };
  // --- Abandonar partido / fundar ---
  if (/(abandon|dej).*(partido|formacion)|fundar.*partido|crear.*partido/.test(n)) {
    const nm = (text.match(/(?:llam\w+|nombre|se llame|:)\s+["“]?([^"”.]{3,30})/i) || [])[1];
    return { ok: true, title: 'Abandonar tu partido y fundar una nueva formación', confirm: true, effects: 'Rompes con tu partido: pierdes la mayor parte del apoyo, la militancia y el presupuesto, y empiezas con un grupo pequeño. Una escisión puede dañar a tu antiguo partido.',
      run(g, r) {
        const old = g.pid, od = g.defs[old], id = 'FUND' + Object.keys(g.defs).length;
        const name = nm ? nm.trim() : 'Movimiento ' + g.player.name.split(' ').pop();
        g.defs[id] = { ...od, id, name, short: name.split(' ').map(w => w[0]).join('').slice(0, 5).toUpperCase() || 'MOV', color: r.pick(['#8e44ad', '#16a085', '#d35400', '#2c3e50', '#c0392b', '#2980b9']), leader: g.player.name, scope: 'nacional', regions: null, tx: 0, alt: [], nuevo: true };
        const loss = Math.min(g.parties[old].poll * 0.4, 6) + 0.5;
        g.parties[id] = { poll: 0.1, seats: 0, rel: 0, disc: 70, fund: 1.5, bonus: 0, heat: 0 };
        shiftPoll(g, id, 1.6); g.parties[old].poll = Math.max(0.3, g.parties[old].poll - 0.8); normalizePolls(g);
        if (g.parties[old].seats > 0) { g.parties[old].seats--; g.parties[id].seats = 1; }
        g.parties[old].rel = -40;
        Object.assign(g.party, { members: Math.round(g.party.members * 0.08), youth: 400, budget: Math.max(60, Math.round(g.party.budget * 0.15)), coh: 72, hqs: 1, rival: { name: 'Sin rival interno', sup: 5, since: g.t } });
        g.pid = id; g.player.partyId = id; g.player.leaderOf = true; g.player.role = 'oposicion'; g.player.pop = Math.max(20, g.player.pop * 0.7); g.campaign.c1 = g.defs[id].color; g.campaign.prov = {};
        career(g, `Abandonas ${od.short} y fundas ${name}.`, 'partido'); story(g, `${g.player.name} rompe con ${od.short} y funda ${name}`, { type: 'event', w: 2.8, party: old });
        return `Has fundado «${name}». Empiezas con ${g.parties[id].poll.toFixed(1).replace('.', ',')}% y un escaño.`;
      } };
  }
  // --- Cambiar nombre del partido ---
  if (/(cambi|renombr).*(nombre|partido)|cambiar el nombre/.test(n)) {
    if (!g.player.leaderOf) return no('Solo el líder del partido puede proponer un cambio de nombre.', ['Optar a las primarias (Partido)']);
    const m = text.match(/(?:a|por|como|llame|llamar(?:lo|se)?)\s+["“]?([A-ZÁÉÍÓÚÑ][^"”.]{2,34})/);
    if (!m) return no('Dime el nuevo nombre, por ejemplo: «Quiero cambiar el nombre del partido a Nueva Alianza».', []);
    const nm = m[1].trim();
    return { ok: true, title: `Rebautizar el partido como «${nm}»`, confirm: true, effects: 'Un cambio de marca desconcierta a parte de la militancia y puede generar críticas, pero renueva la imagen.',
      run(g, r) { const d = g.defs[g.pid]; const old = d.short; d.name = nm; d.short = nm.split(/\s+/).map(w => w[0]).join('').slice(0, 5).toUpperCase(); applyFx(g, { coh: -2, rep: -0.8, press: 1.5, pop: r.norm() * 0.5 }); career(g, `${old} pasa a llamarse ${nm}.`, 'partido'); return `Nuevo nombre: ${nm} (${d.short}).`; } };
  }
  // --- Destituir ministro ---
  if (/(destitu|cesar|cese|echar).*ministr|ministr.*(destitu|cese)/.test(n)) {
    if (!pm) return no('Solo el presidente del Gobierno puede destituir a un ministro.', ['Pedir su cese en redes sociales', 'Exigir su comparecencia en el Congreso']);
    const area = Object.keys(AREA_DEF).find(a => n.includes(normTxt(AREA_DEF[a].n)) || n.includes(a)) || Object.keys(g.gov.areas).sort((a, b) => g.gov.areas[a].sat - g.gov.areas[b].sat)[0];
    return { ok: true, title: `Destituir al titular de ${AREA_DEF[area].n}`, confirm: true, effects: `Cesas a ${g.gov.ministers[area].name}; su sustituto tardará en rendir. Genera ruido político y puede tensar a tu partido.`,
      run(g) { const nm = g.gov.ministers[area].name; dismissMinister(g, area); career(g, `Destituyes a ${nm} (${AREA_DEF[area].n}).`, 'gobierno'); return `${nm} cesado. Nuevo titular: ${g.gov.ministers[area].name}.`; } };
  }
  // --- Rey / Corona ---
  if (/\brey\b|corona|zarzuela|audiencia real/.test(n)) {
    if (g.congress.phase === 'investidura')
      return { ok: true, title: 'Audiencia con Su Majestad el Rey (ronda de consultas)', effects: 'El Rey escucha a los líderes antes de proponer candidato. La Corona no decide: solo propone y sondea apoyos.', run(g, r) { advance(g, r, 60, { stop: false }); applyFx(g, { rep: 1.2, trust: 0.6 }); return 'Audiencia celebrada. El Rey toma nota y mantiene la neutralidad institucional.'; } };
    if (!pm && !g.player.leaderOf) return no('Sin cargo relevante no hay audiencia protocolaria con la Corona.', ['Esperar a la ronda de consultas tras las elecciones']);
    return { ok: true, title: 'Solicitar una audiencia con Su Majestad el Rey', effects: 'Un acto protocolario: refuerza tu imagen institucional, pero el Rey no puede decidir ni tomar partido.', run(g, r) { advance(g, r, 90, { stop: false }); applyFx(g, { rep: 0.9, trust: 0.4 }); return 'Audiencia en la Zarzuela: encuentro cordial y sin consecuencias políticas directas.'; } };
  }
  // --- Comisión de investigación ---
  if (/comision.*investigaci/.test(n)) {
    if (inGov) return no('Tu grupo gobierna: una comisión de investigación contra el propio Gobierno rara vez prosperaría.', ['Abrir una investigación interna (Partido)', 'Anunciar un código de transparencia']);
    return { ok: true, title: 'Proponer una comisión de investigación', effects: 'Se vota en el Congreso: necesita mayoría simple. Si prospera, desgasta al Gobierno; si no, quedas retratado.',
      run(g, r) { const v = lawVote(g, r, { ideo: g.defs[g.pid].ideo, proposer: g.pid, title: 'Comisión de investigación', amend: {} }); const ok = v.yes > v.no; if (ok) { applyFx(g, { mob: 1.5, press: 1, rep: 0.5 }); g.gov.wear = Math.min(100, g.gov.wear + 4); story(g, 'El Congreso crea una comisión de investigación', { type: 'gov', w: 1.6, tone: 0.4, party: g.pid }); } else applyFx(g, { rep: -1, press: 1.5 }); advance(g, r, 90, { stop: false }); return `${ok ? 'Aprobada' : 'Rechazada'} (${v.yes} a favor, ${v.no} en contra).`; } };
  }
  // --- Convocar mitin ---
  if (/(mitin|acto publico|acto electoral|acto en)/.test(n)) {
    const prov = findProv(n) || PROVS.find(p => p.id === 'madrid');
    const a = /acto publico|acto en/.test(n) ? 'acto' : 'mitin';
    if (!canAfford(g, a)) return no(`No tienes presupuesto para un ${ACTS[a].label.toLowerCase()} (${ACTS[a].cost} k€).`, ['Organizar una jornada con afiliados (5 k€)', 'Hacer una cena con donantes (Partido)']);
    return { ok: true, title: `${ACTS[a].label} en ${prov.n}`, effects: `Coste ${ACTS[a].cost} k€. La asistencia depende de tu movilización y del tamaño de la ciudad; pueden surgir imprevistos.`,
      run(g, r) { if (a === 'mitin') return { ui: 'rally:' + prov.id }; const rep = runAct(g, r, a, prov.id); advance(g, r, ACTS[a].mins, { stop: false }); applyFx(g, {}); return `${ACTS[a].label} en ${prov.n}: ${rep.att} asistentes. ${rep.notes.join(' ')}`; } };
  }
  // --- Rueda de prensa / comparecer ---
  if (/(comparec|rueda de prensa|hablar con la prensa|convocar a la prensa)/.test(n))
    return { ok: true, title: 'Comparecer ante la prensa', effects: 'Los periodistas preguntarán por lo que ocurre en tu partida y por lo que has dicho antes.', run() { return { ui: 'press:rueda' }; } };
  // --- Responder publicación ---
  if (/(respond|contest).*(publicaci|tuit|post|mensaje|politic)/.test(n))
    return { ok: true, title: 'Responder en redes sociales', effects: 'Se abre la red social para que redactes tu respuesta.', run() { return { ui: 'compose' }; } };
  // --- Reunión con partido/líder ---
  if (/(reunir|reunion|quedar|hablar con|llamar a|cita con)/.test(n)) {
    const pid = findParty(g, n);
    if (!pid) return no('Indica con quién: un partido o dirigente (por ejemplo, «Quiero reunirme con el líder de la oposición»).', rivalsOf(g).slice(0, 3).map(id => `Quiero reunirme con ${leaderName(g, id)} (${g.defs[id].short})`));
    return { ok: true, title: `Reunirte con ${leaderName(g, pid)} (${g.defs[pid].short})`, effects: 'Mejora la relación si acepta; ellos recordarán lo que hablen. Es el primer paso de cualquier negociación.',
      run(g, r) { const rel = g.parties[pid].rel; advance(g, r, 60, { stop: false }); if (r.chance(0.18 - rel / 400)) { applyFx(g, { rel: { [pid]: -2 }, press: 0.5 }); return `${leaderName(g, pid)} declina la reunión por ahora.`; } applyFx(g, { rel: { [pid]: 6 }, rep: 0.3 }); return `Reunión cordial con ${leaderName(g, pid)}. Puedes continuar en Negociaciones.`; } };
  }
  // --- Presentar ley ---
  if (/(ley|reforma|proyecto|proposicion)/.test(n) && /(present|propon|aprob|impuls|redact|quiero)/.test(n)) {
    const A = analyze(text), tp = A.topics[0];
    let cand = REFORMS.filter(r => !g.gov.reforms.some(x => x.id === r.id) && (tp ? (r.area === 'fiscal' ? tp === 'impuestos' : AREA_DEF[r.area].topic === tp) : false));
    if (A.stance.impuestos === -1) cand = REFORMS.filter(r => r.id === 'irpf'); else if (A.stance.impuestos === 1) cand = REFORMS.filter(r => r.id === 'grandes');
    if (!cand.length) return no('No encuentro una ley del catálogo asociada a lo que pides.', ['Abre Congreso → Leyes y elige una', 'Menciona el tema: «presentar una ley de vivienda»']);
    const rf = cand[0];
    return { ok: true, title: `Presentar: ${rf.n}`, effects: `Requiere mayoría simple en el Congreso. Efectos retardados (${rf.lag} meses) y posibles consecuencias secundarias. Anunciarla no es aprobarla ni aplicarla.`,
      run(g, r) { advance(g, r, 60, { stop: false }); const res = proposeReform(g, r, rf.id, g.pid); return `${res.passed ? 'Aprobada' : 'Rechazada'} en el Congreso (${res.yes}–${res.no}).${res.side ? ' Efecto secundario: ' + res.side : ''}`; } };
  }
  // --- Descansar ---
  if (/(descans|dormir|vacaciones)/.test(n)) return { ok: true, title: 'Descansar hasta mañana', effects: 'Recuperas fatiga; el mundo sigue su curso.', run(g, r) { sleep(g, r); return 'Amanece.'; } };
  // --- Alternativa: publicar como mensaje ---
  return { ok: true, title: 'No reconozco una acción institucional: ¿lo publicas como mensaje?', effects: 'Se publicará en redes sociales tal cual y se interpretará como cualquier otro mensaje.', alt: true,
    run(g, r) { const res = publishPost(g, r, text, 'texto'); advance(g, r, 15, { stop: false }); return `Publicado. ${res.ev.sentiment >= 0 ? 'Buena acogida.' : 'Críticas.'}`; } };
}
