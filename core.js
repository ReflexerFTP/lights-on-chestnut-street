// Game rules without any drawing: movement, taut cable, plugs, gifts, undo.
export const CABLE_M = 0.14;   // cable keeps this far from obstacle faces
export const PLAYER_R = 0.4;
export const PLUG_R = 1.3;     // how close you must be to plug in
export const LAMP_R = 0.5;     // cable this close to a lamp switches it on
export const SPEED = 4.8;
export const GRACE = 0.4;      // cable may be this much short and still reach the plug
const EPS = 1e-7;

export const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export const orient = (a, b, c) => (b.x - a.x) * (c.z - a.z) - (b.z - a.z) * (c.x - a.x);

export function segDist(p, a, b) {
  const dx = b.x - a.x, dz = b.z - a.z, l2 = dx * dx + dz * dz;
  const t = l2 ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / l2)) : 0;
  return Math.hypot(p.x - a.x - t * dx, p.z - a.z - t * dz);
}

export function cornersOf(obstacles, m = CABLE_M) {
  const out = [];
  for (const o of obstacles) {
    const hw = o.w / 2 + m, hd = o.d / 2 + m;
    for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      const c = { x: o.x + sx * hw, z: o.z + sz * hd };
      const inside = obstacles.some(q => q !== o &&
        Math.abs(c.x - q.x) < q.w / 2 + m - 1e-6 && Math.abs(c.z - q.z) < q.d / 2 + m - 1e-6);
      if (!inside) out.push(c);
    }
  }
  return out;
}

// A string pulled tight between an anchor and a moving end, bending around corners.
export class Cable {
  constructor(anchor) {
    this.pts = [{ x: anchor.x, z: anchor.z, s: 0 }];
    this.end = { x: anchor.x, z: anchor.z };
  }
  clone() {
    const c = new Cable(this.pts[0]);
    c.pts = this.pts.map(p => ({ ...p }));
    c.end = { ...this.end };
    return c;
  }
  last() { return this.pts[this.pts.length - 1]; }
  fixedLength() {
    let l = 0;
    for (let i = 1; i < this.pts.length; i++) l += dist(this.pts[i - 1], this.pts[i]);
    return l;
  }
  length() { return this.fixedLength() + dist(this.last(), this.end); }
  path() { return [...this.pts.map(p => ({ x: p.x, z: p.z })), { ...this.end }]; }

  // One small step of the free end.
  step(p1, corners) {
    let p0 = this.end;
    // Where the move p0->p1 crosses the line a->b: the string leaves or meets a corner exactly there.
    const cross = (a, b) => {
      const u = orient(a, b, p0), v = orient(a, b, p1), t = Math.abs(u - v) < 1e-12 ? 0 : Math.max(0, Math.min(1, u / (u - v)));
      return { x: p0.x + (p1.x - p0.x) * t, z: p0.z + (p1.z - p0.z) * t };
    };
    for (let guard = 0; guard < 24; guard++) {
      const a = this.last();
      if (this.pts.length > 1) {
        const v = this.pts[this.pts.length - 2];
        if (orient(v, a, p1) * a.s < -EPS) { p0 = cross(v, a); this.pts.pop(); continue; }
      }
      const s = Math.sign(orient(a, p0, p1));
      if (!s) break;
      let best = null, bestAng = Infinity, bestD = 0;
      const base = Math.atan2(p0.z - a.z, p0.x - a.x);
      for (const c of corners) {
        const d = dist(a, c);
        if (d < 1e-5) continue;
        if (orient(a, p0, c) * s <= EPS || orient(a, c, p1) * s <= EPS || orient(p0, p1, c) * s <= EPS) continue;
        let ang = (Math.atan2(c.z - a.z, c.x - a.x) - base) * s;
        while (ang < 0) ang += Math.PI * 2;
        while (ang > Math.PI) ang -= Math.PI * 2;
        ang = Math.abs(ang);
        if (ang < bestAng - 1e-9 || (Math.abs(ang - bestAng) < 1e-9 && d > bestD)) { best = c; bestAng = ang; bestD = d; }
      }
      if (!best) break;
      p0 = cross(a, best);
      this.pts.push({ x: best.x, z: best.z, s });
    }
    this.end = { x: p1.x, z: p1.z };
  }
  moveTo(p, corners, ds = 0.04) {
    const a = { ...this.end }, n = Math.max(1, Math.ceil(dist(a, p) / ds));
    for (let i = 1; i <= n; i++) this.step({ x: a.x + (p.x - a.x) * i / n, z: a.z + (p.z - a.z) * i / n }, corners);
  }
}

export class Game {
  constructor(world) {
    this.world = world;
    this.opened = new Set();
    this.lit = new Set();
    this.events = [];
    this.index = -1;                // current block, -1 before the first reel
    this.mode = 'walk';             // walk | cable | finale
    this.player = { ...world.start };
    this.runs = [];                 // finished cable runs of the current block
    this.allRuns = [];              // finished cable of completed blocks
    this.cable = null;
    this.max = 0;
    this.results = [];
    this.moves = 0;
    this.refresh();
  }
  get block() { return this.world.blocks[this.index] || null; }
  refresh() {
    this.obstacles = this.world.obstacles.filter(o => !(o.id && this.opened.has(o.id)));
    this.corners = cornersOf(this.obstacles);
  }
  emit(type, data = {}) { this.events.push({ type, ...data }); }
  takeEvents() { const e = this.events; this.events = []; return e; }

  used() { return this.runs.reduce((s, r) => s + r.len, 0) + (this.cable ? this.cable.length() : 0); }
  left() { return this.max - this.used(); }

  blocked(p) {
    const b = this.world.bounds;
    if (p.x < b.x0 + PLAYER_R || p.x > b.x1 - PLAYER_R || p.z < b.z0 + PLAYER_R || p.z > b.z1 - PLAYER_R) return true;
    return this.obstacles.some(o => {
      const dx = Math.max(Math.abs(p.x - o.x) - o.w / 2, 0), dz = Math.max(Math.abs(p.z - o.z) - o.d / 2, 0);
      return dx * dx + dz * dz < PLAYER_R * PLAYER_R - 1e-6;
    });
  }
  // Push a circle out of walls so the player slides instead of sticking.
  resolve(p) {
    const b = this.world.bounds, r = PLAYER_R;
    let q = { ...p };
    for (let k = 0; k < 4; k++) {
      q.x = Math.max(b.x0 + r, Math.min(b.x1 - r, q.x));
      q.z = Math.max(b.z0 + r, Math.min(b.z1 - r, q.z));
      let hit = false;
      for (const o of this.obstacles) {
        const cx = Math.max(o.x - o.w / 2, Math.min(o.x + o.w / 2, q.x));
        const cz = Math.max(o.z - o.d / 2, Math.min(o.z + o.d / 2, q.z));
        const dx = q.x - cx, dz = q.z - cz, d = Math.hypot(dx, dz);
        if (d >= r - 1e-7) continue;
        hit = true;
        if (d > 1e-6) { q.x = cx + dx / d * r; q.z = cz + dz / d * r; }
        else {
          const l = q.x - (o.x - o.w / 2), rr = o.x + o.w / 2 - q.x, t = q.z - (o.z - o.d / 2), bt = o.z + o.d / 2 - q.z;
          const m = Math.min(l, rr, t, bt);
          if (m === l) q.x = o.x - o.w / 2 - r; else if (m === rr) q.x = o.x + o.w / 2 + r;
          else if (m === t) q.z = o.z - o.d / 2 - r; else q.z = o.z + o.d / 2 + r;
        }
      }
      if (!hit) break;
    }
    return q;
  }

  // dir: {x,z}, length up to 1
  update(dt, dir) {
    this.taut = false;
    const mag = Math.hypot(dir.x, dir.z);
    if (mag > 0.01 && this.mode !== 'finale') {
      const total = SPEED * Math.min(1, mag) * dt, n = Math.max(1, Math.ceil(total / 0.04));
      for (let i = 0; i < n; i++) this.substep(dir.x / mag * total / n, dir.z / mag * total / n);
    }
    if (this.mode === 'walk') {
      const next = this.world.blocks[this.index + 1];
      if (next && dist(this.player, next.junction) < 1.1) this.startBlock(this.index + 1);
    }
    this.updateLamps();
  }
  substep(dx, dz) {
    const p0 = this.player;
    let p1 = this.resolve({ x: p0.x + dx, z: p0.z + dz });
    if (this.blocked(p1)) return;
    if (this.mode !== 'cable') { this.player = p1; return; }
    const before = this.cable.clone(), runs = this.max - this.runs.reduce((s, r) => s + r.len, 0);
    this.cable.step(p1, this.corners);
    if (this.cable.length() > runs) {
      this.taut = true;
      const a = this.cable.last(), rem = runs - this.cable.fixedLength(), d = dist(a, p1);
      this.cable = before;
      if (rem <= 0.01) return;
      const q = { x: a.x + (p1.x - a.x) * rem / d, z: a.z + (p1.z - a.z) * rem / d };
      if (dist(q, p0) > 0.09 || this.blocked(q)) return;
      const test = before.clone();
      test.step(q, this.corners);
      if (test.length() > runs + 1e-3) return;
      this.cable = test;
      p1 = q;
    }
    this.player = p1;
  }

  startBlock(i) {
    this.index = i;
    this.mode = 'cable';
    this.max = this.block.cable;
    this.runs = [];
    this.cable = new Cable(this.block.junction);
    this.cable.moveTo(this.player, this.corners);
    this.emit('reel', { block: i });
  }

  nearShop() {
    if (this.mode !== 'cable') return null;
    let best = null;
    for (const s of this.block.shops) {
      if (this.lit.has(s.id)) continue;
      const d = dist(s.plug, this.player);
      if (d < PLUG_R && (!best || d < best.d)) best = { s, d };
    }
    return best && best.s;
  }
  connect() {
    const s = this.nearShop();
    if (!s) return false;
    const c = this.cable.clone();
    c.moveTo(s.plug, this.corners);
    const usedBefore = this.runs.reduce((t, r) => t + r.len, 0), len = c.length();
    if (usedBefore + len > this.max + GRACE) { this.emit('short', { shop: s.id, by: usedBefore + len - this.max }); return false; }
    this.runs.push({ pts: c.path(), len: Math.min(len, this.max - usedBefore), shop: s.id, cable: this.cable.clone(), player: { ...this.player }, max: this.max });
    this.lit.add(s.id);
    if (s.gift?.cable) this.max += s.gift.cable;
    if (s.gift?.open) { this.opened.add(s.gift.open); this.refresh(); }
    this.emit('plug', { shop: s.id, gift: s.gift || null });
    this.moves++;
    this.cable = new Cable(s.plug);
    this.cable.moveTo(this.player, this.corners);
    if (this.block.shops.every(q => this.lit.has(q.id))) this.finishBlock();
    this.updateLamps();
    return true;
  }
  undo() {
    if (this.mode !== 'cable') return false;
    const r = this.runs.pop();
    if (!r) return false;
    const s = this.block.shops.find(q => q.id === r.shop);
    this.lit.delete(r.shop);
    if (s.gift?.open) { this.opened.delete(s.gift.open); this.refresh(); }
    this.max = r.max;
    this.cable = r.cable;
    this.player = { ...r.player };
    this.emit('undo', { shop: r.shop });
    return true;
  }
  restart() {
    if (this.mode !== 'cable') return false;
    while (this.runs.length) this.undo();
    this.player = { ...this.block.spawn };
    this.cable = new Cable(this.block.junction);
    this.cable.moveTo(this.player, this.corners);
    this.emit('restart');
    return true;
  }
  finishBlock() {
    this.updateLamps();
    const b = this.block, lamps = b.lamps.filter(l => this.lit.has(l.id)).length;
    this.results[this.index] = { lamps, total: b.lamps.length, left: Math.max(0, this.max - this.runs.reduce((s, r) => s + r.len, 0)) };
    this.allRuns.push(...this.runs);
    this.runs = [];
    this.cable = null;
    if (b.exit) { this.opened.add(b.exit); this.refresh(); }
    const last = this.index === this.world.blocks.length - 1;
    this.mode = last ? 'finale' : 'walk';
    this.emit('block', { block: this.index, result: this.results[this.index] });
    if (last) this.emit('finale');
  }
  updateLamps() {
    if (!this.block || this.mode !== 'cable') return;
    const paths = this.runs.map(r => r.pts);
    if (this.cable) paths.push(this.cable.path());
    for (const l of this.block.lamps) {
      const on = paths.some(p => p.some((q, i) => i && segDist(l, p[i - 1], q) < LAMP_R));
      if (on && !this.lit.has(l.id)) { this.lit.add(l.id); this.emit('lamp', { lamp: l.id }); }
      else if (!on && this.lit.has(l.id)) { this.lit.delete(l.id); this.emit('lampOff', { lamp: l.id }); }
    }
  }
}
