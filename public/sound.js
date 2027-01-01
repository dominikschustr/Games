// Kleine, im Browser erzeugte Geräusche. Keine Audiodateien.
let ctx;
let muted = localStorage.getItem('pip-mute') === '1';
export const isMuted = () => muted;
export const toggleMute = () => { muted = !muted; localStorage.setItem('pip-mute', muted ? '1' : '0'); return muted; };
addEventListener('pointerdown', () => { ctx ??= new AudioContext(); if (ctx.state === 'suspended') ctx.resume(); });

function tone(f, at = 0, len = 0.12, type = 'triangle', vol = 0.12, to = f) {
  if (muted || !ctx || ctx.state !== 'running') return;
  const t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f, t);
  o.frequency.exponentialRampToValueAtTime(to, t + len);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + len);
  o.connect(g).connect(ctx.destination);
  o.start(t); o.stop(t + len);
}
const run = (notes, gap, ...r) => notes.forEach((n, i) => tone(n, i * gap, ...r));
export const sfx = {
  step: () => tone(420 + Math.random() * 60, 0, 0.05, 'square', 0.03),
  dice: () => { for (let i = 0; i < 6; i++) tone(180 + Math.random() * 240, i * 0.07, 0.04, 'square', 0.05); },
  coin: () => run([988, 1319], 0.07, 0.14),
  pay: () => run([392, 294], 0.1, 0.16),
  buy: () => run([523, 659, 880], 0.08, 0.16),
  card: () => run([587, 740], 0.09, 0.2, 'sine'),
  siren: () => { for (let i = 0; i < 3; i++) { tone(440, i * 0.4, 0.2, 'triangle', 0.1, 620); tone(620, i * 0.4 + 0.2, 0.2, 'triangle', 0.1, 440); } },
  coo: () => { tone(330, 0, 0.18, 'sine', 0.14, 270); tone(350, 0.22, 0.3, 'sine', 0.14, 250); },
  turn: () => run([659, 880], 0.11, 0.2, 'sine', 0.16),
  bid: () => tone(760, 0, 0.09, 'square', 0.05),
  sad: () => run([392, 370, 349, 311], 0.22, 0.3, 'sawtooth', 0.05),
  win: () => run([523, 659, 784, 659, 988, 1175], 0.13, 0.3, 'triangle', 0.14),
  world: () => run([440, 554, 440, 554], 0.13, 0.14, 'square', 0.05),
};
