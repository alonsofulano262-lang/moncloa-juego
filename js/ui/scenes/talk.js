// DialogueSystem: escena de conversación estilo aventura gráfica. Retratos sobre el escenario, cuadro de diálogo inferior
// con animación de escritura, 3–5 respuestas, respuesta libre, historial, terminar y síntesis de voz genérica opcional.
import { S, act, toast, rerender } from '../../state.js';
import { H, spend, openScene, closeScene } from '../core.js';
import { esc, gtxt, isFem } from '../../util.js';
import { openTalk, playMove, suggest, INTENTS } from '../../engine/talk.js';
import { OFFERS } from '../../engine/congress.js';
import { advance } from '../../engine/time.js';
import { photoBg, btn } from '../components.js';
import { portrait, ico, cutUrl } from '../art.js';
import { figure, hasFigure, exprFromMood } from '../characters.js';
const SIT = new Set(['negociaciones', 'sede', 'moncloa', 'ministerios', 'crisis', 'campana', 'zarzuela', 'tv', 'radio']);
const fig = (name, color, mood, speaking, jump, sit) => (hasFigure(name, 'body') ? figure(name, { view: 'body', act: 'talk', expr: exprFromMood(mood * 100, jump), speaking, color, height: 600, outfit: 'formal', seated: sit }) : cutUrl(name) ? `<img class="cutfig tx-cut" src="${cutUrl(name)}" alt="">` : `<div class="tx-bust"><span style="background:${color}"></span>${portrait(name, color, { size: 230, mood, ring: false })}</div>`);
import { LOC } from '../../engine/world.js';
import { leaderName } from '../../engine/model.js';

const BG = { congreso: 'pasillo_institucional', senado: 'senado_sala', tv: 'camara_estudio', radio: 'radio_vacia', sede: 'sala_reuniones', moncloa: 'despacho_presidencial', ministerios: 'despacho_biblioteca', negociaciones: 'sala_negociaciones', crisis: 'sala_crisis', calle: 'ayuntamiento_plaza', prensa: 'sala_prensa_azul', campana: 'centro_campana', zarzuela: 'pasillo_institucional' };

export function openTalkScene(g, r, tg, intent) {
  const T = openTalk(g, r, tg, intent);
  advance(g, r, 15, { stop: false });
  const loc = S.ui.loc || 'sede';
  openScene({ kind: 'talk', T, bg: BG[loc] || 'sala_reuniones', sug: suggest(g, r, T), hist: false, offerOpen: false });
}
const attitude0 = m => (m < -40 ? 'Hostil' : m < -15 ? 'Molesto/a' : m < 15 ? 'Reservado/a' : m < 45 ? 'Receptivo/a' : 'Entusiasta');
const attitude = (m, name) => gtxt(attitude0(m), isFem(name));

export function talkView(g) {
  const sc = S.scene, T = sc.T, tg = T.tg;
  const lastIdx = T.log.length - 1, last = T.log[lastIdx];
  const speaker = last.who === 'npc' ? tg.name : 'Tú';
  const dots = Array.from({ length: 5 }, (_, i) => `<i class="${i < T.patience ? 'on' : ''}"></i>`).join('');
  const letters = 'ABCDE';
  let panel;
  if (T.over) {
    const R = T.result;
    panel = `<div class="tres ${R.kind}"><h3>${{ acuerdo: 'Buen resultado', parcial: 'Resultado a medias', fracaso: 'Mal resultado', neutral: 'Sin consecuencias claras' }[R.kind]}</h3><p>${esc(R.text)}</p><div class="row end">${btn('Salir', 'tk-close', {}, { cls: 'primary' })}</div></div>`;
  } else if (sc.offerOpen) {
    panel = `<div class="offerrow"><p>¿Qué ofreces?</p>${OFFERS.map(o => `<button class="chip btnchip" data-a="tk-offer" data-k="${o.id}">${esc(o.label)}</button>`).join('')}${btn('Atrás', 'tk-back', {}, { cls: 'mini' })}</div>`;
  } else {
    panel = `<div class="resp">${sc.sug.map((s, i) => `<button class="rsp" data-a="tk-sug" data-i="${i}"><b>${letters[i]}</b><span>${esc(s.text)}</span></button>`).join('')}</div>
      <div class="free"><input data-b="tk.free" value="${esc(S.ui.f['tk.free'] || '')}" placeholder="Escribe tu propia respuesta…">${btn('Decir', 'tk-free', {}, { cls: 'primary' })}${btn('Terminar la conversación', 'tk-end', {}, { cls: 'mini' })}</div>`;
  }
  const fT = t => gtxt(t, isFem(tg.name));
  const npcText = last.who === 'npc' ? `<p class="tw" data-key="${T.id}-${lastIdx}" data-say="1" data-full="${esc(fT(last.text))}">${S.settings.anim ? '' : esc(fT(last.text))}</p>` : `<p>${esc(fT(T.log.filter(l => l.who === 'npc').slice(-1)[0]?.text || ''))}</p>`;
  const hist = sc.hist ? `<div class="histbox">${T.log.map(l => `<p class="${l.who}"><b>${l.who === 'npc' ? esc(tg.name.split(' ')[0]) : 'Tú'}:</b> ${esc(l.text)}</p>`).join('')}</div>` : '';
  const sit = SIT.has(S.ui.loc || 'sede');
  const sugs = sc.sug.slice(0, 4);
  panel = panel.replace(/<div class="resp">[\s\S]*?<\/div>\s*(?=<div class="free">)/, `<div class="resp">${sugs.map((s, i) => `<button class="rsp" data-a="tk-sug" data-i="${i}"><b>${letters[i]}</b><span>${esc(s.text)}</span></button>`).join('')}</div>`);
  return `<div class="scene talkx ${sit ? 'sit' : ''}">${photoBg(sc.bg)}
   <div class="tx-who ${last.who === 'npc' ? 'speak' : ''}">${fig(tg.name, tg.color, T.mood / 100, last.who === 'npc', T.lastD || 0, sit)}${sit ? '<i class="tx-table"></i>' : ''}</div>
   <div class="tx-top"><span class="chip">${attitude(T.mood, tg.name)}</span><span class="pat" title="Paciencia">${dots}</span><button class="mini" data-a="tk-hist">${sc.hist ? 'Ocultar historial' : 'Historial'}</button></div>
   <div class="tx-dlg"><div class="dname"><span class="spk"></span><b>${esc(speaker)}</b><small>${last.who === 'npc' ? esc(tg.role) : esc(leaderName(g, g.pid))}</small></div>${npcText}${hist}${panel}</div></div>`;
}

Object.assign(H, {
  'tk-sug': d => act((g, r) => {
    const sc = S.scene, s = sc.sug[+d.i];
    if (s.move === 'ofrecer') playMove(g, r, sc.T, 'ofrecer', { offer: s.offer }); else playMove(g, r, sc.T, s.move);
    sc.log; sc.sug = suggest(g, r, sc.T); advance(g, r, 8, { stop: false });
  }),
  'tk-hist': () => { S.scene.hist = !S.scene.hist; rerender(); },
  'tk-back': () => { S.scene.offerOpen = false; rerender(); },
  'tk-offer': d => act((g, r) => { S.scene.offerOpen = false; playMove(g, r, S.scene.T, 'ofrecer', { offer: d.k }); S.scene.sug = suggest(g, r, S.scene.T); }),
  'tk-free': () => act((g, r) => { const t = (S.ui.f['tk.free'] || '').trim(); if (t.length < 3) { toast('Escribe algo.', 'warn'); return; } S.ui.f['tk.free'] = ''; playMove(g, r, S.scene.T, 'libre', { text: t }); S.scene.sug = suggest(g, r, S.scene.T); }),
  'tk-end': () => act((g, r) => { playMove(g, r, S.scene.T, 'irse'); }),
  'tk-close': () => closeScene(),
});
