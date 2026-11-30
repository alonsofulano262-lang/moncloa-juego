// Pantalla de inicio: menú principal, asistente de nueva partida, cargar/importar.
import { ASSETS } from '../data/assets.js';
import { S, rerender, toast, setSetting, saveNow } from '../state.js';
import { H } from './core.js';
import { PARTIES, PRESETS, ATTRS } from '../data/parties.js';
import { createGame, roleLabel } from '../engine/model.js';
import { seedWorld } from '../engine/time.js';
import { arcTick } from '../engine/arc.js';
import { listSaves, getSave, delSave, exportJSON, parseImport, putSave, loadAllGames } from '../storage.js';
import { RA } from './audio.js';
import { esc, fmtDate, f1, sum, fmtN, R, isFem } from '../util.js';
import { btn, bar, chip } from './components.js';
import { ico } from './art.js';
import { MODES, modeOf, CAREERS, STYLES, PERSONAS, HOMES, GENDERS, defaultProfile, applyProfile } from '../engine/profile.js';
import { playIntro } from './intro.js';
import { faceUrl, PARTY_CHAR } from '../data/characters.js';

const ROLES = [
  ['diputado', 'Diputado', 'Empiezas de abajo: tendrás que ganarte el liderazgo en primarias.'], ['oposicion', 'Líder de la oposición', 'Diriges tu partido fuera del Gobierno. Control, mociones y pactos.'],
  ['candidato', 'Candidato electoral', 'Las elecciones son en 54 días. Campaña desde el minuto uno.'], ['presidente', 'Presidente del Gobierno', 'Gobiernas: presupuestos, ministros, reformas y desgaste.'],
];
const rndSeed = () => Math.floor(Math.random() * 1e9);

export function defaultCfg() {
  return { mode: 'real', partyId: 'PSOE', leaderChoice: PARTIES.PSOE.leaders[0].name, playerName: 'Alex Moreno', attrs: Object.fromEntries(ATTRS.map(([k]) => [k, 60])), custom: { name: 'Nuevo Impulso', short: 'NIMP', color: '#e0a526', ideo: [0, 0, 0], leaderName: '' }, preset: 'ene2025', role: 'oposicion', diff: 1, seed: rndSeed(), polls: {}, advanced: false, name: 'Mi partida' };
}

export function menuView() {
  const m = S.menu;
  if (m.step === 'new') return newGame();
  if (m.step === 'settings') return settings();
  if (m.step === 'stats') return statsView();
  if (m.step === 'credits') return creditsView();
  if (m.step === 'tutorial') return tutorialView();
  return home();
}

// Pantalla de título: escenarios reales que se suceden con movimiento lento, título tipográfico y menú en texto (sin tarjetas).
const TITLE_BG = ['despacho_presidencial', 'moncloa_exterior', 'hemiciclo_congreso', 'estudio_noche_electoral'];
const TITLE_NEWS = ['El Gobierno pierde una votación clave por un solo voto', 'Los socios exigen un gesto antes del viernes', 'Un audio filtrado sacude la ejecutiva', 'Las encuestas dibujan un empate técnico', 'Noche de pactos en el Congreso'];
function home() {
  const saves = S.saves, last = saves[0];
  const item = (label, a, data = {}, sub = '', ic = 'play') => `<button class="tt-i" data-a="${a}" ${Object.entries(data).map(([k, v]) => `data-${k}="${esc(v)}"`).join(' ')}>${ico(ic, 20)}<span>${label}${sub ? `<small>${sub}</small>` : ''}</span></button>`;
  const faces = ['PSOE', 'PP', 'VOX', 'SUMAR', 'ERC', 'JUNTS', 'PNV', 'BILDU'].map(id => `<img src="assets/characters/ldr_${id.toLowerCase()}_cut.webp" alt="">`).join('');
  return `<div class="title">
    <div class="tt-bg">${TITLE_BG.map((k, i) => `<img src="${ASSETS[k]}" alt="" style="animation-delay:${i * 7}s">`).join('')}</div><div class="tt-grade"></div><div class="tt-dust"></div>
    <div class="tt-left">
      <div class="tt-mark">${ico('moncloa', 46)}</div>
      <h1 class="tt-logo">MONCLOA</h1><i class="tt-rule"></i><p class="tt-sub">Simulador político de España</p>
      <p class="tt-pitch">Empiezas en un despacho pequeño. Llegar a la Moncloa es fácil de decir.</p>
      <nav class="tt-menu">
        ${last ? item('Continuar', 'm-load', { id: last.id }, `${esc(last.party)} · ${fmtDate(last.t)}`, 'play') : ''}
        ${item('Nueva partida', 'm-new', {}, '', last ? 'spark' : 'play')}
        ${item('Cargar o importar', 'm-import', {}, '', 'folder')}
        ${item('Cómo se juega', 'm-tut', {}, '', 'book')}
        ${item('Estadísticas', 'm-stats', {}, '', 'bars')}
        ${item('Opciones', 'm-settings', {}, '', 'gear')}
        ${item('Créditos', 'm-credits', {}, '', 'doc')}
      </nav>
      <input type="file" id="imp" accept="application/json" hidden>
      ${saves.length > 1 ? `<div class="tt-saves"><small>OTRAS PARTIDAS</small>${saves.slice(1, 4).map(s => `<div><button class="tt-l" data-a="m-load" data-id="${esc(s.id)}"><i style="background:${s.color}"></i>${esc(s.name)} <em>${esc(s.party)} · ${fmtDate(s.t)}</em></button><button class="tt-x" data-a="m-export" data-id="${esc(s.id)}" title="Exportar">exportar</button><button class="tt-x" data-a="m-del" data-id="${esc(s.id)}" title="Borrar">borrar</button></div>`).join('')}</div>` : ''}
      ${last ? `<div class="tt-saves one"><button class="tt-x" data-a="m-export" data-id="${esc(last.id)}">exportar la última partida</button><button class="tt-x" data-a="m-del" data-id="${esc(last.id)}">borrarla</button></div>` : ''}
    </div>
    <div class="tt-faces">${faces}</div>
    <div class="tt-tick"><b>ÚLTIMA HORA</b><div><span>${TITLE_NEWS.concat(TITLE_NEWS).map(esc).join('<i>·</i>')}</span></div></div>
    <footer class="tt-disc">Juego de ficción: personajes inspirados en la política española con declaraciones, encuestas, titulares y escándalos inventados. No representan hechos ni opiniones reales.</footer>
  </div>`;
}

function slider(k, l) { const v = Math.round((S.settings[k] ?? 0.8) * 100); return `<label class="set slid"><span><b>${l}</b><small id="o-${k}">${v}%</small></span><input type="range" min="0" max="100" value="${v}" data-a="m-vol" data-k="${k}"></label>`; }
function statsView() {
  const rows = S.stats || [];
  const tot = rows.reduce((a, r) => ({ n: a.n + 1, d: a.d + r.days, rl: a.rl + r.rallies, po: a.po + r.posts, ca: a.ca + r.career }), { n: 0, d: 0, rl: 0, po: 0, ca: 0 });
  return `<div class="home"><div class="wizard"><h2>Estadísticas de carrera</h2>${rows.length ? `<div class="kpis"><div><small>Partidas</small><b>${tot.n}</b></div><div><small>Días jugados</small><b>${fmtN(tot.d)}</b></div><div><small>Mítines</small><b>${tot.rl}</b></div><div><small>Publicaciones</small><b>${tot.po}</b></div><div><small>Hitos de carrera</small><b>${tot.ca}</b></div></div>
   <table class="tbl"><tr><th>Partida</th><th>Partido</th><th>Cargo</th><th>Días</th><th>Mítines</th><th>Publicaciones</th><th>Hitos</th></tr>${rows.map(r => `<tr><td>${esc(r.name)}</td><td>${esc(r.party)}</td><td>${esc(r.role)}</td><td>${fmtN(r.days)}</td><td>${r.rallies}</td><td>${r.posts}</td><td>${r.career}</td></tr>`).join('')}</table>` : '<p class="muted">Cargando o sin partidas guardadas todavía.</p>'}<div class="row">${btn('← Volver', 'm-home')}</div></div></div>`;
}
function creditsView() {
  return `<div class="home"><div class="wizard"><h2>Créditos y procedencia de los datos</h2>
   <p><b>MONCLOA · El precio del poder</b> es un videojuego de ficción. Las personas, declaraciones, titulares, redes sociales y escándalos que aparecen son inventados y no representan hechos ni opiniones reales.</p>
   <h4>Datos</h4><ul><li><b>Aproximaciones:</b> escaños, intención de voto y atributos de los líderes están basados en estimaciones públicas y no son afirmaciones sobre personas reales.</li><li><b>Simulación:</b> economía, eventos, relaciones, encuestas, resultados electorales y todo lo que ocurre tras empezar la partida.</li></ul>
   <h4>Imágenes</h4><p>Escenarios, retratos y recortes proporcionados por el autor del proyecto (recreaciones ficticias, no fotografías documentales). Recortes de personajes procesados dentro del proyecto.</p>
   <h4>Sonido</h4><p>Todo el audio (ambiente, aplausos, ovaciones, abucheos, música de entrada y despedida, micrófono, flashes) se sintetiza en el navegador con Web Audio: no usa grabaciones de terceros. No hay música grabada ni voces.</p>
   <h4>Técnica</h4><p>JavaScript puro (módulos ES), IndexedDB para las partidas, motor electoral D'Hondt sobre 52 circunscripciones. Sin dependencias externas.</p>
   <div class="row">${btn('← Volver', 'm-home')}</div></div></div>`;
}
function tutorialView() {
  return `<div class="home"><div class="wizard"><h2>Cómo se juega</h2>
   <ol class="tut-l"><li><b>Tu despacho es el centro de todo.</b> Pasa el ratón por los objetos: el <b>ordenador</b> (partido, economía, campaña, mapa electoral), el <b>móvil</b> (mensajes, llamadas, noticias, redes), la <b>televisión</b> (última hora, encuestas), los <b>documentos</b> (leyes, Gobierno, informes), el <b>calendario</b> (agenda), la <b>puerta</b> (salir a otros lugares) y los <b>asesores</b>.</li>
   <li><b>El tiempo avanza con «Avanzar día»</b> (o la tecla Espacio). Los acontecimientos urgentes interrumpen el avance. La campana de arriba muestra tus <b>objetivos</b> del momento y los ajustes de velocidad.</li>
   <li><b>Habla con la gente.</b> Cada personaje tiene cargo, autoridad y memoria: no aceptarán cualquier petición y recordarán lo que prometas.</li>
   <li><b>Mítines, entrevistas, debates y sesiones</b> son escenas propias; las opciones se pueden elegir con las teclas 1-4 o escribir tu propia respuesta.</li>
   <li><b>Cumple tus promesas:</b> la hemeroteca las recuerda. Ganar las elecciones no termina la partida: empieza gobernar.</li></ol>
   <div class="row">${btn('← Volver', 'm-home')}</div></div></div>`;
}
function settings() {
  const s = S.settings;
  const row = (k, l, d) => `<label class="set"><input type="checkbox" ${s[k] ? 'checked' : ''} data-a="m-set" data-k="${k}"><span><b>${l}</b><small>${d}</small></span></label>`;
  return `<div class="home"><div class="wizard"><h2>Ajustes</h2>
    ${row('sound', 'Sonidos', 'Avisos sonoros opcionales.')}${row('anim', 'Animaciones', 'Transiciones suaves y contadores animados.')}${row('big', 'Texto grande', 'Interfaz más legible.')}
    <h4>Audio</h4>${slider('volMusic', 'Música')}${slider('volAmb', 'Ambiente y público')}${slider('volFx', 'Efectos')}
    <h4>Pantalla y accesibilidad</h4>${row('skipCine', 'Saltar cinemáticas', 'Omite las introducciones largas (llegada y entrada del mitin).')}<div class="row">${btn('⛶ Pantalla completa', 'm-full')}</div>
    ${row('ai', 'IA narrativa (opcional)', 'Mejora los textos de las redes mediante el servidor local (server.py) con tu clave en ANTHROPIC_API_KEY. Sin clave o sin conexión funciona el modo local automáticamente.')}
    ${row('lowCost', 'Modo de bajo consumo de IA', 'Agrupa llamadas por lotes, usa caché y respeta un límite por minuto.')}
    <div class="row">${btn('← Volver', 'm-home')}</div></div></div>`;
}

const attrBar = (k, l, v) => `<div class="ab"><span>${l}</span>${bar(v, { color: 'var(--gold)' })}<b>${v}</b></div>`;

function newGame() {
  const c = S.menu.cfg; c.profile ||= defaultProfile(); c.gmode ||= 'lider';
  if (!c.profile.fem) { const nm = c.mode === 'real' && c.leaderChoice !== 'self' && c.gmode !== 'carrera' ? c.leaderChoice : c.playerName; c.profile.fem = isFem(nm) ? 'f' : 'm'; }
  const M = modeOf(c.gmode), libre = M.id === 'libre';
  if (!libre) c.role = M.role;
  const partyIds = Object.keys(PARTIES);
  const P = c.mode === 'real' ? PARTIES[c.partyId] : null;
  const preset = PRESETS.find(p => p.id === c.preset);
  const pts = sum(Object.values(c.attrs));
  const needSelf = c.mode === 'custom' || c.leaderChoice === 'self' || c.role === 'diputado';
  const sec = (n, t, body, sub = '') => `<section class="wsec"><h3><span>${n}</span>${t}${sub ? `<small>${sub}</small>` : ''}</h3>${body}</section>`;
  const slider = (path, l, min, max, v, out) => `<label class="sl2"><span>${l}</span><input type="range" min="${min}" max="${max}" value="${v}" data-m="${path}" data-out="o-${path}" data-re="1"><output id="o-${path}">${out ?? v}</output></label>`;
  const chips = (k, dict) => `<div class="ng-chips">${Object.entries(dict).map(([id, o]) => `<button class="ng-chip ${c.profile[k] === id ? 'on' : ''}" data-a="m-prof" data-k="${k}" data-v="${id}"><b>${esc(o.n)}</b><small>${esc(o.d)}</small></button>`).join('')}</div>`;
  const modes = `<div class="ng-modes">${MODES.map((m, i) => `<button class="ng-mode ${c.gmode === m.id ? 'on' : ''}" data-a="m-gmode" data-v="${m.id}" style="animation-delay:${i * 0.06}s"><img src="${ASSETS[m.img]}" alt=""><i></i><small>${esc(m.tag)}</small><b>${esc(m.title)}</b><span>${esc(m.text)}</span></button>`).join('')}</div>`;
  return `<div class="home ng"><div class="wizard"><div class="wtop"><h2>Nueva partida</h2>${btn('Volver', 'm-home')}</div>
  ${sec(1, 'Cómo empiezas', modes)}
  ${sec(2, 'Tu partido', `<div class="seg">${btn('Partido real', 'm-mode', { v: 'real' }, { cls: c.mode === 'real' ? 'on' : '' })}${btn('Crear uno desde cero', 'm-mode', { v: 'custom' }, { cls: c.mode === 'custom' ? 'on' : '' })}</div>
    ${c.mode === 'real' ? `<div class="pgrid">${partyIds.map(id => { const p = PARTIES[id]; return `<button class="pcard ${c.partyId === id ? 'on' : ''}" style="--c:${p.color}" data-a="m-party" data-id="${id}"><i></i>${faceUrl(PARTY_CHAR[id]) ? `<img class="pface" src="${faceUrl(PARTY_CHAR[id])}" alt="">` : ''}<b>${esc(p.short)}</b><small>${esc(p.name)}</small><em>${f1(preset.polls[id] ?? 0)}%</em></button>`; }).join('')}</div>` :
    `<div class="grid2"><label>Nombre<input data-m="custom.name" value="${esc(c.custom.name)}"></label><label>Siglas<input data-m="custom.short" maxlength="8" value="${esc(c.custom.short)}"></label><label>Color<input type="color" data-m="custom.color" data-re="1" value="${c.custom.color}"></label></div>
    ${slider('custom.ideo.0', 'Economía: izquierda ↔ derecha', -1, 1, c.custom.ideo[0]).replace('type="range"', 'type="range" step="0.05"')}${slider('custom.ideo.1', 'Social: progresista ↔ conservador', -1, 1, c.custom.ideo[1]).replace('type="range"', 'type="range" step="0.05"')}${slider('custom.ideo.2', 'Territorial: soberanista ↔ centralista', -1, 1, c.custom.ideo[2]).replace('type="range"', 'type="range" step="0.05"')}`}`)}
  ${sec(3, 'Tu personaje', `${c.mode === 'real' && c.role !== 'diputado' ? `<div class="leaders">${P.leaders.map(l => `<button class="lcard ${c.leaderChoice === l.name ? 'on' : ''}" data-a="m-leader" data-v="${esc(l.name)}">${faceUrl(l.name) ? `<img class="lface" src="${faceUrl(l.name)}" alt="">` : ''}<b>${esc(l.name)}</b>${ATTRS.map(([k, lab]) => attrBar(k, lab, l.a[k])).join('')}</button>`).join('')}<button class="lcard ${c.leaderChoice === 'self' ? 'on' : ''}" data-a="m-leader" data-v="self"><b>Crear mi propio personaje</b><small>Repartes los puntos tú.</small></button></div>` : c.role === 'diputado' ? '<p class="muted">En la carrera política empiezas como diputado o diputada de base con tu propio personaje.</p>' : ''}
    ${needSelf ? `<div class="custom-char"><label>Nombre<input data-m="playerName" value="${esc(c.playerName)}"></label><p>Puntos repartidos: <b class="${pts > 520 ? 'bad' : ''}">${pts}</b> / 520</p><div class="attrs">${ATTRS.map(([k, l]) => slider('attrs.' + k, l, 20, 95, c.attrs[k])).join('')}</div></div>` : ''}
    <div class="ng-prof"><label class="ng-home">Comunidad de origen<select data-m="profile.home">${Object.entries(HOMES).map(([k, n]) => `<option value="${k}" ${c.profile.home === k ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select><small>Más asistencia y apoyo en tus mítines allí.</small></label>
    <div><h4>Tratamiento</h4>${chips('fem', GENDERS)}</div><div><h4>Trayectoria profesional</h4>${chips('career', CAREERS)}</div><div><h4>Estilo de comunicación</h4>${chips('style', STYLES)}</div><div><h4>Personalidad</h4>${chips('persona', PERSONAS)}</div></div>`)}
  ${sec(4, 'Contexto', `<div class="cards">${PRESETS.map(p => `<button class="card ${c.preset === p.id ? 'on' : ''}" data-a="m-preset" data-v="${p.id}"><b>${p.label}</b><small>${p.sub}</small></button>`).join('')}</div>
    ${libre ? `<h4>Cargo inicial</h4><div class="cards">${ROLES.map(([id, l, d]) => `<button class="card ${c.role === id ? 'on' : ''}" data-a="m-role" data-v="${id}"><b>${l}</b><small>${d}</small></button>`).join('')}</div>
    <h4>Intención de voto inicial</h4><div class="polls">${Object.keys(PARTIES).map(id => `<label><span>${esc(PARTIES[id].short)}</span><input type="number" step="0.1" min="0" max="60" data-m="polls.${id}" placeholder="${f1(preset.polls[id] ?? 0)}" value="${c.polls[id] ?? ''}"></label>`).join('')}</div>` : ''}`)}
  ${sec(5, 'Dificultad', `<div class="seg">${['Fácil', 'Normal', 'Difícil'].map((l, i) => btn(l, 'm-diff', { v: i }, { cls: c.diff === i ? 'on' : '' })).join('')}</div>
    <div class="grid2"><label>Nombre de la partida<input data-m="name" value="${esc(c.name)}"></label><label>Semilla (partida reproducible)<span class="inl"><input type="number" data-m="seed" value="${c.seed}">${btn('Otra', 'm-seed')}</span></label></div>`)}
  <div class="ng-go"><div><small>${esc(M.title.toUpperCase())}</small><b>${esc(c.mode === 'real' ? PARTIES[c.partyId].short : c.custom.short)} · ${esc(CAREERS[c.profile.career].n)} · ${esc(STYLES[c.profile.style].n)} · ${esc(PERSONAS[c.profile.persona].n)}</b></div>${btn('Comenzar', 'm-start', {}, { cls: 'primary big', dis: pts > 520 && needSelf })}</div></div></div>`;
}

Object.assign(H, {
  'm-new': () => { S.menu = { step: 'new', cfg: defaultCfg() }; rerender(); },
  'm-home': () => { S.menu.step = 'home'; refreshSaves(); },
  'm-settings': () => { S.menu.step = 'settings'; rerender(); },
  'm-credits': () => { S.menu.step = 'credits'; rerender(); }, 'm-tut': () => { S.menu.step = 'tutorial'; rerender(); },
  'm-stats': async () => { S.menu.step = 'stats'; S.stats = null; rerender(); try { const all = await loadAllGames(); S.stats = all.map(({ game: g }) => ({ name: g.name, party: g.defs[g.pid].short, role: roleLabel(g.player.role), days: Math.max(0, g.t - g.player.startT), rallies: g.stats.rallies || 0, posts: g.stats.posts || 0, career: (g.career || []).length })); } catch (e) { S.stats = []; } rerender(); },
  'm-vol': (d, el) => { setSetting(d.k, el.value / 100); const o = document.getElementById('o-' + d.k); if (o) o.textContent = el.value + '%'; RA.vol(); },
  'm-full': () => { try { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen(); } catch (e) { /* no disponible */ } },
  'm-set': (d, el) => { setSetting(d.k, el.checked); rerender(); },
  'm-mode': d => { S.menu.cfg.mode = d.v; rerender(); },
  'm-party': d => { const c = S.menu.cfg; c.partyId = d.id; c.leaderChoice = PARTIES[d.id].leaders[0].name; if (c.profile) c.profile.fem = null; rerender(); },
  'm-leader': d => { S.menu.cfg.leaderChoice = d.v; S.menu.cfg.profile.fem = null; rerender(); },
  'm-preset': d => { S.menu.cfg.preset = d.v; rerender(); },
  'm-role': d => { S.menu.cfg.role = d.v; rerender(); },
  'm-gmode': d => { const c = S.menu.cfg; c.gmode = d.v; if (d.v === 'libre') c.advanced = true; rerender(); },
  'm-prof': d => { S.menu.cfg.profile[d.k] = d.v; rerender(); },
  'm-diff': d => { S.menu.cfg.diff = +d.v; rerender(); },
  'm-seed': () => { S.menu.cfg.seed = rndSeed(); rerender(); },
  'm-adv': () => { S.menu.cfg.advanced = !S.menu.cfg.advanced; },
  'm-import': () => document.getElementById('imp').click(),
  'm-start': () => startGame(S.menu.cfg),
  'm-load': async d => { const rec = await getSave(d.id); if (!rec) { toast('Esta partida está dañada y no tiene copia de seguridad.', 'bad'); return; } if (rec.recovered) toast('La partida estaba dañada: se ha recuperado la copia del día anterior.', 'warn'); enterGame(rec.game); },
  'm-del': async d => { if (confirm('¿Borrar esta partida?')) { await delSave(d.id); refreshSaves(); } },
  'm-export': async d => { const rec = await getSave(d.id); if (rec) exportJSON(rec.game); },
});

export async function refreshSaves() { try { S.saves = await listSaves(); } catch (e) { S.saves = []; } rerender(); }

export function enterGame(g) {
  S.g = g; S.screen = 'game'; S.view = 'escena'; S.scene = null; S.clock.speed = 0; S.ui = { ...S.ui, f: {}, tab: {}, result: null, vote: null, enter: true, seenN: g.notifs.length ? g.notifs[g.notifs.length - 1].id : null, tut: -1 };
  S.ui.loc = g.gov.party === g.pid && g.player.leaderOf ? 'moncloa' : 'sede'; S.ui.mapOpen = false; S.ui.talkMenu = null; S.ui.hubMode = 'desk'; S.ui.deskPanel = null; S.ui.intro = true;
  rerender();
}
export function startGame(c) {
  try {
    const cfg = { ...c };
    if (cfg.mode === 'custom') { cfg.custom = { ...c.custom, leaderName: c.playerName }; cfg.leaderChoice = 'self'; cfg.partyId = 'MIO'; }
    else cfg.custom = null;
    if (cfg.role === 'diputado') cfg.leaderChoice = 'self';
    const pol = {}; for (const [k, v] of Object.entries(c.polls)) if (v !== '' && !isNaN(+v)) pol[k] = +v;
    cfg.polls = pol;
    if (cfg.gmode && cfg.gmode !== 'libre') cfg.role = modeOf(cfg.gmode).role;
    if (cfg.role === 'diputado') cfg.leaderChoice = 'self';
    const g = createGame(cfg);
    applyProfile(g, c.profile); g.mode = cfg.gmode || 'lider';
    seedWorld(g); arcTick(g, new R(g));
    putSave(g).catch(() => {});
    playIntro(g, () => enterGame(g));
  } catch (e) { console.error(e); toast('No se pudo crear la partida: ' + e.message, 'bad'); }
}
export async function importFile(file) {
  try { const g = parseImport(await file.text()); g.id = g.id + '_i'; await putSave(g); toast('Partida importada.', 'good'); await refreshSaves(); } catch (e) { toast('Importación fallida: ' + e.message, 'bad'); }
}
