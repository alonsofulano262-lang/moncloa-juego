// Capa de IA opcional. El motor de simulación NUNCA depende de ella: la IA solo enriquece textos.
// - Respuestas validadas (esquema estricto), almacenadas en caché, con límite de consumo y generación por lotes.
// - Sin conexión o sin clave: se usa el generador local por plantillas.
export const aiState = { calls: 0, windowStart: 0, windowCalls: 0, cacheHits: 0, errors: 0, last: '' };

const cacheKey = (kind, payload) => {
  let h = 5381; const s = kind + JSON.stringify(payload);
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0;
  return 'ai:' + kind + ':' + h;
};

const PERSONAS = ['ciudadano', 'periodista', 'rival', 'meme', 'creador', 'comunidad'];
export function validate(kind, obj) {
  if (kind === 'reactions') {
    if (!obj || !Array.isArray(obj.reactions)) return null;
    const out = obj.reactions.slice(0, 12).filter(x => x && typeof x.text === 'string' && x.text.length > 3 && x.text.length < 260 && PERSONAS.includes(x.persona))
      .map(x => ({ persona: x.persona, text: x.text.replace(/[<>]/g, ''), sentiment: Math.max(-1, Math.min(1, Math.round(+x.sentiment || 0))) }));
    return out.length ? { reactions: out } : null;
  }
  if (kind === 'question') {
    if (!obj || typeof obj.text !== 'string' || obj.text.length > 300) return null;
    return { text: obj.text.replace(/[<>]/g, '') };
  }
  return null;
}

export async function askAI(settings, kind, payload) {
  if (!settings.ai) return null;
  const key = cacheKey(kind, payload);
  try { const c = localStorage.getItem(key); if (c) { aiState.cacheHits++; return JSON.parse(c); } } catch (e) { /* sin caché */ }
  const now = Date.now();
  if (now - aiState.windowStart > 60000) { aiState.windowStart = now; aiState.windowCalls = 0; }
  if (aiState.windowCalls >= (settings.aiPerMin || 6) || aiState.calls >= (settings.aiMax || 150)) { aiState.last = 'Límite de consumo alcanzado: modo local.'; return null; }
  aiState.windowCalls++; aiState.calls++;
  try {
    const res = await fetch('/api/ai', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ kind, payload }) });
    if (!res.ok) { aiState.errors++; aiState.last = res.status === 503 ? 'Servidor sin clave de API: modo local.' : 'Error del servidor de IA: modo local.'; return null; }
    const data = validate(kind, await res.json());
    if (!data) { aiState.errors++; aiState.last = 'Respuesta de IA no válida: descartada.'; return null; }
    try { localStorage.setItem(key, JSON.stringify(data)); } catch (e) { /* cuota */ }
    aiState.last = 'IA activa.';
    return data;
  } catch (e) { aiState.errors++; aiState.last = 'Sin conexión con el servidor de IA: modo local.'; return null; }
}

/** Reemplaza el texto de reacciones locales con los generados por IA (solo cambia texto, nunca valores de simulación). */
export async function enrichReactions(g, settings, post, items) {
  if (!settings.ai || !items.length) return;
  const batch = items.slice(0, 8);
  const res = await askAI(settings, 'reactions', { text: post.text, topic: post.topics[0] || null, sentiment: +post.sentiment.toFixed(2), personas: batch.map(b => b.persona), party: g.defs[g.pid].short });
  if (!res) return;
  res.reactions.forEach((x, i) => { if (batch[i]) batch[i].text = x.text + ' ·IA'; });
}
