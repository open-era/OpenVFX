import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { cementSpread, slumpBlock } from '../../shapes/cement-slump.ts';

type Params = 'sag' | 'spread' | 'height' | 'lean' | 'spatter' | 'throw' | 'pebbles' | 'gloss';

// The freshly cast block stands crisp for a moment after the formwork comes off, then slumps: first the top
// rounds and drops, then the mass spreads into a wet pool on the ground while globs and aggregate grit
// break loose and settle.
const DUR = 2.8;

function build(fx: Fx<Params>): void {
  const { sag, spread, height, lean, spatter, throw: throwSpeed, pebbles, gloss } = fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const tOf = (u: number): number => u * DUR;
  const seg = (t: number, a: number, b: number): number => clamp01((t - a) / Math.max(1e-3, b - a));
  // The fresh mix oozes down under its own weight, then settles; the ground spread follows a beat behind.
  const sagP = (u: number): number => ease.outCubic(seg(tOf(u), 0.18, 2.25));
  const spreadP = (u: number): number => ease.outCubic(seg(tOf(u), 0.42, 2.45));
  const side = fx.rand.sign();
  const phase = fx.rand.range(0, 1);

  // Contact shadow, lying on the ground and widening with the spread.
  const sh = (u: number): number => k * (0.74 + 0.5 * spread * spreadP(u));
  fx.shape(disc, {
    name: 'shadow',
    space: 'ground',
    dur: DUR,
    pos: [0, 0],
    size: [sh, (u: number): number => sh(u) * 0.58],
    color: fx.recoloured('shadow') ? 'secondary' : 'dark',
    alpha: keys([0, 0.36], [0.12, 0.5], [0.85, 0.46], [0.97, 0], [1, 0]),
    glow: 0,
    p: { radius: 0.9, hole: -0.1, bloom: 0 },
  });

  // The wet spread on the ground, a 3D ground layer that grows out from the block's footprint.
  const R = (u: number): number => k * (0.7 + 1.06 * spread * spreadP(u));
  fx.shape(cementSpread, {
    name: 'spread',
    space: 'ground',
    dur: DUR,
    pos: [0, 0.04],
    size: [R, (u: number): number => R(u) * 0.72],
    color: 'primary',
    color2: 'secondary',
    color3: 'core',
    alpha: keys([0, 0], [0.09, 1], [0.85, 1], [0.97, 0], [1, 0]),
    glow: soft ? 0.14 : 0.02,
    p: { grow: (u: number): number => ease.out(seg(tOf(u), 0.14, 2.15)), gloss: (u: number): number => gloss * 0.9, phase },
  });

  // The mass: three-quarter-view block that sags and rounds in place. Its base sits on the ground at y=0.
  const S = 1.42 * k;
  fx.shape(slumpBlock, {
    name: 'mass',
    dur: DUR,
    pos: [0, 0.52 * S],
    size: S,
    color: 'primary',
    color2: 'secondary',
    color3: 'core',
    alpha: keys([0, 1], [0.85, 1], [0.97, 0], [1, 0]),
    glow: soft ? 0.1 : 0.02,
    p: {
      sag: (u: number): number => clamp01(sag * sagP(u)),
      spread: (u: number): number => clamp01(0.72 * spread * spreadP(u)),
      tall: height,
      gloss: (u: number): number => gloss * (1 - 0.22 * seg(tOf(u), 0.8, 2.5)),
      lean: (u: number): number => side * lean,
      phase,
    },
  });

  // Wet globs thrown off the bulging base in 3D, falling back under gravity.
  fx.field({
    name: 'spatter',
    sprite: 'mote',
    at: 0.2,
    emit: 1.35,
    count: Math.max(2, Math.round(spatter * fx.intensity)),
    life: [0.4, 0.85],
    from3d: { shape: 'box', w: 0.95 * S, h: 0.3 * S, d: 0.72 * S, at: [0, 0.2 * S, 0] },
    speed: [throwSpeed * 0.36, throwSpeed],
    gravity: 4.2,
    drag: 0.85,
    size: [0.07 * k, 0.15 * k],
    aspect: [1, 1.45],
    spin: [-4, 4],
    sizeOver: keys([0, 0.72], [0.2, 1], [0.75, 0.8], [1, 0]),
    alphaOver: keys([0, 0], [0.09, 1], [0.6, 1], [1, 0]),
    color: ['core', 'primary', 'secondary'],
    glow: soft ? 0.32 : 0.02,
  });

  // Aggregate grit breaking out of the fresh mix: real tumbling chunks in 3D, landing around the base.
  fx.mesh({
    name: 'grit',
    geometry: 'chunks',
    at: 0.22,
    dur: 0.9,
    count: Math.max(1, Math.round(pebbles * fx.intensity)),
    size: (u: number): number => 0.125 * k * (1 - 0.82 * u * u),
    pos: [0, 0, 0.08],
    speed: throwSpeed * 0.55,
    lift: 2.2,
    gravity: 6,
    drag: 0.5,
    spin: 6,
    variation: 0.55,
    color: 'primary',
    color2: 'secondary',
    color3: 'core',
    rim: 0.4,
    emissive: 0.08,
    alpha: keys([0, 1], [0.62, 1], [0.88, 0], [1, 0]),
    fallback: {
      shape: disc,
      spec: {
        name: 'grit',
        dur: 0.82,
        size: (u: number): number => 0.125 * k * (1 - 0.82 * u * u),
        color: 'primary',
        color2: 'secondary',
        alpha: keys([0, 1], [0.62, 1], [0.88, 0], [1, 0]),
        glow: soft ? 0.1 : 0.02,
        p: { radius: 0.85, hole: -0.1, bloom: 0 },
      },
    },
  });

  fx.sound('splash', { at: 0.18, volume: 0.7, pitch: 0.8 });
  fx.sound('drip', { at: 0.95, volume: 0.35, pitch: 0.72 });
  fx.feel({ at: 0.18, shake: 0.1 });
}

export default defineEffect({
  id: 'earth.wet-cement-slump',
  title: 'Wet cement slumping after unmolding',
  category: 'earth',
  use: 'Place on the ground where a freshly cast block of wet cement is freed from its mould and slumps into a spreading pool.',
  find: {
    en: ['wet cement slumping after unmolding', 'wet concrete sag', 'unmolded cement slump', 'fresh concrete slumping', 'wet concrete spread'],
    zh: ['脱模后湿水泥塌陷', '湿混凝土塌落', '脱模水泥摊开', '水泥 slump', '湿水泥蔓延'],
  },
  events: ['spawn'],
  timing: 'once',
  duration: DUR,
  extent: 2.35,
  extentMax: 3.4,
  center: [0.08, 0.34],
  kind: 'deform',
  objects: [],
  params: {
    sag: { default: 0.78, min: 0.35, max: 1, about: 'How far the block slumps and rounds off.' },
    spread: { default: 1, min: 0.5, max: 1.5, about: 'How far the wet cement spreads into a pool.' },
    height: { default: 1, min: 0.65, max: 1.35, about: 'Height of the freshly unmolded block.' },
    lean: { default: 0.35, min: 0, max: 1, about: 'How far the crown slumps to one side.' },
    spatter: { default: 18, min: 4, max: 34, about: 'Wet globs flung off the bulging base.' },
    throw: { default: 2.4, min: 1, max: 3.2, about: 'Launch speed of the spatter and grit.' },
    pebbles: { default: 5, min: 1, max: 12, about: 'Aggregate stones tumbling loose.' },
    gloss: { default: 0.72, min: 0.15, max: 1, about: 'Wet sheen on the cement surface.' },
  },
  variants: {
    quickSlump: {
      about: 'A shallow, quick settle that barely spreads, with only a few splashes.',
      speed: 1.35,
      params: { sag: 0.5, spread: 0.62, spatter: 7, throw: 1.6, pebbles: 3 },
    },
    heavyCollapse: {
      about: 'A tall block that collapses deep and spreads wide with a heavy spray of cement.',
      params: { sag: 1, spread: 1.45, height: 1.28, spatter: 28, throw: 3.1, pebbles: 11, gloss: 0.95 },
    },
    dryMix: {
      about: 'A stiff, dry mix that crumbles into more stones and gives off little gloss or spatter.',
      colors: ['#b3aca1', '#676057', '#e2dacb'],
      params: { sag: 0.55, spread: 0.6, gloss: 0.2, spatter: 4, throw: 1.4, pebbles: 10 },
    },
  },
  build,
});
