// Guardado: IndexedDB (varias partidas, autoguardado) + importación/exportación en JSON.
const DB = 'simulador-politico', STORE = 'saves';
const open = () => new Promise((res, rej) => {
  const rq = indexedDB.open(DB, 1);
  rq.onupgradeneeded = () => rq.result.createObjectStore(STORE, { keyPath: 'id' });
  rq.onsuccess = () => res(rq.result);
  rq.onerror = () => rej(rq.error);
});
const tx = async (mode, fn) => {
  const db = await open();
  return new Promise((res, rej) => {
    const t = db.transaction(STORE, mode), st = t.objectStore(STORE);
    const rq = fn(st);
    t.oncomplete = () => res(rq?.result);
    t.onerror = () => rej(t.error);
  });
};
export const SAVE_V = 2;
const valid = g => !!(g && g.parties && g.player && g.defs && g.pid && g.defs[g.pid] && Number.isFinite(g.t));
/** Adapta partidas de versiones anteriores (los sistemas nuevos se crean solos al jugar). */
export function migrate(g) { if (!g) return g; g.saveV = SAVE_V; return g; }
const meta = g => ({ id: g.id, name: g.name, party: g.defs[g.pid].short, color: g.defs[g.pid].color, t: g.t, role: g.player.role, ch: g.arc?.ch || 1, saved: Date.now(), v: SAVE_V });
/** Guarda la partida. La primera vez de cada día de juego conserva la versión anterior como copia de seguridad (id~bak). */
export async function putSave(g) {
  if (!valid(g)) throw new Error('Partida incompleta: no se guarda para no estropear la copia buena.');
  const prev = await tx('readonly', st => st.get(g.id)).catch(() => null);
  if (prev && valid(prev.game) && prev.t !== g.t) await tx('readwrite', st => st.put({ ...prev, id: g.id + '~bak', bak: true }));
  return tx('readwrite', st => st.put({ ...meta(g), game: g }));
}
/** Lee una partida; si está dañada, recupera la copia de seguridad. */
export async function getSave(id) {
  const rec = await tx('readonly', st => st.get(id));
  if (rec && valid(rec.game)) { migrate(rec.game); return rec; }
  const bak = await tx('readonly', st => st.get(id + '~bak'));
  if (bak && valid(bak.game)) { migrate(bak.game); bak.game.id = id; bak.recovered = true; return bak; }
  return null;
}
export const delSave = id => tx('readwrite', st => { st.delete(id + '~bak'); return st.delete(id); });
export const loadAllGames = async () => (await tx('readonly', st => st.getAll())).filter(r => !r.bak && valid(r.game));
export const listSaves = async () => (await tx('readonly', st => st.getAll())).filter(r => !r.bak).map(({ game, ...m }) => ({ ...m, damaged: !valid(game) })).sort((a, b) => b.saved - a.saved);

export function exportJSON(g) {
  const blob = new Blob([JSON.stringify({ app: 'simulador-politico', v: SAVE_V, game: g })], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = `partida-${g.name.replace(/\W+/g, '_')}.json`; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
export function parseImport(text) {
  const o = JSON.parse(text);
  if (o?.app !== 'simulador-politico' || !o.game?.parties || !o.game?.player) throw new Error('El archivo no es una partida válida.');
  return migrate(o.game);
}

export const loadSettings = () => {
  const d = { sound: false, anim: true, ai: false, aiPerMin: 6, aiMax: 150, lowCost: true, big: false, cinema: true };
  try { return { ...d, ...JSON.parse(localStorage.getItem('sp-settings') || '{}') }; } catch (e) { return d; }
};
export const saveSettings = s => { try { localStorage.setItem('sp-settings', JSON.stringify(s)); } catch (e) { /* sin almacenamiento */ } };
