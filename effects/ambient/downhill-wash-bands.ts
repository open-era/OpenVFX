import { defineEffect, fade, keys, TAU } from '../../core/index.ts';
import type { Fx, Particle } from '../../core/index.ts';
import { washCrest, washPool, washSheet } from '../../shapes/downhill-wash.ts';

type Params = 'bands' | 'width' | 'length' | 'fall' | 'wave' | 'crest' | 'pool' | 'sparkle' | 'drift';

/** Shared builder for the normal and reduced-motion versions. `calm` flattens the waves and thins the sparkles. */
function make(fx: Fx<Params>, calm: boolean): void {
  const D = fx.duration;
  const k = Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;

  const K = Math.min(7, Math.max(3, Math.round(fx.p.bands)));
  const wv = fx.p.wave * (calm ? 0.55 : 1);
  const hw = 2.05 * fx.p.width * k;
  const hh = 2.25 * fx.p.fall * k;
  const tail = 0.62 * fx.p.length;
  const crestSize = fx.p.crest;
  const crestHv = 0.25 * hh + 0.08 * crestSize * k;
  const crestThick = 0.1 * crestSize;
  const crestZ = 0.16 * k;
  const ph0 = fx.rand.range(0, TAU);
  // The pool sits in the foot of the slope and never grows wider than the slope itself.
  const ps = Math.min(fx.p.pool * k, (hw * 0.95) / 1.55);
  const poolW = 1.55 * ps;
  const poolH = 0.62 * ps;
  const footY = -0.86 * hh;
  const drift = fx.p.drift;
  const sparkle = fx.p.sparkle;

  const w0Of = (u: number, seedJ: number): number => {
    const au = u * TAU;
    return wv * (0.045 * Math.sin(seedJ + au) + 0.02 * Math.sin(-seedJ * 1.7 - au * 2) + 0.01 * Math.sin(seedJ * 2.3 + au * 3));
  };

  // 1. The alternating sheets of light rolling downhill across the whole slope, lying on the ground.
  fx.shape(washSheet, {
    name: 'bands', space: 'ground', size: [hw, hh],
    color: 'primary', color2: 'secondary', color3: 'accent',
    glow: soft ? 0.55 : 0.06,
    p: { bands: K, tail, wave: wv, phase: ph0, span: 0.94, solid: flat ? 1 : 0 },
  });

  // 2. The bright crests riding each band's leading edge, lifted a little off the sloping floor.
  for (let j = 0; j < K; j += 1) {
    const seedJ = ph0 + j * 2.399;
    fx.shape(washCrest, {
      name: 'crests', space: 'ground',
      pos: (u: number): [number, number, number] => {
        const ph = (u + j / K) % 1;
        return [0, hh * (0.84 - 1.68 * ph + w0Of(u, seedJ)), crestZ];
      },
      size: [hw, crestHv],
      color: 'accent', color2: 'core',
      glow: soft ? 0.85 : 0.08,
      p: { index: j, bands: K, phase: seedJ, wave: wv, scale: hh / crestHv, thick: crestThick, span: 0.94, solid: flat ? 1 : 0 },
    });
  }

  // 3. The pool of washed light gathering at the foot of the slope, swelling as the washes arrive.
  fx.shape(washPool, {
    name: 'pool', space: 'ground', pos: [0, footY], size: [poolW, poolH],
    color: 'accent', color2: 'core', color3: 'secondary',
    glow: soft ? 0.85 : 0.08,
    p: {
      pulse: (u: number) => 0.74 + 0.26 * (0.5 + 0.5 * Math.cos(TAU * 2 * u)) * (calm ? 0.72 : 1),
      solid: flat ? 1 : 0,
    },
  });

  // 4. Light motes and glints the wash carries downhill, floating above the slope as it runs.
  const box = { shape: 'box' as const, w: 2 * hw * 0.78, h: 2 * hh * 0.4, at: [0, -0.12 * hh] as [number, number] };
  const depthArc = (p: Readonly<Particle>): number => 0.05 + 0.62 * drift * k * p.r[3] * Math.sin(Math.PI * p.u);
  fx.sprites({
    name: 'motes', space: 'ground', sprite: 'mote',
    rate: (calm ? 30 : 60) * sparkle * fx.intensity, life: [0.5, 1],
    from: box, dir: -Math.PI / 2, spread: 0.42,
    speed: [0.7 * drift * k, 1.75 * drift * k], gravity: 0.45 * drift, drag: 2,
    wobble: calm ? undefined : { amp: 0.07 * drift, freq: 2.4 },
    size: [0.055 * (0.55 + 0.45 * sparkle) * k, 0.1 * (0.55 + 0.45 * sparkle) * k],
    sizeOver: keys([0, 0.2], [0.15, 1], [0.72, 0.9], [1, 0.1]),
    alphaOver: fade(0.12, 0.45),
    color: ['core', 'accent', 'primary'], glow: 0.9, depthOffset: depthArc,
  });
  fx.sprites({
    name: 'motes', space: 'ground', sprite: 'flare',
    rate: (calm ? 6 : 12) * sparkle * fx.intensity, life: [0.5, 1],
    from: { ...box, w: box.w * 0.92 }, dir: -Math.PI / 2, spread: 0.5,
    speed: [0.35 * drift * k, 1.0 * drift * k], gravity: 0.3 * drift, drag: 1.5,
    wobble: calm ? undefined : { amp: 0.05 * drift, freq: 3.1 },
    size: [0.09 * sparkle * k, 0.16 * sparkle * k],
    spin: calm ? undefined : [-2.5, 2.5],
    sizeOver: keys([0, 0.1], [0.2, 1], [0.72, 0.85], [1, 0]),
    alphaOver: keys([0, 0], [0.2, 1], [0.72, 0.9], [1, 0]),
    color: ['core', 'accent'], glow: 1, depthOffset: depthArc,
  });

  fx.sound('sweep', { loop: true, volume: 0.5, pitch: 0.9 });
}

export default defineEffect({
  id: 'ambient.downhill-wash-bands',
  title: 'Downhill wash bands',
  category: 'ambient',
  use: 'Play it over a hillside or ramp when alternating bands of light wash down the slope and gather in a glowing pool at the foot.',
  find: {
    en: ['downhill light wash', 'alternating bands washing downhill', 'slope light cascade', 'blue amber bands on a hill', 'lights rolling down a slope', 'cascade of bright bands'],
    zh: ['光带顺坡而下', '坡道交替光带', '蓝琥珀色光带', '斜坡光流'],
  },
  events: ['ambient.dust', 'ambient.fireflies'],
  timing: 'loop',
  duration: 2,
  release: 0.5,
  extent: 2.8,
  extentMax: 3.5,
  kind: 'sweep',
  objects: [],
  params: {
    bands: { default: 5, min: 3, max: 7, about: 'How many alternating bands of light wash down the slope at once.' },
    width: { default: 1, min: 0.62, max: 1.35, about: 'How wide the wash spreads across the slope.' },
    length: { default: 1, min: 0.5, max: 1.5, about: 'How long each wash sheet trails behind its bright front.' },
    fall: { default: 1, min: 0.55, max: 1.25, about: 'How far down the slope the washes roll before fading.' },
    wave: { default: 0.6, min: 0.15, max: 1, about: 'How scalloped and wavy the leading fronts of the washes are.' },
    crest: { default: 1, min: 0.5, max: 1.6, about: 'Size and brightness of the lifted crest riding each front.' },
    pool: { default: 1, min: 0.5, max: 1.5, about: 'Size of the glowing pool where the washes gather at the foot of the slope.' },
    sparkle: { default: 1, min: 0.3, max: 2, about: 'How many and how large the drifting sparkles carried by the wash are.' },
    drift: { default: 1, min: 0.4, max: 1.8, about: 'How far the sparkles drift downhill and wander above the slope.' },
  },
  variants: {
    blueAmber: {
      about: 'Cobalt-blue and amber bands roll down a broad, gently waved slope for a cool twilight wash.',
      colors: ['#2f8bff', '#ffb300', '#ffe6a0'],
      params: { wave: 0.8, width: 1.12, pool: 1.1 },
    },
    rapidRill: {
      about: 'Seven short, brisk bands race down the slope with snappy crests and a small pool.',
      params: { bands: 7, length: 0.6, wave: 0.35, crest: 1.35, pool: 0.8, fall: 1.05 },
      speed: 1.35,
    },
    emberTide: {
      about: 'Three slow, heavy ember and amber bands roll down with a broad glowing pool and thick crests.',
      colors: ['#ff8b2e', '#c22e12', '#ffe2a8'],
      params: { bands: 3, length: 1.35, width: 1.25, crest: 1.5, pool: 1.4, sparkle: 1.6, wave: 0.45 },
      speed: 0.75,
    },
    cobaltNight: {
      about: 'Four calm cobalt bands wash down a narrower slope with a modest pool and sparse twinkling motes.',
      colors: ['#3d63ff', '#6fe6ff', '#e8f6ff'],
      params: { bands: 4, width: 0.85, wave: 0.25, pool: 0.65, sparkle: 0.55, crest: 0.75 },
      speed: 0.85,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
