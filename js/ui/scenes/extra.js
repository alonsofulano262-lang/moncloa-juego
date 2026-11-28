// Consejo de Ministros (ministros que pueden maquillar la realidad) y televisión interactiva con canales de distinta línea editorial.
import { S, act, toast, rerender } from '../../state.js';
import { H, spend, openScene, closeScene } from '../core.js';
import { esc, clamp, trunc, fmtDate } from '../../util.js';
import { applyFx, career } from '../../engine/model.js';
import { AREA_DEF, dismissMinister } from '../../engine/gov.js';
import { frontPages } from '../../engine/media.js';
import { backdrop, btn } from '../components.js';
import { portrait, ico } from '../art.js';
import { fxChips } from '../shell.js';

// ---------- Consejo de Ministros ----------
export function startConsejo(g, r) {
  spend(g, r, 90);
  const areas = Object.keys(g.gov.areas).sort((a, b) => g.gov.areas[a].sat - g.gov.areas[b].sat).slice(0, 3);
  const items = areas.map(a => {
    const m = g.gov.ministers[a], real = g.gov.areas[a].sat;
    const spin = r.chance(0.4) ? r.int(8, 16) : r.int(-4, 5); // algunos ministros adornan la realidad
    return { area: a, name: m.name, skill: m.skill, claim: clamp(real + spin), spin: spin > 6, res: null, probed: false };
  });
  openScene({ kind: 'consejo', items, i: 0 });
}
export function consejoView(g) {
  const sc = S.scene, it = sc.items[sc.i], done = sc.i >= sc.items.length;
  let body;
  if (done) body = `<h2>Consejo concluido</h2><p class="lead">Resumen de las decisiones:</p>${sc.items.map(x => `<p><b>${esc(AREA_DEF[x.area].n)}:</b> ${esc(x.res)}</p>`).join('')}<div class="row end">${btn('Levantar la sesión', 'cs2-close', {}, { cls: 'primary' })}</div>`;
  else if (it.res) body = `<p class="lead">${esc(it.res)}</p><div class="row end">${btn('Siguiente punto', 'cs2-next', {}, { cls: 'primary' })}</div>`;
  else body = `<div class="minrow">${portrait(it.name, '#7a4fb5', { size: 96, mood: it.spin ? 0.9 : 0 })}<div><h3>${esc(it.name)} — ${esc(AREA_DEF[it.area].n)}</h3><p class="quote">«La situación de mi departamento es buena: ${Math.round(it.claim)}/100 de satisfacción. Solo necesitamos mantener el rumbo.»</p>${it.probed ? `<p class="warnb">Tras pedir datos: la satisfacción real es ${Math.round(g.gov.areas[it.area].sat)}/100${it.spin ? ' (el ministro la había maquillado)' : ''}.</p>` : '<p class="muted">Un ministro puede ser optimista... o pintar la realidad. Puedes pedir datos reales.</p>'}</div></div>
    <div class="opts"><button class="opt" data-a="cs2" data-k="plan">Aprobar un plan de choque (coste fiscal)</button><button class="opt" data-a="cs2" data-k="datos" ${it.probed ? 'disabled' : ''}>Pedir los datos reales al ministro</button><button class="opt" data-a="cs2" data-k="rumbo">Mantener el rumbo</button><button class="opt" data-a="cs2" data-k="cesar">Destituir al ministro</button></div>`;
  return `<div class="scene">${backdrop('despacho', '#7a4fb5')}<div class="sc-ui"><div class="sc-top"><b>Consejo de Ministros</b><span>Moncloa · punto ${Math.min(sc.i + 1, sc.items.length)}/${sc.items.length}</span></div><div class="sc-body">${body}</div></div></div>`;
}

// ---------- Televisión interactiva ----------
const CH = [
  { id: 'nacionaltv', n: 'Nacional TV', style: 'Informativo sobrio', slant: 0, c: '#4a6a8a' },
  { id: 'canal24', n: 'Canal 24 Noticias', style: 'Última hora y sensacionalismo', slant: 1, c: '#d98b1a' },
  { id: 'pulso', n: 'Pulso TV', style: 'Tertulia ágil y joven', slant: -1, c: '#e0457b' },
];
export function startTVViewer(g, r) { spend(g, r, 10); openScene({ kind: 'tvv', ch: 0, say: false }); }
export function tvView(g) {
  const sc = S.scene, ch = CH[sc.ch], pages = frontPages(g), pg = pages.find(p => p.outlet.id === ch.id) || pages[0];
  const heads = g.stories.slice(-6).reverse();
  const anchor = ch.slant === 1 ? 'ÚLTIMA HORA' : ch.slant === -1 ? 'TERTULIA' : 'INFORMATIVO';
  return `<div class="scene tvv" style="--c:${ch.c}">${backdrop('plato', ch.c)}<div class="sc-ui"><div class="sc-top"><b>${esc(ch.n)}</b><span>${esc(ch.style)} · contenido ficticio de la simulación</span><div class="dots2">${CH.map((c, i) => `<button class="mini ${i === sc.ch ? 'on' : ''}" data-a="tv-ch" data-i="${i}">${i + 1}</button>`).join('')}</div></div>
   <div class="tvscreen"><div class="lowerthird"><span class="tagtv">${anchor}</span><h2>${esc(pg.head)}</h2></div><div class="tvbody">${heads.slice(0, 3).map(s => `<p>• ${esc(s.title)}</p>`).join('')}</div><div class="marq"><div>${heads.map(s => esc(s.title)).join('  ●  ') || 'Sin noticias destacadas.'}  ●  ${g.trends.map(t => esc(t.tag)).join('  ●  ')}</div></div></div>
   <div class="row end">${btn(sc.say ? 'Detener voz' : 'Leer titular en voz alta', 'tv-say', {}, { cls: 'mini' })}${btn('Apagar', 'tv-off', {}, { cls: 'primary' })}</div></div></div>`;
}

Object.assign(H, {
  cs2: d => act((g, r) => {
    const sc = S.scene, it = sc.items[sc.i], A = g.gov.areas[it.area];
    if (d.k === 'datos') { it.probed = true; spend(g, r, 15); return; }
    if (d.k === 'plan') { const good = r.chance(0.55 + it.skill / 400); A.sat = clamp(A.sat + (good ? 7 : 2)); applyFx(g, { wear: good ? -0.6 : 0.2, econ: { def: 0.05 }, pop: good ? 0.4 : 0 }); it.res = good ? 'El plan de choque funciona mejor de lo esperado.' : 'El plan se aprueba, pero el ministro lo ejecuta con torpeza y el efecto es pobre.'; }
    if (d.k === 'rumbo') { A.sat = clamp(A.sat - (it.spin ? 3 : 0.5)); applyFx(g, { wear: it.spin ? 0.8 : 0.1 }); it.res = it.spin ? 'Mantienes el rumbo… sin saber que la realidad era peor. La situación empeora.' : 'Mantener el rumbo era razonable: nada cambia.'; }
    if (d.k === 'cesar') { dismissMinister(g, it.area); it.res = `Destituyes a ${it.name}. Su sustituto necesita tiempo.`; career(g, `Destituyes a ${it.name} en el Consejo.`, 'gobierno'); }
  }),
  'cs2-next': () => { S.scene.i++; rerender(); }, 'cs2-close': () => closeScene(),
  'tv-ch': d => { S.scene.ch = +d.i; rerender(); },
  'tv-say': () => { const sc = S.scene; sc.say = !sc.say; try { speechSynthesis.cancel(); if (sc.say) { const g = S.g; const t = frontPages(g).find(p => p.outlet.id === CH[sc.ch].id)?.head || 'Sin noticias'; const u = new SpeechSynthesisUtterance(t + '. Contenido ficticio de la simulación.'); u.lang = 'es-ES'; u.onend = () => { sc.say = false; rerender(); }; speechSynthesis.speak(u); } } catch (e) { toast('Tu navegador no ofrece síntesis de voz.', 'warn'); } rerender(); },
  'tv-off': () => { try { speechSynthesis.cancel(); } catch (e) { /* sin voz */ } closeScene(); },
});
