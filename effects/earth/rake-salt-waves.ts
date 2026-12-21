import { clamp01, defineEffect, ease, fade, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { rakeGeometry, saltWaveBed } from '../../shapes/rake-salt-waves.ts';

type Params = 'reach' | 'crest' | 'waves' | 'strokeTime' | 'grains' | 'clumps' | 'spread' | 'grainSize';

const DURATION = 2.42;
const T0 = 0.05;
const HEAD_HALF = 0.72;
const BAND_PAD = 0.24;
const STATIONS = 3;
const CLUMP_STATIONS = 2;
const CLUMP_DUR = 0.74;

/** Shared builder for the full play and its calmer reduced-motion version. */
function make(fx: Fx<Params>, calm: boolean): void {
  const L = fx.p.reach;
  const crest = fx.p.crest;
  const W = Math.max(2, Math.min(4, Math.round(fx.p.waves)));
  const STROKE = fx.p.strokeTime;
  const grains = fx.p.grains;
  const clumps = fx.p.clumps;
  const spread = fx.p.spread;
  const grainSize = fx.p.grainSize;
  const k = Math.sqrt(fx.intensity);
  const n = fx.intensity;
  const soft = fx.look.edge > 0.2;
  const phase = fx.rand.range(0, 0.06);

  // Ground layout: the rake head pulls from xS to xE; the pushed waves roll into the pad ahead of it.
  const xS = -0.62 * L;
  const xE = xS + L;
  const xMin = xS - 0.16;
  const xMax = xE + 1.88;
  const xC = 0.5 * (xMin + xMax);
  const hx = 0.5 * (xMax - xMin);
  const hy = HEAD_HALF + BAND_PAD;

  const tEnd = T0 + STROKE;
  const tail = DURATION - tEnd;
  const tExit0 = tEnd + 0.04;
  const exitDur = 0.26;
  const catchUp = (t: number): number => clamp01((t - T0 - phase) / STROKE);
  const progAt = (t: number): number => ease.smooth(catchUp(t));
  const rakeAt = (t: number): number => xS + (xE - xS) * progAt(t);
  const settleAt = (t: number): number => ease.smooth(clamp01((t - tEnd) / (tail * 0.42)));
  const visAt = (t: number): number => 1 - ease.smooth(clamp01((t - (tEnd + tail * 0.48)) / (tail * 0.42)));
  const trackStart = (t: number): number => xS + 0.05 + (xE - xS) * (1 - visAt(t));
  const exitAt = (t: number): number => clamp01((t - tExit0) / exitDur);

  // 1. The rake itself: a solid low-poly head, teeth and handle standing upright on the ground and pulling along +x.
  fx.mesh({
    name: 'rake',
    geometry: rakeGeometry,
    count: 1,
    size: (u) => 1 - ease.in(exitAt(u * DURATION)),
    pos: [0, 0, 0],
    radius: (u) => rakeAt(u * DURATION),
    tilt: (u) => -0.32 * exitAt(u * DURATION),
    variation: 0,
    color: 'primary',
    color2: 'secondary',
    color3: 'core',
    rim: 0.5,
    emissive: 0.12,
    fallback: 'none',
  });

  // 2. Loose salt pushed into corrugated ridges ahead of the teeth, plus the carved tooth track left behind.
  fx.shape(saltWaveBed, {
    name: 'waves',
    space: 'ground',
    dur: DURATION,
    pos: [xC, 0],
    size: [hx, hy],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: soft ? 0.05 : 0,
    alpha: (u) => (visAt(u * DURATION) > 0.004 ? 1 : 0),
    p: {
      rake: (u) => rakeAt(u * DURATION) - xC,
      prog: (u) => progAt(u * DURATION),
      crest: crest * k,
      waves: W,
      headHalf: HEAD_HALF,
      vis: (u) => visAt(u * DURATION),
      settle: (u) => settleAt(u * DURATION),
      tail: (u) => trackStart(u * DURATION) - xC,
    },
  });

  // 3. Fine salt grains kicked up in a fan ahead of the teeth along the stroke.
  const perStation = Math.max(4, Math.round((grains * n) / STATIONS));
  const spdr = spread * (calm ? 0.72 : 1);
  const speedLo = (calm ? 1.05 : 1.6);
  const speedHi = (calm ? 1.9 : 3.0);
  const tilt = calm ? 0.44 : 0.72;
  const gs = grainSize * k;
  for (let i = 0; i < STATIONS; i += 1) {
    const f = 0.2 + 0.6 * (i / (STATIONS - 1));
    const tc = T0 + phase + STROKE * f;
    const tx = rakeAt(tc) + 0.26;
    const at = Math.max(0, tc - 0.10);
    fx.field({
      name: 'grains',
      sprite: 'mote',
      space: 'ground',
      at,
      emit: 0.24,
      count: perStation,
      life: [0.34, 0.62],
      from: { shape: 'box', w: 0.46, h: 2 * HEAD_HALF * 0.92, at: [tx, 0] },
      from3d: { shape: 'box', w: 0.46, h: 2 * HEAD_HALF * 0.92, d: 0.10, at: [tx, 0, 0.05] },
      dir: 0,
      spread: spdr,
      speed: [speedLo, speedHi],
      tilt,
      gravityZ: -8.0,
      dragZ: 1.4,
      drag: 1.1,
      size: [gs * 0.55, gs * 1.35],
      sizeOver: keys([0, 0.55], [0.12, 1], [0.7, 0.85], [1, 0.3]),
      aspect: [0.8, 1.3],
      rot: [0, TAU],
      spin: [-2.5, 2.5],
      color: ['core', 'accent', 'primary', 'secondary'],
      alphaOver: fade(0.08, 0.5),
      glow: soft ? 0.5 : 0.14,
      flow: { strength: 0.16, scale: 0.5, scroll: 1.3, z: 0.06 },
    });
  }

  // 4. Heavier lumps of salt thrown up off the wave crests and settling back onto the ridges.
  const perClump = Math.max(2, Math.round((clumps * n) / CLUMP_STATIONS));
  const clumpSize = 0.095 * k;
  const lift = (calm ? 1.8 : 2.6);
  for (let j = 0; j < CLUMP_STATIONS; j += 1) {
    const f = 0.34 + 0.38 * j;
    const tc = T0 + phase + STROKE * f;
    const tx = rakeAt(tc) + 0.3;
    fx.mesh({
      name: 'clumps',
      geometry: 'chunks',
      at: tc,
      dur: CLUMP_DUR,
      count: perClump,
      pos: [tx, 0, 0.07],
      radius: 0.42,
      size: (u) => clumpSize * ease.outCubic(clamp01(u / 0.08)) * (1 - ease.smooth(clamp01((u - 0.8) / 0.2))),
      speed: 0.55,
      lift,
      gravity: 7.0,
      drag: 1.2,
      spin: calm ? 3 : 7,
      variation: 0.55,
      color: 'primary',
      color2: 'secondary',
      color3: 'accent',
      rim: 0.55,
      emissive: 0.12,
      fallback: 'none',
    });
  }

  // Gritty scrape of the teeth through loose salt.
  fx.sound('hiss', { at: T0 + 0.04, pitch: 0.78, volume: 0.42 });
  fx.sound('sweep', { at: T0 + 0.08, pitch: 0.9, volume: 0.32 });
  fx.sound('step', { at: T0 + STROKE * 0.55, pitch: 0.7, volume: 0.24 });
}

export default defineEffect({
  id: 'earth.rake-salt-waves',
  title: 'Rake pushes waves of salt',
  category: 'earth',
  use: 'Play on a salt bed when a rake or comb-toothed tool is pulled across it, pushing loose salt ahead of its teeth in rolling ridges.',
  find: {
    en: ['rake pushes waves of salt', 'rake teeth drive salt ridges', 'raking salt bed', 'salt waves pushed by rake', 'rake furrows salt'],
    zh: ['耙子推起盐浪', '耙齿推盐', '盐垄', '耙盐', '推起盐脊'],
  },
  events: ['attack.melee'],
  timing: 'once',
  duration: DURATION,
  center: [0.25, 0.22],
  extent: 2.6,
  extentMax: 2.9,
  kind: 'grains',
  objects: ['rake'],
  params: {
    reach: { default: 2.4, min: 1.8, max: 3.0, about: 'Length of the rake stroke on the salt bed.' },
    crest: { default: 0.52, min: 0.36, max: 0.68, about: 'Height and relief of the pushed salt ridges.' },
    waves: { default: 3, min: 2, max: 4, about: 'Number of salt wave crests rolling ahead of the teeth.' },
    strokeTime: { default: 1.15, min: 0.85, max: 1.55, about: 'Seconds the rake takes to pull through the salt.' },
    grains: { default: 1000, min: 400, max: 1600, about: 'Number of loose salt grains kicked up ahead of the teeth.' },
    clumps: { default: 14, min: 6, max: 24, about: 'Number of heavy salt lumps tumbling off the wave crests.' },
    spread: { default: 1.4, min: 0.7, max: 2.2, about: 'Fan angle of the thrown salt grains, in radians.' },
    grainSize: { default: 0.058, min: 0.036, max: 0.08, about: 'Half-width of the finest salt grains.' },
  },
  variants: {
    coarse: {
      about: 'Coarse rock salt: tall lumpy ridges, big tumbling clumps and only a few fine grains.',
      params: { crest: 0.66, grainSize: 0.075, clumps: 22, grains: 480, spread: 1.1, strokeTime: 1.3 },
    },
    brisk: {
      about: 'A quick flat rake stroke that flings a wide fan of fine bright grains ahead of it.',
      params: { strokeTime: 0.86, reach: 2.75, crest: 0.4, spread: 2.1, grains: 1550, clumps: 8, grainSize: 0.04 },
    },
    deepDrifts: {
      about: 'A slow long pull that piles up four tall drifts with a narrow spray of salt.',
      params: { strokeTime: 1.5, reach: 2.95, crest: 0.67, waves: 4, spread: 0.85, grains: 600, clumps: 18 },
    },
    pinkSalt: {
      about: 'Rose-tinted salt ridges under the same rake stroke, with finer grains.',
      colors: ['#ffe3ec', '#d886a2', '#fffaf2'],
      params: { grainSize: 0.045, grains: 1200, crest: 0.56 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
