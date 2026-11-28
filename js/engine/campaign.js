// Campañas: actos con coste, duración, asistencia, riesgo y repercusión; editor de eslóganes y programa.
import { clamp, uid, normTxt, fmtN, sum } from '../util.js';
import { PROVS, provById } from '../data/geo.js';
import { TOPIC, TOPICS } from '../data/topics.js';
import { applyFx, story, notify, teamBonus } from './model.js';
import { analyze } from './social.js';

export const ACTS = {
  mitin: { label: 'Mitin', icon: '🎤', cat: 'mitin', cost: 60, mins: 180, risk: 0.16, city: true, desc: 'Gran acto en un pabellón. Moviliza a los tuyos y gana provincia.' },
  acto: { label: 'Acto público', icon: '🏛️', cat: 'afiliados', cost: 15, mins: 120, risk: 0.08, city: true, desc: 'Acto pequeño, barato y con menos riesgo.' },
  visita: { label: 'Visita a una ciudad', icon: '🚌', cat: 'afiliados', cost: 20, mins: 360, risk: 0.1, city: true, desc: 'Un día de calle: mercado, bares y fotos.' },
  afiliados: { label: 'Jornada con afiliados', icon: '🧑‍🤝‍🧑', cat: 'afiliados', cost: 5, mins: 240, risk: 0.05, desc: 'Refuerza la cohesión interna y la militancia.' },
  cartel: { label: 'Campaña de carteles', icon: '🖼️', cat: 'carteles', cost: 80, mins: 60, risk: 0.03, desc: 'Presencia nacional con tu eslogan y colores.' },
  tv: { label: 'Anuncio televisivo', icon: '📺', cat: 'tv', cost: 300, mins: 60, risk: 0.05, desc: 'Spot ficticio en prime time: caro pero masivo.' },
  digital: { label: 'Campaña digital', icon: '📱', cat: 'digital', cost: 50, mins: 45, risk: 0.05, desc: 'Anuncios segmentados y microvídeos.' },
  programa: { label: 'Presentación del programa', icon: '📘', cat: 'afiliados', cost: 10, mins: 120, risk: 0.1, desc: 'Presenta tus propuestas (necesitas al menos 3).' },
};
export const CATS = { mitin: 'Mítines', tv: 'Televisión', digital: 'Digital', carteles: 'Carteles', afiliados: 'Actos y afiliados' };

export function sloganScore(g) {
  const s = normTxt(g.campaign.slogan || '');
  if (!s.trim()) return 0;
  const words = s.trim().split(/\s+/).length;
  let sc = words >= 2 && words <= 7 ? 0.3 : -0.1;
  const A = analyze(g.campaign.slogan);
  const hot = Object.entries(g.issues).sort((a, b) => b[1].sal - a[1].sal).slice(0, 3).map(x => x[0]);
  if (A.topics.some(t => hot.includes(t))) sc += 0.4;
  sc += A.emp * 0.2 - A.insult * 0.4 - A.aggr * 0.1;
  return clamp(sc, -0.5, 1);
}
export function programScore(g) {
  const items = Object.entries(g.campaign.program).filter(([, v]) => v);
  if (!items.length) return 0;
  return sum(items.map(([t, v]) => v * g.issues[t].mood * (0.4 + g.issues[t].sal))) / items.length;
}

export function canAfford(g, act) {
  const A = ACTS[act];
  return (g.campaign.reserve[A.cat] || 0) + Math.max(0, g.party.budget) >= A.cost;
}
function pay(g, A) {
  let c = A.cost;
  const res = Math.min(c, g.campaign.reserve[A.cat] || 0);
  g.campaign.reserve[A.cat] -= res; c -= res;
  g.party.budget -= c;
}
export function setReserve(g, cat, v) {
  const cur = g.campaign.reserve[cat] || 0;
  const delta = v - cur;
  if (delta > 0 && g.party.budget < delta) v = cur + Math.max(0, Math.floor(g.party.budget));
  g.party.budget -= v - cur;
  g.campaign.reserve[cat] = v;
}

/** Ejecuta un acto. Devuelve el informe con asistencia, incidencias y repercusión. */
export function runAct(g, r, actId, provId = null) {
  const A = ACTS[actId], P = g.player, prov = provId ? provById[provId] : null;
  pay(g, A);
  g.campaign.dayActs++;
  const tm = 1 + teamBonus(g, 'Campaña') * 0.2;
  let att = 0, notes = [], mult = 1;
  const fatigueEff = 1 - clamp((P.fatigue - 60) / 120, 0, 0.35);
  if (A.city && prov) {
    const base = actId === 'mitin' ? 2500 : actId === 'acto' ? 400 : 900;
    att = Math.round(base * (0.35 + prov.urb * 0.9) * (0.6 + P.mob / 100) * (0.8 + prov.el / 4000) * (0.85 + r.next() * 0.3));
    const rain = r.chance(0.18);
    if (rain) { att = Math.round(att * 0.72); notes.push('La lluvia reduce la asistencia.'); mult *= 0.9; }
  }
  let incident = null;
  if (r.chance(A.risk * (1 + P.fatigue / 150))) {
    incident = r.pick([
      { k: 'protesta', text: 'Un grupo de manifestantes interrumpe el acto.', fx: { press: 2.5, trust: -0.6, mob: 0.8 } },
      { k: 'organizativo', text: 'Problemas de megafonía y organización deslucen el acto.', fx: { rep: -1, pop: -0.5 } },
      { k: 'gaffe', text: 'Un desliz del candidato se hace viral.', fx: { cred: -1.5, press: 2, pop: -0.7 } },
    ]);
    applyFx(g, incident.fx); mult *= 0.7; notes.push(incident.text);
  }
  const sl = sloganScore(g);
  const out = { act: actId, prov: prov?.n || null, att, incident, notes, fx: {} };
  const q = mult * tm * fatigueEff * (1 + sl * 0.2) * (g.campaign.active ? 1 : 0.55);
  if (actId === 'mitin' || actId === 'acto' || actId === 'visita') {
    const reach = att / 3000;
    const gain = clamp(0.012 + reach * 0.03, 0.005, 0.1) * q;
    g.campaign.prov[provId] = clamp((g.campaign.prov[provId] || 0) + gain, 0, 0.18);
    out.fx = { mob: 1.2 * q + reach, pop: 0.6 * q, poll: 0.04 * q * (1 + reach), fat: actId === 'visita' ? 6 : 4, sat: 3 };
    g.stats.rallies++;
    story(g, `Mitin de ${g.defs[g.pid].short} en ${prov.n}: ${fmtN(att)} asistentes`, { type: 'player', tone: 0.4, w: 0.7, party: g.pid });
  } else if (actId === 'afiliados') { out.fx = { coh: 3.5 * q, mob: 1.5 * q, members: 300, fat: 3 }; }
  else if (actId === 'cartel') {
    const sc = sloganScore(g);
    out.fx = { mob: 1.5 * q + sc, pop: 0.5 * q + sc * 0.6, poll: 0.05 * q, sat: 1.5 };
    for (const p of PROVS) g.campaign.prov[p.id] = clamp((g.campaign.prov[p.id] || 0) + 0.004 * q, 0, 0.18);
  } else if (actId === 'tv') { out.fx = { pop: 1.6 * q, poll: 0.14 * q, sat: 6, mob: 0.6 }; for (const p of PROVS) g.campaign.prov[p.id] = clamp((g.campaign.prov[p.id] || 0) + 0.006 * q, 0, 0.18); }
  else if (actId === 'digital') { out.fx = { pop: 0.9 * q, poll: 0.07 * q, mob: 1.5 * q, sat: 2 }; P.followers = Math.round(P.followers * (1 + 0.01 * q)); }
  else if (actId === 'programa') {
    const items = Object.entries(g.campaign.program).filter(([, v]) => v);
    if (items.length < 3) { out.notes.push('Programa con menos de 3 medidas: la presentación es débil.'); out.fx = { cred: -1, press: 1 }; }
    else {
      const sc = programScore(g);
      out.fx = { cred: 1.5 + sc * 2, pop: 1 + sc * 2, trust: 1, press: sc < 0 ? 1.5 : -0.5, fat: 2 };
      for (const [t, v] of items) if (!g.promises.some(p => p.source === 'programa' && p.topic === t && p.status === 'pendiente')) g.promises.push({ id: uid(), text: `Programa electoral: ${v > 0 ? 'más' : 'menos'} actuación pública en ${TOPIC[t].label}`, topic: t, t: g.t, due: g.t + 400, status: 'pendiente', source: 'programa' });
      out.notes.push(`Quedan registradas ${items.length} promesas del programa.`);
    }
  }
  applyFx(g, out.fx);
  return out;
}
