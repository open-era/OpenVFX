import { defineEffect, hash, Rng } from '../../core/index.ts';
import type { Vec2 } from '../../core/index.ts';
import { saltIce } from '../../shapes/salt-ice.ts';

function smooth(x: number) {
  const t = Math.min(1, Math.max(0, x));
  return t * t * (3 - 2 * t);
}

// Invert one round of the core's integer hash (hash(a, b)): every step is a xor-shift or an odd multiply, both
// reversible on 32 bits. Used to recover the play seed from the builder's own first Rng state.
const MOD32 = 1n << 32n;
const invOdd = (value: number): number => {
  const a = BigInt(value >>> 0);
  let x = 1n;
  for (let i = 0; i < 6; i += 1) x = (x * (2n - a * x)) % MOD32;
  return Number(x & 0xffffffffn);
};
const undoShift = (y: number, s: number): number => {
  let x = y >>> 0;
  for (let d = s; d < 32; d *= 2) x = (x ^ (x >>> d)) >>> 0;
  return x | 0;
};
const undoMul = (y: number, c: number): number => Math.imul(y, invOdd(c)) | 0;
const UNHASH_B = 0xb11d;
function seedFromState(state: number): number {
  let h = undoShift(undoMul(undoShift(state >>> 0, 16), 0xc2b2ae35), 15);
  h = undoMul(h, 0x85ebca6b);
  h = undoShift(undoMul(undoShift(h, 16), 0x297a2d39), 13);
  h = undoMul(h ^ Math.imul(UNHASH_B, 0xc2b2ae35), 0x2c1b3c6d);
  h = undoShift(h, 15);
  return undoMul(h ^ 0x9e3779b9, 0x85ebca6b);
}

// 3D-first: each ice block is a bevelled solid prism standing on the floor with its crystal vein raised
// proud through the mass, while the original painted blocks ride upright in front as their lit faces.
// The play's centre is lifted with them so the flat 2D framing stays exactly where it was; in flat hosts
// the solids' squashed silhouettes sit wholly inside the painted opaque bodies, leaving the 2D sheet unchanged.
const LIFT = 1.2;
const ICE_H = 0.6;
const ICE_DEPTH = 0.9;
const ICE_SOLID = {
  kind: 'extrude' as const,
  outline: [
    [-0.64, 0], [0.64, 0], [0.74, 0.10], [0.74, 0.50], [0.64, 0.60],
    [-0.64, 0.60], [-0.74, 0.50], [-0.74, 0.10],
  ] as Vec2[],
  depth: ICE_DEPTH,
  bevel: 0.035,
};

// A raised crystal seam through the block along the drawing's own diagonal band (x - 0.53 y = vein),
// mapped onto the solid's local front outline and left proud of both faces.
function veinSolid(vein: number) {
  const half = 0.07;
  const xAt = (up: number): number => vein + 0.53 * (1.4 * up - 0.45);
  const lo = 0.04;
  const hi = 0.56;
  const outline: Vec2[] = [
    [xAt(lo) - half, lo], [xAt(lo) + half, lo], [xAt(hi) + half, hi], [xAt(hi) - half, hi],
  ];
  return { kind: 'extrude' as const, outline, depth: ICE_DEPTH + 0.06, bevel: 0.01 };
}

export default defineEffect({
  id: 'ice.salt-settling',
  title: 'Salt settling on ice blocks',
  category: 'ice',
  use: 'Play between two ice blocks as a pinch of loose salt scatters over their upper faces and settles.',
  find: {
    en: ['salt settling on ice blocks', 'sprinkle salt on ice', 'rock salt grains', 'salt crystals on ice cubes', 'deicing grit'],
    zh: ['盐粒落在冰块上', '冰面撒盐', '盐晶沉积', '粗盐颗粒', '除冰盐'],
  },
  events: ['hit.light'],
  timing: 'once', duration: 2.25, center: [0, 0.43 + LIFT], extent: 1.95, extentMax: 2.75,
  kind: 'grains', objects: ['ice', 'facets'], elemental: true,
  params: {
    radius: { default: 1, min: 0.7, max: 1.28, about: 'Scale of the ice blocks and the surfaces that catch salt.' },
    companion: { default: 0.84, min: 0, max: 1, about: 'Relative size of the second block, 0 for just one block.' },
    drop: { default: 0, min: 0, max: 1.85, about: 'Height the ice falls before salting, 0 for stationary blocks.' },
    count: { default: 68, min: 18, max: 106, about: 'Number of crystals released in the pinch.' },
    grainSize: { default: 0.048, min: 0.032, max: 0.078, about: 'Half width of an average salt crystal.' },
    spread: { default: 0.81, min: 0.38, max: 0.97, about: 'Fraction of each top face covered by the scatter.' },
    height: { default: 1.48, min: 0.64, max: 2.08, about: 'Distance from the release to the ice surface.' },
    pour: { default: 0.85, min: 0.32, max: 1.06, about: 'Seconds to release the last grains when the ice starts at rest.' },
    bounce: { default: 0.23, min: 0.05, max: 0.38, about: 'Fraction of downward speed kept for a hop on the ice.' },
  },
  variants: {
    fallingBlock: {
      about: 'A single ice block drops intact and lands without shedding fragments.',
      params: { companion: 0, drop: 1.85, radius: 1.16 }, parts: { salt: { off: true } }, speed: 1.38,
    },
    rockSalt: {
      about: 'A short pinch of coarse crystals skips high across deep blue ice.',
      params: { count: 26, grainSize: 0.077, pour: 0.36, bounce: 0.37, spread: 0.94 },
      colors: ['#479bcf', '#244e93', '#94e4ff', '#fff6e5'],
    },
    fineDusting: {
      about: 'A slow stream of fine salt coats the middle of one broad ice cube.',
      params: { companion: 0, radius: 1.27, grainSize: 0.033, spread: 0.65, count: 102, height: 1, pour: 1.05, bounce: 0.08 },
      speed: 0.83,
    },
    popcornSprinkle: {
      about: 'Sparkling white salt sprinkles shower heavily over two warm golden popcorn pieces.',
      params: { count: 106, grainSize: 0.04, spread: 0.94, height: 1.76, pour: 1.02, bounce: 0.31, companion: 0.9, radius: 1.02 },
      colors: ['#ffd15c', '#d98a2b', '#fff2b8', '#fffdf0'],
      parts: { salt: { colors: ['#ffffff', '#fff6da', '#ffffff', '#ffffff'], brightness: 1.2, glow: 1.6, size: 1.12, blend: 'add' } },
      glow: 1.5,
    },
  },
  build(fx) {
    const { radius, companion, drop, count, grainSize, spread, height, pour, bounce } = fx.p as Record<
      'radius' | 'companion' | 'drop' | 'count' | 'grainSize' | 'spread' | 'height' | 'pour' | 'bounce', number>;
    const { gravity, wind, lift, floor } = fx.look;
    // The salt keeps the very same random stream the original single-layer-order build drew from (the core seeds
    // a sim from the play seed and its layer index, which is 4 for the original four painted blocks). With the
    // solid layers and painted faces added before it the index moves, so seed the salt's own stream from that
    // same point: the 2D sheet keeps every crystal exactly where it was.
    const state = (fx.rand as unknown as { s?: number }).s;
    const saltSeed = hash(typeof state === 'number' ? seedFromState(state) : 0, 4, 0x51);
    const motion = fx.reduced ? 0.32 : 1;
    const duration = fx.duration;
    const fall = Math.sqrt(drop * motion / 7);
    const start = fall + 0.04;
    const stream = pour * (1 - fall * 0.8);
    const exit = (t: number) => 1 - smooth((t - 1.87) / 0.32);
    const offset = (t: number) => {
      const elapsed = Math.min(fall, t);
      return drop * motion + (0.5 * lift - 7 * gravity) * elapsed * elapsed;
    };
    // Placed a lift above the floor; the play's centre carries the same lift so the 2D framings match.
    const blocks = [
      { x: -0.91 * companion * radius, y: -0.18 * radius, r: radius },
      { x: 0.91 * radius, y: -0.36 * radius, r: radius * companion },
    ];
    let index = 0;
    for (const { x, y: y0, r } of blocks.filter(block => block.r > 0)) {
      const vein = fx.rand.range(-0.34, 0.23);
      const yaw = index === 0 ? 0.12 : -0.16;
      index += 1;
      const y = y0 + LIFT;
      const away = 2 * (y - 0.2 * r);
      const front = -away + 0.5 * r;
      const pos = (u: number): [number, number, number] => {
        const t = u * duration;
        const dy0 = y0 + offset(t);
        const dy = dy0 + LIFT;
        return [
          x + 0.5 * wind * Math.min(t, fall) ** 2,
          floor && y0 + drop * motion >= floor.y ? Math.max(floor.y, dy0) + LIFT : dy,
          front,
        ];
      };
      const size = (u: number) => r * (0.85 + 0.15 * smooth(u * 22)) * exit(u * duration);
      // A dropped block's solid sets down with it: it rises out of the floor as the painted block lands, so the
      // solid never races past its landing while the painted face stops there.
      const solidSize = (u: number) => size(u) * (drop > 0 ? smooth((u * duration - fall + 0.02) / 0.08) : 1);
      // Solid ice block standing on the floor, with depth across the scene.
      fx.mesh({
        name: 'ice', geometry: ICE_SOLID, size: solidSize, pos: [x, away, 0], dur: duration, variation: 0,
        rot: yaw, gravity: 0, drag: 0, speed: 0, lift: 0,
        color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.6, emissive: 0.08, fallback: 'none',
      });
      // Raised crystal seam through the block.
      fx.mesh({
        name: 'facets', geometry: veinSolid(vein), size: solidSize, pos: [x, away, 0], dur: duration, variation: 0,
        rot: yaw, gravity: 0, drag: 0, speed: 0, lift: 0,
        color: 'core', color2: 'primary', color3: 'accent', rim: 1.0, emissive: 0.34, fallback: 'none',
      });
      // The original painted block: the lit face standing upright just in front of the solid.
      fx.shape(saltIce, {
        name: 'ice', pos, size, dur: duration, facing: 'upright',
        color: 'primary', color2: 'secondary', color3: 'accent', p: { vein }, glow: 0,
      });
      fx.shape(saltIce, {
        name: 'facets', pos, size, dur: duration, facing: 'upright',
        color: 'core', p: { polish: 1, vein }, glow: 0.09,
      });
    }

    // Each crystal keeps its depth on the oblique top plane. A tiny kick on
    // contact lets one grain roll away while its neighbours stay at rest.
    const n = Math.round(count * fx.intensity);
    const drift = fx.rand.range(-0.22, 0.22) * motion;
    const grainWidth = grainSize * (1 + 0.46 * fx.look.edge);
    const ownSalt = fx.recoloured('salt', true);
    fx.sim({
      name: 'salt',
      init(_stream) {
        const rng = new Rng(saltSeed);
        return Array.from({ length: n }, (_, i) => {
          const block = blocks[rng.next() < companion * companion / (1 + companion * companion) ? 1 : 0]!;
          const coverage = Math.min(0.99, spread * (1 + Math.max(0, grainSize - 0.048) * 6));
          const a = rng.range(-0.5, 0.5) * coverage;
          const b = rng.range(-0.5, 0.5) * coverage;
          const s = grainWidth * rng.range(0.65, 1.28);
          const top = block.y + LIFT + offset(fall) + block.r * (0.39 + 0.35 * (a - b)) + s * 0.58;
          const travel = height * motion * rng.range(0.76, 1.04);
          const vx = rng.range(-0.29, 0.29) * motion + drift;
          const x = block.x + 0.5 * wind * fall * fall + block.r * (0.7 * a + 1.06 * b);
          return {
            at: start + stream * ((i % 7 + rng.next()) / 7),
            x: x - vx * Math.sqrt(travel / 8), y: top + travel, vx, vy: 0, top, s,
            angle: rng.angle(), spin: rng.range(-6, 6) * motion, kick: rng.range(-0.55, 0.55) * motion,
            resting: false, hops: 0,
          };
        });
      },
      step(grains, dt, t, _rng, io) {
        for (const g of grains) {
          if (t >= g.at && !g.resting) {
            g.vx += io.wind * dt;
            g.vy += (lift - 16 * io.gravity) * dt;
            g.x += g.vx * dt;
            g.y += g.vy * dt;
            g.angle += g.spin * dt;
            const floorY = io.floor ? io.floor.y + LIFT : 0;
            const floorHit = io.floor && floorY > g.top ? io.floor : null;
            const surface = floorHit ? floorY : g.top;
            if (g.y <= surface && g.vy < 0) {
              g.y = surface;
              g.vy *= -(floorHit ? floorHit.bounce : bounce * motion);
              g.vx = floorHit ? g.vx * (1 - floorHit.friction) : g.kick / (1 + g.hops);
              g.spin *= -0.35;
              g.resting = g.vy < 0.38 || ++g.hops > 2;
            }
          }
        }
      },
      draw(grains, pen, t, io) {
        const limit = Math.round(grains.length * io.density);
        for (let i = 0; i < limit; i++) {
          const g = grains[i]!;
          const size = g.s * smooth((t - g.at) / 0.067) * (1 - smooth((t - 1.7 - 0.09 * (i % 4) / 3) / 0.2));
          if (size > 0) {
            const landed = g.hops > 0 || g.resting;
            const floorY = io.floor ? io.floor.y + LIFT : null;
            pen.mark({ x: g.x + size * 0.22, y: (landed ? Math.max(g.top, floorY ?? g.top) : g.y) - size * 0.37,
              size: size * 1.12, aspect: landed ? 0.57 : 0.88, sprite: landed ? 'diamond' : 'square',
              color: 'secondary', rot: landed ? 0 : g.angle, glow: 0 });
            pen.mark({ x: g.x, y: g.y, size, sprite: 'square', color: ownSalt ? 'primary' : 'core', rot: g.angle, glow: 0 });
            if (landed && !fx.look.theme.pixel) {
              pen.mark({ x: g.x - size * 0.24, y: g.y + size * 0.26, size: size * 0.46,
                sprite: 'square', color: 'light', rot: g.angle, glow: 0.06 });
            }
          }
        }
      },
    });
    if (drop > 0) fx.sound('hit', { at: fall, pitch: 0.83, volume: 0.35 });
    for (let i = 0; i < 4; i++) {
      fx.sound('hit', { at: start + Math.sqrt(height * motion / 8) + stream * i / 4, pitch: 1.8 + i * 0.06, volume: 0.055 });
    }
  },
});
