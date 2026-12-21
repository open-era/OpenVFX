import { defineEffect, ease, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { disc, ring } from '../../shapes/basic.ts';
import { billow } from '../../shapes/matter.ts';
import { cocoonShell, tumblingCocoon } from '../../shapes/tumbling-cocoon.ts';

type Params = 'cocoonSize' | 'travel' | 'bounce' | 'spin' | 'debris' | 'chunks' | 'puff' | 'puffSize' | 'burst';

const DURATION = 2;
const T_HIT1 = 0.4;
const T_HIT2 = 0.7;
const T_BURST = 1;
const COCOON_END = 1.18;

interface Site {
  t: number;
  x: number;
  gain: number;
}

function make(fx: Fx<Params>, calm: boolean): void {
  const p = fx.p;
  const k = Math.sqrt(fx.intensity);
  const r0 = p.cocoonSize;
  const travel = p.travel * (calm ? 0.55 : 1);
  const bounce = p.bounce * (calm ? 0.35 : 1);
  const turns = p.spin * (calm ? 0.3 : 1);
  const puffSize = p.puffSize * (calm ? 0.8 : 1) * k;
  const burstK = p.burst;
  const groundY = r0 * 0.84;

  // Ground contact points of the tumbling path: start, two bounce strikes, then the opening split.
  const xs = [-0.55 * travel, -0.22 * travel, 0.15 * travel, 0.55 * travel];
  const hops = [0.95 * bounce, 0.52 * bounce, 0.3 * bounce];

  const xAt = (t: number): number => {
    if (t <= 0) return xs[0]!;
    if (t >= T_BURST) return xs[3]!;
    if (t <= T_HIT1) return xs[0]! + (xs[1]! - xs[0]!) * (t / T_HIT1);
    if (t <= T_HIT2) return xs[1]! + (xs[2]! - xs[1]!) * ((t - T_HIT1) / (T_HIT2 - T_HIT1));
    return xs[2]! + (xs[3]! - xs[2]!) * ((t - T_HIT2) / (T_BURST - T_HIT2));
  };
  const arcAt = (t: number): number => {
    if (t <= 0 || t >= T_BURST) return 0;
    if (t <= T_HIT1) {
      const w = t / T_HIT1;
      return hops[0]! * 4 * w * (1 - w);
    }
    if (t <= T_HIT2) {
      const w = (t - T_HIT1) / (T_HIT2 - T_HIT1);
      return hops[1]! * 4 * w * (1 - w);
    }
    const w = (t - T_HIT2) / (T_BURST - T_HIT2);
    return hops[2]! * 4 * w * (1 - w);
  };
  const bump = (t: number, tc: number, w: number): number => {
    const d = (t - tc) / w;
    return Math.exp(-d * d);
  };
  const squashAt = (t: number): number =>
    Math.max(bump(t, 0, 0.05), bump(t, T_HIT1, 0.06), bump(t, T_HIT2, 0.06), 0.8 * bump(t, T_BURST, 0.055));

  const cocoonT = (u: number): number => u * COCOON_END;
  const uBurst = T_BURST / COCOON_END;
  const rot0 = fx.rand.range(-0.5, 0.5);
  const lift = Math.max(0.0001, 0.95 * bounce);

  // 1. Floor scuffs: a flat dust ring on the ground at each strike of the tumbling pod.
  const sites: Site[] = [
    { t: T_HIT1, x: xs[1]!, gain: 0.9 },
    { t: T_HIT2, x: xs[2]!, gain: 0.78 },
    { t: T_BURST, x: xs[3]!, gain: 1.2 * burstK },
  ];
  for (const site of sites) {
    const outer = (r0 * 1.5 + 0.46 * site.gain) * k;
    fx.shape(ring, {
      name: 'scuff', space: 'ground', at: site.t, dur: site.t === T_BURST ? 0.6 : 0.46,
      pos: [site.x, 0.02], size: outer,
      color: 'primary', color2: 'accent', color3: 'secondary', glow: 0.35,
      alpha: keys([0, 0], [0.07, 1], [0.55, 0.75], [1, 0]),
      p: {
        radius: ramp(0.24, 0.92, ease.outCubic),
        width: keys([0, 0.16], [0.1, 0.085], [0.55, 0.04], [1, 0.012]),
        bloom: 0.65,
      },
    });
  }

  // 2. Ground shadow under the pod (part of the cocoon object), shrinking as it rises on its hops.
  fx.shape(disc, {
    name: 'cocoon', space: 'ground', dur: COCOON_END,
    pos: u => [xAt(cocoonT(u)), 0.012],
    size: [u => r0 * 0.96 * k * (1 - 0.38 * arcAt(cocoonT(u)) / lift), u => r0 * 0.42 * k],
    color: 'dark', color2: 'dark', color3: 'dark', glow: 0,
    alpha: keys([0, 0.5], [0.08, 0.58], [uBurst, 0.58], [uBurst + 0.08, 0]),
    p: { radius: 0.92, hole: -0.1, bloom: 0.6 },
  });

  // 3. The silk cocoon itself: tumbling end over end along its bouncing path, then tearing open.
  fx.shape(tumblingCocoon, {
    name: 'cocoon', dur: COCOON_END,
    pos: u => [xAt(cocoonT(u)), groundY + arcAt(cocoonT(u))],
    rot: u => rot0 - TAU * turns * Math.min(u / uBurst, 1),
    size: [
      u => r0 * 0.76 * k * (1 + 0.12 * squashAt(cocoonT(u))),
      u => r0 * 1.02 * k * (1 - 0.16 * squashAt(cocoonT(u))),
    ],
    color: 'core', color2: 'primary', color3: 'secondary', glow: 0,
    alpha: keys([0, 1], [uBurst, 1], [uBurst + (1 - uBurst) * 0.45, 1], [1, 0]),
    p: {
      turn: u => -TAU * turns * 1.7 * Math.min(u / uBurst, 1) - rot0,
      tear: keys([0, 0], [uBurst, 0], [1, 1]),
    },
  });

  // 4. Dust puffs flung up and out on each strike, and a wider, brighter bloom on the opening split.
  const puffHint = (site: Site, count: number): void => {
    const sz = puffSize * (0.72 + 0.42 * site.gain);
    fx.field({
      name: 'puff', sprite: 'puff', at: site.t,
      count: Math.max(2, Math.round(count * fx.intensity * k)),
      life: [0.55, 0.92],
      from3d: { shape: 'cone', r: 0.34 * Math.min(1.6, site.gain), h: 0.26, at: [site.x, 0.1, 0] },
      speed: [0.45 * k, 1.55 * site.gain * k],
      gravity: -0.42, drag: 1.75, dragZ: 1.6,
      flow: { strength: 0.22, scale: 0.62, scroll: 1.0, z: 0.2 },
      size: [0.5 * sz, 1.0 * sz],
      sizeOver: keys([0, 0.14], [0.16, 0.62], [0.38, 1], [0.66, 0.94], [0.86, 0.62], [1, 0]),
      alphaOver: keys([0, 0], [0.08, 0.92], [0.45, 0.8], [0.82, 0.42], [1, 0]),
      color: ['core', 'accent', 'secondary', 'primary'],
      glow: 0,
    });
  };
  puffHint(sites[0]!, p.puff * 0.7);
  puffHint(sites[1]!, p.puff * 0.55);
  puffHint(sites[2]!, p.puff * 1.5);

  // 5. The main dust cloud that blooms from the split cocoon, an upright procedural volume.
  fx.volume({
    name: 'puff', material: 'earth', fallback: billow, at: T_BURST, dur: 0.92,
    pos: u => [xs[3]! + 0.1 * ease.outCubic(u), 0.16 + 0.68 * ease.outCubic(u)],
    size: u => (0.5 + 0.98 * ease.outCubic(u)) * puffSize * (0.8 + 0.45 * burstK),
    thickness: 0.7, density: 1.1, turbulence: 1, flow: 0.45,
    color: 'core', color2: 'primary', color3: 'secondary', glow: 0,
    alpha: keys([0, 0], [0.08, 0.95], [0.6, 0.82], [1, 0]),
    p: { age: u => u, light: u => 2.3 - 0.9 * u, relief: 1 },
  });

  // 6. A quick hot light inside the split.
  fx.shape(disc, {
    name: 'puff', at: T_BURST, dur: 0.26,
    pos: [xs[3]!, 0.36 * k],
    size: u => (0.12 + 0.4 * ease.outCubic(u)) * (0.7 + 0.5 * burstK) * k,
    color: 'core', color2: 'accent', color3: 'primary', glow: 0.7,
    alpha: keys([0, 0.8], [0.25, 0.6], [1, 0]),
    p: { radius: 0.9, hole: -0.1, bloom: 1.2 },
  });

  // 7. Small debris flecks flung from each strike (3D cone from the ground, ballistic under gravity).
  const flecks = (site: Site, count: number): void => {
    fx.field({
      name: 'debris', material: 'earth', sprite: 'shard', at: site.t,
      count: Math.max(1, Math.round(count * fx.intensity * k)),
      life: [0.42, 0.78],
      from3d: { shape: 'cone', r: 0.3 * (0.8 + 0.4 * site.gain), h: 0.24, at: [site.x, 0.1, 0] },
      speed: [1.1 * k, 3.0 * site.gain * k],
      gravity: 7.4, drag: 0.55, dragZ: 0.75,
      flow: { strength: 0.18, scale: 0.5, scroll: 1.2, z: 0.12 },
      size: [0.036, 0.082],
      sizeOver: keys([0, 0.35], [0.12, 1], [0.75, 0.85], [1, 0]),
      alphaOver: keys([0, 0], [0.06, 1], [0.6, 0.9], [1, 0]),
      spin: [-11, 11], rot: [0, TAU],
      color: ['core', 'primary', 'secondary'],
      glow: 0.15,
    });
  };
  flecks(sites[0]!, p.debris * 0.34);
  flecks(sites[1]!, p.debris * 0.28);
  flecks(sites[2]!, p.debris);

  // 8. Chunkier shell flakes shed at the two bounces, tumbling on the ground plane.
  for (const site of sites.slice(0, 2)) {
    fx.mesh({
      name: 'debris', at: site.t, geometry: 'shards', dur: 0.6,
      count: Math.max(1, Math.round(p.chunks * 0.42 * site.gain * fx.intensity)),
      pos: [site.x, 0, 0.16],
      radius: 0.08,
      size: u => 0.085 * k * (1 - u * u),
      variation: 0.5,
      speed: 1.3 * site.gain * k,
      lift: 2.2 * site.gain * k,
      gravity: 8.2, drag: 0.8, spin: 11,
      color: 'primary', color2: 'secondary', color3: 'core',
      rim: 0.55, emissive: 0.15,
      erode: keys([0, 0], [0.5, 0], [0.85, 1], [1, 1]),
      fallback: {
        shape: cocoonShell,
        spec: {
          size: u => 0.14 * k * (1 - u * u),
          color: 'primary', color2: 'core', color3: 'secondary', alpha: u => 1 - u * u,
          p: { spin: u => u * 4 },
        },
      },
    });
  }

  // 9. The shell breaks apart: faceted cocoon chunks tumble out of the split on the ground plane.
  fx.mesh({
    name: 'debris', at: T_BURST, geometry: 'chunks', dur: 0.9,
    count: Math.max(2, Math.round(p.chunks * fx.intensity)),
    pos: [xs[3]!, 0, 0.26],
    radius: 0.1,
    size: u => 0.115 * k * (1 - u * u * u),
    variation: 0.55,
    speed: (1.5 + 0.9 * burstK) * k,
    lift: 2.7 * burstK * k,
    gravity: 8.2, drag: 0.7, spin: 9,
    tilt: u => 0.5 + 0.4 * u,
    color: 'primary', color2: 'secondary', color3: 'core',
    rim: 0.62, emissive: 0.18,
    erode: keys([0, 0], [0.55, 0], [0.85, 1], [1, 1]),
    fallback: {
      shape: cocoonShell,
      spec: {
        size: u => 0.2 * k * (1 - u * u),
        color: 'primary', color2: 'core', color3: 'secondary', alpha: u => 1 - u * u,
        p: { spin: u => u * 3.2 },
      },
    },
  });

  // Sounds and feel.
  fx.sound('hit', { at: T_HIT1, pitch: 0.66, volume: 0.46 });
  fx.sound('hit', { at: T_HIT2, pitch: 0.76, volume: 0.4 });
  fx.sound('pop', { at: T_BURST, pitch: 0.72, volume: 0.66 });
  fx.sound('whoosh', { at: T_BURST + 0.02, pitch: 0.8, volume: 0.38 });
  if (!calm) {
    fx.feel({ at: T_HIT1, shake: 0.05 });
    fx.feel({ at: T_BURST, shake: 0.13, hitstop: 12 });
  }
}

export default defineEffect({
  id: 'nature.tumbling-cocoon',
  title: 'Tumbling cocoon',
  category: 'nature',
  use: 'Play where a silk cocoon or chrysalis tumbles along the ground, shedding shell debris and puffing dust on each bounce before it splits open.',
  find: {
    en: [
      'tumbling cocoon debris puff',
      'silk cocoon tumbling with dust',
      'cocoon bounces and sheds debris',
      'chrysalis tumbling dust puff',
      'silk pod bursting into debris and dust',
    ],
    zh: ['翻滚的茧掉落碎屑扬尘', '蚕茧翻滚扬起灰尘', '茧壳滚落碎屑尘雾', '翻滚虫茧带起尘土', '茧子翻滚破裂碎屑烟尘'],
  },
  events: ['break.wood', 'land.heavy'],
  timing: 'once',
  duration: DURATION,
  extent: 2.5,
  extentMax: 4.6,
  center: [0.1, 1.05],
  kind: 'debris',
  objects: ['cocoon'],
  params: {
    cocoonSize: { default: 0.5, min: 0.34, max: 0.68, about: 'Half-height of the silk cocoon in units.' },
    travel: { default: 2.2, min: 1.5, max: 3.4, about: 'How far the cocoon tumbles across the ground.' },
    bounce: { default: 1, min: 0.35, max: 1.5, about: 'Height of the tumble hops.' },
    spin: { default: 2, min: 0.8, max: 3.6, about: 'Full end-over-end turns the cocoon makes while tumbling.' },
    debris: { default: 42, min: 12, max: 90, about: 'Count of small debris flecks flung from the strikes.' },
    chunks: { default: 7, min: 3, max: 14, about: 'Count of solid shell chunks shed and broken off.' },
    puff: { default: 18, min: 6, max: 36, about: 'Count of soft dust puffs at each strike.' },
    puffSize: { default: 0.34, min: 0.18, max: 0.55, about: 'Size of the dust puffs and the opening cloud.' },
    burst: { default: 1, min: 0.55, max: 1.7, about: 'Strength of the opening split, its chunk fan and its cloud.' },
  },
  variants: {
    dustyRoll: {
      about: 'A slow, low roll that crumbles into a thick cloud of dust.',
      colors: ['#b8a888', '#6a604d', '#e6d6ae', '#fff6df'],
      speed: 0.85,
      params: { travel: 1.8, bounce: 0.55, spin: 1.3, puff: 32, puffSize: 0.5, debris: 34, chunks: 5, burst: 0.8 },
    },
    springy: {
      about: 'A bright, springy pod that hops high and flings colourful chips.',
      colors: ['#ff6fb5', '#7b2be0', '#5ff0e2', '#fff3ba'],
      params: { bounce: 1.45, travel: 3.2, spin: 3.3, debris: 70, chunks: 10, puff: 12, burst: 1.35 },
    },
    shellBurst: {
      about: 'A brittle shell that splits wide with a big burst of chunks and grit.',
      colors: ['#ff9a3c', '#8a3414', '#ffd27a', '#fff8e6'],
      speed: 1.08,
      params: { burst: 1.65, chunks: 14, debris: 88, puff: 30, puffSize: 0.46, bounce: 0.8 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
