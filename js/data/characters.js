// Registro de personajes: líder -> recursos. Hoja de referencia del usuario (cuerpo + cara, 13 líderes).
// Los modelos 3D (GLB) NO existen todavía: si se colocan en assets/models/ y se lista su clave en assets/models/manifest.json,
// el juego los usará automáticamente (ver assets/models/LEEME.md). Mientras tanto se usa el retrato animado 2.5D.
export const CHARS = {
  'Pedro Sánchez': 'psoe', 'Alberto Núñez Feijóo': 'pp', 'Santiago Abascal': 'vox', 'Yolanda Díaz': 'sumar', 'Ione Belarra': 'podemos', 'Alvise Pérez': 'salf',
  'Oriol Junqueras': 'erc', 'Carles Puigdemont': 'junts', 'Andoni Ortuzar': 'pnv', 'Arnaldo Otegi': 'bildu', 'Ana Pontón': 'bng', 'Fernando Clavijo': 'cc', 'Javier Esparza': 'upn',
};
export const PARTY_CHAR = { PSOE: 'Pedro Sánchez', PP: 'Alberto Núñez Feijóo', VOX: 'Santiago Abascal', SUMAR: 'Yolanda Díaz', PODEMOS: 'Ione Belarra', SALF: 'Alvise Pérez', ERC: 'Oriol Junqueras', JUNTS: 'Carles Puigdemont', PNV: 'Andoni Ortuzar', BILDU: 'Arnaldo Otegi', BNG: 'Ana Pontón', CC: 'Fernando Clavijo', OTROS: 'Javier Esparza' };
export const charKey = name => CHARS[name] || null;
export const faceUrl = name => (CHARS[name] ? `assets/characters/ldr_${CHARS[name]}_face.webp` : null);
// Cuerpo completo con fondo transparente (GrabCut sobre la hoja de referencia) y busto transparente (sentado) si existe.
export const CUTS = new Set(['psoe', 'pp', 'vox', 'sumar', 'erc', 'junts', 'pnv', 'bildu', 'bng', 'cc']);
export const hasCut = name => !!(CHARS[name] && CUTS.has(CHARS[name]));
export const bustUrl = name => (hasCut(name) ? `assets/characters/${CHARS[name]}_cut.webp` : null);
export const bodyUrl = name => (CHARS[name] ? `assets/characters/ldr_${CHARS[name]}_cut.webp` : null);

export const EXPRESSIONS = ['enfado', 'preocupacion', 'alegria', 'sorpresa', 'seriedad', 'confianza'];
/** Expresión a partir del estado de ánimo (-100..100) y del salto reciente (para la sorpresa). */
export const exprFromMood = (m, jump = 0) => (Math.abs(jump) > 16 ? 'sorpresa' : m < -40 ? 'enfado' : m < -12 ? 'preocupacion' : m < 14 ? 'seriedad' : m < 45 ? 'confianza' : 'alegria');

export const OUTFITS = ['formal', 'campana', 'institucional', 'casual'];
/** Vestimenta según el evento (efectiva con modelos GLB que tengan variantes; en modo 2.5D solo cambia el ambiente de color). */
export const outfitFor = scene => ({ rally: 'campana', mitin: 'campana', debate: 'formal', press: 'formal', talk: 'formal', night: 'formal', congreso: 'institucional', moncloa: 'institucional', calle: 'casual' }[scene] || 'formal');
/** Animación -> clip esperado en el GLB y clase del modo 2.5D. */
export const ANIMS = { idle: 'idle', talk: 'talk', discurso: 'speech', debate: 'debate', entrevista: 'interview', rueda: 'presser', saludo: 'greet', mitin: 'rally' };
