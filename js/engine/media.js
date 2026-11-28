// Medios simulados: portadas, titulares según línea editorial. Siempre rotulados como ficticios.
import { hash, fmtDate } from '../util.js';
import { OUTLETS, HEAD } from '../data/content.js';
import { TOPIC } from '../data/topics.js';

const pickBy = (arr, seed) => arr[seed % arr.length];

export function frontPages(g) {
  const recent = g.stories.filter(s => g.t - s.t <= 5);
  const score = s => s.w * (1 - (g.t - s.t) * 0.14);
  const sorted = recent.slice().sort((a, b) => score(b) - score(a));
  const main = sorted[0] || { title: 'Jornada tranquila en la política nacional', type: 'event', w: 0.3, tone: 0, party: g.pid };
  const side = sorted.slice(1, 4);
  const pd = g.defs[g.pid];
  return OUTLETS.map(o => {
    const sp = main.party && g.defs[main.party] ? g.defs[main.party].ideo[0] : pd.ideo[0];
    const af = Math.abs(o.ideo - sp);
    const st = af < 0.5 ? 'f' : af > 0.9 ? 'c' : 'n';
    const seed = hash(o.id + g.t + main.title);
    let head = main.title;
    const sub = main.topic ? TOPIC[main.topic]?.label : null;
    const fill = (tpl, extra = {}) => tpl.replace(/\{P\}/g, g.defs[main.party || g.pid].short).replace(/\{q\}/g, main.title.replace(/^.*«|».*$/g, '').slice(0, 60)).replace(/\{topic\}/g, sub || 'actualidad').replace(/\{E\}/g, main.title).replace(/\{x\}/g, main.x || '').replace(/\{d\}/g, main.d || '');
    if (main.type === 'player' || main.type === 'debate') head = fill(pickBy(((main.tone || 0) >= 0 ? HEAD.playerGood : HEAD.playerBad)[st], seed));
    else if (main.type === 'pollUp') head = fill(pickBy(HEAD.pollUp[st], seed));
    else if (main.type === 'pollDown') head = fill(pickBy(HEAD.pollDown[st], seed));
    else if (main.type === 'govWear') head = fill(pickBy(HEAD.govWear[st], seed));
    else if (main.type === 'event') head = fill(pickBy(HEAD.event[st], seed));
    const opinion = st === 'c' ? 'Editorial: «Es hora de rendir cuentas»' : st === 'f' ? 'Editorial: «Defendamos lo avanzado»' : 'Análisis: «Lo que cambia y lo que no»';
    return { outlet: o, head, st, side: side.map(s => s.title).slice(0, 2), opinion, day: fmtDate(g.t, true) };
  });
}
