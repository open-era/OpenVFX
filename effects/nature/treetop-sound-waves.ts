import { defineEffect, ease, fall } from '../../core/index.ts';
import type { Role } from '../../core/index.ts';

const clamp = (n: number) => Math.max(0, Math.min(1, n));

// Local-space profiles for the two solid parts of a tree: a tapered trunk and a layered broadleaf crown,
// both turned on the lathe and standing on the ground.
const crownProfile: readonly (readonly [number, number])[] = [
  [0.22, 0], [0.58, 0.12], [0.62, 0.32], [0.48, 0.5], [0.54, 0.64], [0.34, 0.82], [0, 1],
];
const trunkProfile: readonly (readonly [number, number])[] = [
  [0.14, 0], [0.11, 0.5], [0.095, 1],
];

interface Family {
  name: 'leftWaves' | 'rightWaves';
  x: number;
  z: number;
  delay: number;
  colors: readonly Role[];
}

function soundWaves(calm: boolean): Parameters<typeof defineEffect>[0]['build'] {
  return function build(fx) {
    const { count, interval, speed, maxRadius, trees, height, crown, spread, thickness, leaves, glints } = fx.p as Record<
      'count' | 'interval' | 'speed' | 'maxRadius' | 'trees' | 'height' | 'crown' | 'spread' | 'thickness' | 'leaves' | 'glints', number>;
    const weight = Math.sqrt(fx.intensity) * (calm ? 1.3 : 1) * (1 + 0.2 * (fx.look.chunk - 1));
    const n = Math.round(trees);
    const m = Math.round(count);
    // The grove stands on a circle around the origin; the seed turns it a little each play.
    const rot = 0.55 + fx.rand.range(-0.09, 0.09);
    const spots: Array<{ x: number; z: number }> = [];
    for (let i = 0; i < n; i++) {
      const a = rot + (Math.PI * 2 * i) / n;
      spots.push({ x: spread * Math.cos(a), z: -spread * Math.sin(a) });
    }
    let left = 0;
    let right = 0;
    for (let i = 1; i < n; i++) {
      if (spots[i]!.x < spots[left]!.x) left = i;
      if (spots[i]!.x > spots[right]!.x) right = i;
    }
    const crownBase = height - 0.22 * crown;
    const sourceY = height + 0.55 * crown;
    const shrink = (u: number) => 1 - ease.inCubic(clamp((u - 0.86) / 0.14));

    // ---- the grove: two solid lathe batches on the floor whose copies share one seeded ring.
    fx.mesh({
      name: 'trunks', geometry: { kind: 'lathe', profile: trunkProfile, segments: 8 },
      count: n, variation: 0, radius: spread, rot, pos: [0, 0, 0],
      size: u => height * shrink(u),
      color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.35, emissive: 0.06, fallback: 'none',
    });
    fx.mesh({
      name: 'crowns', geometry: { kind: 'lathe', profile: crownProfile, segments: 9 },
      count: n, variation: 0, radius: spread, rot, pos: u => [0, 0, crownBase * shrink(u)],
      size: u => crown * shrink(u),
      color: 'accent', color2: 'primary', color3: 'secondary', rim: 0.5, emissive: 0.08, fallback: 'none',
    });

    // ---- two calls from the outer treetops: each arch leans in depth toward the middle of the grove,
    // so the wavefronts meet and cross in the air above the centre trees.
    const families: Family[] = [
      { name: 'leftWaves', x: spots[left]!.x, z: spots[left]!.z, delay: 0.05 + fx.rand.range(0, 0.05),
        colors: ['primary', 'secondary', 'primary', 'core', 'primary', 'secondary', 'primary'] },
      { name: 'rightWaves', x: spots[right]!.x, z: spots[right]!.z, delay: 0.1 + fx.rand.range(0, 0.05),
        colors: ['accent', 'primary', 'accent', 'core', 'accent', 'primary', 'accent'] },
    ];
    const r0 = 0.24;
    for (const fam of families) {
      const lean = Math.max(-0.7, Math.min(0.7, -fam.z / (0.6 * maxRadius) + fx.rand.range(-0.03, 0.03)));
      const tilt = Math.asin(lean);
      const ct = Math.cos(tilt);
      const st = Math.sin(tilt);
      for (let i = 0; i < m; i++) {
        const strength = 1 - 0.16 * i;
        const at = fam.delay + i * (calm ? interval * 0.5 : interval);
        const dur = calm
          ? Math.max(0.6, Math.min((maxRadius / speed) * 1.4, fx.duration - at - 0.2))
          : Math.min(maxRadius / speed, Math.max(0.35, fx.duration - at - 0.15));
        fx.ribbon({
          name: fam.name, at, dur, segments: 28,
          path: (s, u) => {
            const t = calm ? ease.inOut(u) : u;
            const r = r0 + (maxRadius - r0) * t;
            const a = Math.PI * s;
            return [fam.x + r * Math.cos(a), sourceY + r * Math.sin(a) * ct, fam.z + r * Math.sin(a) * st];
          },
          width: u => weight * thickness * strength * Math.min(1, u * 8, (1 - u) * 3),
          taper: s => Math.sin(Math.PI * s) ** 0.25,
          color: fam.colors, glow: 0.78,
        });
      }
    }

    // ---- where the two crest families cross above the middle treetops, interference glints pop in space.
    const halfSpan = Math.abs(spots[right]!.x - spots[left]!.x) / 2;
    const rise = Math.sqrt(Math.max(0.04, maxRadius * maxRadius - halfSpan * halfSpan));
    const crossY = sourceY + 0.5 * rise;
    fx.field({
      name: 'glints', sprite: 'mote', count: Math.max(8, Math.round(glints * fx.intensity)),
      at: 0.24, dur: 1.45, life: [0.26, 0.56],
      from3d: { shape: 'box', w: 0.4 * maxRadius, h: 0.62 * maxRadius, d: 0.5 * maxRadius, at: [0, crossY, 0] },
      speed: [0.15, 0.85], gravity: -0.35, drag: 2.2,
      size: [0.045, 0.09], sizeOver: fall(0.25), alphaOver: fall(0.15),
      color: ['core', 'accent', 'primary'], glow: 1,
    });

    // ---- leaves shaken loose from the crowns drift down through the waves.
    fx.field({
      name: 'leaves', sprite: 'shard', count: Math.max(10, Math.round(leaves * fx.intensity)),
      at: 0.2, dur: 1.35, life: [0.6, 1.05],
      from3d: { shape: 'box', w: 2.1 * spread + 1.1 * crown, h: 0.9 * crown, d: 1.8 * spread + 1.1 * crown, at: [0, height + 0.12 * crown, 0] },
      speed: [0.7, 2.0], gravity: 1.15, drag: 1.5,
      size: [0.085, 0.15], aspect: [1.2, 1.9], spin: [-5, 5], rot: [0, Math.PI * 2],
      sizeOver: fall(0.18), alphaOver: fall(0.22),
      color: ['accent', 'primary', 'secondary'], glow: 0.35,
    });

    fx.sound('chime', { at: 0.04, pitch: 1.06, volume: 0.5 });
    fx.sound('chime', { at: 0.12, pitch: 0.86, volume: 0.42 });
    fx.sound('shimmer', { at: 0.52, pitch: 1.1, volume: 0.22 });
  };
}

export default defineEffect({
  id: 'nature.treetop-sound-waves',
  title: 'Intersecting treetop sound waves',
  category: 'nature',
  use: 'Place over a small stand of trees when two ringing treetop calls send sound waves that cross above the canopy and shake leaves loose.',
  find: {
    en: ['intersecting treetop sound waves', 'sound waves crossing over treetops', 'two calls ripple above the canopy', 'overlapping echo domes over a forest'],
    zh: ['树梢上的声波相交', '交错的树顶声波', '森林上空交汇的声波', '声波掠过树冠'],
  },
  events: ['enemy.alert'],
  timing: 'once', duration: 2.8,
  center: [0, 1.95], extent: 4.1, extentMax: 4.9,
  kind: 'rings', objects: ['crowns', 'trunks'],
  params: {
    trees: { default: 4, min: 3, max: 5, about: 'Number of treetops standing in the grove.' },
    count: { default: 3, min: 2, max: 4, about: 'Wavefronts each treetop call sends out.' },
    interval: { default: 0.28, min: 0.18, max: 0.36, about: 'Seconds between successive wavefronts from one call.' },
    speed: { default: 2.0, min: 1.9, max: 2.6, about: 'How fast a wavefront expands across the grove, in units per second.' },
    maxRadius: { default: 2.8, min: 2.1, max: 3.4, about: 'Distance each wavefront travels from its treetop before thinning out.' },
    thickness: { default: 0.18, min: 0.1, max: 0.26, about: 'Width of each wavefront band at full strength.' },
    height: { default: 1.15, min: 0.95, max: 1.5, about: 'Height of the trunks under the treetops.' },
    crown: { default: 0.9, min: 0.7, max: 1.15, about: 'Height of each layered treetop crown.' },
    spread: { default: 1.25, min: 0.95, max: 1.45, about: 'Radius of the circle the trees stand on.' },
    leaves: { default: 38, min: 14, max: 64, about: 'Leaves shaken loose by the crossing waves.' },
    glints: { default: 68, min: 24, max: 110, about: 'Interference glints sparkling where the crests cross.' },
  },
  variants: {
    duet: { about: 'Two close, thick, slow wavefronts cross over a calm grove of three short trees.', colors: ['#8dffb0', '#2f7f6c', '#fff0a8'], params: { count: 2, thickness: 0.22, speed: 1.95, maxRadius: 3.0, trees: 3, leaves: 16 } },
    chorus: { about: 'Four fast bright wavefronts ripple from five tall trees and shake many leaves loose.', colors: ['#ffd76b', '#e0602f', '#fff6c9'], params: { count: 4, interval: 0.2, speed: 2.5, trees: 5, height: 1.44, leaves: 56, glints: 100 } },
    tall: { about: 'A wide grove of tall, broad-crowned trees sends broad waves far over the forest floor.', params: { trees: 5, height: 1.48, crown: 1.13, spread: 1.44, maxRadius: 3.35, thickness: 0.18 }, speed: 0.86 },
    brief: { about: 'A quick, thin, short-range ripple that is over in a moment with only a few leaves falling.', params: { count: 2, interval: 0.18, speed: 2.55, maxRadius: 2.15, thickness: 0.1, leaves: 14, glints: 26 }, speed: 1.22 },
  },
  build: soundWaves(false),
  reduced: soundWaves(true),
});
