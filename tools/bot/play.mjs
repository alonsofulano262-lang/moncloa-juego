// Bot de juego: abre el juego en un navegador sin interfaz, juega con una estrategia,
// guarda capturas, métricas y errores. Se detiene si existe el archivo STOP (raíz del repo o carpeta de salida).
// Uso: node tools/bot/play.mjs --url URL --out DIR [--strategy primera|ultima|aleatoria|cauta] [--steps 80] [--seed 1]
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require('playwright')); } catch { ({ chromium } = await import(process.env.PLAYWRIGHT_PATH || '/opt/npm-tools/node_modules/playwright/index.mjs')); }

const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const url = arg('url', 'http://localhost:8765/index.html');
const out = arg('out', 'out/run');
const strategy = arg('strategy', 'primera');
const maxSteps = Number(arg('steps', 80));
let seed = Number(arg('seed', 1));
const rnd = () => (seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296;
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const stopFiles = [path.join(root, 'STOP'), path.join(out, 'STOP')];
fs.mkdirSync(out, { recursive: true });

const report = { url, strategy, seed: Number(arg('seed', 1)), startedAt: new Date().toISOString(), errors: [], steps: [], seenActions: {}, stopped: false, stuck: false };
const browser = await chromium.launch({ headless: true, executablePath: process.env.CHROME_PATH || undefined, args: ['--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: Number(arg('w', 1280)), height: Number(arg('h', 800)) } });
page.on('console', m => { if (m.type() === 'error') report.errors.push(m.text()); });
page.on('response', r => { if (r.status() >= 400) report.errors.push(`HTTP ${r.status()} ${r.url()}`); });
page.on('pageerror', e => report.errors.push('pageerror: ' + e.message));

const visible = () => page.evaluate(() => [...document.querySelectorAll('[data-a]')].filter(e => {
  const r = e.getBoundingClientRect(), s = getComputedStyle(e);
  return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none' && !e.disabled;
}).map((e, i) => ({ a: e.dataset.a, i: e.dataset.i ?? '', t: e.innerText.trim().replace(/\s+/g, ' ').slice(0, 60), n: i })));
const hud = () => page.evaluate(() => (document.body.innerText.match(/INTENCIÓN DE VOTO\s*([\d,]+)%[\s\S]*?PRESUPUESTO\s*([^\n]+)[\s\S]*?POPULARIDAD\s*(\d+)%/) || []).slice(1));
const clickNth = async (a, n) => {
  const loc = page.locator(`[data-a="${a}"]`).locator('visible=true').nth(n);
  let why = '';
  if (await loc.click({ timeout: 2500 }).then(() => true).catch(e => { why = String(e.message).split('\n').find(l => /intercepts|not stable|not visible|outside/.test(l)) || String(e.message).slice(0, 120); return false; })) return true;
  report.errors.push(`click normal fallido en ${a}: ${why.trim().slice(0, 140)}`);
  return loc.evaluate(e => { e.click(); return true; }).catch(() => false);
};

await page.goto(url, { waitUntil: 'networkidle' });
await page.screenshot({ path: path.join(out, '00_menu.png') });
await page.locator('.btn.primary.big').first().click();
await page.waitForTimeout(400);
await page.locator('[data-a="m-mode"]').nth(1).click();
await page.locator('[data-a="m-start"]').locator('visible=true').first().click();
await page.waitForTimeout(2500);

const CONT = /^(ch-ok|cx-go|ov-ok|ok|next|continue|cont)/;
let lastSig = '', same = 0;
for (let i = 0; i < maxSteps; i++) {
  if (stopFiles.some(f => fs.existsSync(f))) { report.stopped = true; break; }
  await page.waitForTimeout(600);
  const v = (await visible()).filter(x => x.a !== 'nf-toggle');
  v.forEach(x => { report.seenActions[x.a] = (report.seenActions[x.a] || 0) + 1; });
  const sig = JSON.stringify(v.map(x => x.a + x.t));
  same = sig === lastSig ? same + 1 : 0; lastSig = sig;
  const name = String(i + 1).padStart(3, '0');
  if (i % 3 === 0 || same === 0) await page.screenshot({ path: path.join(out, `step_${name}.png`) });
  const OPT = /^(gd-opt|pr-opt|ev-opt|ej-opt|tk-sug|[a-z]+-opt)$/;
  const opts = v.filter(x => OPT.test(x.a));
  let chosen = null;
  const pick = list => strategy === 'ultima' ? list.length - 1 : strategy === 'aleatoria' ? Math.floor(rnd() * list.length) : strategy === 'cauta' ? Math.min(1, list.length - 1) : 0;
  const okBtn = v.find(x => /-ok$/.test(x.a));
  if (okBtn) { chosen = okBtn; await clickNth(okBtn.a, 0); }
  else if (opts.length) {
    const group = opts.filter(x => x.a === opts[0].a); const k = pick(group);
    chosen = group[k]; await clickNth(chosen.a, k);
  } else {
    const order = ['pr-next', 'cx-go', 'tk-end', 'ph-answer', 'pr-close', 'ej-close', 'gd-open'];
    const adv = order.map(o => v.find(x => x.a === o)).find(Boolean) || v.find(x => /continuar|empezar|comenzar|aceptar|siguiente|cerrar/i.test(x.t) && x.a !== 'tk-hist') || v.find(x => x.a !== 'tk-hist') || v[0];
    if (adv) { chosen = adv; await clickNth(adv.a, v.filter(x => x.a === adv.a).indexOf(adv)); }
  }
  report.steps.push({ n: i + 1, hud: await hud(), options: v.slice(0, 8).map(x => `${x.a}:${x.t}`), chosen: chosen ? `${chosen.a}:${chosen.t}` : null });
  if (same >= 6) { report.stuck = true; await page.screenshot({ path: path.join(out, 'stuck.png') }); break; }
}
await page.screenshot({ path: path.join(out, 'final.png') });
report.finishedAt = new Date().toISOString();
report.errors = [...new Set(report.errors)];
fs.writeFileSync(path.join(out, 'report.json'), JSON.stringify(report, null, 2));
console.log(JSON.stringify({ steps: report.steps.length, stuck: report.stuck, stopped: report.stopped, errors: report.errors, actions: report.seenActions }, null, 1));
await browser.close();
