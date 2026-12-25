// Shortest way around obstacles: used for tap-to-walk, for the link between blocks and for the tests.
import { cornersOf, dist, CABLE_M } from './core.js';

export function clear(a, b, obs, m) {
  for (const o of obs) {
    let t0 = 0, t1 = 1, ok = false;
    for (const [p, d, c, h] of [[a.x, b.x - a.x, o.x, o.w / 2 + m], [a.z, b.z - a.z, o.z, o.d / 2 + m]]) {
      if (Math.abs(d) < 1e-9) { if (p <= c - h || p >= c + h) ok = true; continue; }
      let u = (c - h - p) / d, v = (c + h - p) / d;
      if (u > v) [u, v] = [v, u];
      t0 = Math.max(t0, u); t1 = Math.min(t1, v);
    }
    if (!ok && t1 - t0 > 1e-6) return false;
  }
  return true;
}
const cache = new WeakMap();
function graph(obs, bounds, m) {
  let byM = cache.get(obs);
  if (!byM) cache.set(obs, byM = new Map());
  if (!byM.has(m)) {
    const pad = m > CABLE_M ? m : 0;
    const n = cornersOf(obs, m + 1e-4).filter(c => c.x > bounds.x0 + pad && c.x < bounds.x1 - pad && c.z > bounds.z0 + pad && c.z < bounds.z1 - pad);
    const adj = n.map(() => []);
    for (let i = 0; i < n.length; i++) for (let k = i + 1; k < n.length; k++) if (clear(n[i], n[k], obs, m)) { const d = dist(n[i], n[k]); adj[i].push([k, d]); adj[k].push([i, d]); }
    byM.set(m, { n, adj });
  }
  return byM.get(m);
}
export function pathBetween(a, b, obs, bounds, m = CABLE_M) {
  if (clear(a, b, obs, m)) return { len: dist(a, b), pts: [a, b] };
  const { n, adj } = graph(obs, bounds, m);
  const D = n.map(c => clear(a, c, obs, m) ? dist(a, c) : Infinity), P = n.map(() => -1), done = n.map(() => false);
  let best = Infinity, via = -1;
  for (;;) {
    let i = -1;
    for (let k = 0; k < n.length; k++) if (!done[k] && D[k] < Infinity && (i < 0 || D[k] < D[i])) i = k;
    if (i < 0 || D[i] >= best) break;
    done[i] = true;
    const e = D[i] + dist(n[i], b);
    if (e < best && clear(n[i], b, obs, m)) { best = e; via = i; }
    for (const [k, d] of adj[i]) if (!done[k] && D[i] + d < D[k] - 1e-9) { D[k] = D[i] + d; P[k] = i; }
  }
  const pts = [];
  if (via >= 0) { pts.push(b); for (let k = via; k >= 0; k = P[k]) pts.unshift(n[k]); pts.unshift(a); }
  return { len: best, pts };
}

// A point that touches an obstacle is moved just outside its safety margin, so a way can start or end there.
export function free(p, obs, bounds, m) {
  let q = { x: p.x, z: p.z };
  for (let k = 0; k < 8; k++) {
    q.x = Math.max(bounds.x0 + m, Math.min(bounds.x1 - m, q.x)); q.z = Math.max(bounds.z0 + m, Math.min(bounds.z1 - m, q.z));
    const o = obs.find(o => Math.abs(q.x - o.x) < o.w / 2 + m - 1e-6 && Math.abs(q.z - o.z) < o.d / 2 + m - 1e-6); if (!o) return q;
    const hx = o.w / 2 + m + 1e-4, hz = o.d / 2 + m + 1e-4;
    const out = [[o.x - hx, q.z], [o.x + hx, q.z], [q.x, o.z - hz], [q.x, o.z + hz]].map(([x, z]) => ({ x, z }))
      .filter(c => c.x >= bounds.x0 + m && c.x <= bounds.x1 - m && c.z >= bounds.z0 + m && c.z <= bounds.z1 - m).sort((a, b) => dist(a, q) - dist(b, q));
    if (!out.length) return p;
    q = out.find(c => !obs.some(o => Math.abs(c.x - o.x) < o.w / 2 + m - 1e-6 && Math.abs(c.z - o.z) < o.d / 2 + m - 1e-6)) || out[0];
  }
  return q;
}
// The way a person takes after a tap: always starts where they stand.
export function walkPath(a, b, obs, bounds, m = .42) {
  const p = free(a, obs, bounds, m), r = pathBetween(p, free(b, obs, bounds, m), obs, bounds, m);
  return r.pts.length && dist(a, p) > .01 ? [a, ...r.pts] : r.pts;
}
