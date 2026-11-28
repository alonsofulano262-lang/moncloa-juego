// Ejecuta varias estrategias de juego y resume métricas de diversión y errores.
// Uso: node tools/bot/suite.mjs --out DIR [--url URL] [--steps 100]
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const out = arg('out', 'out/suite'), url = arg('url', 'http://localhost:8765/index.html'), steps = arg('steps', '100');
const here = path.dirname(new URL(import.meta.url).pathname);
const runs = [['primera', 1], ['ultima', 2], ['aleatoria', 3], ['aleatoria', 4], ['cauta', 5]];
fs.mkdirSync(out, { recursive: true });
const summary = { url, at: new Date().toISOString(), runs: [] };
for (const [strategy, seed] of runs) {
  if (fs.existsSync(path.join(here, '../../STOP')) || fs.existsSync(path.join(out, 'STOP'))) { summary.stopped = true; break; }
  const dir = path.join(out, `${strategy}_${seed}`);
  const r = spawnSync('node', [path.join(here, 'play.mjs'), '--url', url, '--out', dir, '--strategy', strategy, '--seed', String(seed), '--steps', steps], { encoding: 'utf8', timeout: 900000 });
  const rep = fs.existsSync(path.join(dir, 'report.json')) ? JSON.parse(fs.readFileSync(path.join(dir, 'report.json'), 'utf8')) : null;
  if (!rep) { summary.runs.push({ strategy, seed, crashed: true, stderr: (r.stderr || '').slice(0, 300) }); continue; }
  const st = rep.steps, decisions = st.filter(s => s.chosen && /-opt:/.test(s.chosen));
  let hudChanges = 0; for (let i = 1; i < st.length; i++) if (JSON.stringify(st[i].hud) !== JSON.stringify(st[i - 1].hud)) hudChanges++;
  const texts = decisions.map(s => s.chosen), repeated = texts.length - new Set(texts).size;
  const pure = st.filter(s => s.chosen && /^(cx-go|res-ok|ch-ok|pr-next|nt-ok)/.test(s.chosen)).length;
  summary.runs.push({ strategy, seed, steps: st.length, stuck: rep.stuck, errors: rep.errors, decisions: decisions.length,
    pctDecision: +(decisions.length / Math.max(1, st.length)).toFixed(2), pctPulsarContinuar: +(pure / Math.max(1, st.length)).toFixed(2),
    hudChanges, repeatedDecisions: repeated, scenesSeen: Object.keys(rep.seenActions).length, finalHud: st.at(-1)?.hud });
}
const ok = summary.runs.filter(r => !r.crashed);
summary.totals = { runs: summary.runs.length, crashed: summary.runs.length - ok.length, stuck: ok.filter(r => r.stuck).length,
  uniqueErrors: [...new Set(ok.flatMap(r => r.errors))].length,
  avgPctDecision: +(ok.reduce((a, r) => a + r.pctDecision, 0) / Math.max(1, ok.length)).toFixed(2),
  avgPctContinuar: +(ok.reduce((a, r) => a + r.pctPulsarContinuar, 0) / Math.max(1, ok.length)).toFixed(2),
  avgScenes: +(ok.reduce((a, r) => a + r.scenesSeen, 0) / Math.max(1, ok.length)).toFixed(1) };
fs.writeFileSync(path.join(out, 'summary.json'), JSON.stringify(summary, null, 2));
console.log(JSON.stringify(summary.totals), summary.stopped ? 'PARADO' : '');
