import * as THREE from 'three';
import { world } from './levels.js';
import { Game, dist } from './core.js';
import { pathBetween, walkPath } from './nav.js';
import { makeShop, makeLamp, makeThing, makePlayer, makeStreet, makeSky, CableView } from './scene.js';
import { MODELS, loadModel } from './models.js';
import * as audio from './audio.js';
import T, { lang } from './text.js';
const $ = id => document.getElementById(id), sfx = audio.sfx;
document.documentElement.lang = lang;

const canvas = $('c'), renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.25;
const scene = new THREE.Scene(), NIGHT = new THREE.Color('#151b36'), DUSK = new THREE.Color('#3a3565');
scene.background = NIGHT.clone(); scene.fog = new THREE.Fog(NIGHT.clone(), 26, 62);
const cam = new THREE.PerspectiveCamera(36, 1, .5, 140);
const hemi = new THREE.HemisphereLight('#c3ccf2', '#4a4a68', 1.2), moon = new THREE.DirectionalLight('#d3dcff', 1.25);
moon.castShadow = true; moon.shadow.mapSize.set(2048, 2048); moon.shadow.radius = 4; moon.shadow.bias = -.0006; moon.shadow.normalBias = .03;
Object.assign(moon.shadow.camera, { left: -17, right: 17, top: 13, bottom: -13, near: 1, far: 50 });
scene.add(hemi, moon, moon.target);
makeSky(scene);

const street = makeStreet(world), player = makePlayer(), cableView = new CableView(scene);
scene.add(street.group, player.group);
const shops = [], lamps = [], things = [];
for (const b of world.blocks) { b.shops.forEach(s => shops.push(makeShop(s))); b.lamps.forEach(l => lamps.push(makeLamp(l))); }
for (const o of world.obstacles) if (o.kind !== 'shop' && o.kind !== 'lamp') things.push(makeThing(o));
[...shops, ...lamps, ...things].forEach(o => scene.add(o.group));

for (const [id, o] of Object.entries(MODELS)) loadModel(o).then(m => { for (const q of m.userData.mats) if (q.map) renderer.initTexture(q.map); if (id === 'hero') player.model(m); else shops.find(s => s.id === id).model(m, o); }).catch(e => console.warn('model', id, e));

let game = new Game(world), playing = false, clock = 0, seconds = 0, facing = 0, finale = 0, hintUntil = 0, tautT = 0, shake = 0, target = null, speed = 0;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---- interface ----
$('intro').textContent = T.intro; $('play').textContent = T.play; $('keys').textContent = T.keys; $('leftLabel').textContent = T.left; $('replay').textContent = T.replay; document.querySelectorAll('.credit').forEach(e => { e.textContent = T.credit; });
$('plug').textContent = T.plug; for (const [i, t] of [['undo', T.undo], ['again', T.again], ['sound', T.sound]]) { $(i).title = t; $(i).setAttribute('aria-label', t); }
let base = '', shown = null;
function hint(text, sec = 0, bad = false) { if (sec) hintUntil = clock + sec; else { base = text; if (clock < hintUntil) return; } if (text !== shown) { $('hint').textContent = shown = text; $('hint').hidden = !text; } $('hint').classList.toggle('bad', bad); }
const num = v => v.toFixed(1).replace('.', lang === 'ru' ? ',' : '.');
function hud() {
  const on = game.mode === 'cable', l = Math.max(0, game.left());
  $('reel').hidden = !playing || !on; $('undo').disabled = !on; $('undo').style.opacity = on && game.runs.length ? 1 : .4; $('again').style.opacity = on ? 1 : .4;
  if (on) { $('left').textContent = num(l); $('bar').firstChild.style.transform = `scaleX(${Math.min(1, l / game.max)})`; $('reel').classList.toggle('low', l < 2); }
  const b = game.block, key = b ? b.lamps.map(q => +game.lit.has(q.id)).join('') : '';
  if ($('lamps').dataset.k !== key) { $('lamps').dataset.k = key; $('lamps').innerHTML = [...key].map(k => `<i class="${k === '1' ? 'on' : ''}"></i>`).join(''); $('lamps').setAttribute('aria-label', T.lamps([...key].filter(k => k === '1').length, key.length)); }
  $('lamps').hidden = !key;
  const near = playing && game.nearShop(); $('plug').hidden = !near;
  if (clock >= hintUntil) { const t = near ? T.near : tautT > .7 ? T.stuck : base; if (t !== shown) { $('hint').textContent = shown = t; $('hint').hidden = !t; } $('hint').classList.toggle('bad', !near && tautT > .7); }
}
function plug() { if (playing && game.nearShop()) { target = null; game.connect(); } }
function undo() { if (playing && game.undo()) target = null; }
function again() { if (playing && game.restart()) target = null; }
$('plug').onclick = plug; $('undo').onclick = undo; $('again').onclick = again;
// ---- phone ----
let touch = false, wide = false, peek = null, showAll = 0;
function setTouch() { if (touch) return; touch = true; document.body.classList.add('touch'); $('keys').textContent = T.touch; T.stuck = T.stuckTouch; T.go = T.goTouch; for (const [i, t] of [['undo', T.undo], ['again', T.again]]) { const s = t.replace(/ \([ZR]\)$/, ''); $(i).title = s; $(i).setAttribute('aria-label', s); } moon.shadow.mapSize.set(1024, 1024); }
if (matchMedia('(pointer: coarse)').matches) setTouch();
addEventListener('pointerdown', e => { if (e.pointerType === 'touch') setTouch(); }, true);
const stick = { x: 0, z: 0, id: null }, knob = $('stick').firstElementChild;
function steer(e) {
  const r = $('stick').getBoundingClientRect(), R = r.width / 2; let x = (e.clientX - r.left - R) / (R * .72), z = (e.clientY - r.top - R) / (R * .72); const l = Math.hypot(x, z);
  if (l > 1) { x /= l; z /= l; } knob.style.transform = `translate(${x * R * .55}px,${z * R * .55}px)`;
  const k = l < .2 ? 0 : 1; stick.x = x * k; stick.z = z * k;
}
function release() { stick.x = stick.z = 0; stick.id = null; knob.style.transform = ''; }
$('stick').addEventListener('pointerdown', e => { if (stick.id !== null) return; e.preventDefault(); $('stick').setPointerCapture?.(e.pointerId); stick.id = e.pointerId; target = null; steer(e); });
$('stick').addEventListener('pointermove', e => { if (e.pointerId === stick.id) steer(e); });
for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) $('stick').addEventListener(n, e => { if (e.pointerId === stick.id) release(); });
$('wide').title = T.wide; $('wide').setAttribute('aria-label', T.wide); $('wide').onclick = () => { wide = !wide; $('wide').setAttribute('aria-pressed', wide); };
const chips = {}, spot = new THREE.Vector3();
for (const id of [...shops.map(s => s.id), 'gen']) { const c = document.createElement('button'); c.innerHTML = '<svg viewBox="0 0 12 14" aria-hidden="true"><path d="M1 1l10 6-10 6z" fill="currentColor"/></svg><span></span>'; c.lastChild.textContent = T.names[id]; c.hidden = true; c.onclick = () => { peek = { x: c.at, until: clock + 1.8 }; }; $('far').append(c); chips[id] = c; }
// shops that are still dark and outside the screen get a button on the edge that points at them
function arrows() {
  const on = playing && !finale, portrait = innerWidth < innerHeight; $('stick').hidden = !(on && touch); $('wide').hidden = !(on && portrait);
  const next = world.blocks[game.index + 1]?.junction, list = !on ? [] : game.mode === 'cable' ? game.block.shops.filter(s => !game.lit.has(s.id)).map(s => ({ id: s.id, x: s.x, z: s.plug.z })) : next ? [{ id: 'gen', ...next }] : [];
  const rows = { l: 0, r: 0 }, seen = new Set();
  for (const s of list.sort((a, b) => Math.abs(a.x - focus.x) - Math.abs(b.x - focus.x))) {
    spot.set(s.x, .8, s.z).project(cam); const x = (spot.x + 1) / 2 * innerWidth, y = (1 - spot.y) / 2 * innerHeight; if (x > 26 && x < innerWidth - 26) continue;
    const side = x < innerWidth / 2 ? 'l' : 'r', c = chips[s.id]; seen.add(s.id); c.at = s.x; c.className = side; c.hidden = false;
    c.style.top = Math.round(Math.max(130, Math.min(innerHeight - 250, y - 22)) + 52 * rows[side]++) + 'px';
  }
  for (const id in chips) if (!seen.has(id)) chips[id].hidden = true;
}
let muted = false; $('sound').onclick = () => { muted = !muted; audio.setMuted(muted); $('waves').toggleAttribute('hidden', muted); $('mute').toggleAttribute('hidden', !muted); $('waves').style.display = muted ? 'none' : ''; $('mute').style.display = muted ? '' : 'none'; };
$('mute').style.display = 'none';
function begin() {
  game = new Game(world); playing = true; seconds = 0; links.length = 0; finale = 0; target = null; street.tram.position.x = world.bounds.x0 - 30;
  $('title').hidden = $('end').hidden = true; $('tools').hidden = false; release(); wide = false; peek = null; showAll = 0; $('wide').setAttribute('aria-pressed', false); hintUntil = 0; shown = null; hint(T.go); audio.start(); canvas.focus({ preventScroll: true });
}
$('play').onclick = $('replay').onclick = begin;

// ---- input ----
const keys = new Set(), MOVE = { KeyW: [0, -1], ArrowUp: [0, -1], KeyS: [0, 1], ArrowDown: [0, 1], KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0] };
addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (MOVE[e.code]) { keys.add(e.code); target = null; if (playing) e.preventDefault(); return; }
  if (!playing || e.repeat) return;
  if (e.code === 'Space' || e.code === 'KeyE' || e.code === 'Enter') { if (e.target.closest?.('button') && e.code !== 'KeyE') return; e.preventDefault(); plug(); }
  else if (e.code === 'KeyZ') undo(); else if (e.code === 'KeyR') again();
});
addEventListener('keyup', e => keys.delete(e.code)); addEventListener('blur', () => { keys.clear(); target = null; release(); });
const ray = new THREE.Raycaster(), ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), hit = new THREE.Vector3();
const point = e => { ray.setFromCamera(new THREE.Vector2(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2), cam); return ray.ray.intersectPlane(ground, hit) ? { x: hit.x, z: hit.z } : null; };
const boxes = world.blocks.flatMap(b => b.shops).map(s => ({ s, box: new THREE.Box3(new THREE.Vector3(s.x - s.w / 2, 0, s.z - s.d / 2), new THREE.Vector3(s.x + s.w / 2, 2.9, s.z + s.d / 2)) }));
const shopAt = e => { point(e); return boxes.filter(q => ray.ray.intersectsBox(q.box)).sort((a, b) => b.box.max.z - a.box.max.z)[0]?.s; };
let down = 0, tapped = null;
canvas.addEventListener('pointerdown', e => { if (!playing || e.button) return; canvas.setPointerCapture(e.pointerId); down = performance.now(); tapped = shopAt(e); const p = point(e), s = game.nearShop(); if (s && p && (dist(p, s.plug) < 1.2 || tapped?.id === s.id)) { plug(); down = 0; return; } if (p) target = { ...p, held: true, still: 0 }; });
canvas.addEventListener('pointermove', e => { if (down && target?.held) { const p = point(e); if (p) Object.assign(target, p); } });
const up = () => { if (target?.held) { if (performance.now() - down < 260) walkTo(tapped ? { x: tapped.plug.x, z: tapped.plug.z + .3 } : target); else target = null; } down = 0; };
canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', () => { target = null; down = 0; }); canvas.addEventListener('contextmenu', e => e.preventDefault());
function walkTo(p) {   // a tap: go there around the obstacles
  const q = game.resolve(p), pts = walkPath(game.player, q, game.obstacles, world.bounds);
  target = pts.length ? { ...pts[1], rest: pts.slice(2), still: 0 } : { ...q, still: 0 };
}
function direction() {
  let x = 0, z = 0; for (const k of keys) { x += MOVE[k][0]; z += MOVE[k][1]; }
  if (x || z) return { x: x / Math.hypot(x, z), z: z / Math.hypot(x, z) };
  if (stick.x || stick.z) return { x: stick.x, z: stick.z };
  if (!target) return { x: 0, z: 0 };
  const dx = target.x - game.player.x, dz = target.z - game.player.z, d = Math.hypot(dx, dz);
  if (d < .12 && target.rest?.length) { const [n, ...rest] = target.rest; target = { ...n, rest, still: 0 }; return direction(); }
  if (d < .12 || target.still > .25) { if (!target.held) target = null; return { x: 0, z: 0 }; }
  const v = target.rest?.length ? 1 : Math.min(1, d / .35); return { x: dx / d * v, z: dz / d * v };
}

// ---- events from the rules ----
function react(e) {
  if (e.type === 'reel') { sfx.reel(); showAll = clock + 2.8; hint([T.h0, T.h1, T.h2][e.block]); hintUntil = 0; }
  if (e.type === 'plug') { sfx.plug(); shake = calm ? 0 : .25; if (e.gift?.cable) hint(T.cable(e.gift.cable), 4); else if (e.gift?.open) hint(T.open, 4); else if (e.shop === 'bakery') hint(T.bakery, 2.5); }
  if (e.type === 'lamp') sfx.lamp();
  if (e.type === 'short') { sfx.short(); hint(T.short(num(e.by)), 3, true); }
  if (e.type === 'undo' || e.type === 'restart') { sfx.undo(); hintUntil = 0; }
  if (e.type === 'block') { sfx.block(); if (!game.world.blocks[e.block + 1]) return; hint(T.block); if (e.result.lamps === e.result.total) hint(T.lampAll, 3); }
  if (e.type === 'finale') { finale = .001; hint(''); hintUntil = 0; sfx.bell(); }
}
function finish() {
  playing = false; $('end').hidden = false; $('tools').hidden = true; $('hint').hidden = true; release(); arrows();
  $('endTitle').textContent = T.end; const r = game.results, s = (k) => r.reduce((a, q) => a + q[k], 0), t = Math.round(seconds);
  const rows = [`${s('lamps')} / ${s('total')}`, `${num(s('left'))} ${T.m}`, `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`];
  $('score').innerHTML = rows.map((v, i) => `<tr><td>${T.rows[i]}</td><td>${v}</td></tr>`).join(''); $('replay').focus();
}

// ---- camera ----
const focus = { x: 9, z: 0, w: 21 }, look = new THREE.Vector3();
function camera(dt, snap) {
  const asp = innerWidth / innerHeight, b = game.block, p = game.player;
  const tall = asp < 1, low = !tall && innerHeight < 480, all = wide || clock < showAll;
  let fx, fz = tall ? 1.4 : .2, width;
  if (!playing && !finale) { fx = tall ? 11.5 : 11.5 - (asp > 1.2 ? 5.5 : 0); width = tall ? 14 : 24; }
  else if (finale) { const k = Math.min(1, finale / 9), e = k * k * (3 - 2 * k); fx = 9 + e * 42; width = tall ? 15 : 22; }
  else {
    width = tall && all ? 21.5 : Math.min(21.5, Math.max(13, 19.5 * asp));
    const b0 = game.mode === 'walk' ? p.x - 10 : b.x0, half = width / 2, lo = b0 + half - .7, hi = b0 + 20 - half + .7;
    const want = peek && clock < peek.until ? peek.x : p.x; fx = lo < hi ? Math.max(lo, Math.min(hi, want)) : b0 + 10;
    if (game.mode === 'walk') fx = Math.max(world.bounds.x0 + half - .7, Math.min(world.bounds.x1 - half + .7, peek && clock < peek.until ? peek.x : p.x + 2));
  }
  const s = snap ? 1 : 1 - Math.exp(-dt * (finale ? 5 : 3.2)); focus.x += (fx - focus.x) * s; focus.z += (fz - focus.z) * s; focus.w += (width - focus.w) * s;
  const vfov = cam.fov * Math.PI / 180, need = Math.max(focus.w / 2 / (Math.tan(vfov / 2) * asp), tall ? 17 : low ? 22.5 : 19.5), a = .93;
  scene.fog.near = need + 10; scene.fog.far = need + 46;
  const j = shake > 0 ? Math.sin(clock * 70) * shake * .12 : 0;
  look.set(focus.x, .2, focus.z - .4); cam.position.set(focus.x + j, Math.sin(a) * need, focus.z - .4 + Math.cos(a) * need); cam.lookAt(look);
  moon.position.set(focus.x - 9, 17, 9); moon.target.position.set(focus.x, 0, 0);
}
let quality = 1, slow = 0, frames = 0;
function resize(snap = true) { renderer.setPixelRatio(Math.min(touch ? 1.75 : 2, devicePixelRatio || 1) * quality); renderer.setSize(innerWidth, innerHeight, false); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); camera(0, snap); }
addEventListener('resize', () => resize());

const links = [];
function link(i) {
  if (!links[i]) { const last = game.allRuns.filter(r => world.blocks[i].shops.some(s => s.id === r.shop)).pop(); links[i] = pathBetween(last.pts.at(-1), world.blocks[i + 1].junction, world.obstacles.filter(o => o.kind !== 'gate'), world.bounds).pts; }
  return links[i];
}

// ---- loop ----
let glow = 0;
function tick(dt) {
  clock += dt; shake = Math.max(0, shake - dt);
  const before = { ...game.player };
  if (playing && !finale) { if (game.index >= 0) seconds += dt; const d = direction(); game.update(dt, d); if (target) target.still = dist(before, game.player) < .2 * dt && Math.hypot(d.x, d.z) > .2 ? target.still + dt : 0; }
  const p = game.player, mv = dist(before, p); speed += ((dt ? mv / dt : 0) - speed) * Math.min(1, dt * 14);
  if (game.taut) { if (tautT === 0) sfx.taut(); tautT += dt; } else tautT = Math.max(0, tautT - dt * 4);
  if (mv > .002) { const want = Math.atan2(p.x - before.x, p.z - before.z); let d = want - facing; d = Math.atan2(Math.sin(d), Math.cos(d)); facing += d * Math.min(1, dt * 13); }
  const evs = game.takeEvents(); evs.forEach(react); if (evs.length) audio.setLayers(shops.filter(s => game.lit.has(s.id)).map(s => s.id));
  player.group.position.set(p.x, 0, p.z); player.group.rotation.y = facing; player.set(speed, dt, game.max ? game.left() / 30 : 0, game.mode === 'cable', clock);
  shops.forEach(s => s.set(game.lit.has(s.id), clock, dt)); lamps.forEach(l => l.set(game.lit.has(l.id), clock, dt)); things.forEach(t => t.set(game.opened.has(t.id), dt));
  const lines = [...game.allRuns, ...game.runs].map(r => ({ pts: r.pts, live: true, color: '#ffc04a' }));
  if (game.cable) { const l = game.left(); lines.push({ pts: game.cable.path(), color: l < .6 ? '#ff5a3c' : l < 2.5 ? '#ff9a3c' : '#ffc04a' }); }
  // finished blocks are joined to the next generator, so the street really is one line
  for (let i = 0; i < game.index; i++) lines.push({ pts: link(i), live: true, color: '#ffc04a' });
  cableView.draw(lines, clock);
  const share = shops.filter(s => game.lit.has(s.id)).length / shops.length; glow += (share - glow) * Math.min(1, dt * 1.5);
  scene.background.copy(NIGHT).lerp(DUSK, glow * .8); scene.fog.color.copy(scene.background); hemi.intensity = 1.2 + glow * .8; street.setAwake(20 * (game.results.length + (finale ? 1 : 0)) - 1, finale ? .85 : .6);
  if (finale) { finale += dt; street.tram.position.x = world.bounds.x0 - 18 + finale * 9.2; if (finale > 9.8 && playing) finish(); }
  camera(dt); hud(); arrows();
}
// Slow machine: draw fewer pixels instead of dropping frames. Pauses and hidden tabs do not count.
function watch(ms) {
  if (ms > 150 || ms <= 0) return;
  slow += ms; if (++frames < 50) return;
  if (slow / frames > 23 && quality > .55) { quality *= .84; resize(false); }
  slow = frames = 0;
}
let prev = 0; function frame(t) { requestAnimationFrame(frame); const ms = t - prev; prev = t; watch(ms); tick(Math.min(.05, ms / 1000 || 0)); renderer.render(scene, cam); }
resize(); requestAnimationFrame(frame);
if (new URLSearchParams(location.search).has('debug')) window.dbg = { get game() { return game; }, world, tick, begin, setTarget: t => target = t, render: () => renderer.render(scene, cam), info: renderer.info, get quality() { return quality; }, cam, shops, player };
