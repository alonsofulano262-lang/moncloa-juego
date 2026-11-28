// CharacterStage: personajes integrados en las escenas. Dos motores:
//  1) GLB + Three.js (si existen los modelos y la librería en vendor/three): esqueleto, clips, parpadeo y expresiones por morph targets.
//  2) Retrato animado 2.5D (por defecto): respiración, balanceo, gesticulación por transformación, profundidad con paralaje,
//     iluminación del color del partido y expresiones SIMULADAS (tono, inclinación, tembleque). No son caras 3D ni parpadeo real.
import { esc } from '../util.js';
import { charKey, faceUrl, bodyUrl, bustUrl, exprFromMood, outfitFor, ANIMS } from '../data/characters.js';
import { cutUrl } from './art.js';

/** view: 'body' (figura entera sobre el escenario) | 'face' (primer plano en marco). act: idle|talk|discurso|debate|entrevista|rueda|saludo|mitin. */
export function figure(name, { view = 'body', act = 'idle', expr = 'seriedad', speaking = false, outfit = 'formal', color = '#6c8cff', height = 260, side = '', seated = false } = {}) {
  const key = charKey(name);
  const bust = view === 'body' && seated ? bustUrl(name) : null;
  const src = bust || (key ? (view === 'face' ? faceUrl(name) : bodyUrl(name)) : view === 'body' ? cutUrl(name) : null);
  if (!src) return '';
  const glb = S_GLB.has(key) ? ` data-glb="${key}"` : '';
  return `<div class="char v-${view}${bust ? ' bustcut' : seated ? ' seated' : ''} a-${ANIMS[act] || 'idle'} ex-${expr} of-${outfit} ${speaking ? 'speaking' : ''} ${side}" style="--pc:${color};--h:${height}px"${glb} data-act="${act}" data-expr="${expr}" data-outfit="${outfit}" data-name="${esc(name)}">
    <i class="glow"></i><div class="rig"><img class="cimg" src="${src}" alt="${esc(name)}" decoding="async"><b class="rim"></b></div><span class="shadow"></span></div>`;
}
export const hasFigure = (name, view = 'body') => !!(charKey(name) || (view === 'body' && cutUrl(name)));
export { exprFromMood, outfitFor };

// ---------- Motor GLB (opcional) ----------
export const S_GLB = new Set();
let probed = false;
/** Lee assets/models/manifest.json (lista de claves con modelo). Si no existe, se queda en modo 2.5D. */
/** Modo GLB desactivado: el repositorio no incluye assets/models ni vendor/three. Ponlo a true solo si se despliegan ambos. */
const GLB_ENABLED = false;
export async function probeModels() {
  if (probed || !GLB_ENABLED) return; probed = true;
  try { const r = await fetch('assets/models/manifest.json', { cache: 'no-store' }); if (!r.ok) return; const j = await r.json(); (j.models || []).forEach(k => S_GLB.add(k)); } catch (e) { /* sin modelos */ }
}
const mounted = new WeakSet();
/** Sustituye la imagen por un canvas Three.js cuando hay modelo GLB. Requiere servir el juego con server.py (módulos) y vendor/three. */
export async function mountModels(root) {
  if (!S_GLB.size) return;
  for (const el of root.querySelectorAll('.char[data-glb]')) {
    if (mounted.has(el)) continue; mounted.add(el);
    try {
      const THREE = await import(/* vendor */ '../../vendor/three/three.module.min.js');
      const { GLTFLoader } = await import('../../vendor/three/GLTFLoader.js');
      const key = el.dataset.glb, w = el.clientWidth || 160, h = el.clientHeight || 260;
      const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true }); renderer.setSize(w, h); renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
      const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(28, w / h, 0.1, 50); cam.position.set(0, 1.45, 4.2);
      const key1 = new THREE.DirectionalLight(0xffffff, 2.2); key1.position.set(2, 3, 3); const rim = new THREE.DirectionalLight(new THREE.Color(getComputedStyle(el).getPropertyValue('--pc') || '#6c8cff'), 1.6); rim.position.set(-3, 2, -2);
      scene.add(key1, rim, new THREE.AmbientLight(0xffffff, 0.5));
      const gltf = await new GLTFLoader().loadAsync(`assets/models/${key}.glb`);
      const model = gltf.scene; scene.add(model);
      const mixer = new THREE.AnimationMixer(model), clips = Object.fromEntries(gltf.animations.map(c => [c.name, c]));
      let cur = null;
      const play = act => { const c = clips[ANIMS[act] || 'idle'] || clips.idle; if (!c || cur === c) return; const a = mixer.clipAction(c); if (cur) mixer.clipAction(cur).fadeOut(0.25); a.reset().fadeIn(0.25).play(); cur = c; };
      const morphs = []; model.traverse(o => { if (o.morphTargetDictionary) morphs.push(o); });
      const setExpr = e => morphs.forEach(m => { for (const [n, i] of Object.entries(m.morphTargetDictionary)) if (['enfado', 'preocupacion', 'alegria', 'sorpresa', 'seriedad', 'confianza'].includes(n)) m.morphTargetInfluences[i] = n === e ? 1 : 0; });
      const setOutfit = o => model.traverse(n => { if (n.userData?.outfit) n.visible = n.userData.outfit === o; });
      el.querySelector('.rig').replaceChildren(renderer.domElement); el.classList.add('glb-on');
      let blinkT = 2 + Math.random() * 3; const clock = new THREE.Clock();
      renderer.setAnimationLoop(() => { const dt = clock.getDelta(); mixer.update(dt); blinkT -= dt; if (blinkT < 0) { morphs.forEach(m => { const i = m.morphTargetDictionary.blink; if (i != null) { m.morphTargetInfluences[i] = 1; setTimeout(() => (m.morphTargetInfluences[i] = 0), 110); } }); blinkT = 2 + Math.random() * 4; } renderer.render(scene, cam); });
      play(el.dataset.act); setExpr(el.dataset.expr); setOutfit(el.dataset.outfit);
      new MutationObserver(() => { play(el.dataset.act); setExpr(el.dataset.expr); setOutfit(el.dataset.outfit); }).observe(el, { attributes: true, attributeFilter: ['data-act', 'data-expr', 'data-outfit'] });
    } catch (e) { console.warn('GLB no disponible para', el.dataset.glb, e.message); el.removeAttribute('data-glb'); }
  }
}
/** Paralaje de profundidad: el ratón desplaza las capas de los personajes. */
export function initParallax() {
  let t = 0;
  addEventListener('pointermove', e => { const n = performance.now(); if (n - t < 40) return; t = n; const r = document.documentElement.style; r.setProperty('--mx', ((e.clientX / innerWidth) - 0.5).toFixed(3)); r.setProperty('--my', ((e.clientY / innerHeight) - 0.5).toFixed(3)); }, { passive: true });
}
