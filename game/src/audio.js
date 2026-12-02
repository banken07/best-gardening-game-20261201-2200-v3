// audio.js — tiny WebAudio synth for RAIN-BET GARDEN.
// One job: pleasant plips, splashes, coins, sizzles and rain with no
// audio files. Silent until the first user gesture (browsers require it).
let ctx = null;
let muted = false;

export function initAudio() {
  if (!ctx) {
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { ctx = null; }
  }
  if (ctx && ctx.state === 'suspended') ctx.resume();
}

export function toggleMute() { muted = !muted; return muted; }
export function isMuted() { return muted; }

function tone(freq, dur, type, vol, when = 0, slideTo = null) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + when;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t0);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(vol, t0 + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g).connect(ctx.destination);
  o.start(t0);
  o.stop(t0 + dur + 0.05);
}

export function sfx(name) {
  if (!ctx || muted) return;
  if (name === 'plant') { tone(440, 0.1, 'triangle', 0.16, 0, 660); tone(660, 0.12, 'sine', 0.1, 0.05); }
  else if (name === 'water') { tone(280, 0.3, 'triangle', 0.11, 0, 150); tone(380, 0.22, 'sine', 0.07, 0.1, 200); }
  else if (name === 'harvest') { tone(587, 0.11, 'sine', 0.15); tone(784, 0.13, 'sine', 0.15, 0.08); tone(1175, 0.18, 'sine', 0.11, 0.16); }
  else if (name === 'hands') { tone(196, 0.09, 'square', 0.06, 0, 130); tone(262, 0.09, 'square', 0.05, 0.07); }
  else if (name === 'coin') { tone(880, 0.08, 'sine', 0.13); tone(1318, 0.15, 'sine', 0.11, 0.06); }
  else if (name === 'cook') { tone(520, 0.12, 'triangle', 0.12, 0, 780); tone(780, 0.1, 'sine', 0.1, 0.08); tone(1040, 0.16, 'sine', 0.11, 0.16); tone(1560, 0.2, 'sine', 0.09, 0.26); }
  else if (name === 'order') { tone(523, 0.1, 'sine', 0.14); tone(659, 0.1, 'sine', 0.14, 0.09); tone(784, 0.2, 'sine', 0.14, 0.18); tone(1047, 0.25, 'sine', 0.12, 0.27); }
  else if (name === 'rain') { tone(220, 0.4, 'triangle', 0.08, 0, 140); tone(330, 0.35, 'sine', 0.06, 0.12, 180); tone(440, 0.3, 'sine', 0.05, 0.24); }
  else if (name === 'day') { tone(349, 0.22, 'sine', 0.13); tone(466, 0.28, 'sine', 0.13, 0.14); }
  else if (name === 'error') { tone(147, 0.14, 'square', 0.05, 0, 110); }
  else if (name === 'festival') { [466, 587, 698, 932, 1175].forEach((f, i) => tone(f, 0.28, 'sine', 0.13, i * 0.11)); }
}
