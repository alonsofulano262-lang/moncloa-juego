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
export const putSave = g => tx('readwrite', st => st.put({ id: g.id, name: g.name, party: g.defs[g.pid].short, color: g.defs[g.pid].color, t: g.t, role: g.player.role, saved: Date.now(), game: g }));
export const getSave = id => tx('readonly', st => st.get(id));
export const delSave = id => tx('readwrite', st => st.delete(id));
export const loadAllGames = async () => tx('readonly', st => st.getAll());
export const listSaves = async () => (await tx('readonly', st => st.getAll())).map(({ game, ...m }) => m).sort((a, b) => b.saved - a.saved);

export function exportJSON(g) {
  const blob = new Blob([JSON.stringify({ app: 'simulador-politico', v: 1, game: g })], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = `partida-${g.name.replace(/\W+/g, '_')}.json`; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
export function parseImport(text) {
  const o = JSON.parse(text);
  if (o?.app !== 'simulador-politico' || !o.game?.parties || !o.game?.player) throw new Error('El archivo no es una partida válida.');
  return o.game;
}

export const loadSettings = () => {
  const d = { sound: false, anim: true, ai: false, aiPerMin: 6, aiMax: 150, lowCost: true, big: false, cinema: true };
  try { return { ...d, ...JSON.parse(localStorage.getItem('sp-settings') || '{}') }; } catch (e) { return d; }
};
export const saveSettings = s => { try { localStorage.setItem('sp-settings', JSON.stringify(s)); } catch (e) { /* sin almacenamiento */ } };
