// Gestión interna del partido: afiliados, ejecutiva, corrientes, financiación, congresos y primarias.
import { primariesBonus } from '../../engine/ranks.js';
import { S, act, toast } from '../../state.js';
import { H, go } from '../core.js';
import { esc, f1, fmtDate, fmtK, fmtN, clamp, gtitle } from '../../util.js';
import { applyFx, career, notify } from '../../engine/model.js';
import { advance } from '../../engine/time.js';
import { loseLeadership, resolveLeadership } from '../../engine/events.js';
import { backdrop, panel, bar, btn, stat, chip, avatar } from '../components.js';
import { ico, portrait } from '../art.js';
import { castOf, attitude } from '../../engine/cast.js';
import { postTitle } from '../../engine/ranks.js';


const COSTS = { afil: 40, juv: 25, sede: 60, don: 0, cong: 120, prim: 30 };
export function partidoView(g) {
  const P = g.player, par = g.party, d = g.defs[g.pid], cd = g.t - par.lastCongress;
  const cast = castOf(g).list, post = gtitle(postTitle(g), P.fem);
  const mood = par.coh >= 65 ? ['El partido está unido', 'pos'] : par.coh >= 48 ? ['Hay ruido interno, pero controlado', ''] : par.coh >= 35 ? ['Crece el malestar en las federaciones', 'neg'] : ['El partido está al borde de la rebelión', 'neg'];
  const facCol = { of: '#8A929D', cr: '#C84B4B', rn: '#5B8DB8' };
  const A = (id, ic, n, desc, cost, risk, dis = false, extra = '') => `<button class="pt-a" data-a="pt" data-id="${id}" ${dis ? 'disabled' : ''}>${ico(ic, 18)}<span><b>${n}</b><small>${desc}</small></span><em>${cost}${extra}</em>${risk ? `<i class="rk ${risk[1]}">${risk[0]}</i>` : '<i></i>'}</button>`;
  const acts = [
    A('afil', 'users', 'Campaña de afiliación', 'Más afiliados y movilización', fmtK(COSTS.afil), null, par.budget < COSTS.afil),
    A('juv', 'spark', 'Reforzar juventudes', 'Cantera de futuros cuadros', fmtK(COSTS.juv), null, par.budget < COSTS.juv),
    A('sede', 'home', 'Abrir una sede local', 'Presencia territorial', fmtK(COSTS.sede), null, par.budget < COSTS.sede),
    A('don', 'coffee', 'Cena con donantes', 'Ingresos rápidos', '+ fondos', ['riesgo de polémica', 'neg']),
    A('int', 'hand', 'Integrar a los críticos', 'Sube la cohesión, cedes margen', '1 día', null),
    A('pur', 'x', 'Depurar a los críticos', 'Disciplina a costa de ruido', '4 h', ['puede salir mal', 'neg']),
    A('cong', 'bld', 'Congreso federal', 'Refunda apoyos si llegas fuerte', fmtK(COSTS.cong), ['arriesgado con malestar', 'neg'], par.budget < COSTS.cong || cd < 300, cd < 300 ? ` · en ${300 - cd} d` : ''),
    A('prim', 'flag', P.leaderOf ? 'Convocar primarias' : 'Optar a las primarias', P.leaderOf ? 'Blinda tu liderazgo con un voto' : `Disputa el liderazgo${primariesBonus(g) ? ` (tu cargo suma +${primariesBonus(g)})` : ''}`, fmtK(COSTS.prim), ['te lo juegas todo', 'neg'], par.budget < COSTS.prim),
  ];
  const exec = par.exec.map(e => { const c = cast['x:' + e.who]; const op = c ? c.op : 0; return `<button class="pt-e" data-a="pt-who" data-id="${esc('x:' + e.who)}">${portrait(e.who, d.color, { size: 46, ring: false })}<span><b>${esc(e.who)}</b><small>${esc(e.n)}</small></span><em class="${op < -15 ? 'neg' : op > 15 ? 'pos' : ''}">${esc(attitude(op))}</em><i class="pt-loy" title="Lealtad ${Math.round(e.loy)}"><b style="width:${Math.round(e.loy)}%"></b></i></button>`; }).join('');
  const rv = par.rival, me = Math.round(par.leaderSup);
  return `<div class="pt">
   <header class="pt-h" style="--c:${d.color}"><div><small class="ds-kick">${esc(d.short)} · Sede federal</small><h2>${esc(d.name)}</h2><p>${esc(P.name)} · ${esc(post)}${P.leaderOf ? '' : ` · Líder: ${esc(d.leader)}`}</p></div>
     <div class="pt-k"><span><small>Cohesión</small><b class="${par.coh < 45 ? 'neg' : ''}">${Math.round(par.coh)}</b></span><span><small>Apoyo al liderazgo</small><b>${me}%</b></span><span><small>Afiliados</small><b>${fmtN(par.members)}</b></span><span><small>Caja</small><b class="${par.budget < 0 ? 'neg' : ''}">${fmtK(par.budget)}</b><em>+${fmtK(par.income)}/mes</em></span></div></header>
   <section class="pt-bal"><h3>Equilibrio interno</h3><p class="pt-mood ${mood[1]}">${mood[0]}</p>
     <div class="pt-fac">${par.factions.map(f => `<i style="width:${Math.max(4, f.sup)}%;background:${facCol[f.id] || '#8A929D'}" title="${esc(f.name)} ${Math.round(f.sup)}%"><span>${esc(f.name)} ${Math.round(f.sup)}%</span></i>`).join('')}</div>
     <div class="pt-duel"><div><small>${P.leaderOf ? 'Tú' : esc(d.leader)}</small><b>${me}%</b></div><i><b style="width:${me}%"></b><em style="left:${clamp(100 - rv.sup, 0, 100)}%"></em></i><div class="r"><small>${esc(rv.name)}</small><b>${Math.round(rv.sup)}%</b></div></div>
     <small class="muted">${esc(rv.name)} lidera a los críticos. ${rv.sup > 35 ? 'Ya tiene apoyos para forzar un congreso.' : 'Por ahora no tiene fuerza para desafiarte.'}</small></section>
   <section class="pt-ex"><h3>Comité ejecutivo</h3><p class="muted">Pulsa en alguien para ver su ficha y lo que recuerda de ti.</p>${exec}</section>
   <section class="pt-acts"><h3>Decisiones de partido</h3>${acts.join('')}${g.flags.exLeader ? `<p class="muted">Perdiste el liderazgo el ${fmtDate(g.flags.exLeader)}.</p>` : ''}</section>
  </div>`;
}

Object.assign(H, {
  'pt-who': d => { S.ui.dossier = d.id; go('asesores'); },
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
