// Small synthesized sounds: footsteps on stone, a key's chime, the
// gate's deep bell. No audio files, nothing loaded from anywhere.

let context = null;
let muted = false;

export function setMuted(value) { muted = value; }
export function isMuted() { return muted; }

function ensureContext() {
  if (!context) {
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return null;
    context = new AudioCtor();
  }
  if (context.state === 'suspended') context.resume();
  return context;
}

function tone(freq, seconds, type, gain, slideTo) {
  if (muted) return;
  const ctx = ensureContext();
  if (!ctx) return;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  const start = ctx.currentTime;
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, start + seconds);
  amp.gain.setValueAtTime(gain, start);
  amp.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
  osc.connect(amp).connect(ctx.destination);
  osc.start(start);
  osc.stop(start + seconds);
}

export function playEvent(name) {
  switch (name) {
    case 'step': tone(140 + Math.random() * 40, 0.07, 'triangle', 0.05, 90); break;
    case 'bump': tone(82, 0.12, 'sine', 0.09, 55); break;
    case 'key': tone(1180, 0.16, 'sine', 0.12); setTimeout(() => tone(1560, 0.22, 'sine', 0.1), 90); break;
    case 'flask': tone(520, 0.18, 'sine', 0.1, 780); break;
    case 'torch': tone(340, 0.2, 'triangle', 0.08, 460); break;
    case 'locked': tone(196, 0.25, 'square', 0.05, 147); break;
    case 'hint': tone(880, 0.3, 'sine', 0.07, 1320); break;
    case 'dark': tone(220, 0.9, 'sine', 0.12, 55); break;
    case 'win':
      [523, 659, 784, 1046].forEach((freq, i) =>
        setTimeout(() => tone(freq, 0.5, 'sine', 0.12), i * 140));
      break;
  }
}
