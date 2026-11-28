// Despacho: centro de mando, acciones disponibles, consejo de asesores, carrera y legado.
import { S, act, toast, tab, rerender } from '../../state.js';
import { H, go } from '../core.js';
import { esc, f1, fmtDate, fmtN, sum } from '../../util.js';
import { playerInGov, playerIsPM, roleLabel, applyFx, rankOf, rivalsOf, career, ATTRS } from '../../engine/model.js';
import { sleep, advance } from '../../engine/time.js';
import { startPress } from '../scenes/press.js';
import { legacyScore } from '../../engine/gov.js';
import { ADVISOR_LINES } from '../../data/content.js';
import { TOPIC } from '../../data/topics.js';
import { backdrop, panel, bar, btn, tabs, chip, stat, delta, avatar, dot, pchip } from '../components.js';

const ACTIONS = [
  { id: 'redes', ic: '📱', n: 'Publicar en redes', d: '15–60 min', go: 'redes', desc: 'Escribe libremente: la IA interpreta contexto y credibilidad.' },
  { id: 'rueda', ic: '🎙️', n: 'Rueda de prensa', d: '45 min', fmt: 'rueda', desc: 'Preguntas sobre lo que ocurre en tu partida.' },
  { id: 'tv', ic: '📺', n: 'Entrevista en televisión', d: '60 min', fmt: 'tv', desc: 'Máxima audiencia, máximo riesgo. Satura.' },
  { id: 'radio', ic: '📻', n: 'Entrevista en radio', d: '40 min', fmt: 'radio', desc: 'Más tiempo para explicarte.' },
  { id: 'calle', ic: '🚶', n: 'Entrevista callejera', d: '25 min', fmt: 'calle', desc: 'Respuestas rápidas al paso.' },
  { id: 'reunion', ic: '🤝', n: 'Reunión con el partido', d: '90 min', desc: 'Cohesión y apoyos internos.' },
  { id: 'camp', ic: '📣', n: 'Mitin o acto', d: '2–6 h', go: 'campana', desc: 'Moviliza provincias y afiliados.' },
  { id: 'neg', ic: '🗳️', n: 'Negociar con otros partidos', d: 'Varias rondas', go: 'negociaciones', desc: 'Pactos, apoyos y coaliciones.' },
  { id: 'rest', ic: '🌙', n: 'Descansar hasta mañana', d: 'Hasta las 08:00', desc: 'Recupera fatiga; el mundo sigue.' },
];

function advisers(g) {
  const crisis = g.crises.slice().sort((a, b) => b.sev - a.sev)[0];
  const topic = crisis?.topic || Object.entries(g.issues).sort((a, b) => b[1].sal - a[1].sal)[0][0];
  const T = TOPIC[topic];
  const act2 = { moderado: 'Rueda de prensa serena', agresivo: 'Ataque en redes al rival', populista: 'Acto en la calle', tecnocratico: 'Propuesta con datos' };
  return { topic: T.label, list: g.team.filter(t => t.hired).slice(0, 4).map(t => ({ ...t, line: ADVISOR_LINES[t.style][(t.id.charCodeAt(1) + g.t) % ADVISOR_LINES[t.style].length].replace('{topic}', T.label), rec: act2[t.style] })) };
}

export function despachoView(g) {
  const P = g.player, d = g.defs[g.pid], pm = playerIsPM(g);
  const tb = tab('desp', 'res');
  let main = '';
  if (tb === 'res') {
    const adv = advisers(g);
    main = `<div class="cols2"><div>${panel('Acciones disponibles', `<div class="acts">${ACTIONS.map(a => `<button class="act" data-a="ac" data-id="${a.id}"><span class="ai">${a.ic}</span><b>${a.n}</b><small>${a.desc}</small><em>${a.d}</em></button>`).join('')}</div>${P.fatigue > 80 ? '<p class="warnb">⚠ Estás agotado: tus intervenciones pierden eficacia. Descansa.</p>' : ''}`)}</div>
    <div>${panel('Consejo de asesores', `<p class="muted">Asunto del momento: <b>${esc(adv.topic)}</b>. Opiniones contradictorias; decide tú.</p>${adv.list.map(a => `<div class="adv">${avatar(a.name, a.style === 'agresivo' ? '#c0392b' : a.style === 'moderado' ? '#2980b9' : a.style === 'populista' ? '#d68910' : '#27ae60', 34)}<div><b>${esc(a.name)}</b> <small>${esc(a.role)} · ${esc(a.style)}</small><p>«${esc(a.line)}»</p><em>Sugiere: ${esc(a.rec)}</em></div></div>`).join('') || '<p class="muted">Sin asesores contratados.</p>'}`)}
    ${panel('Compromisos pendientes', `${g.promises.filter(p => p.status === 'pendiente').slice(-4).map(p => `<div class="pr"><b>${esc(p.text.slice(0, 80))}</b><small>vence ${fmtDate(p.due, true)}</small></div>`).join('') || '<p class="muted">Ninguna promesa pendiente.</p>'}`)}</div></div>`;
  } else if (tb === 'car') {
    main = panel('Línea temporal de tu carrera', `<div class="tl">${g.career.slice().reverse().map(c => `<div class="tli ${c.kind}"><i></i><div><small>${fmtDate(c.t, true)} · ${esc(c.kind)}</small><p>${esc(c.text)}</p></div></div>`).join('')}</div>`);
  } else if (tb === 'riv') {
    main = panel('Rivalidades personales', rivalsOf(g).slice(0, 8).map(id => `<div class="riv"><span>${pchip(g, id)} <b>${esc(g.defs[id].leader)}</b></span>${bar(g.rivalry[id] || 0, { color: 'var(--bad)' })}<small>Tensión ${Math.round(g.rivalry[id] || 0)} · relación ${Math.round(g.parties[id].rel)}</small></div>`).join('') + '<p class="muted">Atacar o culpar a un rival sube la tensión: responderá más y con más dureza.</p>');
  } else {
    const ls = legacyScore(g);
    main = `<div class="cols2">${panel('Legado político', `<div class="big-n">${ls}</div><p class="muted">Puntuación de legado: leyes, economía, reputación y años de carrera.</p>${stat('Años de carrera', f1((g.t - P.startT) / 365))}${stat('Leyes aprobadas', g.gov.reforms.length)}${stat('Votaciones', g.stats.votes)}${stat('Debates', g.stats.debates)}${stat('Comparecencias', g.stats.press)}`)}
    ${panel('Retirada política', `<p>Puedes retirarte en cualquier momento. Tu legado quedará registrado y podrás <b>volver a la política</b> más adelante como diputado.</p>${btn('Retirarme de la política', 'ac-retire', {}, { cls: 'bad' })}${g.over ? btn('↩ Volver a la política', 'ac-return', {}, { cls: 'primary' }) : ''}`)}</div>`;
  }
  const bars = [['Credibilidad', P.cred, 'var(--gold)'], ['Confianza ciudadana', P.trust, 'var(--ok)'], ['Reputación', P.rep, '#7aa2ff'], ['Movilización', P.mob, '#e67e22'], ['Presión mediática', P.press, 'var(--bad)'], ['Fatiga política', P.fatigue, '#9b59b6'], ['Saturación mediática', P.satur, '#e84393']];
  return `<div class="hero">${backdrop(pm ? 'moncloa' : 'despacho', d.color)}<div class="hero-t"><h1>${pm ? 'Palacio de la Moncloa' : 'Tu despacho'}</h1><p>${esc(P.name)} · ${pm ? 'Presidente del Gobierno' : esc(roleLabel(P.role))} de ${esc(d.name)}</p>
    ${P.leaderOf ? '' : '<span class="tag">No eres el líder del partido</span>'}</div><div class="hero-s">${bars.map(([l, v, c]) => `<div class="hb"><small>${l}</small>${bar(v, { color: c })}<b>${Math.round(v)}</b></div>`).join('')}</div></div>
    ${tabs('desp', tb, [['res', 'Resumen'], ['car', 'Carrera'], ['riv', 'Rivalidades'], ['leg', 'Legado']])}${main}`;
}

Object.assign(H, {
  ac: d => act((g, r) => {
    const a = ACTIONS.find(x => x.id === d.id);
    if (a.go) { go(a.go); return; }
    if (a.fmt) { startPress(g, r, a.fmt); return; }
    if (a.id === 'reunion') { advance(g, r, 90, { stop: false }); applyFx(g, { coh: 2.5, rep: 0.4, fat: 2 }); toast('La reunión refuerza la unidad del partido.', 'good'); }
    if (a.id === 'rest') { sleep(g, r); toast('Descansas. Amanece.', 'info'); }
  }),
  'ac-retire': () => { if (!confirm('¿Retirarte de la política? Podrás volver más adelante.')) return; act(g => { g.over = { kind: 'retirada', t: g.t }; g.player.leaderOf = false; g.player.role = 'diputado'; career(g, 'Te retiras de la política.', 'retirada'); toast('Te retiras. Tu legado queda registrado.', 'info'); }); },
  'ac-return': () => act(g => { g.over = null; g.player.role = 'diputado'; g.player.pop = Math.max(g.player.pop, 28); career(g, 'Regresas a la política como diputado.', 'regreso'); toast('Vuelves al hemiciclo. A reconstruir.', 'good'); }),
});
