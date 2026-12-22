import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Vec2 } from '../../core/index.ts';
import { roeSplit, roeWet } from '../../shapes/salmon-roe-split.ts';

type RoeParam = 'beads' | 'beadSize' | 'spread' | 'gape' | 'yolk' | 'burst' | 'speed' | 'splitAt' | 'wet';

// A unit bead: a turned ovoid resting on the ground when its base sits at height 0.
const BEAD_PROFILE: readonly Vec2[] = [
  [0, 0], [0.5, 0.134], [0.866, 0.5], [1, 1], [0.866, 1.5], [0.5, 1.866], [0, 2],
];
const BEAD = { kind: 'lathe' as const, profile: BEAD_PROFILE, segments: 12 };

const DURATION = 1.8;

export default defineEffect({
  id: 'water.salmon-roe-split',
  title: 'Salmon roe splitting open',
  category: 'water',
  use: 'Place on a wet plate, counter or shallow pool when a cluster of translucent salmon roe beads rests and one splits open in a spray of juice.',
  find: {
    en: ['translucent salmon roe splitting open', 'salmon roe bursting', 'fish roe popping open', 'ikura beads split', 'translucent orange roe cluster', 'roe sac tearing open'],
    zh: ['三文鱼籽裂开', '透明鱼籽爆开', '鱼籽破开流汁', '鲑鱼卵裂开', '橙色鱼籽簇'],
  },
  events: ['pickup.item', 'water.splash'],
  timing: 'once',
  duration: DURATION,
  center: [0, 0.72],
  extent: 1.62,
  extentMax: 2.25,
  kind: 'bubbles',
  objects: [],
  elemental: true,
  params: {
    beads: { default: 6, min: 2, max: 9, about: 'Number of whole roe beads clustered around the splitting one.' },
    beadSize: { default: 0.24, min: 0.16, max: 0.34, about: 'Radius of a whole bead; the splitting bead is about twice as wide.' },
    spread: { default: 0.44, min: 0.30, max: 0.62, about: 'Radius of the ring of whole beads around the splitting one.' },
    gape: { default: 0.8, min: 0.4, max: 1, about: 'How wide the membrane tears open at full split.' },
    yolk: { default: 0.75, min: 0.4, max: 1.1, about: 'Size of the yolk bulging through the opened membrane.' },
    burst: { default: 20, min: 8, max: 36, about: 'Number of juice droplets thrown out by the split.' },
    speed: { default: 2.1, min: 1.2, max: 3.2, about: 'Fastest juice droplet in units per second.' },
    splitAt: { default: 0.45, min: 0.26, max: 0.72, about: 'Seconds the bead swells before it splits open.' },
    wet: { default: 0.62, min: 0.40, max: 0.92, about: 'Half-width of the wet pool of juice on the floor.' },
  },
  variants: {
    cluster: {
      about: 'Many small roe beads pack tightly around a quick narrow split with a few short droplets.',
      params: { beads: 9, beadSize: 0.18, spread: 0.38, gape: 0.55, burst: 10, speed: 1.6, yolk: 0.6 },
      speed: 1.1,
    },
    gush: {
      about: 'A large bead tears wide open and throws a heavy fan of fast droplets far over the pool.',
      params: { beadSize: 0.31, gape: 1, burst: 34, speed: 3.1, wet: 0.88, yolk: 1.05 },
      speed: 0.94,
    },
    slowBloom: {
      about: 'A big slow salmon-orange bead swells for a long beat before peeling open late with a few lazy golden drops.',
      colors: ['#ff9a51', '#d2461f', '#ffd76a', '#fff3da'],
      params: { beadSize: 0.33, spread: 0.56, splitAt: 0.68, burst: 9, speed: 1.45, gape: 0.85 },
      speed: 0.85,
    },
  },
  build(fx) {
    const { beads, beadSize, spread, gape, yolk, burst, speed, splitAt, wet } = fx.p as Record<RoeParam, number>;
    const calm = fx.reduced;
    const phase = fx.rand.angle();
    const seam = fx.rand.next();
    const splitU = splitAt / DURATION;
    const heroR = 2.6 * beadSize;
    const heroS = heroR / 0.8;
    const heroY = heroR + 0.05;
    const heroZ = 0.36 + 0.2 * beadSize;
    const dropR = 0.42 * heroR;
    const swell = (u: number) => 1 + 0.14 * ease.smooth(clamp01(u / Math.max(splitU, 0.001)));
    const tear = (u: number) => gape * ease.outCubic(clamp01((u - splitU) / (0.26 / DURATION)));
    const shellEnd = (u: number) => 1 - ease.smooth(clamp01((u - 0.84) / 0.16));
    const puddleGrow = (u: number) => 0.74 + 0.16 * ease.outCubic(clamp01(u / 0.3)) + 0.12 * ease.outCubic(clamp01((u - splitU) / 0.32));
    const puddleEnd = (u: number) => 1 - ease.smooth(clamp01((u - 0.82) / 0.18));
    const clusterEnd = (u: number) => 1 - ease.smooth(clamp01((u - 0.80) / 0.20));
    const jiggle = (u: number) => 1 + (calm ? 0.02 : 0.06) * Math.sin(Math.PI * clamp01(u / Math.max(splitU, 0.01)));
    const kick = (u: number) => 1 + 0.1 * ease.outCubic(clamp01((u - splitU) / 0.35));

    // Wet pool of juice on the floor, with a ripple running out from under the cluster.
    fx.shape(roeWet, {
      name: 'puddle', space: 'ground', dur: DURATION, pos: [0, 0],
      size: u => wet * 1.5 * puddleGrow(u) * puddleEnd(u),
      rot: phase * 0.5,
      color: 'primary', color2: 'secondary', color3: 'accent',
      alpha: u => 1 - ease.smooth(clamp01((u - 0.84) / 0.16)),
      p: { ripple: u => clamp01((u - splitU) / (0.62 / DURATION)), sheen: 0.7, glint: seam },
    });

    // Whole translucent beads resting around the hero on the floor.
    fx.mesh({
      name: 'roe', geometry: BEAD, count: beads, fallback: 'none',
      size: u => beadSize * jiggle(u) * clusterEnd(u),
      pos: [0, 0.55, 0], radius: u => spread * 0.9 * kick(u), variation: 0.34, rot: phase, spin: calm ? 0 : 0.4,
      color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.75, emissive: 0.5,
      alpha: u => 1 - ease.smooth(clamp01((u - 0.86) / 0.14)),
    });

    // The front bead swells upright in the scene and tears apart along its seam.
    fx.shape(roeSplit, {
      name: 'shell', dur: DURATION, pos: [0, heroY, heroZ], facing: 'upright',
      size: u => heroS * swell(u) * (1 + 0.06 * ease.smooth(clamp01((u - splitU) / 0.3))) * shellEnd(u),
      color: 'primary', color2: 'secondary', color3: 'accent',
      alpha: u => 1 - ease.smooth(clamp01((u - 0.84) / 0.16)),
      p: { open: tear, glint: u => (calm ? 0 : 0.04 * Math.sin(phase + TAU * u * 1.4)), yolk, seam },
    });

    // Glossy juice droplets arc up and out in 3D and rain back toward the pool.
    fx.sprites({
      name: 'juice', sprite: 'mote', at: splitAt, dur: 0.12, count: Math.max(4, Math.round(burst * fx.intensity)), emit: 0.06,
      from: { shape: 'disc', at: [0, heroY], r: dropR },
      dir: Math.PI / 2, spread: 2.3,
      speed: calm ? [0.34 * speed, 0.7 * speed] : [0.42 * speed, speed],
      gravity: 4.6, drag: 1.35, life: [0.4, 0.78],
      size: [0.26 * beadSize, 0.5 * beadSize],
      sizeOver: keys([0, 0.85], [0.1, 1], [0.72, 0.82], [1, 0]),
      color: ['core', 'primary', 'accent'], glow: 0.55,
      depthOffset: p => (p.r[3] - 0.5) * 0.6 * p.u,
    });

    // Fine mist of juice flecks born through a small ball of space around the split.
    fx.field({
      name: 'juice', sprite: 'mote', at: splitAt, emit: 0.07, count: Math.max(24, Math.round(burst * 7 * fx.intensity)),
      life: [0.35, 0.65],
      from3d: { shape: 'sphere', at: [0, heroY, 0.1], r: dropR },
      speed: [0.2 * speed, 0.95 * speed], gravity: 2.2, drag: 1.6, dragZ: 1.6,
      size: [0.06 * beadSize, 0.13 * beadSize],
      sizeOver: keys([0, 0.75], [0.12, 1], [1, 0]),
      alphaOver: keys([0, 1], [0.55, 0.85], [1, 0]),
      color: ['core', 'primary', 'secondary'], glow: 0.6,
    });

    fx.sound('pop', { at: splitAt, volume: 0.28 });
    fx.sound('splash', { at: splitAt + 0.05, volume: 0.16 });
    fx.feel({ at: splitAt, shake: 0.08, zoom: 0.03 });
  },
});
