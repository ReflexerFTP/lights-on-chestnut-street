// All sound is synthesised. Every lit shop adds one instrument to the street's tune.
let ctx, master, muted = false, timer, step = 0, next = 0;
const layers = new Set();
const N = n => 440 * 2 ** ((n - 69) / 12);
const CH = [[48, 55, 60, 64], [45, 52, 57, 60], [41, 48, 57, 60], [43, 50, 59, 62]];
const TUNE = [76, 0, 79, 0, 81, 0, 79, 76, 0, 74, 0, 72, 74, 0, 0, 0, 72, 0, 74, 76, 0, 81, 0, 79, 0, 76, 0, 74, 71, 0, 0, 0];

export function start() {
  if (ctx) { ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain(); master.gain.value = muted ? 0 : .5;
  const comp = ctx.createDynamicsCompressor(); master.connect(comp); comp.connect(ctx.destination);
  next = ctx.currentTime + .1;
  timer = setInterval(schedule, 40);
  document.addEventListener('visibilitychange', () => document.hidden ? ctx.suspend() : ctx.resume());
}
export function setMuted(m) { muted = m; if (ctx) master.gain.setTargetAtTime(m ? 0 : .5, ctx.currentTime, .03); }
export function setLayers(ids) { layers.clear(); ids.forEach(i => layers.add(i)); }

function note(f, t, len, vol, type = 'sine', a = .008) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.value = f;
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + a); g.gain.exponentialRampToValueAtTime(.0004, t + len);
  o.connect(g); g.connect(master); o.start(t); o.stop(t + len + .03);
}
function noise(t, len, vol, hz) {
  const b = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * len), ctx.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 2;
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = b; f.type = 'bandpass'; f.frequency.value = hz; g.gain.value = vol;
  s.connect(f); f.connect(g); g.connect(master); s.start(t);
}
function schedule() {
  if (ctx.state !== 'running') return;
  if (next < ctx.currentTime - .3) next = ctx.currentTime + .05;
  while (next < ctx.currentTime + .14) {
    const i = step % 16, c = CH[Math.floor(step / 16) % 4], t = next;
    if (layers.has('bakery') && (i === 0 || i === 6 || i === 10)) note(N(c[0] - 12), t, .5, .26, 'triangle');
    if (layers.has('workshop')) { if (i % 8 === 4) noise(t, .09, .3, 1900); if (i % 4 === 2) noise(t, .03, .13, 6500); }
    if (layers.has('flowers') && i % 2 === 0) note(N(c[1 + (i / 2) % 3] + 12), t, .28, .07, 'triangle');
    if (layers.has('cinema') && i === 0) c.slice(1).forEach(n => note(N(n), t, 2.4, .055, 'sawtooth', .5));
    if (layers.has('books') && i % 8 === 0) c.slice(1).forEach((n, k) => note(N(n), t + k * .03, .9, .07));
    if (layers.has('toys')) { const n = TUNE[step % 32]; if (n) note(N(n + 12), t, .55, .07); }
    step++; next += .155;
  }
}
const now = () => ctx.currentTime + .01;
export const sfx = {
  reel() { ctx && [0, .07, .14].forEach((d, i) => note(N(55 + i * 5), now() + d, .16, .2, 'triangle')); },
  plug() { if (!ctx) return; noise(now(), .06, .5, 900); [60, 64, 67, 72, 76].forEach((n, i) => note(N(n), now() + .05 + i * .06, .6, .17, 'triangle')); },
  lamp() { ctx && note(N(84), now(), .35, .13); },
  short() { ctx && [0, .12].forEach(d => note(110, now() + d, .1, .16, 'square')); },
  undo() { ctx && [67, 60].forEach((n, i) => note(N(n), now() + i * .08, .18, .14, 'triangle')); },
  taut() { ctx && note(170 + Math.random() * 30, now(), .09, .07, 'sawtooth'); },
  block() { ctx && [67, 72, 76, 79, 84].forEach((n, i) => note(N(n), now() + .5 + i * .1, .8, .15, 'triangle')); },
  bell() { ctx && [0, .28].forEach(d => { note(N(88), now() + d, .8, .16); note(N(95), now() + d, .5, .07); }); },
};
