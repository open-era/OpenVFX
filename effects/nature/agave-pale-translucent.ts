import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx, Vec3 } from '../../core/index.ts';
import { agaveHalo, agaveLeaf, agavePool } from '../../shapes/agave-pale-leaves.ts';

type Params = 'count' | 'length' | 'breadth' | 'spread' | 'turn' | 'travel' | 'wave' | 'translucence' | 'motes' | 'pool';

const D = 3.3;

function compose(fx: Fx<Params>, calm: boolean): void {
  const p = fx.p;
  const { count, length, breadth, spread, turn, travel, wave, translucence, motes, pool } = p;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const n = Math.round(count);
  const sizeK = Math.pow(fx.intensity, 0.22);
  const appear = (u: number): number => ease.smooth(clamp01((u * D) / 0.16));
  const endFade = (u: number): number => ease.smooth(clamp01((D - 0.12 - u * D) / 0.68));
  const hold = (u: number): number => appear(u) * endFade(u);
  const surge = (u: number): number => ease.smooth(clamp01((u * D - 0.2) / Math.max(0.4, 0.9 * (wave + travel))));

  // 1. A pale sunburst behind the rosette, its light spilling out between the leaves.
  const haloSize = (0.58 * length + 0.32) * k;
  const haloY = 0.46 * length * k;
  const rays = Math.max(6, Math.round(n * 1.15));
  fx.shape(agaveHalo, {
    name: 'halo', dur: D, pos: [0, haloY, -0.45 * k], size: haloSize,
    color: 'primary', color2: 'secondary', color3: 'core',
    alpha: (u) => hold(u) * (0.32 + 0.68 * surge(u)),
    glow: soft ? 0.42 : 0.1,
    p: { radius: 0.95, rays, power: 2 },
  });

  // 2. Transmitted light pooled on the ground under the translucent plant.
  const grow = (u: number): number => ease.outCubic(clamp01((u * D - 0.35) / 1.45));
  fx.shape(agavePool, {
    name: 'lightPool', space: 'ground', pos: [0, -0.04 * k, 0], dur: D,
    size: [(u) => pool * k * grow(u), (u) => pool * k * grow(u) * 0.72],
    color: 'primary', color2: 'secondary', color3: 'core',
    alpha: (u) => hold(u) * (0.25 + 0.75 * grow(u)),
    glow: soft ? 0.5 : 0.1,
    p: { radius: 0.95, rays, power: 1.7 },
  });

  // 3. The agave rosette: upright sword leaves at their own turn, depth and base around the crown.
  // The pale front runs from the heart outward, and up each blade from base to tip.
  interface Leaf {
    pos: (u: number) => Vec3;
    angle: (u: number) => number;
    yaw: number;
    size: number;
    front: (u: number) => number;
    bend: number;
    blade: number;
    teeth: number;
    depth: number;
  }
  const leaves: Leaf[] = [];
  for (let i = 0; i < n; i++) {
    const f = n > 1 ? 2 * i / (n - 1) - 1 : 0;
    const s = Math.max(-1, Math.min(1, f + fx.rand.range(-0.045, 0.045)));
    const a = Math.abs(s);
    const leanAbs = spread * Math.pow(a, 0.92) + fx.rand.range(-0.03, 0.03) * a;
    const lean0 = (s < 0 ? -1 : 1) * Math.max(0, leanAbs);
    const lenF = (1 - 0.34 * Math.pow(a, 1.25)) * fx.rand.range(0.95, 1.05);
    const S = (length * lenF * k) / 1.81;
    const cdist = 0.89 * S;
    // Even leaves turn their planes toward the viewer and odd ones away, giving the rosette real depth.
    const sideTurn = i % 2 === 0 ? -1 : 1;
    const yaw = sideTurn * s * turn + fx.rand.range(-0.05, 0.05) * (0.4 + 0.6 * a);
    const baseX = s * 0.11 * k + fx.rand.range(-0.03, 0.03);
    const baseY = (0.03 + (1 - a) * 0.06) * k + fx.rand.range(-0.01, 0.01);
    const baseZ = (sideTurn < 0 ? 0.10 : -0.12) * k + fx.rand.range(-0.04, 0.04);
    const ux = Math.cos(yaw);
    const uz = -Math.sin(yaw);
    const phase = fx.rand.range(0, TAU);
    const sway = 0.045 * (calm ? 0.22 : 1);
    const angle = (u: number): number => lean0 + sway * Math.sin(phase + u * D * 1.8);
    const pos = (u: number): Vec3 => {
      const ang = angle(u);
      return [
        baseX + cdist * ux * Math.sin(ang),
        baseY + cdist * Math.cos(ang),
        baseZ + cdist * uz * Math.sin(ang),
      ];
    };
    const delay = 0.22 + wave * Math.pow(a, 0.9) + fx.rand.range(-0.04, 0.04);
    const front = (u: number): number => clamp01((u * D - delay) / travel) * 1.38;
    leaves.push({
      pos, angle, yaw, size: S, front,
      bend: fx.rand.range(-0.07, 0.07) + s * 0.03,
      blade: breadth * fx.rand.range(0.93, 1.06),
      teeth: 0.03 * fx.rand.range(0.8, 1.2),
      depth: baseZ + cdist * uz * Math.sin(lean0),
    });
  }
  leaves.sort((a, b) => a.depth - b.depth);
  for (const leaf of leaves) {
    const facing: Vec3 = [Math.sin(leaf.yaw), 0, Math.cos(leaf.yaw)];
    fx.shape(agaveLeaf, {
      name: 'leaves', dur: D, pos: leaf.pos, rot: (u) => Math.PI / 2 - leaf.angle(u), facing, size: leaf.size,
      color: 'primary', color2: 'secondary', color3: 'core',
      alpha: hold, glow: soft ? 0.11 : 0.04,
      p: { breadth: leaf.blade, bend: leaf.bend, front: leaf.front, lit: translucence, teeth: leaf.teeth },
    });
  }

  // 4. Pale motes lifting off the glassy blades, buoyant in the air around the plant.
  const emit = Math.min(1.9, D - 1.2);
  fx.sprites({
    name: 'motes', sprite: 'mote', count: Math.max(0, Math.round(motes * fx.intensity)),
    at: 0.45, emit: Math.min(1.5, emit), life: [0.55, 0.95],
    from: { shape: 'box', w: 1.4 * k, h: 1.35 * k, at: [0, 0.95 * k] },
    flight: { from3d: { shape: 'sphere', at: [0, 0.95 * k, 0], r: 0.66 * k }, tilt: 0.28, dragZ: 0.8, flowZ: 0.18 },
    dir: Math.PI / 2, spread: 1.15, speed: [0.1, 0.36], gravity: -0.42, drag: 0.8,
    wobble: { amp: 0.045, freq: 1.15 },
    size: [0.042 * sizeK, 0.098 * sizeK],
    sizeOver: keys([0, 0], [0.22, 1], [0.74, 0.88], [1, 0]),
    alphaOver: (u) => Math.min(1, u / 0.12) * Math.min(1, (1 - u) / 0.32),
    color: ['core', 'primary', 'secondary'], glow: soft ? 0.9 : 0.2,
  });

  // 5. Brief white flares as the pale front reaches the leaf tips.
  fx.sprites({
    name: 'sparkles', sprite: 'flare', count: Math.max(1, Math.round(n * 1.25 * fx.intensity)),
    at: 0.45, emit: Math.min(1.5, emit), life: [0.28, 0.5],
    from: { shape: 'box', w: 1.45 * k, h: 1.45 * k, at: [0, 1.0 * k] },
    flight: { from3d: { shape: 'sphere', at: [0, 1.0 * k, 0], r: 0.72 * k }, tilt: 0.22, dragZ: 1.0, flowZ: 0.12 },
    speed: [0.06, 0.24], gravity: -0.22, drag: 1.1,
    size: [0.055 * sizeK, 0.125 * sizeK],
    sizeOver: keys([0, 0], [0.24, 1], [0.68, 0.82], [1, 0]),
    alphaOver: (u) => Math.min(1, u / 0.12) * Math.min(1, (1 - u) / 0.32),
    color: ['core', 'primary', 'secondary'], glow: soft ? 0.95 : 0.18,
  });

  fx.sound('rise', { at: 0.14, volume: 0.22, pitch: 1.08 });
  fx.sound('shimmer', { at: 0.5, volume: 0.26, pitch: 1.15 });
}

export default defineEffect({
  id: 'nature.agave-pale-translucent',
  title: 'Agave leaves turning pale translucent',
  category: 'nature',
  use: 'Place at the root of an agave or similar rosette plant when a wave of light bleaches its thick leaves to pale glass.',
  find: {
    en: ['agave leaves turning pale translucent', 'bleached agave rosette', 'thick leaves turning glassy', 'succulent leaves pale wave', 'plant turns translucent'],
    zh: ['龙舌兰叶片变淡半透明', '厚叶变白透光', '多肉植物叶片泛白', '叶片变玻璃状'],
  },
  events: ['spell.cast', 'spawn'],
  timing: 'once', duration: D,
  extent: 1.8, extentMax: 2.05, center: [0, 1.0],
  kind: 'sweep', objects: ['leaves'],
  params: {
    count: { default: 9, min: 5, max: 12, about: 'Number of sword leaves in the agave rosette.' },
    length: { default: 2, min: 1.5, max: 2.4, about: 'Length of the tallest central leaf in units.' },
    breadth: { default: 0.24, min: 0.17, max: 0.31, about: 'Breadth of each blade relative to its length.' },
    spread: { default: 1.05, min: 0.7, max: 1.3, about: 'Angle in radians that the outermost leaves splay from upright.' },
    turn: { default: 0.55, min: 0.25, max: 0.95, about: 'How far each leaf plane turns around the plant in radians.' },
    travel: { default: 0.85, min: 0.5, max: 1.2, about: 'Seconds for the pale wave to run from base to tip of one leaf.' },
    wave: { default: 0.8, min: 0.3, max: 1.2, about: 'Seconds the pale wave takes to spread from inner leaves to outer ones.' },
    translucence: { default: 0.72, min: 0.3, max: 1, about: 'How brightly light shines through the pale leaves.' },
    motes: { default: 26, min: 0, max: 46, about: 'Pale motes lifted off the leaves, 0 for none.' },
    pool: { default: 1.25, min: 0.6, max: 1.6, about: 'Radius of the pale light pool on the ground.' },
  },
  variants: {
    bleached: {
      about: 'Sun-bleached straw and ivory: broad leaves pale fast under a bright ground glow.',
      colors: ['#f7c66b', '#a86b2c', '#fffbe8'],
      params: { travel: 0.55, wave: 0.65, breadth: 0.29, translucence: 0.92, motes: 34 },
    },
    frostGlass: {
      about: 'An icy blue rosette turns slowly to frosted clear glass in a cold wave.',
      colors: ['#8fdcff', '#2f5f9c', '#f4fdff'], speed: 0.85,
      params: { turn: 0.8, spread: 1.16, travel: 1.15, wave: 1.05, translucence: 0.88, pool: 1.45 },
    },
    youngShoot: {
      about: 'A compact young agave with few short leaves and a small pool of pale light.',
      params: { count: 6, length: 1.55, spread: 0.82, motes: 12, pool: 0.8 }, scale: 0.88,
    },
    jadePale: {
      about: 'A dense jade rosette with thick leaves blushing pale green and only a few motes.',
      colors: ['#69d69a', '#196a52', '#eafff2'],
      params: { count: 12, breadth: 0.31, spread: 0.94, turn: 0.42, translucence: 0.6, motes: 8, pool: 1.1 },
    },
  },
  build(fx) { compose(fx, false); },
  reduced(fx) { compose(fx, true); },
});
