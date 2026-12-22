import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import type { Role } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { hillSolid, traySolid } from '../../shapes/ambient-tea-leaf-hills.ts';

type Param =
  | 'hills'
  | 'hillSize'
  | 'spread'
  | 'traySize'
  | 'count'
  | 'flakeSize'
  | 'scatter'
  | 'fall'
  | 'swirl'
  | 'dust';

const DUR = 2.4;
const LEAF_ROLES: readonly Role[] = ['core', 'primary', 'accent', 'secondary'];

export default defineEffect({
  id: 'ambient.tea-leaf-hills',
  title: 'Tea leaves heaping into tiny hills',
  category: 'ambient',
  use: 'Place on a tea table or floor as loose tea leaves drift down and settle into a ring of tiny hills on a round tray.',
  find: {
    en: ['tea leaves forming tiny hills', 'tea leaves piling into little mounds', 'loose tea leaves heaping up', 'dry tea leaves swirling into heaps', 'tea tray hills of leaves'],
    zh: ['茶叶堆成小山', '茶叶聚成小堆', '茶盘上堆起茶叶小丘', '茶叶飘落堆成小山'],
  },
  events: ['spawn', 'item.drop'],
  timing: 'once',
  duration: DUR,
  center: [0, 0.52],
  extent: 1.85,
  extentMax: 2.4,
  kind: 'grains',
  objects: ['tray'],
  params: {
    hills: { default: 5, min: 3, max: 9, about: 'How many tiny hills of tea leaves form on the tray.' },
    hillSize: { default: 0.36, min: 0.22, max: 0.44, about: 'Radius of the largest hill in units.' },
    spread: { default: 0.44, min: 0.22, max: 0.72, about: 'Radius of the ring the hills are arranged on.' },
    traySize: { default: 1.0, min: 0.86, max: 1.38, about: 'Radius of the round tea tray under the hills.' },
    count: { default: 560, min: 340, max: 1600, about: 'How many fine tea-leaf flakes drift down through the air.' },
    flakeSize: { default: 0.085, min: 0.044, max: 0.11, about: 'Half-width of the fine flakes and of the larger loose leaves.' },
    scatter: { default: 42, min: 16, max: 70, about: 'How many larger loose tea leaves tumble down in front.' },
    fall: { default: 1, min: 0.72, max: 1.35, about: 'How quickly the leaves drop, as a share of their usual gravity.' },
    swirl: { default: 1, min: 0.4, max: 1.8, about: 'How strongly the falling leaves curl and spin in the air.' },
    dust: { default: 16, min: 6, max: 30, about: 'How many low dust puffs bloom where leaves land on the tray.' },
  },
  variants: {
    matcha: {
      about: 'Fine pale-green matcha powder drifts down in a dense cloud and settles into seven low hills.',
      colors: ['#7ab648', '#3f7a2c', '#c8e98a', '#eef8d6'],
      params: { hills: 7, hillSize: 0.28, count: 1500, flakeSize: 0.046, scatter: 64, swirl: 1.35, dust: 24 },
    },
    rooibos: {
      about: 'Warm amber needle-leaf tea drops heavily into four broad red-brown hills.',
      colors: ['#d9813f', '#8c3f1e', '#ffd29c', '#ffeeda'],
      params: { hills: 4, hillSize: 0.4, spread: 0.54, count: 560, flakeSize: 0.078, scatter: 20, fall: 1.2, swirl: 0.55, dust: 10 },
    },
    wholeLeaf: {
      about: 'Large twisted whole leaves swirl and tumble into six spread-out hills.',
      colors: ['#9fce6a', '#2f5e32', '#e8f7b0', '#fffbe0'],
      params: { hills: 6, hillSize: 0.34, spread: 0.62, count: 460, flakeSize: 0.08, scatter: 68, swirl: 1.7, fall: 0.85 },
    },
    mini: {
      about: 'A small tight tea tray with three petite hills and a modest fine cascade.',
      params: { hills: 3, hillSize: 0.24, spread: 0.26, traySize: 0.88, count: 480, flakeSize: 0.052, scatter: 18, dust: 8 },
    },
  },
  build(fx) {
    const p = fx.p;
    const k = Math.sqrt(fx.intensity);
    const calm = fx.reduced === true;
    const soft = fx.look.edge > 0.2;
    const flat = fx.look.solid > 0;
    const motion = calm ? 0.55 : 1;
    const trayOn = !fx.partOff('tray');

    const clusterR = (p.spread + p.hillSize * 1.12) * k;
    // The tray always reaches under the whole ring of hills, even at the smallest tray and widest spread.
    const trayR = Math.max(p.traySize * k, clusterR);
    const trayTop = trayOn ? 0.2 * trayR : 0;
    const baseR = trayOn ? trayR : clusterR;
    const flake = p.flakeSize * k;

    // Tray and contact mark rise in quickly, hold while the hills form, and close down cleanly before the end.
    const trayEnv = (u: number): number => {
      const rise = ease.outCubic(clamp01(u / 0.075));
      const shut = 1 - ease.in(clamp01((u - 0.88) / 0.08));
      return rise * shut;
    };
    // Hills swell as the leaves pile onto them, hold, then sink away together with the tray.
    const hillEnv = (u: number): number => {
      const grow = ease.outCubic(clamp01((u - 0.09) / 0.59));
      const shut = 1 - ease.in(clamp01((u - 0.88) / 0.085));
      return grow * shut;
    };

    // ---- 1. Contact shadow ring on the floor around the tray and hills.
    fx.shape(ring, {
      name: 'contact', space: 'ground', dur: DUR,
      pos: [0, 0, 0],
      size: (u: number) => baseR * 1.06 * trayEnv(u),
      color: 'dark', color2: 'dark',
      alpha: flat ? 0.55 : 0.4, glow: 0,
      p: { radius: 0.86, width: 0.18, bloom: 0.7 },
    });

    // ---- 2. The solid round tea tray the hills rest on (always built, so layer order never shifts when it is off).
    fx.mesh({
      name: 'tray', geometry: traySolid, dur: DUR,
      count: 1, variation: 0,
      size: (u: number) => trayR * trayEnv(u),
      pos: [0, 0, 0], rot: fx.rand.angle(),
      color: 'secondary', color2: 'primary', color3: 'accent',
      rim: 0.36, emissive: soft ? 0.04 : 0.02,
      fallback: 'none',
    });

    // ---- 3. The tiny hills: solid lobed heaps growing on the tray as the leaves land.
    fx.mesh({
      name: 'hills', geometry: hillSolid, dur: DUR,
      count: Math.max(1, Math.round(p.hills * fx.intensity)),
      size: (u: number) => p.hillSize * k * hillEnv(u),
      pos: [0, 0, trayTop],
      radius: p.spread * k,
      variation: 0.36,
      rot: fx.rand.angle(),
      color: 'primary', color2: 'secondary', color3: 'accent',
      rim: 0.32, emissive: soft ? 0.06 : 0.03,
      fallback: 'none',
    });

    // ---- 4. Fine tea-leaf flakes: a 3D cloud of small pieces curling down from above.
    fx.field({
      name: 'leaves', sprite: 'shard', at: 0.02, emit: 0.64 * (calm ? 1.25 : 1),
      count: Math.max(20, Math.round(p.count * fx.intensity)),
      life: [0.88, 1.32],
      size: [flake * 0.45, flake * 0.85],
      aspect: [1.35, 2.1],
      from3d: { shape: 'box', w: 1.7 * k, h: 0.24, d: 1.7 * k, at: [0, 1.55 * k, 0] },
      dir: -Math.PI / 2, spread: 0.72,
      speed: [0.18 * k, 0.62 * k],
      gravity: 1.75 * p.fall,
      drag: 0.95,
      dragZ: 0.95,
      flow: { strength: 0.32 * p.swirl * motion, scale: 0.62, scroll: 0.85, z: 0.2 * p.swirl * motion },
      rot: [-Math.PI, Math.PI],
      spin: [-3.4 * p.swirl * motion, 3.4 * p.swirl * motion],
      sizeOver: keys([0, 0.25], [0.12, 1], [0.8, 0.95], [0.93, 0.55], [1, 0]),
      alpha: flat ? 0.95 : 0.88,
      alphaOver: keys([0, 0.45], [0.1, 1], [0.78, 1], [0.93, 0.4], [1, 0]),
      color: LEAF_ROLES,
      glow: soft ? 0.16 : 0.05,
    });

    // ---- 5. Larger twisted leaves tumbling down in front, spread through depth.
    fx.sprites({
      name: 'flakes', sprite: 'shard', at: 0.04, emit: 0.62 * (calm ? 1.25 : 1),
      count: Math.max(2, Math.round(p.scatter * fx.intensity)),
      life: [0.86, 1.3],
      from: { shape: 'box', w: 1.6 * k, h: 0.22, at: [0, 1.48 * k] },
      flight: { from3d: { shape: 'sphere', at: [0, 1.52 * k, 0], r: 0.78 * k }, dragZ: 0.9, flowZ: 0.22 * p.swirl * motion },
      depthOffset: (q) => (q.r[3] - 0.5) * 0.5 * k * q.u,
      dir: -Math.PI / 2, spread: 0.7,
      speed: [0.2 * k, 0.72 * k],
      gravity: 1.68 * p.fall,
      drag: 0.9,
      wobble: { amp: 0.12 * k, freq: 2.4 * motion },
      rot: [-1.2, 1.2],
      spin: [-3.2 * p.swirl * motion, 3.2 * p.swirl * motion],
      size: [flake * 1.35, flake * 2.1],
      aspect: [1.5, 2.3],
      sizeOver: keys([0, 0.3], [0.14, 1], [0.8, 0.95], [0.93, 0.55], [1, 0]),
      alpha: flat ? 0.95 : 0.92,
      alphaOver: keys([0, 0.3], [0.12, 1], [0.78, 1], [0.93, 0.4], [1, 0]),
      color: LEAF_ROLES,
      glow: soft ? 0.2 : 0.06,
    });

    // ---- 6. Low dust puffs blooming on the tray where the leaves settle.
    fx.sprites({
      name: 'puffs', space: 'ground', sprite: 'puff', at: 0.42, emit: 0.82 * (calm ? 1.15 : 1),
      count: Math.max(2, Math.round(p.dust * fx.intensity)),
      life: [0.42, 0.78],
      from: { shape: 'ring', r: (p.spread + p.hillSize * 0.8) * k },
      speed: [0.08 * k, 0.28 * k],
      drag: 1.5,
      depthOffset: 0.06 * k,
      rot: [-0.6, 0.6],
      spin: [-0.7 * motion, 0.7 * motion],
      size: [0.11 * k, 0.2 * k],
      sizeOver: keys([0, 0.28], [0.2, 1], [0.75, 1.18], [1, 0]),
      alpha: flat ? 0.92 : 0.7,
      alphaOver: keys([0, 0], [0.2, 0.85], [0.6, 0.5], [1, 0]),
      color: ['secondary', 'primary', 'accent'],
      glow: soft ? 0.18 : 0.04,
    });

    // ---- Sound: a soft dry rustle as the leaves drift down and pack into heaps.
    fx.sound('wind', { at: 0.06, volume: 0.34, pitch: 1.05 });
    fx.sound('sweep', { at: 0.62, volume: 0.26, pitch: 0.86 });
  },
});
