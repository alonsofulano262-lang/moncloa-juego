// Inicio: panel dinámico que cambia según lo que ocurre (crisis, debate, campaña, polémica...). Todos los datos son del estado real.
import { S, rerender } from '../../state.js';
import { H, go } from '../core.js';
import { esc, f1, fmtDate, fmtTime, clamp, trunc } from '../../util.js';
import { focus, LOC } from '../../engine/world.js';
import { rivalsOf, leaderName } from '../../engine/model.js';
import { ph } from '../../engine/phone.js';
import { photoBg } from '../components.js';
import { lineChart, donut } from '../components.js';
import { ico, portrait, cutUrl, partyLogo } from '../art.js';
import { figure, hasFigure } from '../characters.js';
import { eventTimeline } from '../hud.js';

const NEWS_IMG = { player: 'fotografos_prensa', gov: 'congreso_exterior', event: 'protesta_policia', debate: 'debate_atriles', pollUp: 'centro_datos', pollDown: 'centro_datos', govWear: 'moncloa_exterior' };
const TAGS = { crisis: 'CRISIS', invest: 'INVESTIDURA', elec: 'CAMPAÑA', debate: 'DEBATE', polemica: 'ÚLTIMA HORA', saga: 'HISTORIA', calm: 'HOY' };

function heroCut(g, F) {
  const who = F.kind === 'crisis' || F.kind === 'saga' || F.kind === 'invest' ? g.gov.party : F.kind === 'debate' || F.kind === 'polemica' ? rivalsOf(g)[0] : g.gov.party === g.pid ? rivalsOf(g)[0] : g.gov.party;
  const nm = leaderName(g, who);
  if (hasFigure(nm, 'body') && !cutUrl(nm)) return `<div class="herocut2">${figure(nm, { view: 'body', act: F.kind === 'debate' ? 'debate' : 'rueda', expr: F.kind === 'crisis' ? 'preocupacion' : F.kind === 'polemica' ? 'enfado' : 'seriedad', color: g.defs[who].color, height: 300 })}</div>`;
  const u = cutUrl(nm); return u ? `<img class="herocut" src="${u}" alt="">` : '';
}
export function inicioView(g) {
  const F = focus(g), P = g.player, S0 = g.parties[g.pid];
  const news = g.stories.slice(-6).reverse().slice(0, 3);
  const threads = Object.entries(ph(g).threads).map(([id, th]) => ({ id, m: th[th.length - 1], un: th.filter(x => !x.read).length })).sort((a, b) => (b.m.t - a.m.t) || (b.m.m - a.m.m)).slice(0, 3);
  const hist = g.pollHist.slice(-12);
  const pts = hist.map(x => ({ y: x.p[g.pid] ?? 0 }));
  const indec = clamp(16 - P.trust * 0.1, 4, 20), fav = clamp(P.pop, 5, 90 - indec), desf = 100 - fav - indec;
  const rels = rivalsOf(g).slice(0, 4);
  const mood = { favorable: fav, desfavorable: desf, indecisa: indec };
  return `<div class="inicio"><section class="hero2">${photoBg(F.img || 'congreso_exterior')}${heroCut(g, F)}<div class="hero2-in"><span class="live ${F.kind}">${TAGS[F.kind]}</span><h1>${esc(F.title)}</h1><p>${esc(F.text)}</p><div class="fa">${F.acts.map(a => `<button class="btn ${a === F.acts[0] ? 'primary' : ''}" data-a="sc-go" data-id="${a.go}" data-act="1">${esc(a.t)}</button>`).join('')}<button class="btn" data-a="go" data-v="medios">Ver actualidad</button></div><small class="fict">Titulares y escenas de la simulación: contenido ficticio.</small></div></section>
   <div class="newsl">${news.map(s => `<button class="nitem" data-a="go" data-v="medios"><span class="th">${photoBg(NEWS_IMG[s.type] || 'congreso_exterior', { zoom: false })}</span><b>${esc(trunc(s.title, 70))}</b>${ico('ff', 14)}</button>`).join('') || '<p class="muted pad">Todavía no hay noticias destacadas.</p>'}</div>
   <aside class="side2"><div class="wcard"><h3>${ico('cal', 18)} Agenda de hoy</h3>${eventTimeline(g)}</div>
    <div class="wcard"><h3>${ico('mail', 18)} Mensajes (${threads.reduce((a, b) => a + b.un, 0)})</h3>${threads.map(t => `<button class="msgi" data-a="ini-msg" data-id="${esc(t.id)}">${portrait(t.id, '#2f7bbf', { size: 38, ring: false })}<div><b>${esc(t.id.startsWith('p:') ? leaderName(g, t.id.slice(2)) : t.id.startsWith('adv:') ? (g.team.find(x => 'adv:' + x.id === t.id)?.name || 'Asesor') : g.party.exec[0].who)}</b><small>${esc(trunc(t.m.text, 46))}</small></div>${t.un ? '<i class="bd">' + t.un + '</i>' : ''}</button>`).join('') || '<p class="muted">Sin mensajes todavía.</p>'}</div>
    <div class="wcard"><h3>${ico('alert', 18)} Notificaciones</h3>${g.notifs.slice(-2).reverse().map(n => `<p class="nt ${n.kind}"><i></i>${esc(trunc(n.text, 70))}</p>`).join('') || '<p class="muted">Todo en calma.</p>'}</div></aside>
   <div class="widgets"><div class="wcard"><h3>Evolución de la intención de voto</h3>${lineChart([{ name: g.defs[g.pid].short, color: g.defs[g.pid].color, pts }], { w: 420, h: 170, fmt: v => f1(v) + '%' })}</div>
    <div class="wcard"><h3>Opinión pública</h3><div class="donwrap">${donut([{ v: fav, color: '#35c46f', label: 'Favorable' }, { v: desf, color: '#e5484d', label: 'Desfavorable' }, { v: indec, color: '#9aa3b5', label: 'Indecisa' }], { size: 130, center: Math.round(fav) + '%' })}<div class="lg">${Object.entries(mood).map(([k, v], i) => `<i style="background:${['#35c46f', '#e5484d', '#9aa3b5'][i]}"></i>${k[0].toUpperCase() + k.slice(1)} ${Math.round(v)}%<br>`).join('')}</div></div></div>
    <div class="wcard"><h3>Relaciones políticas</h3>${rels.map(id => { const r = g.parties[id].rel; return `<div class="rrow">${partyLogo(id, 30) || `<span class="pc" style="background:${g.defs[id].color}">${esc(g.defs[id].short.slice(0, 3))}</span>`}<div class="bar"><i style="width:${50 + r / 2}%;background:${r >= 0 ? 'var(--ok)' : 'var(--bad)'}"></i></div><b class="${r >= 0 ? 'up' : 'down'}">${r > 0 ? '+' : ''}${Math.round(r)}</b></div>`; }).join('')}</div>
    <div class="wcard"><h3>Acciones rápidas</h3><div class="qa"><button data-a="it-open">${ico('mega', 17)} Realizar declaración</button><button data-a="ini-reunion">${ico('users', 17)} Solicitar reunión</button><button data-a="ini-ley">${ico('book', 17)} Proponer iniciativa</button><button data-a="sc-map">${ico('plane', 17)} Viaje / acto público</button></div></div></div></div>`;
}

Object.assign(H, {
  'ini-msg': d => { S.ui.phoneOpen = true; S.ui.phone = { app: 'msg', thread: d.id }; rerender(); },
  'ini-reunion': () => { S.ui.loc = 'negociaciones'; S.ui.hubMode = 'act'; rerender(); },
  'ini-ley': () => { S.ui.tab.cg = 'leyes'; go('congreso'); },
});
