// Gestión interna del partido: afiliados, ejecutiva, corrientes, financiación, congresos y primarias.
import { primariesBonus } from '../../engine/ranks.js';
import { S, act, toast } from '../../state.js';
import { H } from '../core.js';
import { esc, f1, fmtDate, fmtK, fmtN, clamp } from '../../util.js';
import { applyFx, career, notify } from '../../engine/model.js';
import { advance } from '../../engine/time.js';
import { loseLeadership, resolveLeadership } from '../../engine/events.js';
import { backdrop, panel, bar, btn, stat, chip, avatar } from '../components.js';

const COSTS = { afil: 40, juv: 25, sede: 60, don: 0, cong: 120, prim: 30 };
export function partidoView(g) {
  const P = g.player, par = g.party, d = g.defs[g.pid];
  const cd = g.t - par.lastCongress;
  const A = (id, ic, n, desc, cost, dis = false, extra = '') => `<button class="act" data-a="pt" data-id="${id}" ${dis ? 'disabled' : ''}><span class="ai">${ic}</span><b>${n}</b><small>${desc}</small><em>${cost}${extra}</em></button>`;
  const acts = [
    A('afil', '🧾', 'Campaña de afiliación', 'Sube afiliados y movilización.', fmtK(COSTS.afil), par.budget < COSTS.afil),
    A('juv', '🎒', 'Reforzar juventudes', 'Cantera de futuros cuadros.', fmtK(COSTS.juv), par.budget < COSTS.juv),
    A('sede', '🏠', 'Abrir una sede local', 'Presencia territorial.', fmtK(COSTS.sede), par.budget < COSTS.sede),
    A('don', '🍽️', 'Cena con donantes', 'Ingresos rápidos, riesgo de polémica.', '+ ingresos'),
    A('cong', '🏛️', 'Congreso federal', 'Refunda apoyos. Riesgo si hay descontento.', fmtK(COSTS.cong), par.budget < COSTS.cong || cd < 300, cd < 300 ? ' · en ' + (300 - cd) + ' d' : ''),
    A('int', '🤲', 'Integrar a los críticos', 'Cede espacio: sube cohesión, baja tu margen.', '1 día'),
    A('pur', '✂️', 'Depurar a los críticos', 'Disciplina a costa de ruido.', 'riesgo'),
    A('prim', P.leaderOf ? '🗳️' : '🥇', P.leaderOf ? 'Convocar primarias' : 'Optar a las primarias', P.leaderOf ? 'Blinda tu liderazgo con un voto.' : 'Disputa el liderazgo al actual líder.', fmtK(COSTS.prim), par.budget < COSTS.prim),
  ];
  return `<div class="hero short">${backdrop('sede', d.color)}<div class="hero-t"><h1>${esc(d.name)}</h1><p>${P.leaderOf ? 'Eres el líder del partido' : `Líder actual: ${esc(d.leader)} — tú eres diputado`}</p></div></div>
  <div class="grid3">${panel('Militancia', stat('Afiliados', fmtN(par.members)) + stat('Juventudes', fmtN(par.youth)) + stat('Sedes', par.hqs) + `<small class="muted">Cohesión interna</small>${bar(par.coh, { color: par.coh < 45 ? 'var(--bad)' : 'var(--ok)' })}<small class="muted">Apoyo al liderazgo: ${Math.round(par.leaderSup)}%</small>${bar(par.leaderSup)}`)}
  ${panel('Financiación', stat('Presupuesto', fmtK(par.budget), { color: par.budget < 0 ? 'var(--bad)' : '' }) + stat('Ingresos mensuales', fmtK(par.income)) + stat('Equipo (coste/mes)', fmtK(g.team.filter(t => t.hired).reduce((s, t) => s + t.cost, 0))) + '<p class="muted">Las reservas de campaña salen de aquí.</p>')}
  ${panel('Corrientes ideológicas', par.factions.map(f => `<div class="ab"><span>${esc(f.name)}</span>${bar(f.sup, { color: f.id === 'cr' ? 'var(--bad)' : f.id === 'rn' ? '#7aa2ff' : 'var(--gold)' })}<b>${Math.round(f.sup)}%</b></div>`).join('') + `<div class="rival-box"><b>${esc(par.rival.name)}</b> aspira a tu puesto<br>${bar(par.rival.sup, { color: 'var(--bad)' })}<small>Apoyo interno ${Math.round(par.rival.sup)}%</small></div>`)}</div>
  <div class="cols2">${panel('Comité ejecutivo', par.exec.map(e => `<div class="exe">${avatar(e.who, '#556', 34)}<div><b>${esc(e.who)}</b><small>${esc(e.n)}</small></div><div class="ex2"><small>Lealtad</small>${bar(e.loy, { color: e.loy < 50 ? 'var(--bad)' : 'var(--ok)' })}</div></div>`).join(''))}
  ${panel('Acciones del partido', `<div class="acts">${acts.join('')}</div>${g.flags.exLeader ? `<p class="muted">Perdiste el liderazgo el ${fmtDate(g.flags.exLeader)}.</p>` : ''}`)}</div>`;
}

Object.assign(H, {
  pt: d => act((g, r) => {
    const par = g.party, P = g.player;
    const spend = c => { par.budget -= c; advance(g, r, 90, { stop: false }); };
    switch (d.id) {
      case 'afil': spend(COSTS.afil); applyFx(g, { members: par.members * 0.03, mob: 1.5, coh: 0.5, fat: 2 }); toast('Campaña de afiliación en marcha: sube la militancia.', 'good'); break;
      case 'juv': spend(COSTS.juv); par.youth = Math.round(par.youth * 1.08); applyFx(g, { mob: 1, rep: 0.3 }); toast('Las juventudes crecen.', 'good'); break;
      case 'sede': spend(COSTS.sede); par.hqs++; applyFx(g, { mob: 0.6, members: 150 }); toast('Nueva sede abierta.', 'good'); break;
      case 'don': { advance(g, r, 120, { stop: false }); const risk = r.chance(0.22); par.budget += 100 + Math.round(r.range(0, 80)); if (risk) { applyFx(g, { rep: -2, press: 4, cred: -1.5 }); toast('La cena con donantes genera polémica.', 'bad'); } else { applyFx(g, { rep: -0.3 }); toast('Cena fructífera: entran fondos.', 'good'); } break; }
      case 'cong': { spend(COSTS.cong); par.lastCongress = g.t; const win = par.leaderSup + r.norm() * 8 > 45 + par.rival.sup * 0.3; if (win) { par.rival.sup = clamp(par.rival.sup - 20); applyFx(g, { coh: 7, rep: 2, mob: 2 }); S.ui.result = { title: 'Congreso federal', text: 'Sales reforzado del congreso: tu liderazgo se consolida.', fx: { coh: 7, rep: 2 }, bad: false }; } else { S.ui.result = { title: 'Congreso federal', text: resolveLeadership(g, r, 'vote'), fx: {}, bad: true }; } break; }
      case 'int': advance(g, r, 480, { stop: false }); applyFx(g, { coh: 3, rep: 0.4 }); par.rival.sup = clamp(par.rival.sup - 8); par.factions[1].sup = clamp(par.factions[1].sup - 4, 5, 60); toast('Integras a los críticos: se calma el ambiente.', 'good'); break;
      case 'pur': advance(g, r, 240, { stop: false }); if (r.chance(0.5)) { applyFx(g, { coh: -2, press: 3, rep: -1 }); par.rival.sup = clamp(par.rival.sup + 8); toast('La depuración abre un frente interno.', 'bad'); } else { par.factions[1].sup = clamp(par.factions[1].sup - 10, 5, 60); par.rival.sup = clamp(par.rival.sup - 10); applyFx(g, { coh: 2, press: 1.5 }); toast('Imposición de disciplina.', 'info'); } break;
      case 'prim': {
        spend(COSTS.prim);
        const mine = 0.3 * par.coh + 0.25 * P.pop + 0.2 * P.cred + 0.15 * P.attrs.carisma + r.norm() * 7;
        const theirs = P.leaderOf ? par.rival.sup + 25 : 62 + g.parties[g.pid].poll * 0.4 - primariesBonus(g);
        if (mine > theirs * 0.8) {
          if (!P.leaderOf) { P.leaderOf = true; P.role = g.gov.party === g.pid ? 'presidente' : 'oposicion'; g.defs[g.pid].leader = P.name; if (g.gov.party === g.pid) g.gov.pm = P.name; career(g, 'Ganas las primarias y asumes el liderazgo del partido.', 'partido'); S.ui.result = { title: 'Primarias', text: '¡Has ganado! Eres el nuevo líder del partido.', fx: { coh: 3, pop: 2 }, bad: false }; applyFx(g, { coh: 3, pop: 2 }); delete g.flags.exLeader; }
          else { par.rival.sup = clamp(par.rival.sup - 25); applyFx(g, { coh: 4, rep: 1.5 }); S.ui.result = { title: 'Primarias', text: 'Tu militancia te respalda con claridad.', fx: { coh: 4, rep: 1.5 }, bad: false }; }
        } else {
          if (P.leaderOf) { loseLeadership(g, r); S.ui.result = { title: 'Primarias', text: 'Pierdes las primarias y el liderazgo.', fx: {}, bad: true }; }
          else { applyFx(g, { rep: -2, coh: -1.5 }); S.ui.result = { title: 'Primarias', text: 'La militancia prefiere al líder actual. Habrá que reconstruir apoyos.', fx: { rep: -2, coh: -1.5 }, bad: true }; }
        }
        break;
      }
    }
  }),
});
