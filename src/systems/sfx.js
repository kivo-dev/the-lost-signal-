// Tiny synthesized sound effects (WebAudio) - no audio files, nothing to download.
import { store } from '../services/storage.js';
let ctx = null; let muted = store.get('muted', false);
const tone = (type, f0, f1, dur, vol = 0.12, delay = 0) => {
  if (!ctx || muted) return;
  const t = ctx.currentTime + delay; const o = ctx.createOscillator(); const g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(ctx.destination); o.start(t); o.stop(t + dur + 0.02);
};
export const sfx = {
  unlock() { try { if (!ctx) { const AC = window.AudioContext || window.webkitAudioContext; if (AC) ctx = new AC(); } if (ctx && ctx.state === 'suspended') ctx.resume(); } catch (e) { /* audio unavailable */ } },
  get muted() { return muted; },
  toggle() { muted = !muted; store.set('muted', muted); return muted; },
  play(name) {
    switch (name) {
      case 'jump': tone('square', 280, 620, 0.11, 0.07); break;
      case 'attack': tone('sawtooth', 520, 140, 0.13, 0.08); break;
      case 'hit': tone('square', 200, 70, 0.09, 0.1); break;
      case 'kill': tone('square', 330, 80, 0.2, 0.1); tone('sine', 660, 990, 0.12, 0.06, 0.05); break;
      case 'hurt': tone('sawtooth', 220, 55, 0.28, 0.12); break;
      case 'crystal': tone('sine', 900, 1400, 0.09, 0.08); break;
      case 'heart': tone('sine', 520, 780, 0.1, 0.1); tone('sine', 780, 1040, 0.12, 0.1, 0.09); break;
      case 'bonus': tone('triangle', 600, 1200, 0.14, 0.1); tone('triangle', 900, 1800, 0.16, 0.1, 0.1); break;
      case 'shoot': tone('sine', 700, 300, 0.12, 0.05); break;
      case 'gameover': tone('triangle', 440, 110, 0.7, 0.14); tone('triangle', 330, 80, 0.8, 0.1, 0.2); break;
      case 'ui': tone('square', 500, 700, 0.06, 0.05); break;
      default: break;
    }
  },
};
