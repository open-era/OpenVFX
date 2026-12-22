import { bump, clamp01, defineEffect, ease, fade, fall, keys, ramp } from '../../core/index.ts';
import type { Fx, Vec3 } from '../../core/index.ts';
import { claySlurryPool, saplingRoots, slurryRipple } from '../../shapes/nature-windbreak-shelter-belt-planting.ts';

type Param =
  | 'clayCloudSize'
  | 'dipDepth'
  | 'dripCount'
  | 'rootSpread'
  | 'poolWidth'
  | 'coatThickness'
  | 'streamCount'
  | 'splashSpray';

/**
 * Bare-root sapling clay dip: lowers a young sapling into a shallow basin of clay slurry,
 * blooms a cloud of pale clay mist and splash ripples, then lifts the newly coated heavy roots
 * while slow run-off streams and individual clay drops drip back into the basin.
 */
function clayDip(fx: Fx<Param>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  const n = fx.intensity;
  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;
  const pixel = fx.look.theme.pixel > 0;

  const cloud = fx.p.clayCloudSize;
  const depth = fx.p.dipDepth;
  const spread = fx.p.rootSpread;
  const poolR = fx.p.poolWidth * k;
  const coat = fx.p.coatThickness;

  // Anchored slurry surface height in effect units.
  const poolY = -0.64;
  // Sapling vertical motion curve over its 1.32s life (u in 0..1):
  // descends into the slurry by u=0.23, dwells to coat through u=0.36, lifts heavy up to u=0.66, settles & closes cleanly.
  const startY = poolY + 0.88 + 0.24 * depth;
  const lowY = poolY + 0.34 - 0.18 * depth;
  const liftY = poolY + 0.94 + 0.36 * depth;
  const sapDur = 1.34;
  const saplingY = (u: number): number => {
    if (u < 0.23) {
      const t = u / 0.23;
      return startY + (lowY - startY) * ease.inOut(t);
    }
    if (u < 0.36) {
      const t = (u - 0.23) / 0.13;
      const bob = calm ? 0 : Math.sin(t * Math.PI) * -0.055 * depth;
      return lowY + bob;
    }
    if (u < 0.66) {
      const t = (u - 0.36) / 0.30;
      return lowY + (liftY - lowY) * ease.outCubic(t);
    }
    const t = (u - 0.66) / 0.34;
    const settle = calm ? 0 : Math.sin(t * Math.PI * 1.5) * 0.035 * (1 - t);
    return liftY + settle + 0.12 * ease.in(t);
  };

  const sapW = 0.96 * spread * k;
  const sapH = 1.06 * (0.90 + 0.10 * spread) * k;

  // 1. Slurry pool basin at the bottom: opens immediately, swirls and agitates during dip, closes cleanly by t=1.28s.
  const poolOpen = keys([0, 0.72], [0.06, 1], [0.22, 1.06], [0.35, 1.03], [0.82, 1], [0.91, 0], [1, 0]);
  const poolAgitate = keys([0, 0.08], [0.16, 0.22], [0.24, calm ? 0.55 : 1], [0.46, 0.55], [0.76, 0.25], [1, 0]);
  fx.shape(claySlurryPool, {
    name: 'slurryPool',
    at: 0,
    dur: 1.38,
    pos: [0, poolY, 0],
    facing: 'floor',
    size: [poolR * 1.28, poolR * 0.65],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    alpha: flat ? 1 : fade(0.05, 0.14),
    glow: soft ? 0.45 : 0,
    p: {
      open: poolOpen,
      swirl: calm ? 0.5 : 1.15,
      agitate: poolAgitate,
      rim: 0.15,
    },
  });

  // 2. Surface splash ripples radiating across the slurry on plunge, lift, and heavy drip impact.
  const rippleSpecs: readonly { at: number; dur: number; scale: number; maxW: number; col: 'accent' | 'primary'; col2: 'core' | 'accent' }[] = calm
    ? [
      { at: 0.21, dur: 0.54, scale: 1.24, maxW: 0.11, col: 'accent', col2: 'core' },
      { at: 0.54, dur: 0.50, scale: 1.04, maxW: 0.09, col: 'primary', col2: 'accent' },
    ]
    : [
      { at: 0.20, dur: 0.50, scale: 1.30, maxW: 0.12, col: 'accent', col2: 'core' },
      { at: 0.43, dur: 0.48, scale: 1.12, maxW: 0.095, col: 'primary', col2: 'accent' },
      { at: 0.72, dur: 0.46, scale: 0.94, maxW: 0.085, col: 'accent', col2: 'core' },
    ];
  for (const r of rippleSpecs) {
    fx.shape(slurryRipple, {
      name: 'ripples',
      at: r.at,
      dur: r.dur,
      pos: [0, poolY + 0.04, 0],
      facing: 'floor',
      size: [poolR * r.scale, poolR * r.scale * 0.58],
      color: r.col,
      color2: r.col2,
      alpha: flat ? 1 : fade(0.08, 0.38),
      glow: soft ? 0.75 : 0,
      p: {
        radius: ramp(0.14, 0.74, ease.outCubic),
        width: keys([0, r.maxW * 0.6], [0.18, r.maxW], [0.80, 0.022], [0.92, 0], [1, 0]),
        squash: 0.46,
        wobble: calm ? 0.008 : 0.016,
      },
    });
  }

  // 3. The bare-root sapling dipping in and emerging coated & heavy with clay.
  const sapOpen = keys([0, 0.78], [0.06, 1], [0.84, 1], [0.92, 0], [1, 0]);
  const coatCurve = keys([0, 0], [0.20, 0.04], [0.36, 1], [1, 1]);
  const swayCurve = (u: number): number =>
    calm ? 0.02 * Math.sin(u * Math.PI * 2) : Math.sin(u * Math.PI * 3.5) * 0.075 * (1 - 0.5 * u);

  fx.shape(saplingRoots, {
    name: 'sapling',
    at: 0,
    dur: sapDur,
    pos: (u) => [0, saplingY(u), 0],
    facing: 'upright',
    size: [sapW, sapH],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    alpha: flat ? 1 : fade(0.05, 0.14),
    glow: soft ? 0.62 : 0,
    p: {
      open: sapOpen,
      coat: coatCurve,
      thick: coat,
      spread: 0.78 + 0.22 * spread,
      // Convert anchored slurry pool surface into sapling quad shape space (scaled by 0.84) so roots physically dip below it.
      surf: (u) => (poolY + 0.04 - saplingY(u)) / Math.max(sapH * 0.84, 0.1),
      sway: swayCurve,
    },
  });

  // 4. Billowing clay slurry cloud and splash droplets erupting when the roots plunge into the slurry.
  const puffChunk = 1 / Math.sqrt(fx.look.chunk);
  const puffCount = Math.round((calm ? 7 : 12) * (0.6 + 0.55 * cloud) * n);
  const puffSizeMin = 0.19 * cloud * puffChunk * k;
  const puffSizeMax = 0.34 * cloud * puffChunk * k;
  const puffSizeOver = flat
    ? keys([0, 0.25], [0.22, 1.0], [0.72, 0.62], [0.84, 0], [1, 0])
    : keys([0, 0.25], [0.22, 1.05], [0.74, 0.82], [1, 0]);

  fx.sprites({
    name: 'clayCloud',
    sprite: 'puff',
    at: 0.20,
    emit: calm ? 0.22 : 0.15,
    count: puffCount,
    life: [0.44, 0.70],
    from: { shape: 'line', from: [-0.38 * cloud * k, poolY + 0.05], to: [0.38 * cloud * k, poolY + 0.05] },
    depthOffset: (p) => (p.r[3]! - 0.5) * 0.85 * cloud * k * (0.3 + 0.9 * p.u),
    dir: Math.PI / 2,
    spread: calm ? 1.5 : 2.1,
    speed: calm ? [0.45 * cloud, 1.05 * cloud] : [0.75 * cloud, 1.85 * cloud],
    drag: 2.8,
    gravity: 0.55,
    size: [puffSizeMin, puffSizeMax],
    sizeOver: puffSizeOver,
    rot: [0, 6.28],
    spin: calm ? [-0.4, 0.4] : [-1.2, 1.2],
    color: ['primary', 'primary', 'secondary'],
    alpha: flat ? 0.95 : 0.84,
    alphaOver: flat ? fade(0, 0) : fade(0.12, 0.42),
    glow: soft ? 0.42 : 0,
  });

  // Energetic clay splash droplets leaping upward and arcing back down when the roots hit the slurry.
  const splashN = Math.round(fx.p.splashSpray * (calm ? 0.45 : 1) * n);
  if (splashN >= 1) {
    fx.sprites({
      name: 'clayCloud',
      sprite: 'spark',
      at: 0.21,
      emit: 0.11,
      count: splashN,
      life: [0.32, 0.58],
      from: { shape: 'line', from: [-0.30 * cloud * k, poolY + 0.05], to: [0.30 * cloud * k, poolY + 0.05] },
      depthOffset: (p) => (p.r[3]! - 0.5) * 1.15 * cloud * k * (0.25 + p.u),
      dir: Math.PI / 2,
      spread: 1.55,
      speed: [1.55 * cloud * (0.75 + 0.25 * depth), 3.15 * cloud * (0.75 + 0.25 * depth)],
      drag: 1.85,
      gravity: 6.6,
      size: [0.06 * k, 0.105 * k],
      aspect: pixel ? [1.25, 1.6] : [1.4, 2.3],
      rot: 'velocity',
      sizeOver: flat ? keys([0, 0.5], [0.18, 1], [0.76, 0.55], [0.86, 0], [1, 0]) : fall(0.35),
      alphaOver: flat ? fade(0, 0) : fall(0.45),
      color: ['core', 'accent', 'primary', 'secondary'],
      glow: soft ? 0.72 : 0,
    });
  }

  // 5. Slow viscous clay run-off streams trailing down from the lifted rootlets toward the slurry pool.
  const streams = Math.round(fx.p.streamCount);
  if (streams >= 1) {
    const streamDur = 0.64;
    const streamAt = 0.44;
    for (let i = 0; i < streams; i += 1) {
      const frac = streams === 1 ? 0 : (i / (streams - 1)) * 2 - 1;
      const jitterX = (fx.rand.next() - 0.5) * 0.06;
      const rootX = (frac * 0.44 * spread + jitterX) * k;
      const rootZ = (streams === 1 ? 0 : Math.sin(frac * Math.PI) * 0.14 + (i % 2 ? 0.1 : -0.1)) * spread * k;
      const phase = i * 0.032;
      const dur = Math.max(0.34, streamDur - phase);
      const baseW = (0.048 + 0.040 * coat) * k;
      const wavePhase = fx.rand.angle();

      const streamPath = (s: number, u: number): Vec3 => {
        const tGlobal = streamAt + phase + u * dur;
        const uSap = clamp01(tGlobal / sapDur);
        const topAnchorY = saplingY(uSap) - sapH * 0.84 * (0.48 + (1 - Math.abs(frac)) * 0.14);
        const reach = Math.max(0.18, topAnchorY - (poolY + 0.04));
        const y = topAnchorY - s * reach;
        const wiggle = (calm ? 0.015 : 0.035) * Math.sin(s * 5.2 + u * 4.0 + wavePhase) * s;
        const x = rootX * (1 - 0.22 * s) + wiggle;
        const z = rootZ * (1 - 0.35 * s) + (calm ? 0.01 : 0.025) * Math.cos(s * 5.2 + u * 4.0 + wavePhase) * s;
        return [x, y, z];
      };

      fx.ribbon({
        name: 'streams',
        at: streamAt + phase,
        dur,
        path: streamPath,
        head: keys([0, 0.08], [0.30, 1], [1, 1]),
        tail: keys([0, 0], [0.44, 0.06], [0.84, 0.92], [0.92, 1], [1, 1]),
        width: keys([0, baseW * 0.45], [0.22, baseW], [0.70, baseW * 0.55], [0.88, 0], [1, 0]),
        taper: (s) => 0.38 + 0.62 * (1 - s * 0.60),
        color: i % 2 === 0 ? ['accent', 'primary', 'secondary'] : ['primary', 'accent', 'secondary'],
        alpha: flat ? 1 : fade(0.1, 0.25),
        glow: soft ? 0.58 : 0,
        segments: 12,
      });
    }
  }

  // 6. Heavy clay drops dripping one at a time from the coated rootlets back into the slurry pool.
  const drips = Math.round(fx.p.dripCount * n);
  if (drips >= 1) {
    const dropTopY = liftY - sapH * 0.84 * 0.52;
    const dropDist = Math.max(0.35, dropTopY - poolY);
    const fallTime = Math.min(0.42, Math.sqrt((2 * dropDist) / 7.4));
    const dropChunk = 1 / Math.sqrt(fx.look.chunk);
    const dropSize = 0.062 * (0.76 + 0.24 * coat) * dropChunk * k;
    fx.sprites({
      name: 'drips',
      sprite: 'mote',
      at: 0.46,
      emit: 0.48,
      count: drips,
      life: [Math.max(0.22, fallTime * 0.72), Math.max(0.30, fallTime * 0.98)],
      from: { shape: 'line', from: [-0.42 * spread * k, dropTopY], to: [0.42 * spread * k, dropTopY] },
      depthOffset: (p) => (p.r[3]! - 0.5) * 0.42 * spread * k,
      dir: -Math.PI / 2,
      spread: 0.14,
      speed: [0.15, 0.45],
      drag: 0.35,
      gravity: 7.4,
      size: [dropSize * 0.85, dropSize * 1.45],
      aspect: pixel ? [1.25, 1.5] : [1.35, 2.05],
      rot: 'velocity',
      sizeOver: flat ? keys([0, 0.6], [0.15, 1], [0.76, 0.7], [0.86, 0], [1, 0]) : keys([0, 0.6], [0.15, 1], [0.80, 0.85], [1, 0]),
      alphaOver: flat ? fade(0, 0) : fall(0.75),
      color: ['core', 'accent', 'primary'],
      glow: soft ? 0.68 : 0,
    });

    // Small rebound beads popping off the slurry surface as the drips land.
    const splashBack = Math.max(1, Math.round(drips * 0.55));
    fx.sprites({
      name: 'drips',
      sprite: 'mote',
      at: 0.62,
      emit: 0.42,
      count: splashBack,
      life: [0.18, 0.30],
      from: { shape: 'line', from: [-0.38 * spread * k, poolY + 0.04], to: [0.38 * spread * k, poolY + 0.04] },
      depthOffset: (p) => (p.r[3]! - 0.5) * 0.46 * spread * k,
      dir: Math.PI / 2,
      spread: 1.35,
      speed: [0.75, 1.6],
      drag: 1.5,
      gravity: 6.4,
      size: [0.055 * k, 0.088 * k],
      sizeOver: flat ? keys([0, 0.5], [0.2, 1], [0.74, 0.5], [0.84, 0], [1, 0]) : bump(0.25),
      alphaOver: flat ? fade(0, 0) : fall(0.55),
      color: ['accent', 'primary', 'secondary'],
      glow: soft ? 0.62 : 0,
    });
  }

  // Soft wet bounce light from the clay slurry during dip and lift.
  fx.light({
    name: 'slurryPool',
    at: 0.14,
    dur: 0.92,
    pos: [0, poolY + 0.15],
    color: 'primary',
    intensity: keys([0, 0], [0.15, 1.25], [0.65, 0.7], [1, 0]),
    radius: 3.4 * k,
  });

  if (!calm) {
    fx.feel({ at: 0.20, shake: 0.09 });
  }

  fx.sound('whoosh', { at: 0.05, pitch: 0.75, volume: 0.45 });
  fx.sound('pop', { at: 0.20, pitch: 0.58, volume: 0.75 });
  fx.sound('rise', { at: 0.43, pitch: 0.82, volume: 0.45 });
  if (drips >= 1) {
    fx.sound('pop', { at: 0.72, pitch: 1.28, volume: 0.38 });
  }
}

export default defineEffect({
  id: 'nature.windbreak-shelter-belt-planting',
  title: 'Bare-root sapling clay dip',
  category: 'nature',
  use: 'A bare-root sapling is dipped into clay slurry before planting so its roots emerge coated and dripping. Place it at the dipping bucket.',
  find: {
    en: ['sapling clay dip', 'bare root', 'clay slurry', 'tree planting', 'windbreak', 'shelter belt', 'root dip', 'mud drip', 'seedling'],
    zh: ['树苗蘸泥浆', '裸根苗', '粘土泥浆', '防风林栽植', '林带种植', '树根裹泥', '滴浆'],
  },
  events: ['water.splash', 'spawn', 'item.drop'],
  timing: 'once',
  duration: 1.5,
  extent: 1.72,
  // At max poolWidth, clayCloudSize, dipDepth and rootSpread, splash arcs and ripples reach ~2.95 units from center.
  extentMax: 3.1,
  center: [0, 0.08],
  elemental: true,
  source: 'windbreak-shelter-belt-planting/bare-root-sapling-clay-dip',
  params: {
    clayCloudSize: { default: 1.0, min: 0.45, max: 1.75, about: 'Size and reach of the clay slurry mist cloud and splash around the dip.' },
    dipDepth: { default: 1.0, min: 0.45, max: 1.65, about: 'How deep the sapling plunges into the slurry basin and how high it lifts back out.' },
    dripCount: { default: 14, min: 0, max: 32, about: 'How many heavy clay drops drip off the coated roots back into the basin; 0 for none.' },
    rootSpread: { default: 1.0, min: 0.55, max: 1.6, about: 'How wide the bare rootlets fan out and how broad the coated root crown grows.' },
    poolWidth: { default: 1.24, min: 0.68, max: 1.7, about: 'Radius of the clay slurry pool and its expanding surface ripples in units.' },
    coatThickness: { default: 1.0, min: 0.35, max: 1.75, about: 'How thick and heavy the clay coating builds up on the roots and run-off streams.' },
    streamCount: { default: 4, min: 0, max: 6, about: 'How many slow slurry run-off streams trail off the lifted rootlets; 0 for none.' },
    splashSpray: { default: 12, min: 0, max: 28, about: 'How many clay splash droplets leap up when the roots strike the slurry; 0 for none.' },
  },
  variants: {
    terracotta: {
      about: 'A rich warm red-clay slip that leaves a thick heavy coat, wide mist cloud and abundant slow drips.',
      colors: ['#e07a47', '#8c3b20', '#f6c28b', '#fff0d8'],
      params: { coatThickness: 1.5, clayCloudSize: 1.35, dripCount: 24, splashSpray: 20 },
      speed: 0.85,
    },
    chalkSlip: {
      about: 'A cool pale kaolin clay bath with a wide calm basin, gentle ripples and fine steady run-off streams.',
      colors: ['#c6e6f5', '#688ea8', '#effaff', '#ffffff'],
      params: { poolWidth: 1.5, dipDepth: 0.75, coatThickness: 0.7, streamCount: 5, splashSpray: 6 },
      speed: 0.78,
    },
    quickDip: {
      about: 'A brisk planting-crew dunk: deep plunge, energetic splash spray, fast lift and short run-off.',
      colors: ['#b5cf6b', '#4d6e35', '#e8f59d'],
      params: { dipDepth: 1.45, splashSpray: 24, clayCloudSize: 1.25, streamCount: 2, dripCount: 8 },
      speed: 1.35,
      scale: 0.9,
    },
    bareRinse: {
      about: 'A clean thin slurry rinse with no billowing clay cloud, emphasizing crisp ripples and steady streams.',
      colors: ['#5bc0eb', '#1f5e8a', '#9bf6ff'],
      parts: { clayCloud: { off: true } },
      params: { coatThickness: 0.45, poolWidth: 1.4, streamCount: 6, dripCount: 20 },
    },
  },
  build(fx) {
    clayDip(fx, false);
  },
  reduced(fx) {
    clayDip(fx, true);
  },
});
