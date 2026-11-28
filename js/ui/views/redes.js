// Redes sociales simuladas: publicación libre, reacciones, tendencias y estadísticas detalladas por publicación.
import { S, act, toast, rerender, tab, field } from '../../state.js';
import { H, LIVE, spend } from '../core.js';
import { esc, f1, fmtDate, fmtN, sgn, fmtTime, trunc } from '../../util.js';
import { applyFx } from '../../engine/model.js';
import { publishPost, analyze, stanceCheck } from '../../engine/social.js';
import { enrichReactions } from '../../engine/ai.js';
import { TOPICS, TOPIC } from '../../data/topics.js';
import { panel, bar, btn, tabs, chip, avatar, donut, countup, delta, photoBg } from '../components.js';
import { fxChips } from '../shell.js';
import { ico } from '../art.js';

const KINDS = [['texto', '✍️ Texto', 15], ['hilo', '🧵 Hilo', 40], ['video', '🎬 Vídeo corto', 60], ['meme', '😂 Meme', 20]];
const DRAFTS = {
  propuesta: t => `Propongo un plan concreto para ${t.label}: más inversión, plazos claros y rendición de cuentas. Vamos a garantizarlo.`,
  ataque: t => `Mientras otros se dedican al ruido, ${t.label} sigue sin solución. Basta de excusas.`,
  datos: (t, g) => `Los datos hablan: ${t.fact(g)}. Por eso exigimos medidas serias en ${t.label}.`,
  cercano: t => `Hoy he hablado con familias de todo el país sobre ${t.label}. Os escucho y os doy las gracias.`,
  humor: t => `Dicen que ${t.label} no da votos. Tampoco da risa, pero aquí seguimos 😅`,
};
const pClass = p => ({ ciudadano: 'Ciudadano', periodista: 'Periodista', rival: 'Rival político', meme: 'Meme', creador: 'Creador', comunidad: 'Comunidad', jugador: 'Tú' }[p] || p);

function postCard(g, p, sel) {
  const P = g.player, d = g.defs[g.pid];
  const fin = p.final, sh = p.shown;
  return `<article class="post me ${sel ? 'sel' : ''}" data-a="rs-sel" data-id="${p.id}">${avatar(P.name, d.color, 40)}<div class="pc"><header><b>${esc(P.name)}</b> <small>@${esc(d.short.toLowerCase())}_oficial · ${fmtDate(p.t, true)}</small>${chip(p.kind)}${p.hot ? chip('🔥 tendencia') : ''}</header><p>${esc(p.text)}</p>
    <footer><span>👁 ${countup(Math.round(fin.views * sh), 'pv' + p.id)}</span><span>❤ ${countup(Math.round(fin.likes * sh), 'pl' + p.id)}</span><span>🔁 ${countup(Math.round(fin.shares * sh), 'ps' + p.id)}</span><span>💬 ${countup(Math.round(fin.comments * sh), 'pm' + p.id)}</span><span class="sent ${p.sentiment > 0.1 ? 'up' : p.sentiment < -0.1 ? 'down' : ''}">${p.sentiment > 0.1 ? 'Acogida positiva' : p.sentiment < -0.1 ? 'Acogida negativa' : 'Dividida'}${p.virality > 0.6 ? ' · viral' : ''}</span></footer></div></article>`;
}
function item(f) {
  return `<article class="post ${f.sentiment > 0 ? 'pos' : f.sentiment < 0 ? 'neg' : ''} ${f.persona}"><div class="av" style="--c:${f.persona === 'rival' ? '#c0392b' : f.persona === 'periodista' ? '#2980b9' : f.persona === 'meme' ? '#d68910' : '#667'}">${esc(f.name.slice(0, 1))}</div><div class="pc"><header><b>${esc(f.name)}</b>${f.verified ? '<i class="vf">✔</i>' : ''} <small>${esc(f.handle)}</small>${chip(pClass(f.persona))}</header><p>${esc(f.text)}</p><footer><span>❤ ${fmtN(f.likes)}</span>${f.persona === 'rival' || f.persona === 'periodista' ? `<button class="mini" data-a="rs-reply" data-h="${esc(f.handle)}">Responder</button>` : ''}</footer></div></article>`;
}

export function redesView(g) {
  const P = g.player, d = g.defs[g.pid];
  const kind = field('kind', 'texto'), topic = field('topic', 'vivienda');
  const filt = tab('feedf', 'todo');
  let feed = g.feed;
  if (filt === 'prensa') feed = feed.filter(f => f.persona === 'periodista'); else if (filt === 'rivales') feed = feed.filter(f => f.persona === 'rival'); else if (filt === 'virales') feed = feed.filter(f => f.persona === 'meme' || f.persona === 'creador' || f.persona === 'comunidad');
  const selId = S.ui.sel.post || g.posts[0]?.id;
  const sp = g.posts.find(p => p.id === selId);
  const hint = `<div id="hint">${hintHtml(g, field('compose', ''))}</div>`;
  const atk = g.flags.attack && !g.flags.attack.done ? g.flags.attack : null;
  const banner = atk ? `<div class="atk"><b>${ico('alert', 18)} Oleada de ataques en redes</b><p>Decenas de cuentas repiten el mismo mensaje contra ti en pocos minutos. ¿Es una campaña coordinada o indignación real? <em>No lo sabes con certeza.</em></p><div class="row">${btn('Denunciar cuentas sospechosas', 'rs-atk', { k: 'denunciar' }, { cls: 'bad' })}${btn('Responder con datos', 'rs-atk', { k: 'datos' })}${btn('Ignorar y esperar', 'rs-atk', { k: 'ignorar' })}</div></div>` : '';
  const mine = filt === 'mias';
  return `<div class="rbanner">${photoBg('redes_pantalla', { zoom: false })}<h2>Red social · simulación ficticia</h2></div><div class="social"><div class="s-left">${panel('Escribe tu publicación', `<div class="seg sm">${KINDS.map(([k, l]) => `<button class="${kind === k ? 'on' : ''}" data-a="rs-kind" data-v="${k}">${l}</button>`).join('')}</div>
    <textarea id="compose" data-b="compose" data-live="compose" rows="5" maxlength="600" placeholder="Escribe libremente. Habla de vivienda, impuestos, pensiones… La IA interpretará tu mensaje según tu credibilidad, el momento político y lo que dijiste antes.">${esc(field('compose', ''))}</textarea>${hint}
    <div class="draft"><small>Borrador rápido:</small><select data-a="rs-topic">${TOPICS.map(t => `<option value="${t.id}" ${topic === t.id ? 'selected' : ''}>${t.label}</option>`).join('')}</select>${Object.keys(DRAFTS).map(k => `<button class="mini" data-a="rs-draft" data-k="${k}">${k}</button>`).join('')}</div>
    <div class="row end"><small class="muted">${Math.round(P.fatigue)}% fatiga · ${Math.round(P.satur)}% saturación</small>${btn('Publicar ' + (KINDS.find(k => k[0] === kind)[2]) + ' min', 'rs-post', {}, { cls: 'primary' })}</div>`)}
    ${panel('Tendencias', g.trends.map(t => `<div class="trd"><b>${esc(t.tag)}</b>${bar(t.vol, { color: 'var(--accent)' })}<small>${Math.round(t.vol * 12.4)} k</small></div>`).join('') || '<p class="muted">Sin tendencias aún.</p>', { right: `<small>${fmtN(P.followers)} seguidores</small>` })}</div>
  <div class="s-mid">${banner}${tabs('feedf', filt, [['todo', 'Todo'], ['mias', 'Mis publicaciones'], ['prensa', 'Periodistas'], ['rivales', 'Rivales'], ['virales', 'Memes y vídeos']])}
    <div class="feed">${mine ? g.posts.map(p => postCard(g, p, p.id === selId)).join('') || '<p class="muted pad">Todavía no has publicado nada.</p>' : (g.posts.slice(0, filt === 'todo' ? 2 : 0).map(p => postCard(g, p, p.id === selId)).join('') + feed.slice(0, 40).map(item).join(''))}</div></div>
  <div class="s-right">${sp ? analytics(g, sp) : panel('Estadísticas', '<p class="muted">Publica algo para ver estadísticas detalladas.</p>')}</div></div>`;
}

function analytics(g, p) {
  const fin = p.final, sh = p.shown;
  const days = p.curve.map((c, i) => c * fin.views);
  const mx = Math.max(...days);
  return panel('Estadísticas de la publicación', `<p class="quote">«${esc(trunc(p.text, 140))}»</p>
    <div class="kpis"><div><small>Visualizaciones</small><b>${countup(Math.round(fin.views * sh), 'av' + p.id)}</b></div><div><small>Me gusta</small><b>${countup(Math.round(fin.likes * sh), 'al' + p.id)}</b></div><div><small>Compartidos</small><b>${countup(Math.round(fin.shares * sh), 'as' + p.id)}</b></div><div><small>Comentarios</small><b>${countup(Math.round(fin.comments * sh), 'ac' + p.id)}</b></div><div><small>Seguidores ganados</small><b>${fin.fol >= 0 ? '+' : ''}${countup(Math.round(fin.fol * sh), 'af' + p.id)}</b></div><div><small>Viralidad</small><b>${Math.round(p.virality * 100)}%</b></div></div>
    <div class="donwrap">${donut([{ v: p.split.pro, color: '#35c46f', label: 'A favor' }, { v: p.split.con, color: '#e5484d', label: 'En contra' }, { v: p.split.neu, color: '#9aa3b5', label: 'Neutral' }], { size: 130, center: p.sentiment >= 0 ? '+' : '−' })}<div class="lg"><i style="background:#35c46f"></i>A favor ${p.split.pro}%<br><i style="background:#e5484d"></i>En contra ${p.split.con}%<br><i style="background:#9aa3b5"></i>Neutral ${p.split.neu}%</div></div>
    <h4>Crecimiento diario</h4><div class="bars-d">${days.map((v, i) => `<div class="bd2 ${i <= p.day ? 'on' : ''}"><i style="height:${(v / mx) * 100}%"></i><small>D${i}</small></div>`).join('')}</div>
    <h4>Consecuencias</h4><div class="fxs">${fxChips(p.fx)}</div>${p.contr.length ? `<p class="warnb">⚠ Contradice lo que dijiste antes (${p.contr.map(c => TOPIC[c].label).join(', ')}). Los medios lo recordarán.</p>` : ''}
    <small class="muted">Publicada ${fmtDate(p.t, true)} ${fmtTime(p.m)}${p.hashtags.length ? ' · ' + p.hashtags.join(' ') : ''}. Una publicación viral puede perjudicarte aunque llegue a millones.</small>`);
}

function hintHtml(g, text) {
  if (!text || text.length < 4) return '<small class="muted">Escribe para ver cómo se interpretará: temas, tono y riesgos.</small>';
  const A = analyze(text), contr = stanceCheck(g, A, text);
  const c = [];
  A.topics.slice(0, 3).forEach(t => c.push(chip('📌 ' + TOPIC[t].label)));
  if (A.stance[A.topics[0]] > 0) c.push(chip('postura: más actuación'));
  if (A.stance[A.topics[0]] < 0) c.push(chip('postura: reducir'));
  if (A.insult > 0) c.push(chip('⚠ insultos', '#e5484d'));
  if (A.aggr > 0.3) c.push(chip('tono agresivo', '#e67e22'));
  if (A.emp > 0.3) c.push(chip('tono empático', '#35c46f'));
  if (A.data > 0.3) c.push(chip('con datos', '#7aa2ff'));
  if (A.humor > 0.3) c.push(chip('humor', '#d68910'));
  if (A.prom > 0.3) c.push(chip('📝 registrará una promesa', '#c9a24b'));
  if (contr.length) c.push(chip('⚠ contradice tu postura anterior', '#e5484d'));
  return `<div class="chips">${c.join('') || '<small class="muted">Sin temas claros: tendrá menos alcance.</small>'}</div>`;
}
LIVE.compose = el => { const h = document.getElementById('hint'); if (h && S.g) h.innerHTML = hintHtml(S.g, el.value); };

Object.assign(H, {
  'rs-atk': d => act((g, r) => {
    const a = g.flags.attack; a.done = true;
    if (d.k === 'denunciar') { if (a.real) { g.feed = g.feed.filter(x => !x.coord); applyFx(g, { cred: 1, press: -2, rep: 0.5 }); toast('Las cuentas eran coordinadas: la plataforma las suspende.', 'good'); } else { applyFx(g, { cred: -1.8, press: 2.5, trust: -1 }); toast('Era indignación real: te acusan de censurar las críticas.', 'bad'); } }
    else if (d.k === 'datos') { applyFx(g, { cred: 0.4, pop: 0.3, press: -0.5 }); toast('Tu respuesta con datos enfría parte del ataque.', 'info'); }
    else { applyFx(g, { press: 1.5, pop: -0.5 }); toast('Esperas: el ataque se apaga solo, pero deja huella.', 'warn'); }
  }),
  'rs-kind': d => { S.ui.f.kind = d.v; rerender(); },
  'rs-topic': (d, el) => { S.ui.f.topic = el.value; },
  'rs-draft': d => { const t = TOPIC[field('topic', 'vivienda')]; S.ui.f.compose = DRAFTS[d.k](t, S.g); rerender(); },
  'rs-sel': d => { S.ui.sel.post = d.id; rerender(); },
  'rs-reply': d => { S.ui.f.compose = d.h + ' '; rerender(); setTimeout(() => document.getElementById('compose')?.focus(), 50); },
  'rs-post': () => act((g, r) => {
    const text = (S.ui.f.compose || '').trim();
    if (text.length < 6) { toast('Escribe algo más: un mensaje de al menos 6 caracteres.', 'warn'); return; }
    const kind = field('kind', 'texto');
    const res = publishPost(g, r, text, kind);
    spend(g, r, KINDS.find(k => k[0] === kind)[2]);
    S.ui.f.compose = ''; S.ui.sel.post = res.post.id;
    const viral = res.ev.virality > 0.6;
    toast(viral ? (res.ev.sentiment >= 0 ? '🔥 ¡Se hace viral con buena acogida!' : '🔥 Se hace viral… pero para mal.') : res.ev.sentiment >= 0 ? 'Publicado: buena acogida.' : 'Publicado: recibes críticas.', viral && res.ev.sentiment < 0 ? 'bad' : 'good');
    enrichReactions(g, S.settings, res.post, res.reactions).then(() => rerender());
  }),
});
