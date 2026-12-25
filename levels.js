// The street: three blocks, 20 m each. Coordinates in metres, x along the street, z towards the camera.
const W = 20;
const shop = (id, x, gift = null) => ({ id, x, z: -5.2, w: 3.6, d: 2.6, plug: { x, z: -3.2 }, gift });
const hedge = (x, z0, z1) => ({ kind: 'hedge', x, z: (z0 + z1) / 2, w: .6, d: z1 - z0 });
const planter = (x, z) => ({ kind: 'planter', x, z, w: 1.4, d: 1.4 });
const bench = (x, z) => ({ kind: 'bench', x, z, w: 2.2, d: .7 });
const car = (x, z) => ({ kind: 'car', x, z, w: 2.9, d: 1.4 });

const plan = [
  { cable: 18, gen: [4, 2.8], shops: [shop('bakery', 14.6)], lamps: [[8.6, 4.4], [12.2, -.9]],
    things: [hedge(9, -6.5, 1.4), car(14.6, 2.6), planter(4.4, -2.6)] },
  { cable: 16.5, gen: [9.5, 3.4], shops: [shop('flowers', 5.2), shop('workshop', 16.6, { cable: 11 })], lamps: [[8.5, .2], [13.8, 3.8]],
    things: [hedge(10.9, -6.5, -.9), planter(4.3, 1.2), planter(13.8, 1.8)] },
  { cable: 29.5, gen: [10.4, 4.7], shops: [shop('toys', 3), shop('books', 10, { cable: 8 }), shop('cinema', 16.4, { open: 'pass' })], lamps: [[8.6, 2.3], [2.2, -1.7], [15.5, 1.9]],
    things: [hedge(6.5, -6.5, 3.2), hedge(13.2, -6.5, -3.5), { kind: 'screen', id: 'pass', x: 13.2, z: -2.6, w: .6, d: 1.8 }, hedge(13.2, -1.7, 3.8), planter(15.9, -.4), bench(3.8, 1.7), car(10.1, .3)] },
];

const move = (o, dx) => ({ ...o, x: +(o.x + dx).toFixed(3) });
const obstacles = [], blocks = [];
plan.forEach((p, i) => {
  const dx = i * W;
  const shops = p.shops.map(s => ({ ...move(s, dx), plug: move(s.plug, dx) }));
  const gen = { kind: 'gen', x: p.gen[0] + dx, z: p.gen[1], w: .9, d: .7 };
  const lamps = p.lamps.map(([x, z], k) => ({ kind: 'lamp', id: `lamp${i}${k}`, x: x + dx, z, w: .34, d: .34 }));
  const junction = { x: gen.x, z: +(gen.z + .85).toFixed(3) };
  shops.forEach(s => obstacles.push({ kind: 'shop', shop: s.id, x: s.x, z: s.z, w: s.w, d: s.d }));
  p.things.forEach(t => obstacles.push(move(t, dx)));
  obstacles.push(gen);
  lamps.forEach(l => obstacles.push({ kind: 'lamp', lamp: l.id, x: l.x, z: l.z, w: l.w, d: l.d }));
  // wall with a gate at the end of the block
  const x = dx + W;
  if (i < plan.length - 1) {
    obstacles.push({ kind: 'wall', x, z: -3.2, w: .6, d: 6.6 }, { kind: 'wall', x, z: 4.6, w: .6, d: 3.8 }, { kind: 'gate', id: 'gate' + i, x, z: 1.4, w: .6, d: 2.6 });
  }
  blocks.push({ x0: dx, x1: x, cable: p.cable, junction, spawn: { x: junction.x, z: junction.z + .45 }, shops, lamps, exit: i < plan.length - 1 ? 'gate' + i : null });
});

export const world = { bounds: { x0: 0, x1: plan.length * W, z0: -6.5, z1: 6.5 }, start: { x: 1.2, z: 1.2 }, obstacles, blocks };
