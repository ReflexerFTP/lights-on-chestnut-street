// Loads the Tripo models and swaps them in for the simple shapes. If a file is missing, the simple shape stays.
import * as THREE from 'three';
import { GLTFLoader } from './vendor/loaders/GLTFLoader.js';
const loader = new GLTFLoader();
loader.register(p => { p.textureLoader = new THREE.TextureLoader(p.options.manager); return { name: 'plain-images' }; });

// fit: width, height, depth in metres; turn: rotation so that the front looks at the camera (+z)
export const MODELS = {
  bakery: { url: './models/bakery.glb', fit: [4.05, 3.15, 3.1], turn: -Math.PI / 2, at: [0, 0, 0], sign: { at: [-.13, 1.78, 1.24], scale: .84 }, chimney: [-.95, 3.0, -.1] },
  flowers: { url: './models/flowers.glb', fit: [4.15, 3.1, 3.1], turn: -Math.PI / 2, sign: { at: [.08, 2.28, 1.08], scale: .64 } },
  workshop: { url: './models/workshop.glb', fit: [4.0, 2.75, 3.1], turn: -Math.PI / 2, sign: { at: [-.02, 2.45, 1.26], scale: .69 }, extra: [.35, -.25, -.7] },
  cinema: { url: './models/cinema.glb', fit: [4.15, 3.7, 3.1], turn: -Math.PI / 2, heights: [[.25, .5], [.82, .74]], sign: { at: [-.05, 1.44, 1.53], scale: .9 }, extra: [0, -.6, .1] },
  books: { url: './models/books.glb', fit: [4.5, 3.7, 3.1], turn: -Math.PI / 2, lift: { x: .787, y: .37, to: [.62, .97, .42], scale: 1.25 }, sign: { at: [.1, 2.35, 1.3], scale: .8 } },
  toys: { url: './models/toys.glb', fit: [4.15, 3.3, 3.1], turn: -Math.PI / 2, sign: { at: [-.52, 1.94, 1.09], scale: .58 } },
  hero: { url: './models/electrician.glb', fit: { height: 1.62 }, turn: -Math.PI / 2, rig: true },
};
export async function loadModel({ url, fit, turn = 0, at = [0, 0, 0], rig, heights, lift }) {
  const { scene } = await loader.loadAsync(url), turned = new THREE.Group(), g = new THREE.Group(), mats = new Set();
  turned.add(scene); turned.rotation.y = turn; turned.updateMatrixWorld(true);
  if (lift) liftPart(turned, lift);
  if (heights) reshape(turned, heights);
  const b = new THREE.Box3().setFromObject(turned), s = b.getSize(new THREE.Vector3()), c = b.getCenter(new THREE.Vector3());
  const k = fit.length ? new THREE.Vector3(fit[0] / s.x, fit[1] / s.y, fit[2] / s.z) : new THREE.Vector3().setScalar(fit.height / s.y);
  const hold = new THREE.Group(); hold.add(turned); hold.scale.copy(k); hold.position.set(at[0] - c.x * k.x, at[1] - b.min.y * k.y, at[2] - c.z * k.z); g.add(hold);
  scene.traverse(o => {
    if (!o.isMesh) return;
    o.castShadow = o.receiveShadow = true;
    const old = o.material; o.material = new THREE.MeshLambertMaterial({ map: old.map, color: old.map ? '#ffffff' : old.color, emissive: '#ffffff', emissiveMap: old.map, emissiveIntensity: 0 });
    mats.add(o.material);
  });
  g.userData.mats = [...mats];
  return rig ? rigged(g, fit.height) : g;
}

// Moves a loose part of the model: everything right of x and below y goes to a new place. All numbers are shares of the model size.
function liftPart(root, { x, y, to, scale }) {
  const b = new THREE.Box3().setFromObject(root), s = b.getSize(new THREE.Vector3()), v = new THREE.Vector3(), part = new THREE.Box3();
  root.traverse(o => {
    if (!o.isMesh) return;
    const p = o.geometry.attributes.position, idx = o.geometry.index.array, q = new Float32Array(p.count * 3), on = new Uint8Array(p.count), back = o.matrixWorld.clone().invert();
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld).toArray(q, i * 3); if ((v.x - b.min.x) / s.x > x && (v.y - b.min.y) / s.y < y) { on[i] = 1; part.expandByPoint(v); } }
    const c = part.getCenter(new THREE.Vector3()), t = new THREE.Vector3(...to).multiply(s).add(b.min); c.y = part.min.y;
    for (let i = 0; i < p.count; i++) { v.fromArray(q, i * 3); if (on[i]) v.sub(c).multiplyScalar(scale).add(t); v.applyMatrix4(back).toArray(q, i * 3); }
    const keep = []; for (let i = 0; i < idx.length; i += 3) if (on[idx[i]] === on[idx[i + 1]] && on[idx[i]] === on[idx[i + 2]]) keep.push(idx[i], idx[i + 1], idx[i + 2]);
    o.geometry.setIndex(keep); o.geometry.setAttribute('position', new THREE.BufferAttribute(q, 3)); o.geometry.computeBoundingBox(); o.geometry.computeBoundingSphere();
  });
}

// Changes proportions by height: pairs [was, becomes], both as a share of the full height. Squeezes a blank wall, enlarges the entrance.
function reshape(root, pairs) {
  const b = new THREE.Box3().setFromObject(root), y0 = b.min.y, h = b.max.y - y0, v = new THREE.Vector3(), P = [[0, 0], ...pairs, [1, 1]];
  const map = t => { let i = 1; while (i < P.length - 1 && t > P[i][0]) i++; const [a, c] = P[i - 1], [d, e] = P[i]; return c + (t - a) / (d - a) * (e - c); };
  root.traverse(o => {
    if (!o.isMesh) return;
    const p = o.geometry.attributes.position, q = new Float32Array(p.count * 3), back = o.matrixWorld.clone().invert();
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld); v.y = y0 + map((v.y - y0) / h) * h; v.applyMatrix4(back).toArray(q, i * 3); }
    o.geometry.setAttribute('position', new THREE.BufferAttribute(q, 3)); o.geometry.computeBoundingBox(); o.geometry.computeBoundingSphere();
  });
}

// Our own small skeleton: Tripo gives one solid mesh, so each point follows the nearest limb by its position.
function rigged(g, H) {
  g.updateMatrixWorld(true);
  let src; g.traverse(o => { if (o.isMesh && !src) src = o; });
  const n = src.geometry.attributes.position.count, P = new Float32Array(n * 3), N = new Float32Array(n * 3), I = new Uint16Array(n * 4), W = new Float32Array(n * 4);
  const v = new THREE.Vector3(), nm = new THREE.Matrix3().getNormalMatrix(src.matrixWorld), S = (a, b, x) => THREE.MathUtils.smoothstep(x, Math.min(a, b), Math.max(a, b)) * (a < b ? 1 : -1) + (a < b ? 0 : 1);
  for (let i = 0; i < n; i++) {
    v.fromBufferAttribute(src.geometry.attributes.position, i).applyMatrix4(src.matrixWorld); v.toArray(P, i * 3);
    const x = v.x / H, y = v.y / H, head = S(.565, .605, y), arm = (1 - head) * S(.135, .2, Math.abs(x)) * S(.37, .41, y), leg = (1 - head) * (1 - arm) * S(.29, .19, y), right = S(-.02, .02, x);
    v.fromBufferAttribute(src.geometry.attributes.normal, i).applyMatrix3(nm).normalize().toArray(N, i * 3);
    I.set([0, 1, x > 0 ? 3 : 2, x > 0 ? 5 : 4], i * 4);
    const side = x > 0 ? right : 1 - right, w = [Math.max(0, 1 - head - arm - leg * side), head, arm, leg * side], t = w[0] + w[1] + w[2] + w[3]; W.set(w.map(q => q / t), i * 4);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(P, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(N, 3)); geo.setAttribute('uv', src.geometry.attributes.uv);
  geo.setAttribute('skinIndex', new THREE.BufferAttribute(I, 4)); geo.setAttribute('skinWeight', new THREE.BufferAttribute(W, 4)); geo.setIndex(src.geometry.index);
  const bone = (x, y, z, p) => { const b = new THREE.Bone(); b.position.set(x * H, y * H, z * H); p?.add(b); return b; };
  const root = bone(0, 0, 0), head = bone(0, .57, 0, root), armL = bone(-.15, .49, 0, root), armR = bone(.15, .49, 0, root), legL = bone(-.08, .27, 0, root), legR = bone(.08, .27, 0, root);
  const mesh = new THREE.SkinnedMesh(geo, src.material); mesh.add(root); mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false;
  mesh.updateMatrixWorld(true); mesh.bind(new THREE.Skeleton([root, head, armL, armR, legL, legR]));
  const out = new THREE.Group(); out.add(mesh); out.userData = { mats: [src.material], bones: { head, armL, armR, legL, legR } };
  return out;
}
