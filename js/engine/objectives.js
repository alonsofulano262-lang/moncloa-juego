// Objetivos dinámicos: qué conviene hacer ahora, calculado solo con el estado real de la partida (sin guiones fijos).
import { fmtDate, fmtTime, clamp, f1 } from '../util.js';
import { eName } from './time.js';
import { unreadCount } from './phone.js';

export function objectives(g) {
  const out = [], P = g.player, S0 = g.parties[g.pid];
  const nx = g.elections.next[0], days = nx ? Math.max(0, nx.t - g.t) : null;
  const ranked = Object.keys(g.parties).sort((a, b) => g.parties[b].poll - g.parties[a].poll), first = ranked[0];
  if (nx) {
    if (first !== g.pid) { const gap = g.parties[first].poll - S0.poll; out.push({ id: 'elec', pr: 50 + (days < 120 ? 20 : 0), t: `Superar a ${g.defs[first].short} (${f1(gap)} pts) antes de ${eName(nx.type).toLowerCase()}`, sub: `${days} días · estás en el ${f1(S0.poll)}%`, prog: clamp(1 - gap / 12, 0, 1), k: 'view:encuestas' }); }
    else { const lead = S0.poll - g.parties[ranked[1]].poll; out.push({ id: 'elec', pr: 45, t: `Mantener la primera plaza hasta ${eName(nx.type).toLowerCase()}`, sub: `${days} días · ventaja de ${f1(lead)} pts`, prog: clamp(lead / 8, 0, 1), k: 'view:encuestas' }); }
  }
  const ag = g.agenda.filter(a => !a.done && a.t === g.t && a.m >= g.m - 30).sort((a, b) => a.m - b.m)[0];
  if (ag) out.push({ id: 'ag', pr: 90, t: `Acude a «${ag.title}» a las ${fmtTime(ag.m)}`, sub: 'Está en tu calendario de hoy', prog: null, k: 'view:agenda' });
  const cr = g.crises.slice().sort((a, b) => b.sev - a.sev)[0];
  if (cr) out.push({ id: 'cr', pr: 100, t: `Contener la crisis «${cr.title}»`, sub: `Gravedad ${Math.round(cr.sev)}/100`, prog: clamp(1 - cr.sev / 100, 0, 1), k: 'loc:crisis' });
  const pr = g.promises.filter(p => p.status === 'pendiente' && p.due - g.t <= 25).sort((a, b) => a.due - b.due)[0];
  if (pr) out.push({ id: 'pr', pr: 70, t: `Cumplir «${pr.text.length > 52 ? pr.text.slice(0, 50) + '…' : pr.text}»`, sub: `Vence ${pr.due <= g.t ? 'ya' : 'el ' + fmtDate(pr.due, true)}`, prog: null, k: 'view:medios' });
  if (g.party.coh < 56) out.push({ id: 'coh', pr: 60, t: 'Calmar al partido', sub: `Cohesión interna ${Math.round(g.party.coh)}%`, prog: clamp(g.party.coh / 80, 0, 1), k: 'view:partido' });
  const un = unreadCount(g); if (un > 0) out.push({ id: 'msg', pr: 55, t: `Responder a ${un} mensaje${un > 1 ? 's' : ''} del móvil`, sub: 'Tus asesores y rivales esperan', prog: null, k: 'phone' });
  if (g.player.leaderOf && !g.campaign.active && !g.stats.rallies && g.t - g.player.startT > 7) out.push({ id: 'mit', pr: 40, t: 'Hacer tu primer mitin para ganar visibilidad', sub: 'Se organiza desde la puerta → Recinto electoral', prog: null, k: 'loc:recinto' });
  if (P.fatigue > 78) out.push({ id: 'fat', pr: 65, t: 'Descansar: tu cansancio es alto', sub: `Cansancio ${Math.round(P.fatigue)}/100 · duerme hasta mañana`, prog: clamp(1 - P.fatigue / 100, 0, 1), k: 'sleep' });
  return out.sort((a, b) => b.pr - a.pr).slice(0, 4);
}
