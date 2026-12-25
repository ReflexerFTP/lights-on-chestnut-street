// Everything you see. Simple shapes for now; each make* function is where a Tripo model will go.
import * as THREE from 'three';
const C = h => new THREE.Color(h);
const mat = (color, o = {}) => new THREE.MeshLambertMaterial({ color, ...o });
const box = (w, h, d, m) => { const g = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); g.castShadow = g.receiveShadow = true; return g; };
const cyl = (a, b, h, m, n = 16) => { const g = new THREE.Mesh(new THREE.CylinderGeometry(a, b, h, n), m); g.castShadow = g.receiveShadow = true; return g; };
const ball = (r, m, n = 14) => { const g = new THREE.Mesh(new THREE.SphereGeometry(r, n, n * .7 | 0), m); g.castShadow = true; return g; };
const at = (o, x, y, z) => { o.position.set(x, y, z); return o; };
const pseudo = i => { const s = Math.sin(i * 127.1) * 43758.5453; return s - Math.floor(s); };

function canvasTexture(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d', { willReadFrequently: true }), w, h);   // kept in ordinary memory: a canvas on the graphics card once reached the shop sign empty
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
const glowTex = canvasTexture(128, 128, (g, w) => { const r = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.35, 'rgba(255,255,255,.42)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, w, w); });
function pool(size, color) {        // soft circle of light on the ground
  const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.MeshBasicMaterial({ map: glowTex, color, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
  m.rotation.x = -Math.PI / 2; m.renderOrder = 2; return m;
}
function halo(size, color) { const h = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false })); h.scale.set(size, size, 1); return h; }

// A material that is dull and blue in the dark and gets its real colour when the power comes on.
function waking(list, color, { glow = 1, ...o } = {}) {
  const on = C(color), off = on.clone().lerp(C('#46527f'), .78).multiplyScalar(.62), m = mat(off, o);
  list.push(t => { m.color.copy(off).lerp(on, t); if (o.emissive) m.emissiveIntensity = t * glow; });
  if (o.emissive) m.emissiveIntensity = 0;
  return m;
}

const LOOK = {
  bakery: { wall: '#e2895a', trim: '#b5523a', light: '#ffc56e', sign: 'BAKERY' }, flowers: { wall: '#8fc27a', trim: '#e07a9c', light: '#ffd0a0', sign: 'FLOWERS' },
  workshop: { wall: '#3f9a90', trim: '#2a6a66', light: '#ffd98a', sign: 'WORKSHOP' }, toys: { wall: '#e9b83f', trim: '#d2503f', light: '#ffdf8e', sign: 'TOYS' },
  books: { wall: '#6d7fc9', trim: '#3f4c93', light: '#ffd9a0', sign: 'BOOKS' }, cinema: { wall: '#b14a63', trim: '#6b2440', light: '#ffb0a0', sign: 'CINEMA' },
};
export function makeShop(s) {
  const L = LOOK[s.id], up = [], g = new THREE.Group(), body = new THREE.Group(), H = s.id === 'cinema' ? 2.7 : 2.25;
  g.position.set(s.x, 0, s.z); g.add(body);
  const wall = waking(up, L.wall), trim = waking(up, L.trim), cream = waking(up, '#fff1d4'), dark = waking(up, '#5a3524');
  const glass = waking(up, '#ffe39a', { emissive: C(L.light), glow: 1.1 });
  body.add(at(box(s.w - .1, H, s.d - .1, wall), 0, H / 2, 0), at(box(s.w + .05, .22, s.d + .05, trim), 0, .11, 0));
  const front = (s.d - .1) / 2;
  body.add(at(box(1.35, 1.0, .08, cream), -.75, .92, front), at(box(1.17, .82, .1, glass), -.75, .92, front + .01), at(box(.82, 1.5, .1, dark), .95, .78, front), at(box(.5, .55, .12, glass), .95, 1.1, front + .01));
  for (let i = 0; i < 6; i++) { const a = box((s.w - .3) / 6, .07, .66, i % 2 ? cream : trim); a.rotation.x = .42; body.add(at(a, -(s.w - .3) / 2 + (i + .5) * (s.w - .3) / 6, 1.62, front + .27)); }
  const signTex = canvasTexture(512, 112, (c, w, h) => { c.fillStyle = '#fff6df'; c.fillRect(0, 0, w, h); c.fillStyle = '#' + C(L.trim).multiplyScalar(.55).getHexString(); c.font = '900 78px "Segoe UI",Arial,sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(L.sign, w / 2, h / 2 + 5, w - 40); });
  const signM = new THREE.MeshLambertMaterial({ map: signTex, color: '#4a5583', emissive: '#ffffff', emissiveMap: signTex, emissiveIntensity: 0 });
  up.push(t => { signM.color.set('#4a5583').lerp(C('#ffffff'), t); signM.emissiveIntensity = t * .55; });
  const sign = at(box(2.9, .64, .12, [trim, trim, trim, trim, signM, trim]), 0, H + .12, front + .1); body.add(sign);
  const spin = [], extra = new THREE.Group(), chimney = new THREE.Vector3(1.1, H + 1.5, -.55), puffs = [];
  if (s.id === 'bakery' || s.id === 'toys' || s.id === 'flowers') {
    const r = new THREE.Mesh(s.id === 'toys' ? new THREE.ConeGeometry(2.3, 1.5, 4) : new THREE.CylinderGeometry(s.d * .62, s.d * .62, s.w + .2, 3), trim);
    r.castShadow = true;
    if (s.id === 'toys') { r.rotation.y = Math.PI / 4; r.scale.z = .74; at(r, 0, H + .75, -.1); const b = ball(.36, waking(up, '#e4453a')); body.add(at(b, 0, H + 1.65, -.1)); }
    else { r.rotation.set(0, 0, Math.PI / 2); r.scale.y = 1; r.rotation.order = 'ZYX'; r.rotation.x = Math.PI / 2 * 0; r.geometry.rotateY(Math.PI / 6 * 0 + Math.PI / 2); r.scale.x = .55; at(r, 0, H + .42, -.15); }
    body.add(r);
  } else body.add(at(box(s.w + .15, .2, s.d + .1, trim), 0, H + .05, -.02));
  if (s.id === 'bakery') { body.add(at(box(.42, 1.1, .42, dark), 1.1, H + .9, -.55)); for (let i = 0; i < 3; i++) { const p = ball(.2, new THREE.MeshLambertMaterial({ color: '#dfe5ff', transparent: true, opacity: 0 }), 8); p.castShadow = false; puffs.push(p); body.add(p); spin.push((T, t) => { const k = (T * .35 + i / 3) % 1; p.position.set(chimney.x + k * .5, chimney.y + k * 1.5, chimney.z); p.scale.setScalar(.6 + k * 1.5); p.material.opacity = t * .5 * (1 - k); }); } }
  if (s.id === 'workshop') { const k = new THREE.Group(), m = waking(up, '#ffc24a'); k.add(cyl(.5, .5, .2, m, 20)); for (let i = 0; i < 8; i++) { const q = box(.2, .2, .26, m); q.position.set(Math.cos(i * Math.PI / 4) * .56, 0, Math.sin(i * Math.PI / 4) * .56); q.rotation.y = -i * Math.PI / 4; k.add(q); } k.rotation.x = Math.PI / 2; at(k, 1.05, H + .85, .2); extra.add(k); spin.push((T, t) => { k.rotation.y = T * 1.2 * t; }); }
  if (s.id === 'flowers') ['#ff7f9f', '#ffd24a', '#ff9a5c', '#d98cff', '#ff7f9f', '#fff1d4', '#ffd24a'].forEach((c, i) => body.add(at(ball(.17, waking(up, c), 10), -1.5 + i * .5 - (i > 3 ? 0 : 0), .42 + pseudo(i) * .1, front + .3)));
  if (s.id === 'books') ['#e4685a', '#ffd27a', '#5fb3a2'].forEach((c, i) => { const b = box(1.5 - i * .15, .26, 1, waking(up, c)); b.rotation.y = .25 - i * .3; body.add(at(b, .7, H + .32 + i * .27, -.1)); });
  if (s.id === 'cinema') {
    for (let i = 0; i < 9; i++) { const m = new THREE.MeshBasicMaterial({ color: '#39406b' }); extra.add(at(new THREE.Mesh(new THREE.SphereGeometry(.085, 8, 6), m), -1.4 + i * .35, H + .56, front + .14)); spin.push((T, t) => m.color.set(t > .5 && (Math.floor(T * 5) + i) % 3 ? '#ffe9a8' : '#59537c')); }
    const beam = new THREE.Mesh(new THREE.ConeGeometry(.9, 3.6, 20, 1, true), new THREE.MeshBasicMaterial({ color: '#ffe9c0', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    beam.geometry.translate(0, -1.8, 0); beam.rotation.z = -1.1; at(beam, -1.4, H + .3, 1.2); extra.add(beam); spin.push((T, t) => beam.material.opacity = t * (.16 + Math.sin(T * 9) * .02));
  }
  body.add(extra);
  // socket the cable goes into
  const post = new THREE.Group(); post.position.set(s.plug.x - s.x, 0, s.plug.z - s.z); g.add(post);
  const ring = new THREE.Mesh(new THREE.RingGeometry(.44, .58, 32), new THREE.MeshBasicMaterial({ color: '#ffb52e', transparent: true, opacity: .8, depthWrite: false })); ring.rotation.x = -Math.PI / 2; ring.position.y = .035;
  const socketM = mat('#ffb52e', { emissive: '#ffb52e', emissiveIntensity: .35 });
  post.add(ring, at(cyl(.2, .24, .16, mat('#333c66')), 0, .08, 0), at(cyl(.12, .12, .1, socketM), 0, .2, 0));
  const light = new THREE.PointLight(L.light, 0, 13, 1.5); light.position.set(0, 2.1, 2.6); g.add(light);
  const p = pool(11, L.light); p.position.set(0, .03, 2.2); g.add(p);
  const folk = [];
  for (let i = 0; i < 3; i++) { const f = makeFolk(['#e4685a', '#5fb3a2', '#ffd27a', '#8c7bd8'][(i + s.id.length) % 4], .62 + pseudo(i + s.id.length) * .16); f.position.set([-1.55, -1.05, 1.62][i], 0, front + [.75, 1.0, .85][i]); f.scale.setScalar(0); g.add(f); folk.push(f); }
  const state = { t: 0, bounce: 0 }; let bright = 17;
  // swap the simple shapes for a Tripo model; the sign stays ours so the lettering is always clean
  const model = (m, o = {}) => {
    body.children.forEach(c => { if (c !== sign && c !== extra && !puffs.includes(c)) c.visible = false; }); body.add(m); bright = 8;
    if (o.chimney) chimney.set(...o.chimney); else puffs.forEach(p => { p.visible = false; });
    if (o.extra) extra.position.set(...o.extra);
    if (o.sign) { sign.position.set(...o.sign.at); sign.scale.setScalar(o.sign.scale || 1); } else sign.visible = false; signTex.needsUpdate = true;
    const night = C('#8f9ad0'), day = C('#ffffff');
    for (const q of m.userData.mats) up.push(t => { q.color.copy(night).lerp(day, t); q.emissiveIntensity = t * .1; });
  };
  return { group: g, id: s.id, model, set(on, T, dt) {
    const k = on ? 1 : 0; if (on && state.t === 0) state.bounce = 1;
    state.t += (k - state.t) * Math.min(1, dt * (on ? 5 : 9)); if (Math.abs(k - state.t) < .003) state.t = k;
    state.bounce = Math.max(0, state.bounce - dt * 1.3);
    const b = Math.sin(state.bounce * 14) * state.bounce * .11; body.scale.set(1 - b * .6, 1 + b, 1 - b * .6);
    up.forEach(f => f(state.t)); spin.forEach(f => f(T, state.t));
    light.intensity = state.t * bright; p.material.opacity = state.t * .34;
    ring.material.opacity = on ? 0 : .45 + Math.sin(T * 4) * .3; ring.scale.setScalar(1 + (on ? 0 : Math.sin(T * 4) * .12)); socketM.emissiveIntensity = on ? 1 : .35;
    folk.forEach((f, i) => { const u = Math.max(0, Math.min(1, state.t * 2.2 - .5 - i * .25)); f.scale.setScalar(u * f.userData.h); f.position.y = u > .9 ? Math.abs(Math.sin(T * 3.4 + i * 1.7)) * .11 : 0; f.rotation.y = Math.sin(T * .9 + i * 2) * .5; });
  } };
}
function makeFolk(color, h) {
  const g = new THREE.Group(); g.userData.h = h;
  const b = new THREE.Mesh(new THREE.CapsuleGeometry(.24, .42, 4, 12), mat(color)); b.castShadow = true;
  g.add(at(b, 0, .46, 0), at(ball(.24, mat('#f2c79f')), 0, 1.06, 0), at(ball(.25, mat('#4a3328')), 0, 1.13, -.05)); return g;
}

export function makeLamp(l) {
  const g = new THREE.Group(); g.position.set(l.x, 0, l.z);
  const iron = mat('#4a5688'), bulb = mat('#5d699b', { emissive: '#ffcf73', emissiveIntensity: 0 }), h = halo(3, '#ffb347'), p = pool(6.8, '#ff9f2e');
  g.add(at(cyl(.17, .2, .18, iron), 0, .09, 0), at(cyl(.06, .08, 2.1, iron), 0, 1.1, 0), at(ball(.3, bulb), 0, 2.28, 0), at(cyl(.02, .13, .12, iron), 0, 2.6, 0), at(h, 0, 2.28, 0), at(p, 0, .035, 0));
  let t = 0;
  return { group: g, id: l.id, set(on, T, dt) { t += ((on ? 1 : 0) - t) * Math.min(1, dt * 12); bulb.color.set('#5d699b').lerp(C('#fff0c4'), t); bulb.emissiveIntensity = t * 1.4; h.material.opacity = t * .85; p.material.opacity = t * .5; } };
}

const thingMakers = {
  hedge(o) { const g = new THREE.Group(), m = mat('#2f6b56'), n = mat('#3a7f62'); g.add(at(box(o.w, .95, o.d, m), 0, .475, 0)); const k = Math.max(1, Math.round(o.d / .5)); for (let i = 0; i < k; i++) { const b = ball(.3 + pseudo(i + o.x) * .09, i % 2 ? n : m, 9); b.position.set((pseudo(i * 3 + o.x) - .5) * .14, .98, -o.d / 2 + (i + .5) * o.d / k); g.add(b); } return g; },
  planter(o) { const g = new THREE.Group(); g.add(at(box(o.w, .5, o.d, mat('#7a6a8c')), 0, .25, 0), at(box(o.w - .2, .08, o.d - .2, mat('#3b2c33')), 0, .51, 0), at(cyl(.09, .12, .8, mat('#6b4a3a')), 0, .85, 0), at(ball(.58, mat('#347a5e')), 0, 1.55, 0), at(ball(.4, mat('#3f8f6c')), .2, 1.95, .05)); return g; },
  bench(o) { const g = new THREE.Group(), w = mat('#b07a4c'), i = mat('#46507f'); g.add(at(box(o.w, .1, .5, w), 0, .45, .06), at(box(o.w, .36, .09, w), 0, .78, -.24)); [-1, 1].forEach(k => g.add(at(box(.1, .45, .56, i), k * (o.w / 2 - .2), .22, .03))); return g; },
  car(o) { const g = new THREE.Group(), b = mat('#4d8fc4'), k = mat('#1b2140'); g.add(at(box(o.w, .62, o.d - .1, b), 0, .56, 0), at(box(o.w * .56, .5, o.d - .28, mat('#9fd0ea')), -.15, 1.1, 0), at(box(o.w * .6, .08, o.d - .22, b), -.15, 1.38, 0)); for (const x of [-.85, .85]) for (const z of [-1, 1]) { const w = cyl(.29, .29, .16, k); w.rotation.x = Math.PI / 2; g.add(at(w, x, .29, z * (o.d / 2 - .08))); } return g; },
  gen(o) { const g = new THREE.Group(), y = mat('#ffb52e', { emissive: '#ffb52e', emissiveIntensity: .25 }); g.add(at(box(o.w, .8, o.d, y), 0, .46, 0), at(box(o.w + .06, .14, o.d + .06, mat('#2b3460')), 0, .07, 0), at(box(.5, .34, .04, mat('#2b3460')), 0, .55, o.d / 2 + .01)); const b = new THREE.Mesh(new THREE.ConeGeometry(.13, .24, 3), new THREE.MeshBasicMaterial({ color: '#ffe08a' })); g.add(at(b, 0, .55, o.d / 2 + .05)); const p = pool(4.4, '#ffb52e'); p.material.opacity = .3; g.add(at(p, 0, .03, .3)); return g; },
  wall(o) { const g = new THREE.Group(), m = mat('#7b6f9b'); g.add(at(box(o.w, 1.25, o.d, m), 0, .62, 0), at(box(o.w + .16, .14, o.d, mat('#9a8fb8')), 0, 1.3, 0)); return g; },
  gate(o) { const g = new THREE.Group(), r = mat('#e4553f'), w = mat('#fff1d4'); for (let i = 0; i < 6; i++) g.add(at(box(.16, .2, o.d / 6, i % 2 ? w : r), 0, .85, -o.d / 2 + (i + .5) * o.d / 6), at(box(.12, .16, o.d / 6, i % 2 ? r : w), 0, .42, -o.d / 2 + (i + .5) * o.d / 6)); return g; },
  screen(o) { const g = new THREE.Group(), m = mat('#2f6b56'), q = mat('#c9b7ff', { emissive: '#8f7bff', emissiveIntensity: .35 }); g.add(at(box(o.w, .95, o.d, m), 0, .475, 0)); for (let i = 0; i < 4; i++) g.add(at(ball(.31, i % 2 ? q : m, 9), 0, .98, -o.d / 2 + (i + .5) * o.d / 4)); return g; },
};
export function makeThing(o) {
  const g = thingMakers[o.kind](o); g.position.set(o.x, 0, o.z);
  let t = 0;
  return { group: g, id: o.id, set(open, dt) { if (!o.id) return; t += ((open ? 1 : 0) - t) * Math.min(1, dt * 4); if (o.kind === 'gate') { g.rotation.x = 0; g.position.y = t * -1.3; } else g.position.y = -t * 1.6; g.visible = t < .985; } };
}

export function makePlayer() {
  const g = new THREE.Group(), man = new THREE.Group(), cart = new THREE.Group(), org = mat('#ff8a3c', { emissive: '#ff8a3c', emissiveIntensity: .18 }), skin = mat('#f2c79f'), hat = mat('#ffd23e', { emissive: '#ffd23e', emissiveIntensity: .3 }), dk = mat('#2b3460');
  const b = new THREE.Mesh(new THREE.CapsuleGeometry(.23, .34, 4, 14), org); b.castShadow = true;
  const legs = [-1, 1].map(k => { const l = cyl(.085, .085, .36, dk, 8); l.geometry.translate(0, -.16, 0); l.position.set(k * .11, .36, 0); man.add(l); return l; });
  const brim = cyl(.31, .31, .05, hat), dome = ball(.25, hat);
  man.add(at(b, 0, .66, 0), at(ball(.23, skin), 0, 1.17, 0), at(brim, 0, 1.26, .04), at(dome, 0, 1.28, 0), at(ball(.07, new THREE.MeshBasicMaterial({ color: '#fff6d8' })), 0, 1.36, .24));
  man.position.z = -.28;
  const red = mat('#e4453a', { emissive: '#e4453a', emissiveIntensity: .15 }), reel = new THREE.Group(), wound = cyl(1, 1, .4, mat('#ffb52e', { emissive: '#ffb52e', emissiveIntensity: .3 }), 22);
  cart.add(at(box(.62, .16, .62, red), 0, .3, 0)); [-1, 1].forEach(k => { const w = cyl(.16, .16, .09, dk); w.rotation.z = Math.PI / 2; cart.add(at(w, k * .34, .16, .08)); const h = box(.05, .05, .5, dk); h.rotation.x = -.7; cart.add(at(h, k * .22, .55, -.4)); const s = cyl(.36, .36, .05, red, 22); s.rotation.z = Math.PI / 2; reel.add(at(s, k * .23, 0, 0)); });
  wound.rotation.z = Math.PI / 2; reel.add(wound); at(reel, 0, .7, .04); cart.add(reel); cart.position.z = .3;
  const torch = new THREE.PointLight('#ffe2b0', 9, 8, 1.4); torch.position.set(0, 2.3, .6);
  const p = pool(5.5, '#ffdca0'); p.material.opacity = .3;
  g.add(man, cart, torch, at(p, 0, .028, 0));
  let walk = 0, whole = false;
  const model = m => { man.children.forEach(c => { c.visible = false; }); man.add(m); whole = m.userData.bones; man.position.z = -.42; for (const q of m.userData.mats) q.emissiveIntensity = .2; };
  return { group: g, model, set(speed, dt, frac, has, T) { walk += speed * dt * 3.1; const a = Math.min(1, speed / 2); legs.forEach((l, i) => l.rotation.x = Math.sin(walk + i * Math.PI) * .75 * a); man.position.y = Math.abs(Math.sin(walk)) * (whole ? .05 : .06) * a + Math.sin(T * 2) * .008; if (whole) {
      const w = Math.sin(walk) * a; man.rotation.set(.08 * a, 0, w * .05); whole.legL.rotation.x = w * .8; whole.legR.rotation.x = -w * .8;
      whole.armL.rotation.set(0, 1.25, .22 + w * .06); whole.armR.rotation.set(0, -1.25, -.22 + w * .06); whole.head.rotation.set(-.04 * a, Math.sin(T * .8) * .16 * (1 - a), -w * .05);
    } const r = has ? .12 + .2 * Math.sqrt(Math.max(0, frac)) : .1; wound.scale.set(r, 1, r); reel.rotation.x += speed * dt * 2.2; } };
}

// Cable drawn as short tubes between bends.
export class CableView {
  constructor(scene, max = 160) {
    this.n = max;
    this.m = new THREE.MeshLambertMaterial({ color: '#ffffff', emissive: '#ff9d1e', emissiveIntensity: .55 });
    this.tubes = new THREE.InstancedMesh(new THREE.CylinderGeometry(.075, .075, 1, 8).rotateX(Math.PI / 2), this.m, max);
    this.knots = new THREE.InstancedMesh(new THREE.SphereGeometry(.076, 10, 8), this.m, max);
    this.sparks = new THREE.InstancedMesh(new THREE.SphereGeometry(.13, 10, 8), new THREE.MeshBasicMaterial({ color: '#fff3c4' }), 60);
    for (const i of [this.tubes, this.knots, this.sparks]) { i.frustumCulled = false; scene.add(i); }
    this.tubes.castShadow = true;
    this.o = new THREE.Object3D(); this.c = new THREE.Color();
  }
  draw(lines, T) {   // lines: [{pts, live, color}]
    let k = 0, s = 0; const Y = .085, o = this.o;
    for (const l of lines) {
      let len = 0;
      for (let i = 0; i < l.pts.length && k < this.n; i++) {
        const a = l.pts[i]; o.position.set(a.x, Y, a.z); o.rotation.set(0, 0, 0); o.scale.setScalar(1); o.updateMatrix(); this.knots.setMatrixAt(k, o.matrix); this.knots.setColorAt(k, this.c.set(l.color));
        const b = l.pts[i + 1] || a, d = Math.hypot(b.x - a.x, b.z - a.z); len += d;
        o.position.set((a.x + b.x) / 2, Y, (a.z + b.z) / 2); o.rotation.y = Math.atan2(b.x - a.x, b.z - a.z); o.scale.set(1, 1, Math.max(d, 1e-4)); o.updateMatrix(); this.tubes.setMatrixAt(k, o.matrix); this.tubes.setColorAt(k, this.c); k++;
      }
      if (l.live && len > .5) for (let q = (T * 3.2) % 4; q < len && s < 60; q += 4) { let r = q, i = 1; for (; i < l.pts.length; i++) { const d = Math.hypot(l.pts[i].x - l.pts[i - 1].x, l.pts[i].z - l.pts[i - 1].z); if (r <= d) { const u = r / (d || 1); o.position.set(l.pts[i - 1].x + (l.pts[i].x - l.pts[i - 1].x) * u, Y, l.pts[i - 1].z + (l.pts[i].z - l.pts[i - 1].z) * u); break; } r -= d; } o.rotation.set(0, 0, 0); o.scale.setScalar(1); o.updateMatrix(); this.sparks.setMatrixAt(s++, o.matrix); }
    }
    this.tubes.count = this.knots.count = k; this.sparks.count = s;
    for (const i of [this.tubes, this.knots, this.sparks]) { i.instanceMatrix.needsUpdate = true; if (i.instanceColor) i.instanceColor.needsUpdate = true; }
  }
}

export function makeStreet(world) {
  const g = new THREE.Group(), b = world.bounds, W = b.x1 - b.x0, cx = (b.x0 + b.x1) / 2;
  const stones = canvasTexture(512, 512, (c, w) => { c.fillStyle = '#4b4d66'; c.fillRect(0, 0, w, w); const n = 8, q = w / n; for (let j = 0; j < n; j++) for (let i = -1; i < n; i++) { const v = pseudo(i * 7 + j * 31 + 5); c.fillStyle = `hsl(${238 - v * 14} ${11 + v * 5}% ${38 + v * 8}%)`; c.beginPath(); c.roundRect(i * q + (j % 2) * q / 2 + 3, j * q + 3, q - 6, q - 6, 12); c.fill(); if (i === -1 && j % 2) { c.beginPath(); c.roundRect((n - 1) * q + q / 2 + 3, j * q + 3, q - 6, q - 6, 12); c.fill(); } } });
  stones.wrapS = stones.wrapT = THREE.RepeatWrapping; stones.repeat.set(W / 5, 13 / 5);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(W, 13), new THREE.MeshLambertMaterial({ map: stones })); floor.rotation.x = -Math.PI / 2; floor.position.set(cx, 0, 0); floor.receiveShadow = true; g.add(floor);
  const road = new THREE.Mesh(new THREE.PlaneGeometry(W + 80, 30), mat('#2c3048')); road.rotation.x = -Math.PI / 2; road.position.set(cx, -.14, 21.5); road.receiveShadow = true; g.add(road);
  g.add(at(box(W + 80, .16, .35, mat('#69749f')), cx, -.06, 6.68));
  [7.9, 8.9].forEach(z => g.add(at(box(W + 80, .05, .09, mat('#7f8bb8')), cx, -.11, z)));
  const back = new THREE.Mesh(new THREE.PlaneGeometry(W + 80, 40), mat('#2a2e46')); back.rotation.x = -Math.PI / 2; back.position.set(cx, -.1, -26.4); g.add(back);
  [b.x0 - 20, b.x1 + 20].forEach(x => { const s = new THREE.Mesh(new THREE.PlaneGeometry(40, 13.2), mat('#2a2e46')); s.rotation.x = -Math.PI / 2; s.position.set(x, -.08, 0); g.add(s); });
  g.add(at(box(W + .6, 1.1, .3, mat('#6a6189')), cx, .55, -6.68)); [b.x0 - .15, b.x1 + .15].forEach(x => g.add(at(box(.3, 1.1, 13.4, mat('#6a6189')), x, .55, 0)));
  // sleeping houses behind the street
  const win = [];
  for (let i = 0; i < 26; i++) { const w = 2.4 + pseudo(i) * 2.2, h = 3 + pseudo(i + 9) * 4, x = b.x0 - 8 + i * (W + 16) / 25, z = -9.6 - pseudo(i + 40) * 3.6; const m = mat(['#2f3963', '#343f6d', '#2a345b'][i % 3]); g.add(at(box(w, h, 2.6, m), x, h / 2 - .1, z)); const r = new THREE.Mesh(new THREE.ConeGeometry(w * .78, 1.5, 4), mat('#262f55')); r.rotation.y = Math.PI / 4; r.scale.z = .75; g.add(at(r, x, h + .64, z)); for (let k = 0; k < 4; k++) { const q = new THREE.MeshBasicMaterial({ color: '#232c50' }), y = 1.4 + (k >> 1) * 1.25; if (y > h - .6) continue; g.add(at(new THREE.Mesh(new THREE.PlaneGeometry(.42, .56), q), x + (k % 2 ? .55 : -.55), y, z + 1.32)); win.push({ q, x, r: pseudo(i * 5 + k) }); } }
  const tram = makeTram(); tram.position.set(b.x0 - 30, -.1, 8.4); g.add(tram);
  return { group: g, tram, setAwake(x, share) { for (const w of win) w.q.color.set(w.x < x && w.r < share ? '#ffcf7a' : '#232c50'); } };
}
function makeTram() {
  const g = new THREE.Group(), r = mat('#d8483c'), c = mat('#fff1d4'), w = new THREE.MeshBasicMaterial({ color: '#ffe3a0' });
  g.add(at(box(6.2, .8, 1.5, r), 0, .8, 0), at(box(6.2, .7, 1.44, c), 0, 1.5, 0), at(box(6, .16, 1.3, r), 0, 1.93, 0), at(box(5, .2, 1.1, mat('#20284a')), 0, .32, 0));
  for (let i = 0; i < 6; i++) for (const z of [-.74, .74]) g.add(at(new THREE.Mesh(new THREE.BoxGeometry(.7, .46, .03), w), -2.4 + i * .96, 1.5, z));
  const p = pool(9, '#ffd58a'); p.material.opacity = .5; g.add(at(p, 0, .06, 0)); return g;
}
export function makeSky(scene) {
  const n = 260, p = new Float32Array(n * 3); for (let i = 0; i < n; i++) { p[i * 3] = -50 + pseudo(i) * 160; p[i * 3 + 1] = 6 + pseudo(i + 500) * 34; p[i * 3 + 2] = -45; }
  const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.BufferAttribute(p, 3)); scene.add(new THREE.Points(q, new THREE.PointsMaterial({ color: '#aeb9e8', size: 2, sizeAttenuation: false, fog: false })));
}
