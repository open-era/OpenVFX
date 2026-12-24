import { clamp01, defineEffect, ease, fade, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { meltMirror, meltPool, meltPuddle, meltRipples } from '../../shapes/meltwater-mirror.ts';

const DUR = 3;
/** Final soak time: the whole picture shrinks away cleanly here. */
const CLOSE_AT = 2.45;
const CLOSE_SPAN = 0.45;
/** Puddle outline radius inside the shape quad, in uv units. */
const RIM = 0.86;

/** Slushy mound at the foot of the melting ice: [radius, height] in its own heights. */
const BASE_PROFILE: readonly (readonly [number, number])[] = [
  [0.52, 0], [0.60, 0.05], [0.54, 0.13], [0.38, 0.21], [0.18, 0.27], [0, 0.30],
];
/** Tapering ice spike standing in the mound: [radius, height] in spike heights (profile height 0.96). */
const SPIKE_PROFILE: readonly (readonly [number, number])[] = [
  [0.20, 0], [0.25, 0.10], [0.21, 0.34], [0.14, 0.60], [0.065, 0.84], [0, 0.96],
];

type Controls =
  | 'poolSize' | 'spread' | 'puddles' | 'puddleSize' | 'depth' | 'mergeTime' | 'settle'
  | 'height' | 'melt' | 'beads' | 'beadSize' | 'roughness' | 'rippleWidth';

function stage(fx: Fx<Controls>, calm: boolean): void {
  const {
    poolSize, spread, puddles, puddleSize, depth, mergeTime, settle,
    height, melt, beads, beadSize, roughness, rippleWidth,
  } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const poolSeed = fx.rand.range(0.11, 0.89);
  const phase = fx.rand.range(0, TAU);
  const wobble = roughness * 0.75;
  const rough = roughness * (calm ? 0.6 : 1);
  const flat = fx.look.solid > 0 ? 1 : 0;

  const shrinkAt = (t: number): number => 1 - ease.inCubic(clamp01((t - CLOSE_AT) / CLOSE_SPAN));
  const calmAt = (t: number): number => ease.smooth(clamp01((t - mergeTime) / Math.max(0.2, settle * 0.85)));

  // Where the melting ice shard stands on the ground, and how tall it is at time t.
  const ix = 0.05 * poolSize * k;
  const iy = 0.025 * depth * poolSize * k;
  const meltAt = (t: number): number => ease.inOut(clamp01(t / (DUR - CLOSE_SPAN)));
  const spikeScale = (t: number): number => (1 - melt * 0.85 * meltAt(t)) * shrinkAt(t);
  const baseScale = (t: number): number => (1 - melt * 0.55 * meltAt(t)) * shrinkAt(t);

  // Four or five small meltwater puddles spread around the ice, each growing and creeping toward the centre.
  const count = Math.max(3, Math.min(5, Math.round(puddles)));
  const spots: { x: number; y: number; seed: number; delay: number }[] = [];
  for (let i = 0; i < 5; i += 1) {
    const ang = phase + (i * TAU) / 5 + fx.rand.range(-0.22, 0.22);
    const rad = spread * (0.86 + 0.26 * fx.rand.next());
    spots.push({ x: Math.cos(ang) * rad, y: Math.sin(ang) * rad, seed: fx.rand.next(), delay: i * 0.05 + fx.rand.range(0, 0.04) });
  }
  for (let i = 0; i < count; i += 1) {
    const spot = spots[i]!;
    const start = spot.delay;
    const converge = (t: number): number => 1 - 0.74 * ease.inOut(clamp01(t / mergeTime));
    const appear = (t: number): number => ease.outCubic(clamp01((t - start) / 0.62));
    const absorb = (t: number): number => 1 - ease.inCubic(clamp01((t - (mergeTime - 0.05)) / 0.48));
    const grow = (u: number): number => appear(u * DUR);
    const left = (u: number): number => absorb(u * DUR);
    fx.shape(meltPuddle, {
      name: 'puddles', space: 'ground', dur: DUR,
      pos: (u: number): [number, number] => {
        const c = converge(u * DUR);
        return [spot.x * k * c, spot.y * k * c];
      },
      size: [(u: number): number => puddleSize * k * left(u), (u: number): number => puddleSize * depth * k * left(u)],
      color: 'primary', color2: 'secondary', color3: 'accent', glow: calm ? 0.04 : 0.08,
      p: { seed: spot.seed, grow, shimmer: calm ? 0.5 : 1, flat },
    });
  }

  // The merged pool: grows from the middle as the puddles touch, smooths its rough surface, then soaks away.
  const poolStart = mergeTime * 0.68;
  const poolDur = mergeTime + 0.32 - poolStart;
  const poolGrow = (u: number): number => ease.outCubic(clamp01((u * DUR - poolStart) / poolDur));
  const poolCalm = (u: number): number => calmAt(u * DUR);
  const poolSizeAt = (u: number): number => poolSize * k * shrinkAt(u * DUR);
  fx.shape(meltPool, {
    name: 'pool', space: 'ground', dur: DUR,
    size: [poolSizeAt, (u: number): number => poolSizeAt(u) * depth],
    color: 'primary', color2: 'secondary', color3: 'accent', glow: calm ? 0.04 : 0.1,
    p: { seed: poolSeed, grow: poolGrow, rough, calm: poolCalm, flat },
  });

  // The mirror finish settling over the pool: crisp sky bands, glare streak and the inverted melting ice.
  const clarity = (u: number): number => ease.smooth(clamp01((u * DUR - mergeTime - 0.05) / Math.max(0.2, settle)));
  const iceH = Math.min(0.72, (height * 0.96) / Math.max(0.3, poolSize * depth));
  const iceW = Math.min(0.2, Math.max(0.05, (0.24 * height) / Math.max(0.3, poolSize)));
  const hasIce = fx.partOff('meltingIce') ? 0 : 1;
  fx.shape(meltMirror, {
    name: 'mirror', space: 'ground', dur: DUR,
    size: [poolSizeAt, (u: number): number => poolSizeAt(u) * depth],
    color: 'core', color2: 'secondary', color3: 'accent', glow: calm ? 0.1 : 0.18,
    p: { seed: poolSeed, grow: poolGrow, clarity, wobble, iceX: 0.05, iceY: 0.025, iceH, iceW, hasIce, flat },
  });

  // Rings running out over the pool as the puddles merge, damping before the mirror clears.
  const ripStart = mergeTime * 0.72;
  const ripDur = Math.min(1.5, Math.max(0.6, mergeTime * 0.5 + settle * 0.65));
  fx.shape(meltRipples, {
    name: 'ripples', space: 'ground', at: ripStart, dur: ripDur,
    size: [(u: number): number => poolSize * k * shrinkAt(ripStart + u * ripDur),
      (u: number): number => poolSize * depth * k * shrinkAt(ripStart + u * ripDur)],
    color: 'core', color2: 'accent', color3: 'primary', glow: 0.35,
    p: {
      seed: poolSeed,
      radius: keys([0, 0.14], [0.62, 0.66], [1, 0.76]),
      width: keys([0, rippleWidth * 0.45], [0.22, rippleWidth], [0.78, rippleWidth * 0.4], [1, 0]),
      flat,
    },
  });

  // The melting ice itself stands on the ground: a slushy mound and a tapering spike.
  fx.mesh({
    name: 'meltingIce',
    geometry: { kind: 'lathe', profile: BASE_PROFILE, segments: 16 },
    size: (u: number): number => 1.05 * k * baseScale(u * DUR),
    pos: [ix, iy, 0],
    color: 'secondary', color2: 'primary', color3: 'core',
    rim: 0.55, emissive: 0.08, fallback: 'none',
  });
  fx.mesh({
    name: 'meltingIce',
    geometry: { kind: 'lathe', profile: SPIKE_PROFILE, segments: 14 },
    size: (u: number): number => (height * k * spikeScale(u * DUR)) / 0.96,
    pos: (u: number): [number, number, number] => {
      const s = shrinkAt(u * DUR);
      return [ix * s, iy * s, height * k * 0.08 * spikeScale(u * DUR)];
    },
    color: 'primary', color2: 'accent', color3: 'core',
    rim: 0.75, emissive: 0.16, fallback: 'none',
  });

  // Meltwater droplets dripping off the ice while the puddles grow.
  const dropCount = Math.max(4, Math.round(beads * fx.intensity * (calm ? 0.5 : 0.55)));
  fx.field({
    name: 'droplets', sprite: 'mote', space: 'ground', at: 0.05, emit: Math.max(0.25, mergeTime * 0.9),
    count: dropCount, life: [0.35, 0.8],
    from3d: { shape: 'sphere', at: [ix, iy, height * k * 0.7], r: 0.16 * k },
    speed: [0.45 * k, 1.65 * k], drag: 0.5, dragZ: 0.65, gravityZ: -5.5,
    size: [0.6 * beadSize * k, 1.15 * beadSize * k],
    sizeOver: keys([0, 0.3], [0.2, 1], [0.7, 0.85], [1, 0]),
    alphaOver: fade(0.1, 0.35), color: ['core', 'accent', 'primary'], glow: 0.5, spin: [-2, 2],
  });

  // Beads popping up across the pool as the puddles meet and the swell breaks.
  const beadCount = Math.max(4, Math.round(beads * fx.intensity * (calm ? 0.5 : 0.45)));
  fx.field({
    name: 'droplets', sprite: 'mote', space: 'ground', at: Math.max(0.1, mergeTime - 0.24), emit: 0.36,
    count: beadCount, life: [0.3, 0.62],
    from3d: { shape: 'sphere', at: [0, 0, 0.35 * k], r: 0.30 * k },
    speed: [0.9 * k, 2.2 * k], drag: 0.9, dragZ: 0.8, gravityZ: -6.2,
    size: [0.55 * beadSize * k, 1.1 * beadSize * k],
    sizeOver: keys([0, 0.35], [0.22, 1], [0.7, 0.8], [1, 0]),
    alphaOver: fade(0.1, 0.35), color: ['core', 'accent', 'primary'], glow: 0.6, spin: [-2.5, 2.5],
  });

  // A soft cool glow on the ground as the mirror clears.
  fx.light({
    name: 'mirror', color: 'core', radius: poolSize * 1.25 * k, pos: [0, 0.25 * k, 0],
    intensity: (u: number): number => 0.85 * clarity(u) * shrinkAt(u * DUR),
  });

  fx.sound('drip', { at: 0.05, volume: 0.34, pitch: 1.05 });
  fx.sound('splash', { at: Math.max(0.05, mergeTime - 0.18), volume: 0.4, pitch: 1.1 });
  fx.sound('shimmer', { at: mergeTime + settle * 0.8, volume: 0.3 });
}

export default defineEffect({
  id: 'water.meltwater-mirror',
  title: 'Meltwater puddles merging into a mirror',
  category: 'water',
  use: 'Place on thawing ground around a melting shard of ice when scattered meltwater puddles creep together, merge and settle into a clear mirror.',
  find: {
    en: [
      'meltwater puddles merging into mirror',
      'melting ice puddles joining into a glassy pool',
      'separate puddles coalescing into a still mirror',
      'thaw water pooling and clearing to reflection',
    ],
    zh: ['融水水洼汇合成镜面', '多处融雪水洼合并', '融化冰水聚成明镜', '水洼融合成镜面倒影'],
  },
  events: ['item.drop', 'water.splash'],
  timing: 'once',
  duration: DUR,
  extent: 2.05,
  extentMax: 2.75,
  kind: 'reflect',
  objects: ['meltingIce'],
  params: {
    poolSize: { default: 2.2, min: 1.6, max: 2.8, about: 'Half-width of the merged mirror pool in world units.' },
    spread: { default: 0.95, min: 0.6, max: 1.3, about: 'How far from the ice the separate puddles start, in units.' },
    puddles: { default: 4, min: 3, max: 5, about: 'How many separate puddles form and merge.' },
    puddleSize: { default: 0.62, min: 0.42, max: 0.82, about: 'Half-width of each small puddle in units.' },
    depth: { default: 0.82, min: 0.6, max: 1.0, about: 'Front-to-back depth of the puddles and pool relative to their width.' },
    mergeTime: { default: 1.15, min: 0.8, max: 1.4, about: 'Seconds until the puddles have merged into one pool.' },
    settle: { default: 0.85, min: 0.5, max: 0.95, about: 'Seconds the merged pool takes to settle into a clear mirror.' },
    height: { default: 1.15, min: 0.7, max: 1.6, about: 'Height of the melting ice shard standing on the ground, in units.' },
    melt: { default: 0.55, min: 0.2, max: 0.85, about: 'Share of the ice shard that melts away over the play.' },
    beads: { default: 46, min: 16, max: 80, about: 'How many meltwater droplets and splash beads fly.' },
    beadSize: { default: 0.075, min: 0.04, max: 0.11, about: 'Size of the largest droplet in units.' },
    roughness: { default: 0.55, min: 0.15, max: 1.0, about: 'How rough the meltwater surface stays before the mirror clears.' },
    rippleWidth: { default: 0.03, min: 0.02, max: 0.05, about: 'Thickness of a ripple crest on the pool.' },
  },
  variants: {
    quickThaw: {
      about: 'A quick small thaw: three puddles merge and clear into a mirror in under a second.',
      params: { poolSize: 1.8, spread: 0.82, puddles: 3, puddleSize: 0.52, mergeTime: 0.82, settle: 0.55, height: 0.85, beads: 24 },
    },
    glassPond: {
      about: 'A wide cold glassy pond fed by five small puddles that settles into a still silver mirror.',
      colors: ['#a9dcff', '#284f74', '#7cc6f2', '#f4fcff'],
      params: { poolSize: 2.65, spread: 1.12, puddles: 5, puddleSize: 0.7, mergeTime: 1.3, settle: 0.95, height: 1.3, beads: 64, beadSize: 0.045, roughness: 0.35 },
    },
    roughMelt: {
      about: 'A rough warm melt with heavy ripples and many splash beads before the mirror clears.',
      colors: ['#ffc46b', '#8a4b16', '#ff9a5c', '#fff2d8'],
      params: { poolSize: 2.35, spread: 1.05, puddleSize: 0.74, mergeTime: 1.0, settle: 0.9, roughness: 0.95, rippleWidth: 0.048, beads: 78, beadSize: 0.07 },
    },
    tinyMirror: {
      about: 'A small shallow ring of puddles that gathers fast into a tight little mirror.',
      params: { poolSize: 1.65, spread: 0.66, puddles: 3, puddleSize: 0.45, mergeTime: 0.9, settle: 0.6, height: 0.72, beads: 18, beadSize: 0.04, roughness: 0.3 },
    },
  },
  build(fx) {
    stage(fx, false);
  },
  reduced(fx) {
    stage(fx, true);
  },
});
