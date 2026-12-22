import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { ceilingCracks, ceilingSlab } from '../../shapes/ceiling-plaster.ts';

type Params =
  | 'span'
  | 'crackWidth'
  | 'branches'
  | 'dustCount'
  | 'dustSize'
  | 'chunkCount'
  | 'fallSpeed'
  | 'jagged';

/** Shared builder for full and reduced-motion versions so parts, parameters and sounds stay aligned. */
function make(fx: Fx<Params>, calm: boolean): void {
  const span = fx.p.span;
  const crackWidth = fx.p.crackWidth;
  const branches = Math.round(fx.p.branches);
  const dustCount = fx.p.dustCount;
  const dustSize = fx.p.dustSize;
  const chunkCount = fx.p.chunkCount;
  const fallSpeed = fx.p.fallSpeed * (calm ? 0.72 : 1);
  const jagged = fx.p.jagged;

  const flat = fx.look.solid > 0;
  const pixel = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;
  const phase = fx.rand.next();

  // Keep particle lives inside the 2.2 s duration even at minimum fallSpeed, while higher fallSpeed drops farther.
  const dustLifeScale = Math.min(1.08, 1 / Math.pow(Math.max(0.5, fallSpeed), 0.34));
  const chunkLifeScale = Math.min(1.1, 1 / Math.pow(Math.max(0.5, fallSpeed), 0.42));

  // Balance mark weight across soft (neon) and chunk-scaled flat (toon/pixel) styles so streams read clearly.
  const moteFit = flat ? 0.85 / Math.pow(chunk, 0.42) : 1.15;
  const puffFit = flat ? 0.66 / Math.pow(chunk, 0.48) : 1.42;
  const shardFit = flat ? 0.78 / Math.pow(chunk, 0.42) : 1.24;

  const slabHalfW = span * 1.04;
  const slabHalfH = 0.44;
  const crackHalfH = 0.44;
  const seamY = 0.04;

  // Stepped fracture opening: initial snap, pause, then wider branching split across the ceiling.
  const slabProgress = calm
    ? keys([0, 0.25], [0.22, 0.72], [0.46, 1], [1, 1])
    : keys([0, 0.1], [0.14, 0.46], [0.25, 0.5], [0.42, 0.88], [0.56, 1], [1, 1]);
  const crackProgress = calm
    ? keys([0, 0.22], [0.24, 0.78], [0.48, 1], [1, 1])
    : keys([0, 0.14], [0.13, 0.48], [0.24, 0.53], [0.38, 0.9], [0.52, 1], [1, 1]);

  // 1. Thick overhead ceiling plaster slab (stacked upright layers for beam depth in 3D, unchanged in 2D).
  const slabDepthSpread = 0.54;
  const dustSpread = 0.88 * (0.55 + 0.45 * (span / 1.5));
  const slabP = {
    progress: slabProgress,
    jagged,
    thickness: 0.82,
    reveal: flat
      ? keys([0, 0.45], [0.07, 1], [0.82, 1], [0.93, 0], [1, 0])
      : keys([0, 0.6], [0.08, 1], [0.85, 1], [1, 0.88]),
    phase,
    solid: flat ? 1 : 0,
  };
  const slabAlpha = flat ? 1 : keys([0, 0.68], [0.06, 1], [0.8, 1], [0.96, 0], [1, 0]);
  for (const z of [-slabDepthSpread * 0.85, -slabDepthSpread * 0.52, -slabDepthSpread * 0.18]) {
    fx.shape(ceilingSlab, {
      name: 'ceiling',
      at: 0,
      dur: 1.94,
      pos: [0, 0.26, z],
      facing: 'upright',
      size: [slabHalfW, slabHalfH],
      color: 'secondary',
      color2: 'secondary',
      color3: 'accent',
      glow: 0,
      alpha: slabAlpha,
      p: slabP,
    });
  }
  fx.shape(ceilingSlab, {
    name: 'ceiling',
    at: 0,
    dur: 1.94,
    pos: [0, 0.26, 0.08],
    facing: 'upright',
    size: [slabHalfW, slabHalfH],
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    glow: flat ? 0.04 : 0.14,
    alpha: slabAlpha,
    p: slabP,
  });

  // 2. Jagged horizontal ceiling cracks & forked plaster fractures (layered in depth on the front slab face).
  const crackMain: Role = fx.recoloured('cracks', true) ? 'primary' : 'core';
  const baseCrackW = (flat ? (pixel ? 0.042 : 0.036) : 0.032) * crackWidth;
  const crackAlpha = flat ? 1 : keys([0, 0.85], [0.07, 1], [0.81, 1], [0.96, 0], [1, 0]);
  const crackW = (u: number): number => baseCrackW * keys([0, 0.72], [0.14, 1.06], [0.46, 1.12], [0.82, 1], [0.93, 0], [1, 0])(u);
  fx.shape(ceilingCracks, {
    name: 'cracks',
    at: 0.01,
    dur: 1.9,
    pos: [0, 0.24, -0.02],
    facing: 'upright',
    size: [slabHalfW, crackHalfH],
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    glow: 0,
    alpha: crackAlpha,
    p: { progress: crackProgress, width: crackW, branches, jagged, phase, solid: flat ? 1 : 0 },
  });
  fx.shape(ceilingCracks, {
    name: 'cracks',
    at: 0.01,
    dur: 1.9,
    pos: [0, 0.24, 0.13],
    facing: 'upright',
    size: [slabHalfW, crackHalfH],
    color: crackMain,
    color2: 'accent',
    color3: 'primary',
    glow: flat ? 0.08 : 0.34,
    alpha: crackAlpha,
    p: { progress: crackProgress, width: crackW, branches, jagged, phase, solid: flat ? 1 : 0 },
  });

  fx.light({
    name: 'cracks',
    at: 0.02,
    dur: 0.58,
    pos: [0, 0.06],
    color: 'accent',
    intensity: keys([0, 0], [0.12, 0.75], [0.45, 0.38], [1, 0]),
    radius: span * 1.45,
  });

  // 3. Billowing plaster dust clouds blooming beneath the crack seam and drifting steadily downward.
  const puffCount = Math.max(4, Math.round(28 * dustCount * fx.intensity));
  fx.sprites({
    name: 'dustCloud',
    sprite: 'puff',
    at: 0.09,
    emit: 0.84,
    count: puffCount,
    life: [0.68 * dustLifeScale, 1.06 * dustLifeScale],
    from: { shape: 'line', from: [-span * 0.76, seamY - 0.04], to: [span * 0.76, seamY - 0.04] },
    dir: -Math.PI / 2,
    spread: 1.05,
    speed: [0.14, 0.48],
    gravity: 2.15 * fallSpeed,
    drag: 0.95,
    wobble: calm ? undefined : { amp: 0.24, freq: 1.8 },
    size: [0.15 * dustSize * puffFit, 0.27 * dustSize * puffFit],
    rot: [0, TAU],
    spin: calm ? [-0.35, 0.35] : [-1.7, 1.7],
    sizeOver: flat
      ? keys([0, 0.45], [0.22, 1.08], [0.72, 0.9], [0.94, 0], [1, 0])
      : keys([0, 0.48], [0.26, 1.28], [0.76, 1.45], [1, 0.98]),
    alphaOver: flat
      ? keys([0, 1], [0.8, 1], [0.94, 0], [1, 0])
      : keys([0, 0], [0.16, 0.68], [0.66, 0.44], [1, 0]),
    color: ['secondary', 'primary', 'accent'],
    glow: flat ? 0.02 : 0.08,
    depthOffset: (p) => (p.r[3] - 0.5) * dustSpread * (0.65 + 0.5 * p.u),
  });

  // 4. Fine sifting plaster dust curtain pouring from across the ceiling fracture under real gravity.
  const mainDustCount = Math.max(8, Math.round(54 * dustCount * fx.intensity));
  fx.sprites({
    name: 'dustStream',
    sprite: 'mote',
    at: 0.06,
    emit: 0.92,
    count: mainDustCount,
    life: [0.7 * dustLifeScale, 1.06 * dustLifeScale],
    from: { shape: 'line', from: [-span * 0.82, seamY], to: [span * 0.82, seamY] },
    dir: -Math.PI / 2,
    spread: 0.48,
    speed: [0.1, 0.36],
    gravity: 4.15 * fallSpeed,
    drag: 0.46,
    wobble: calm ? undefined : { amp: 0.22, freq: 3.1 },
    size: [0.055 * dustSize * moteFit, 0.098 * dustSize * moteFit],
    aspect: [1.3, 2.5],
    rot: 'velocity',
    sizeOver: keys([0, 0.55], [0.16, 1], [0.7, 0.88], [0.95, 0], [1, 0]),
    alphaOver: flat
      ? keys([0, 1], [0.82, 1], [0.95, 0], [1, 0])
      : keys([0, 0], [0.12, 0.92], [0.72, 0.74], [1, 0]),
    color: ['core', 'primary', 'secondary'],
    glow: flat ? 0.05 : 0.22,
    depthOffset: (p) => (p.r[3] - 0.5) * dustSpread * (0.55 + 0.4 * p.u),
  });

  // Focused vertical pouring plaster dust plume right from the central spall breach!
  const coreStreamCount = Math.max(5, Math.round(24 * dustCount * fx.intensity));
  fx.sprites({
    name: 'dustStream',
    sprite: 'mote',
    at: 0.14,
    emit: 0.82,
    count: coreStreamCount,
    life: [0.74 * dustLifeScale, 1.08 * dustLifeScale],
    from: { shape: 'line', from: [-span * 0.22, seamY], to: [span * 0.22, seamY] },
    dir: -Math.PI / 2,
    spread: 0.34,
    speed: [0.12, 0.4],
    gravity: 4.55 * fallSpeed,
    drag: 0.4,
    wobble: calm ? undefined : { amp: 0.18, freq: 2.7 },
    size: [0.056 * dustSize * moteFit, 0.102 * dustSize * moteFit],
    aspect: [1.35, 2.6],
    rot: 'velocity',
    sizeOver: keys([0, 0.5], [0.18, 1], [0.72, 0.86], [0.95, 0], [1, 0]),
    alphaOver: flat
      ? keys([0, 1], [0.82, 1], [0.95, 0], [1, 0])
      : keys([0, 0], [0.12, 0.9], [0.72, 0.7], [1, 0]),
    color: ['accent', 'core', 'primary'],
    glow: flat ? 0.04 : 0.2,
    depthOffset: (p) => (p.r[3] - 0.5) * dustSpread * 0.85 * (0.55 + 0.35 * p.u),
  });

  // 5. Angular plaster chips and chunks spalling off the ceiling and plunging ahead of the dust curtain.
  if (chunkCount > 0.01) {
    const nChunks = Math.max(3, Math.round(22 * chunkCount * fx.intensity));
    fx.sprites({
      name: 'plasterChunks',
      sprite: 'shard',
      at: 0.08,
      emit: 0.68,
      count: nChunks,
      life: [0.54 * chunkLifeScale, 0.82 * chunkLifeScale],
      from: { shape: 'line', from: [-span * 0.76, seamY], to: [span * 0.76, seamY] },
      dir: -Math.PI / 2,
      spread: 0.88,
      speed: [0.18, 0.58],
      gravity: 7.4 * fallSpeed,
      drag: 0.26,
      size: [0.078 * shardFit, 0.152 * shardFit],
      aspect: [1.15, 2.1],
      rot: [0, TAU],
      spin: calm ? [-2.2, 2.2] : [-8.5, 8.5],
      sizeOver: keys([0, 0.76], [0.12, 1], [0.76, 0.92], [0.95, 0], [1, 0]),
      alphaOver: flat
        ? keys([0, 1], [0.85, 1], [0.95, 0], [1, 0])
        : keys([0, 0.85], [0.1, 1], [0.8, 0.9], [1, 0]),
      color: ['primary', 'accent', 'secondary'],
      glow: flat ? 0.02 : 0.1,
      depthOffset: (p) => (p.r[3] - 0.5) * dustSpread * (0.65 + 0.65 * p.u),
    });
  }

  // Subtle camera trauma on initial fracture snap and layered structural crack sounds.
  if (!calm) {
    fx.feel({ at: 0.03, shake: 0.2 * Math.min(1.4, fx.intensity) });
  }
  fx.sound('hit', { at: 0.02, pitch: 0.62, volume: 0.72 });
  fx.sound('heavy', { at: 0.2, pitch: 0.78, volume: 0.56 });
  fx.sound('pop', { at: 0.4, pitch: 0.54, volume: 0.36 });
}

export default defineEffect({
  id: 'destruction.ceiling-plaster-crack',
  title: 'Cracking ceiling plaster dust',
  category: 'destruction',
  use: 'Place along a ceiling or overhead beam when tremors, footsteps above, or impacts crack the plaster and drop dust and chips.',
  find: {
    en: [
      'cracking ceiling dropping plaster dust',
      'plaster cracking with gray dust',
      'ceiling crack dust falling',
      'crumbling ceiling plaster flakes',
      'overhead fracture dust',
    ],
    zh: ['天花板开裂落灰', '石膏开裂灰尘', '屋顶裂缝掉渣', '天花板掉灰'],
  },
  events: ['break.stone', 'land.heavy', 'attack.warning'],
  timing: 'once',
  duration: 2.2,
  extent: 1.85,
  extentMax: 2.85,
  center: [0, -0.82],
  kind: 'branch',
  objects: ['ceiling'],
  params: {
    span: {
      default: 1.5,
      min: 0.9,
      max: 2.1,
      about: 'Half-width of the cracking ceiling slab and dust curtain, in units.',
    },
    crackWidth: {
      default: 1.0,
      min: 0.55,
      max: 1.75,
      about: 'Thickness of the main ceiling fissure and forked hairline cracks.',
    },
    branches: {
      default: 5,
      min: 2,
      max: 8,
      about: 'Number of jagged secondary crack forks splitting off the main ceiling seam.',
    },
    dustCount: {
      default: 1.0,
      min: 0.45,
      max: 1.8,
      about: 'Density of the sifting plaster dust streams and billowing dust clouds.',
    },
    dustSize: {
      default: 1.0,
      min: 0.65,
      max: 1.55,
      about: 'Size of the falling plaster dust grains and dust puffs.',
    },
    chunkCount: {
      default: 1.0,
      min: 0,
      max: 2.0,
      about: 'Amount of angular plaster chips breaking loose from the ceiling; 0 for dust only.',
    },
    fallSpeed: {
      default: 1.0,
      min: 0.6,
      max: 1.45,
      about: 'How fast the sifting plaster dust and broken chips accelerate downward.',
    },
    jagged: {
      default: 1.0,
      min: 0.35,
      max: 1.65,
      about: 'Sharpness of the zig-zag fracture kinks and chipped plaster underside.',
    },
  },
  variants: {
    grayPlaster: {
      about: 'Cracking plaster shedding thick chalky gray dust clouds and ash-gray flakes.',
      colors: ['#8c929c', '#525861', '#c7ccd4'],
      params: {
        crackWidth: 1.25,
        dustCount: 1.55,
        dustSize: 1.32,
        chunkCount: 0.65,
        fallSpeed: 0.84,
      },
    },
    heavyCollapse: {
      about: 'Violent wide ceiling fracture showering heavy plaster chunks and a dense dust storm.',
      colors: ['#d49c66', '#7d4f2e', '#f5c792'],
      speed: 1.15,
      params: {
        span: 1.9,
        crackWidth: 1.55,
        branches: 7,
        dustCount: 1.55,
        chunkCount: 1.85,
        fallSpeed: 1.28,
        jagged: 1.45,
      },
    },
    fineSift: {
      about: 'Delicate hairline ceiling cracks sifting a quiet curtain of fine dust with no falling chunks.',
      colors: ['#a89b86', '#6b604f', '#dfd6c5'],
      speed: 0.85,
      params: {
        span: 1.2,
        crackWidth: 0.72,
        branches: 3,
        dustCount: 1.35,
        dustSize: 0.78,
        chunkCount: 0,
        fallSpeed: 0.72,
      },
    },
    rafterDust: {
      about: 'A thunderclap shakes a veil of fine dust loose along the rafters.',
      colors: ['#bca68a', '#847561', '#e1d5bf', '#ae9e88'],
      glow: 0.1,
      intensity: 1.25,
      parts: {
        ceiling: { off: true },
        cracks: { off: true },
        dustCloud: { size: 0.63 },
        dustStream: { size: 0.72 },
      },
      params: {
        span: 1.8,
        dustCount: 1.35,
        dustSize: 0.68,
        chunkCount: 0,
        fallSpeed: 0.7,
      },
    },
    roofUpkeep: {
      about: 'Mint and gold motes drift down from the roof edge during routine upkeep.',
      colors: ['#72dbb0', '#356565', '#ffcb60', '#fff0ad'],
      speed: 0.82,
      glow: 0.65,
      parts: {
        cracks: { off: true },
        dustCloud: { off: true },
      },
      params: {
        span: 1.45,
        jagged: 0.35,
        dustCount: 0.5,
        dustSize: 0.91,
        chunkCount: 0,
        fallSpeed: 0.94,
      },
    },
    bareCrack: {
      about: 'Ceiling cracks and falling plaster dust without the ceiling slab, ready to place over custom ceiling art.',
      colors: ['#6aa4e8', '#3c6294', '#c9e2ff'],
      parts: {
        ceiling: { off: true },
      },
      params: {
        crackWidth: 1.35,
        branches: 6,
        dustCount: 1.3,
        chunkCount: 1.2,
      },
    },
    wallDustTrickle: {
      about: 'Fine plaster dust trickles from a jagged fissure in a wall.',
      colors: ['#9e8971', '#75675b', '#bfa58b', '#c5b299'],
      speed: 0.74,
      glow: 0.06,
      parts: {
        ceiling: { off: true },
        cracks: { size: 1.42, colors: ['#766152', '#a58b70', '#c7b396'] },
        dustCloud: { size: 0.56 },
        dustStream: { size: 0.72 },
      },
      params: {
        span: 0.9,
        crackWidth: 1.32,
        branches: 7,
        jagged: 1.46,
        dustCount: 0.62,
        dustSize: 0.7,
        chunkCount: 0,
        fallSpeed: 0.68,
      },
    },
    tremorWarn: {
      about: 'Compact, rapid overhead ceiling fracture telegraphing an imminent cave-in.',
      colors: ['#e88a38', '#994018', '#ffd28a'],
      speed: 1.25,
      params: {
        span: 1.05,
        crackWidth: 1.3,
        branches: 6,
        dustCount: 0.9,
        chunkCount: 1.4,
        fallSpeed: 1.22,
        jagged: 1.5,
      },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
