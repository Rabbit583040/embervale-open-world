// audio.js — WebAudio-synthesized sound effects. Fully guarded: silent when
// WebAudio is unavailable (headless tests, old browsers) or sound is toggled off.

let audioCtx = null;
let soundOn = true;

export function setSoundOn(on) { soundOn = !!on; }
export function isSoundOn() { return soundOn; }

function beep(freq, dur, type, vol, slide, delay) {
  if (!soundOn || typeof window === 'undefined') return;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    audioCtx = audioCtx || new AC();
    if (audioCtx.state === 'suspended') audioCtx.resume();
    const t0 = audioCtx.currentTime + (delay || 0);
    const osc = audioCtx.createOscillator(), gain = audioCtx.createGain();
    osc.type = type || 'square';
    osc.frequency.setValueAtTime(freq, t0);
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t0 + dur);
    gain.gain.setValueAtTime(vol || 0.05, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain); gain.connect(audioCtx.destination);
    osc.start(t0); osc.stop(t0 + dur);
  } catch (e) { /* audio is decoration — never break the game */ }
}

const arp = (notes, step, type, vol) =>
  notes.forEach((f, i) => beep(f, 0.22, type || 'triangle', vol || 0.06, 0, i * step));

export const sfx = {
  swing:   () => beep(720, 0.12, 'sawtooth', 0.028, -520),
  hit:     () => beep(185, 0.15, 'square', 0.06, -95),
  hurt:    () => beep(140, 0.25, 'sawtooth', 0.07, -70),
  coin:    () => { beep(990, 0.08, 'square', 0.04); beep(1320, 0.15, 'square', 0.04, 0, 0.07); },
  crystal: () => arp([660, 880, 1100, 1320], 0.08),
  talk:    () => beep(520, 0.07, 'triangle', 0.04, 130),
  door:    () => beep(220, 0.2, 'triangle', 0.06, 190),
  potion:  () => arp([440, 554, 659], 0.09, 'sine'),
  quest:   () => arp([392, 523, 659], 0.11),
  beacon:  () => arp([523, 659, 784, 1046], 0.1, 'sine', 0.07),
  neigh:   () => { beep(880, 0.16, 'sawtooth', 0.035, -260); beep(990, 0.2, 'sawtooth', 0.03, -380, 0.13); },
  gallop:  () => beep(95, 0.07, 'sine', 0.05, -30),
  slam:    () => { beep(64, 0.45, 'sine', 0.14, -24); beep(180, 0.2, 'square', 0.05, -120); },
  roar:    () => { beep(98, 0.7, 'sawtooth', 0.09, 60); beep(147, 0.7, 'sawtooth', 0.06, 40, 0.05); },
  win:     () => arp([523, 659, 784, 1046, 784, 1046, 1318], 0.15, 'triangle', 0.07),
};
