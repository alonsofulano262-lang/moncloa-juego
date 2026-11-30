// ESCALERA DE CARGOS. El cargo se deduce del estado (liderazgo, Gobierno, campaña) o de un nombramiento aceptado
// (portavocías, ministerio). Cada ascenso abre una ceremonia y cambia cosas reales: despacho, exposición mediática,
// peso en unas primarias y riesgos. Los cargos municipales y autonómicos NO están implementados (ver docs/SEGUIMIENTO.md).
import { uid, clamp } from '../util.js';
import { applyFx, story, career, notify, leaderName, playerIsPM, playerInGov } from './model.js';
import { TOPIC } from '../data/topics.js';

const MIN = { economista: 'Economía', abogado: 'Justicia', periodista: 'Portavoz del Gobierno', sindicalista: 'Trabajo', empresario: 'Industria', docente: 'Educación' };
export const RANKS = {
  diputado: { lvl: 1, t: () => 'Diputado en el Congreso', img: 'hemiciclo_congreso', primPlus: 0, office: 'sede' },
  sectorial: { lvl: 2, t: g => `Portavoz de ${(TOPIC[g.post?.topic]?.label || 'área').replace(/^./, c => c.toUpperCase())}`, img: 'sala_prensa_azul', primPlus: 6, office: 'sede',
    gains: ['Te preguntarán por tu área en entrevistas y ruedas de prensa', 'Más seguidores y presencia en los medios'], risks: ['Cada error en tu área se te atribuye a ti'] },
  parlamentario: { lvl: 3, t: () => 'Portavoz parlamentario', img: 'hemiciclo_clasico', primPlus: 12, office: 'lider',
    gains: ['Hablas en nombre del grupo en el pleno', 'Despacho propio en el Congreso', 'Peso real en unas primarias'], risks: ['El líder vigilará que no le hagas sombra'] },
  ministro: { lvl: 4, t: g => `Ministro de ${g.post?.min || 'Gobierno'}`, img: 'despacho_biblioteca', primPlus: 14, office: 'lider', oath: true,
    gains: ['Gestionas un ministerio dentro del Consejo de Ministros', 'Gran exposición pública'], risks: ['Si tu ministerio falla, el presidente puede cesarte'] },
  secretario: { lvl: 5, t: () => 'Secretario general', img: 'sede_interior', office: 'lider',
    gains: ['Diriges el partido: ejecutiva, estrategia y pactos', 'Tu cara es la del partido'], risks: ['Los críticos internos irán a por ti'] },
  vicepresidente: { lvl: 6, t: () => 'Vicepresidente del Gobierno', img: 'rueda_prensa_banderas', office: 'lider', oath: true,
    gains: ['Tu partido forma parte del Gobierno', 'Voz propia en el Consejo de Ministros'], risks: ['Tus votantes te pedirán diferenciarte del socio mayor'] },
  candidato: { lvl: 6, t: () => 'Candidato a la presidencia', img: 'escenario_mitin_noche', office: 'lider',
    gains: ['Cada mitin, debate y entrevista cuenta para las urnas'], risks: ['Una mala noche electoral puede costarte el liderazgo'] },
  presidente: { lvl: 7, t: () => 'Presidente del Gobierno', img: 'moncloa_exterior', office: 'moncloa', oath: true,
    gains: ['Despacho en la Moncloa', 'Consejo de Ministros, presupuestos y leyes', 'Todo el país te mira'], risks: ['El desgaste es diario y la oposición no da tregua'] },
};
/** Cargo actual, deducido del estado. */
export function postOf(g) {
  const P = g.player;
  if (playerIsPM(g)) return 'presidente';
  if (P.leaderOf && g.campaign?.active) return 'candidato';
  if (P.leaderOf && g.gov.partners?.includes(g.pid)) return 'vicepresidente';
  if (P.leaderOf) return 'secretario';
  return g.post?.id && RANKS[g.post.id] ? g.post.id : 'diputado';
}
export const postTitle = g => { const id = postOf(g); return RANKS[id].t(g); };
export const primariesBonus = g => (P => (P.leaderOf ? 0 : RANKS[postOf(g)]?.primPlus || 0))(g.player);

const SPEECH = {
  humilde: { t: 'Agradecer y pedir paciencia', fx: { trust: 1.2, rep: 0.6 } },
  ambicioso: { t: 'Anunciar que vienes a cambiar las cosas', fx: { mob: 1.5, press: 0.8 } },
  equipo: { t: 'Repartir el mérito con tu equipo', fx: { coh: 1.5 } },
};
/** Comprueba ascensos y ofertas una vez al día. */
export function rankTick(g, r) {
  const R = (g.ranks ||= { cur: postOf(g), hist: [{ id: postOf(g), t: g.t }], offered: {} });
  const now = postOf(g);
  if (now !== R.cur) {
    const up = RANKS[now].lvl >= RANKS[R.cur].lvl;
    R.hist.push({ id: now, t: g.t }); const prev = R.cur; R.cur = now;
    if (up) g.pending.push({ id: uid(), kind: 'cargo', post: now, prev, title: RANKS[now].t(g) });
    career(g, `${up ? 'Asumes el cargo' : 'Dejas de ser'} ${RANKS[up ? now : prev].t(g)}`, 'cargo');
  }
  if (g.post?.id === 'ministro' && !g.player.leaderOf && (!playerInGov(g) || (g.player.pop < 33 && r.chance(0.05)))) {
    const out = playerInGov(g) ? 'El presidente te cesa: tu gestión se ha convertido en un problema para el Gobierno.' : 'Tu partido sale del Gobierno y dejas el ministerio.';
    g.post = { id: 'parlamentario', t: g.t }; applyFx(g, { rep: -3, press: 2 }); g.pending.push({ id: uid(), kind: 'noticia', title: 'Fuera del Gobierno', text: out }); return;
  }
  if (g.pending.length) return;
  const P = g.player, lead = leaderName(g, g.pid), days = g.t - (R.hist[R.hist.length - 1]?.t ?? g.t);
  const offer = (id, extra, text) => {
    if (R.offered[id] && g.t - R.offered[id] < 60) return false;
    R.offered[id] = g.t;
    g.pending.push({ id: uid(), kind: 'oferta', post: id, extra, from: lead, text });
    notify(g, `${lead} quiere verte: te propone un cargo`, 'urgent'); return true;
  };
  if (P.leaderOf) return;
  if (now === 'diputado' && days >= 12 && (P.rep >= 52 || P.pop >= 42)) {
    const topic = Object.entries(g.issues).sort((a, b) => b[1].sal - a[1].sal)[0][0];
    offer('sectorial', { topic }, `«Te has ganado un sitio. Quiero que seas nuestra voz en ${TOPIC[topic].label}. Saldrás mucho en los medios: no me falles.»`);
  } else if (now === 'sectorial' && days >= 25 && P.cred >= 55 && P.rep >= 55) {
    offer('parlamentario', {}, '«El grupo necesita a alguien que dé la cara en el pleno cada semana. He pensado en ti. Es un cargo con mucha visibilidad… y mucha presión.»');
  } else if ((now === 'sectorial' || now === 'parlamentario') && playerInGov(g) && days >= 20 && P.rep >= 58) {
    const min = MIN[P.profile?.career] || 'Política Territorial';
    offer('ministro', { min }, `«Te quiero en el Gobierno, al frente de ${min}. Es un honor y una trampa: cada problema de tu ministerio llevará tu nombre.»`);
  }
}
/** Respuesta a una oferta de cargo. */
export function answerOffer(g, p, yes) {
  g.pending = g.pending.filter(x => x.id !== p.id);
  if (!yes) { applyFx(g, { cred: 0.5, coh: -0.8 }); story(g, `${g.player.name} rechaza un cargo y mantiene un perfil propio`, { type: 'player', w: 0.8, party: g.pid }); return { title: 'Rechazas el cargo', text: 'Mantienes tu independencia. En la dirección no a todos les ha gustado.', fx: { cred: 0.5, coh: -0.8 } }; }
  g.post = { id: p.post, t: g.t, ...(p.extra || {}) };
  return null; // la ceremonia la abre rankTick al cambiar el cargo
}
/** Discurso de la ceremonia de nombramiento. */
export function takeOffice(g, p, k) {
  g.pending = g.pending.filter(x => x.id !== p.id);
  const S = SPEECH[k] || SPEECH.humilde, P = g.player, lvl = RANKS[p.post].lvl;
  applyFx(g, S.fx); P.followers = Math.round((P.followers || 0) * (1 + lvl * 0.04));
  P.press = clamp((P.press || 0) + lvl * 0.8, 0, 100); // más cargo, más foco
  story(g, `${P.name}, ${RANKS[p.post].t(g).toLowerCase()}: «${S.t}»`, { type: 'player', tone: 0.3, w: 1.4, party: g.pid });
  return { title: RANKS[p.post].t(g), text: 'Empieza una etapa distinta. Más poder, más foco, más riesgo.', fx: S.fx };
}
export const SPEECHES = SPEECH;
