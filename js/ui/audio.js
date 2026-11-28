// Audio procedural del mitin (Web Audio): murmullo, aplausos, ovaciones, abucheos, gritos, música de entrada y despedida,
// micrófono, flashes, coche y reverberación del recinto. Todo se genera en el navegador: no depende de archivos externos.
import { S } from '../state.js';

let ctx = null, master, bus, busM, busA, busF, conv, wet, dry, murmurG, murmurF, noiseBuf, timers = [], musicNodes = [];
const lv = { murmur: 0, clap: 0, cheer: 0, boo: 0 };
const enabled = () => S.settings.sound !== false;

function mkNoise(c) { const b = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return b; }
function impulse(c, sec) { const n = Math.floor(c.sampleRate * sec), b = c.createBuffer(2, n, c.sampleRate); for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 2.6); } return b; }
function env(g, t, a, peak, d) { g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); }

export const RA = {
  ok: () => !!ctx,
  /** Inicia el motor; reverb: 0..1 (tamaño del recinto). */
  begin(reverb = 0.3, outdoor = false) {
    if (!enabled()) return false;
    try {
      if (!ctx) {
        ctx = new (window.AudioContext || window.webkitAudioContext)();
        master = ctx.createGain(); master.gain.value = 0.9; const comp = ctx.createDynamicsCompressor(); master.connect(comp); comp.connect(ctx.destination);
        bus = ctx.createGain(); dry = ctx.createGain(); wet = ctx.createGain(); conv = ctx.createConvolver(); conv.buffer = impulse(ctx, 2.2);
        bus.connect(dry); bus.connect(conv); conv.connect(wet); dry.connect(master); wet.connect(master);
        busM = ctx.createGain(); busA = ctx.createGain(); busF = ctx.createGain(); [busM, busA, busF].forEach(b => b.connect(bus));
        noiseBuf = mkNoise(ctx);
        // murmullo continuo
        const src = ctx.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
        murmurF = ctx.createBiquadFilter(); murmurF.type = 'lowpass'; murmurF.frequency.value = 900; const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 420; bp.Q.value = 0.5;
        murmurG = ctx.createGain(); murmurG.gain.value = 0; src.connect(bp); bp.connect(murmurF); murmurF.connect(murmurG); murmurG.connect(busA); src.start();
        const lfo = ctx.createOscillator(); lfo.frequency.value = 0.35; const lg = ctx.createGain(); lg.gain.value = 0.02; lfo.connect(lg); lg.connect(murmurG.gain); lfo.start();
      }
      if (ctx.state === 'suspended') ctx.resume(); this.vol();
      wet.gain.setTargetAtTime(outdoor ? 0.12 : 0.18 + reverb * 0.5, ctx.currentTime, 0.2);
      this.stopTimers();
      timers.push(setInterval(() => this.tickClap(), 38), setInterval(() => this.tickCheer(), 170));
      return true;
    } catch (e) { ctx = null; return false; }
  },
  /** Aplica los volúmenes de la configuración (música, ambiente, efectos). */
  vol() { if (!ctx) return; const c = S.settings, t = ctx.currentTime; busM.gain.setTargetAtTime(c.volMusic ?? 0.8, t, 0.1); busA.gain.setTargetAtTime(c.volAmb ?? 0.8, t, 0.1); busF.gain.setTargetAtTime(c.volFx ?? 0.8, t, 0.1); },
  stopTimers() { timers.forEach(clearInterval); timers = []; },
  /** Intensidad de cada capa (0..1) con suavizado. muffle: 0..1 (sonido amortiguado tras una pared). */
  level(o) {
    if (!ctx) return; Object.assign(lv, o); const t = ctx.currentTime;
    murmurG.gain.setTargetAtTime(lv.murmur * 0.32, t, 0.5);
    if (o.muffle !== undefined) { murmurF.frequency.setTargetAtTime(o.muffle ? 380 : 1100, t, 0.3); dry.gain.setTargetAtTime(o.muffle ? 0.35 : 1, t, 0.3); }
  },
  tickClap() {
    if (!ctx || lv.clap < 0.03) return; const n = 1 + Math.round(lv.clap * 4), t = ctx.currentTime;
    for (let i = 0; i < n; i++) {
      const s = ctx.createBufferSource(); s.buffer = noiseBuf; const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1400 + Math.random() * 3200; f.Q.value = 0.9; const g = ctx.createGain();
      s.connect(f); f.connect(g); g.connect(busA); const at = t + Math.random() * 0.035; env(g, at, 0.002, lv.clap * 0.16 * (0.4 + Math.random() * 0.6), 0.02 + Math.random() * 0.03); s.start(at, Math.random() * 1.5, 0.08);
    }
  },
  tickCheer() {
    if (!ctx) return;
    if (lv.cheer > 0.05 && Math.random() < lv.cheer * 0.35) this.shout(lv.cheer);
    if (lv.boo > 0.05 && Math.random() < lv.boo * 0.4) this.boo(lv.boo);
  },
  shout(k = 0.6) {
    if (!ctx) return; const t = ctx.currentTime, base = 150 + Math.random() * 160, dur = 0.5 + Math.random() * 0.7, g = ctx.createGain(); g.connect(busA);
    for (let i = 0; i < 3; i++) { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(base * (1 + i * 0.012), t); o.frequency.linearRampToValueAtTime(base * (1.12 + Math.random() * 0.1), t + dur); const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 650 + Math.random() * 700; f.Q.value = 2.2; o.connect(f); f.connect(g); o.start(t); o.stop(t + dur + 0.1); }
    env(g, t, 0.12, 0.05 * k, dur);
  },
  boo(k = 0.6) {
    if (!ctx) return; const t = ctx.currentTime, dur = 0.9 + Math.random() * 0.8, base = 85 + Math.random() * 45, g = ctx.createGain(); g.connect(busA);
    const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(base * 1.15, t); o.frequency.exponentialRampToValueAtTime(base * 0.85, t + dur); const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 520; o.connect(f); f.connect(g); o.start(t); o.stop(t + dur + 0.1); env(g, t, 0.25, 0.07 * k, dur);
  },
  flash() { if (!ctx) return; const t = ctx.currentTime, s = ctx.createBufferSource(); s.buffer = noiseBuf; const f = ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 2500; const g = ctx.createGain(); s.connect(f); f.connect(g); g.connect(busF); env(g, t, 0.001, 0.12, 0.05); s.start(t, Math.random(), 0.1); },
  mic() { if (!ctx) return; const t = ctx.currentTime, o = ctx.createOscillator(); o.frequency.value = 85; const g = ctx.createGain(); o.connect(g); g.connect(busF); env(g, t, 0.004, 0.35, 0.09); o.start(t); o.stop(t + 0.2); const s = ctx.createBufferSource(); s.buffer = noiseBuf; const f = ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 5000; const g2 = ctx.createGain(); s.connect(f); f.connect(g2); g2.connect(busF); env(g2, t + 0.05, 0.02, 0.04, 0.35); s.start(t, 0, 0.5); },
  car() { if (!ctx) return; const t = ctx.currentTime, s = ctx.createBufferSource(); s.buffer = noiseBuf; const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(140, t); f.frequency.linearRampToValueAtTime(420, t + 1.6); f.frequency.linearRampToValueAtTime(110, t + 4); const g = ctx.createGain(); s.connect(f); f.connect(g); g.connect(busF); env(g, t, 1.2, 0.35, 3); s.start(t, 0, 4.5); },
  /** kind: 'entrada' (himno enérgico con percusión) | 'despedida' (más sereno). */
  music(kind = 'entrada', vol = 0.5) {
    if (!ctx) return; this.stopMusic(); const t0 = ctx.currentTime + 0.05, bpm = kind === 'entrada' ? 118 : 88, beat = 60 / bpm, bars = 8;
    const m = ctx.createGain(); m.gain.value = vol; m.connect(busM); musicNodes.push(m);
    const CH = [[220, 261.6, 329.6], [174.6, 220, 261.6], [261.6, 329.6, 392], [196, 246.9, 293.7]];
    for (let b = 0; b < bars; b++) {
      const ch = CH[b % 4], t = t0 + b * 4 * beat;
      ch.forEach(fr => { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = fr; const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = kind === 'entrada' ? 1500 : 900; const g = ctx.createGain(); o.connect(f); f.connect(g); g.connect(m); env(g, t, 0.15, 0.06, 4 * beat - 0.2); o.start(t); o.stop(t + 4 * beat); });
      const bo = ctx.createOscillator(); bo.type = 'sine'; bo.frequency.value = ch[0] / 2; const bg = ctx.createGain(); bo.connect(bg); bg.connect(m); env(bg, t, 0.05, 0.22, 4 * beat - 0.1); bo.start(t); bo.stop(t + 4 * beat);
      for (let k = 0; k < 8; k++) { const o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.value = ch[k % 3] * 2; const g = ctx.createGain(); o.connect(g); g.connect(m); env(g, t + k * beat / 2, 0.01, kind === 'entrada' ? 0.05 : 0.03, beat * 0.45); o.start(t + k * beat / 2); o.stop(t + k * beat / 2 + beat); }
      if (kind === 'entrada') for (let k = 0; k < 4; k++) {
        const tt = t + k * beat, ko = ctx.createOscillator(); ko.frequency.setValueAtTime(130, tt); ko.frequency.exponentialRampToValueAtTime(42, tt + 0.12); const kg = ctx.createGain(); ko.connect(kg); kg.connect(m); env(kg, tt, 0.002, 0.5, 0.16); ko.start(tt); ko.stop(tt + 0.25);
        if (k % 2) { const s = ctx.createBufferSource(); s.buffer = noiseBuf; const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1900; const sg = ctx.createGain(); s.connect(f); f.connect(sg); sg.connect(m); env(sg, tt, 0.002, 0.18, 0.12); s.start(tt, 0, 0.2); }
      }
    }
  },
  stopMusic(fade = 0.6) { if (!ctx) return; const t = ctx.currentTime; musicNodes.forEach(n => { try { n.gain.cancelScheduledValues(t); n.gain.setTargetAtTime(0.0001, t, fade / 3); } catch (e) { /* ya parado */ } }); musicNodes = []; },
  fadeMusic(v) { if (ctx && musicNodes[0]) musicNodes[0].gain.setTargetAtTime(v, ctx.currentTime, 0.6); },
  end() { this.stopTimers(); if (!ctx) return; this.level({ murmur: 0, clap: 0, cheer: 0, boo: 0, muffle: 0 }); this.stopMusic(0.9); },
};
