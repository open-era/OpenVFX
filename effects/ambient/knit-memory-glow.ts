import { defineEffect, ease, keys, materialShape } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { knitSweater, warmAura, warmBreath, warmPool, warmRipple } from '../../shapes/knit-memory-glow.ts';

type Params = 'radius' | 'pulses' | 'depth' | 'rows' | 'motes' | 'rise' | 'vapour' | 'glints' | 'swirl';

const TAU = Math.PI * 2;
const DURATION = 4;
const RELEASE = 0.8;

// Standing parts shrink shut well before the release ends, so flat themes leave nothing behind.
const shutLayer = keys([0, 1], [0.45, 0]);
const shutParticle = keys([0, 1], [0.35, 0]);

/**
 * Shared builder for the normal and reduced-motion builds.
 * `calm` slows the swirl, thins the motes and holds the aura petals still, while the warm pulse,
 * floor pool, sweater and breath stay readable.
 */
function make(fx: Fx<Params>, calm: boolean): void {
  const { radius, pulses, depth, rows, motes, rise, vapour, glints, swirl } = fx.p as Record<Params, number>;
  const R = radius;
  const k = fx.intensity;
  const soft = fx.look.edge > 0.2;
  const beats = Math.max(1, Math.round(pulses));
  const beatDur = DURATION / beats;
  const phase = fx.rand.next() * TAU;
  const seed = fx.rand.next() * TAU;
  const move = calm ? 0.32 : 1;

  // 0..1 warmth of the pulse over one whole period, continuous at the loop seam.
  const heat = (u: number): number => {
    const w = 0.5 + 0.5 * Math.cos(TAU * beats * u + phase);
    const smooth = w * w * (3 - 2 * w);
    return Math.min(1, (1 - depth) + depth * smooth);
  };

  // ---- 1. Warm pool of light on the floor under the sweater (3D ground plane), breathing once a period ----
  fx.shape(warmPool, {
    name: 'pool',
    space: 'ground',
    size: 1.65 * R,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: soft ? 0.35 : 0.06,
    close: { size: shutLayer },
    p: {
      pulse: u => heat(u),
      wave: u => 0.18 + 0.64 * heat(u),
    },
  });

  // ---- 2. A ripple ring lifting off the floor on every warm beat (ground) ----
  fx.shape(warmRipple, {
    name: 'ring',
    space: 'ground',
    dur: beatDur,
    size: 1.65 * R,
    color: 'accent',
    color2: 'core',
    glow: soft ? 0.75 : 0.1,
    alpha: keys([0, 0], [0.16, 1], [0.6, 0.8], [1, 0]),
    close: { size: shutLayer },
    p: {
      radius: u => 0.16 + 0.72 * ease.outCubic(u),
      width: u => (0.2 + 0.06 * depth) * Math.sin(Math.PI * u) ** 0.85,
    },
  });

  // ---- 3. Warm halo behind the sweater, swelling with each pulse ----
  fx.shape(warmAura, {
    name: 'aura',
    pos: [0, 0.76 * R],
    size: 1.65 * R,
    color: 'accent',
    color2: 'primary',
    color3: 'core',
    glow: soft ? 0.7 : 0.12,
    close: { size: shutLayer },
    p: {
      pulse: u => heat(u),
      phase: u => phase * 0.5 + (calm ? 0 : TAU * u),
    },
  });

  // ---- 4. The knit sweater itself, standing above the floor, its cable knit warming on each beat ----
  fx.shape(knitSweater, {
    name: 'sweater',
    pos: [0, 0.9 * R],
    size: 1.24 * R,
    color: 'primary',
    color2: 'secondary',
    color3: 'core',
    glow: soft ? 0.22 : 0.05,
    close: { size: shutLayer },
    p: {
      rows: Math.round(rows),
      pulse: u => heat(u),
      seed,
    },
  });

  // ---- 5. Warm breath rising off the shoulders as a 3D volume, with its ordinary puff fallback ----
  const plume = keys([0, 0.05], [0.28, 1], [0.74, 1.08], [1, 0.05]);
  fx.volume({
    name: 'breath',
    fallback: warmBreath,
    ...materialShape('fire'),
    dur: DURATION / 2,
    pos: u => [0, (1.56 + 0.58 * u * move + 0.08 * Math.sin(TAU * u)) * R],
    size: [
      u => 0.54 * R * plume(u) * (0.72 + 0.38 * vapour),
      u => 0.44 * R * plume(u) * (0.72 + 0.38 * vapour),
    ],
    thickness: 0.85,
    density: u => (0.35 + 0.95 * vapour) * (0.3 + 0.7 * plume(u)),
    turbulence: 0.55 + 0.35 * swirl,
    flow: 0.55 + 0.3 * swirl,
    alpha: keys([0, 0], [0.24, 0.94], [0.78, 0.68], [1, 0]),
    close: { size: shutLayer },
    p: {
      billow: u => 0.22 + 0.5 * plume(u) + 0.28 * vapour,
      curl: swirl * (calm ? 0.12 : 0.45),
      drift: u => u * (calm ? 0.4 : 1.6),
      seed,
    },
  });

  // ---- 6. Memory motes: a 3D glow of small lights lifting off the chest and drifting up through the air ----
  const markScale = soft ? 1 : 0.62;
  fx.field({
    name: 'memories',
    sprite: 'mote',
    rate: motes * k * (calm ? 0.65 : 1),
    life: [2 / 3, 4 / 3],
    from: { shape: 'disc', at: [0, 1.02 * R], r: 0.48 * R },
    from3d: { shape: 'sphere', at: [0, 1.02 * R, 0], r: 0.48 * R },
    speed: [0.04 * R, 0.22 * R],
    drag: 0.85,
    gravity: -rise * 1.1 * R,
    flow: { strength: 0.1 * swirl * R * move, scale: 0.55 * R, scroll: 0.8, z: 0.14 * swirl * R * move },
    size: [0.085 * R * markScale, 0.17 * R * markScale],
    sizeOver: keys([0, 0.3], [0.2, 1], [0.66, 0.92], [1, 0]),
    alphaOver: keys([0, 0], [0.15, 1], [0.75, 0.9], [1, 0]),
    color: ['core', 'accent', 'primary'],
    glow: soft ? 0.95 : 0.55,
    close: { size: shutParticle },
  });

  // ---- 7. Little memory glints twinkling around the sweater at knee, hip and shoulder height ----
  fx.sprites({
    name: 'glints',
    sprite: 'flare',
    rate: glints * k * (calm ? 0.5 : 1),
    life: [0.5, 1],
    from: { shape: 'disc', at: [0, 0.95 * R], r: 0.58 * R },
    flight: { from3d: { shape: 'sphere', at: [0, 0.95 * R, 0], r: 0.58 * R }, dragZ: 1.1, flowZ: 0.12 * swirl * R * move },
    speed: [0.02 * R, 0.12 * R],
    drag: 1.1,
    gravity: -rise * 0.5 * R,
    wobble: { amp: 0.05 * R, freq: calm ? 0.8 : 2.2 },
    size: [0.075 * R * (soft ? 1 : 0.68), 0.16 * R * (soft ? 1 : 0.68)],
    sizeOver: keys([0, 0], [0.28, 1], [0.66, 0.82], [1, 0]),
    alphaOver: keys([0, 0], [0.2, 1], [0.7, 0.8], [1, 0]),
    color: ['core', 'accent', 'primary'],
    glow: soft ? 0.95 : 0.5,
    close: { size: shutParticle },
  });

  fx.sound('hum', { loop: true, volume: 0.07, pitch: calm ? 0.62 : 0.72 });
  fx.sound('chime', { at: 0, volume: 0.05, pitch: 0.78 });
}

export default defineEffect({
  id: 'ambient.knit-memory-glow',
  title: 'Warm pulsing sweater',
  category: 'ambient',
  use: 'Place on a hanging or folded cozy sweater so it pulses with warm light and sheds drifting memories.',
  find: {
    en: [
      'warm pulsing sweater memories',
      'cozy pulsing knit glow',
      'sweater breathing warm light',
      'memory motes off a sweater',
      'warm knitted keepsake glow',
    ],
    zh: ['温暖脉动的毛衣回忆', '针织毛衣呼吸暖光', '毛衣飘出回忆光点', '暖色毛衣记忆光晕', '温暖旧毛衣微光'],
  },
  events: ['ambient.dust', 'ambient.fireflies'],
  timing: 'loop',
  duration: DURATION,
  release: RELEASE,
  center: [0, 0.22],
  extent: 2.25,
  extentMax: 3.05,
  kind: 'glow',
  objects: ['sweater'],
  elemental: true,
  params: {
    radius: { default: 1, min: 0.78, max: 1.3, about: 'Scale of the sweater, its halo, floor pool and rising motes.' },
    pulses: { default: 2, min: 1, max: 4, about: 'Warm pulses in each four second cycle.' },
    depth: { default: 0.68, min: 0.3, max: 1, about: 'Contrast between the dim sweater and its brightest pulse.' },
    rows: { default: 6, min: 3, max: 10, about: 'Cable columns across the knitted sweater.' },
    motes: { default: 18, min: 6, max: 32, about: 'Memory motes drifting off the chest each second.' },
    rise: { default: 0.42, min: 0.15, max: 0.8, about: 'Buoyancy lifting the memory motes and glints.' },
    vapour: { default: 0.7, min: 0.25, max: 1, about: 'Thickness of the warm breath rising above the shoulders.' },
    glints: { default: 8, min: 2, max: 16, about: 'Twinkling memory glints around the sweater each second.' },
    swirl: { default: 0.5, min: 0.12, max: 1, about: 'Curl of the rising motes and the rolling edge of the breath.' },
  },
  variants: {
    hearth: {
      about: 'A slow single amber pulse with thick warm breath for a quiet fireside spot.',
      colors: ['#e59a4a', '#7c3d24', '#ffd98a', '#fff3d6'],
      speed: 0.85,
      params: { pulses: 1, depth: 0.9, vapour: 1, motes: 9, glints: 2, swirl: 0.3 },
    },
    festive: {
      about: 'A brisk bright knit in red and evergreen with gold glints for a holiday corner.',
      colors: ['#c8342c', '#1f5e46', '#ffd166', '#fff7dd'],
      params: { pulses: 4, depth: 0.8, motes: 30, glints: 16, rise: 0.62, rows: 8 },
    },
    daydream: {
      about: 'A pale pastel knit with soft slow pulses and a thick cloud of rising memories.',
      colors: ['#f2a5b8', '#7b6aa8', '#ffe7b0', '#fffdf5'],
      params: { pulses: 2, depth: 0.35, motes: 30, glints: 12, rise: 0.5, radius: 1.12, swirl: 0.8 },
    },
  },
  build: fx => make(fx, false),
  reduced: fx => make(fx, true),
});
