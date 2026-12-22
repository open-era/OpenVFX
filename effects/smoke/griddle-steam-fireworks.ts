import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { disc, glow } from '../../shapes/basic.ts';
import { steamPlume } from '../../shapes/griddle-steam-fireworks.ts';

type Params = 'burstHeight' | 'burstSpread' | 'burstSize' | 'stars' | 'steamRise' | 'puffs' | 'griddleSize' | 'flare';

/** Whole play length in seconds: the last shell's stars are out before this ends. */
const DURATION = 2.9;
/** Burst times in seconds, one per shell. */
const BURST_TIMES = [0.58, 1.2, 1.84] as const;
/** Shell centres in griddle-relative units: x across, z toward the viewer, h height scale. */
const SHELLS = [
  { x: -0.82, z: -0.36, h: 0.93, lean: 0.09 },
  { x: 0.14, z: 0.54, h: 1.1, lean: -0.08 },
  { x: 0.86, z: -0.42, h: 1.0, lean: 0.07 },
] as const;

/** Turned round griddle pan: foot ring, bevelled outer wall, flat cooking face. */
const GRIDDLE_PROFILE: readonly (readonly [number, number])[] = [
  [0, 0], [0.82, 0], [0.82, 0.05], [1.0, 0.05], [1.0, 0.19], [0.92, 0.25], [0, 0.25],
];
/** One side handle bar in the right-height plane, 0.26 deep toward the viewer. */
const HANDLE_OUTLINE: readonly (readonly [number, number])[] = [
  [-0.17, -0.045], [0.17, -0.045], [0.17, 0.045], [-0.17, 0.045],
];

function make(fx: Fx<Params>): void {
  const p = fx.p as Record<Params, number>;
  const { burstHeight, burstSpread, burstSize, stars, steamRise, puffs, griddleSize: g, flare } = p;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const calm = fx.reduced === true;
  const motion = calm ? 0.4 : 1;
  // Seeded choices once per play: shell offsets and steam drift.
  const roll = fx.rand.range(-1, 1);
  const seedShift = fx.rand.range(-0.1, 0.1);

  /** How strongly the latest bursts flash the plate, 0..1: pulses at each burst then decays. */
  const flashAt = (t: number): number => {
    let total = 0;
    for (let i = 0; i < BURST_TIMES.length; i += 1) {
      const d = t - BURST_TIMES[i]!;
      if (d >= 0) total += Math.exp(-d * 4.4) * (0.88 + 0.12 * i);
    }
    return clamp01(total);
  };
  /** How strongly the latest bursts flash, scaled by the flare control, 0..1. */
  const heatPulse = (u: number): number => clamp01(flashAt(u * DURATION) * Math.min(1.4, flare));
  /** The prop folds shut over the last half second so the play ends empty. */
  const shut = (u: number): number => 1 - ease.inCubic(clamp01((u - 0.83) / 0.17));

  const plateTop = 0.25 * g;

  // ---- Griddle prop on the floor: a turned round pan and two side handles (objects: griddle).
  fx.mesh({
    name: 'griddle', geometry: { kind: 'lathe', profile: GRIDDLE_PROFILE, segments: 26 },
    size: (u) => g * shut(u), pos: [0, 0, 0], color: 'secondary', color2: 'primary', color3: 'accent',
    rim: 0.6, emissive: 0.08, fallback: 'none',
  });
  fx.mesh({
    name: 'griddle', geometry: { kind: 'extrude', outline: HANDLE_OUTLINE, depth: 0.26, bevel: 0.014 },
    size: (u) => g * shut(u), count: 2, radius: (u) => 1.14 * g * shut(u),
    pos: (u) => [0, 0, 0.13 * g * shut(u)], variation: 0, spin: 0,
    color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.5, emissive: 0.06, fallback: 'none',
  });

  // ---- Hot cooking face on the plate top: a ground mark that brightens as each burst lights it.
  fx.shape(disc, {
    name: 'heat', space: 'ground', pos: [0, 0, (0.25 + 0.012) * g],
    size: [
      (u) => g * shut(u) * (0.56 + 0.44 * heatPulse(u)),
      (u) => g * shut(u) * (0.56 + 0.44 * heatPulse(u)),
    ],
    color: 'primary', color2: 'core', glow: 0.55,
    p: { radius: 0.8, hole: -0.1, bloom: 0.8 },
    alpha: (u) => {
      const t = u * DURATION;
      const env = clamp01(t / 0.16) * clamp01((DURATION - t) / 0.55);
      return env * (0.3 + 0.7 * heatPulse(u));
    },
  });

  // ---- Steam body: a ray-marched steam box with its plume fallback, spatial puffs and two wisps.
  const rise = steamRise;
  const halfW = 1.22 * g * k;
  const halfH = rise * 0.55;
  const centreY = plateTop + 0.54 * rise;
  fx.volume({
    name: 'steam', material: 'steam', fallback: steamPlume,
    pos: [0, centreY, 0], size: [halfW, halfH],
    thickness: 0.82, density: 1.05 + 0.15 * g,
    turbulence: 0.72 + 0.16 * g, flow: 0.4 + 0.05 * rise * motion,
    color: 'secondary', color2: 'primary', color3: 'core', glow: 0.3,
    alpha: keys([0, 0], [0.12, 0.92], [0.68, 0.8], [1, 0]),
    p: {
      age: keys([0, 0.06], [0.52, 0.26], [0.8, 0.58], [1, 0.95]),
      light: Math.PI * 0.5,
      turbulence: 0.8 + 0.25 * g,
      sway: motion,
    },
  });

  fx.field({
    name: 'steam', sprite: 'puff', at: 0.05,
    count: Math.max(4, Math.round(puffs * fx.intensity)), emit: 1.45,
    from: { shape: 'disc', at: [0, 0.3 * g], r: 0.7 * g },
    from3d: { shape: 'box', at: [0, 0.31 * g, 0], w: 1.36 * g, h: 0.12, d: 1.36 * g },
    life: [0.7, 1.2], dir: Math.PI / 2, spread: 0.8,
    speed: [0.4, 1.05], gravity: -(0.55 + 0.34 * rise), drag: 0.6,
    size: [0.2 * g * k, 0.42 * g * k],
    sizeOver: keys([0, 0.32], [0.16, 0.86], [0.5, 1.34], [0.82, 1.08], [1, 0]),
    alphaOver: keys([0, 0], [0.14, 0.78], [0.6, 0.42], [1, 0]),
    color: ['secondary', 'primary', 'accent', 'core'],
    spin: [-1.6, 1.6], glow: 0.2,
    flow: { strength: 0.24 * motion, scale: 0.5, scroll: 0.8, z: 0.42 * motion },
  });

  for (let slot = 0; slot < 2; slot += 1) {
    const side = slot === 0 ? 1 : -1;
    const startX = side * (0.34 + 0.06 * slot) * g;
    const startZ = -side * (0.24 + 0.08 * slot) * g;
    const top = plateTop + rise * (0.7 + 0.12 * slot);
    const phase = fx.rand.range(0, TAU);
    const sway = (0.3 + 0.05 * slot) * (0.7 + 0.3 * g) * motion;
    const at = 0.06 + 0.13 * slot;
    const wispW = (0.19 + 0.07 * g) * k;
    fx.ribbon({
      name: 'steam', at, dur: DURATION - at - 0.08,
      path: (s, u) => {
        const wave = Math.sin(s * 5.4 + phase + u * TAU * 0.8 * motion);
        return [
          startX + side * 0.36 * s * s + sway * wave * s,
          plateTop * 0.96 + (top - plateTop * 0.96) * s,
          startZ - side * 0.26 * s * s + 0.2 * Math.cos(s * 4.2 + phase * 1.3) * s * motion,
        ];
      },
      head: (u) => ease.outCubic(Math.min(1, u / 0.55)),
      tail: (u) => ease.inCubic(clamp01((u - 0.2) / 0.8)),
      width: (u) => wispW * keys([0, 0], [0.18, 0.8], [0.5, 1], [0.82, 0.7], [1, 0])(u),
      taper: (s) => Math.sin(Math.PI * s) ** 0.55 * (1 - 0.22 * s),
      color: ['secondary', 'primary', 'accent', 'core'],
      alpha: soft ? 0.82 : 1, glow: 0.14,
    });
  }

  // ---- Fireworks: three shells climb from behind the rim and burst above the steam.
  for (let i = 0; i < SHELLS.length; i += 1) {
    const shell = SHELLS[i]!;
    const burstAt = BURST_TIMES[i]!;
    const bx = shell.x * burstSpread + seedShift + fx.rand.range(-0.08, 0.08) * burstSpread;
    const bz = shell.z * burstSpread + roll * 0.12 + fx.rand.range(-0.08, 0.08) * burstSpread;
    const by = burstHeight * shell.h + fx.rand.range(-0.05, 0.05) * burstHeight;
    const climb = 0.38 + 0.04 * (i % 2);
    const launchAt = Math.max(0.02, burstAt - climb);
    const lx = bx * 0.78 + fx.rand.range(-0.1, 0.1);
    const lz = bz - 0.22 * (burstSpread / 1.3) + fx.rand.range(-0.08, 0.08);
    const startY = 0.23 * g;

    fx.ribbon({
      name: 'fireworks', at: launchAt, dur: climb,
      path: (s) => [
        lx + (bx - lx) * s + shell.lean * Math.sin(Math.PI * s) * (i % 2 === 0 ? 1 : -1),
        startY + (by - startY) * s,
        lz + (bz - lz) * s,
      ],
      head: (u) => 1 - (1 - u) ** 2.6,
      tail: (u) => u ** 3.2,
      width: (u) => (0.16 + 0.04 * g) * k * Math.sin(Math.PI * u) ** 0.25,
      taper: (s) => 0.28 + 0.72 * Math.sqrt(s),
      color: ['secondary', 'primary', 'accent', 'core'],
      alpha: soft ? 0.9 : 1, glow: 0.85,
    });

    fx.field({
      name: 'fireworks', sprite: 'spark', at: burstAt,
      count: Math.max(4, Math.round(stars * fx.intensity)),
      from: { shape: 'disc', at: [bx, by], r: 0.05 },
      from3d: { shape: 'sphere', at: [bx, by, bz], r: 0.05 },
      life: [0.6, 1.0], speed: [burstSize * 2.35, burstSize * 4.55], gravity: 1.85, drag: 2.55, dragZ: 2.55,
      size: [0.045 * k, 0.085 * k], sizeOver: keys([0, 0.4], [0.1, 1], [0.6, 0.82], [1, 0]),
      aspect: [1.5, 3], rot: 'velocity',
      color: ['core', 'accent', 'primary', 'secondary'],
      alphaOver: keys([0, 0.9], [0.2, 1], [0.68, 0.78], [1, 0]),
      glow: 0.95,
      flow: { strength: 0.26 * motion, scale: 0.5, scroll: 0.8, z: 0.34 * motion },
    });

    // The flash that lights the steam: a soft core at the burst plus the host light it casts.
    const flareR = (0.58 + 0.3 * burstSize) * k * (0.82 + 0.18 * flare);
    fx.shape(glow, {
      name: 'fireworks', at: burstAt - 0.02, dur: 0.55, pos: [bx, by, bz],
      size: (u) => flareR * (0.3 + 0.7 * ease.outCubic(Math.min(1, u / 0.2))) * (1 - 0.12 * u),
      color: 'primary', color2: 'core', glow: 1,
      alpha: keys([0, 0], [0.06, (soft ? 0.72 : 0.95) * (0.6 + 0.4 * flare)], [0.26, (soft ? 0.34 : 0.52) * Math.min(1.25, flare)], [0.62, 0.1 * flare], [1, 0]),
      p: { radius: 1, power: 2.6 },
    });
    fx.light({
      name: 'fireworks', color: 'primary', at: burstAt, dur: 0.7, pos: [bx, by, bz],
      radius: burstSize * 3.0, intensity: (u) => 1.5 * k * flare * (1 - u) ** 2,
    });
    fx.sound('boom', { at: burstAt, volume: 0.5, pitch: 1.02 + 0.08 * i });
  }

  fx.sound('hiss', { at: 0.04, volume: 0.34, pitch: 1.12 });
  fx.sound('sparkle', { at: 0.64, volume: 0.26, pitch: 1.15 });
  fx.feel({ at: 0.58, shake: 0.06 });
  fx.feel({ at: 1.84, shake: 0.12 });
}

export default defineEffect({
  id: 'smoke.griddle-steam-fireworks',
  title: 'Fireworks lighting griddle steam',
  category: 'smoke',
  use: 'Place over a hot round griddle to show fresh steam rising while fireworks burst overhead and light it up.',
  find: {
    en: ['fireworks lighting up griddle steam', 'fireworks over hot griddle steam', 'griddle steam lit by fireworks', 'hot plate steam and fireworks show', 'steam columns under firework bursts'],
    zh: ['烟花照亮铁板蒸汽', '铁板蒸汽与烟花', '烟火点亮铁板热气', '铁板上的白汽和烟花', '烟花照亮烤盘蒸汽'],
  },
  events: ['victory', 'level.complete'],
  timing: 'once',
  duration: DURATION,
  extent: 3.0,
  extentMax: 4.2,
  center: [0, 1.85],
  kind: 'vapour',
  objects: ['griddle'],
  elemental: true,
  needs: ['light'],
  params: {
    burstHeight: { default: 2.7, min: 2.0, max: 3.4, about: 'Height of the firework bursts above the griddle.' },
    burstSpread: { default: 1.3, min: 0.7, max: 1.8, about: 'How far the burst centres spread around the steam column.' },
    burstSize: { default: 1.05, min: 0.75, max: 1.4, about: 'Radius of each firework star shell.' },
    stars: { default: 40, min: 18, max: 64, about: 'Stars in each firework burst.' },
    steamRise: { default: 2.1, min: 1.4, max: 2.8, about: 'How high the griddle steam climbs.' },
    puffs: { default: 30, min: 14, max: 46, about: 'Loose steam puffs in the plume.' },
    griddleSize: { default: 1, min: 0.72, max: 1.28, about: 'Width of the round griddle plate.' },
    flare: { default: 1, min: 0.55, max: 1.6, about: 'How strongly each burst flashes and lights the steam.' },
  },
  variants: {
    grandFinale: { about: 'A big bright finale with wide large shells and a fierce flash over the griddle.', colors: ['#ffd75e', '#ff5d3a', '#fffbe0'], params: { stars: 60, burstSize: 1.32, burstSpread: 1.65, burstHeight: 3.2, flare: 1.45 }, speed: 1.06 },
    slowSimmer: { about: 'Small slow sparks high above a long lazy column of steam.', params: { steamRise: 2.7, puffs: 44, burstSize: 0.78, stars: 24, burstHeight: 2.25, flare: 0.68 }, speed: 0.72 },
    coldComet: { about: 'Cool blue shells crack quickly over a thin column of steam.', colors: ['#7fe8ff', '#3b6cff', '#f2fbff'], params: { burstSpread: 0.95, burstHeight: 3.1, burstSize: 1.2, stars: 52, flare: 1.3 }, speed: 1.22 },
    bareGriddle: { about: 'Steam and fireworks alone, for a scene that already draws its own griddle.', parts: { griddle: { off: true } }, params: { puffs: 36, stars: 46, flare: 1.15 } },
  },
  build: make,
});
