import { defineEffect, fall, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { ridgeFlame, ridgeLine } from '../../shapes/ridge-line.ts';

const params = {
  span: { default: 2.4, min: 1.6, max: 3.2, about: 'Half-length of the rocky ridge, in units.' },
  fires: { default: 7, min: 4, max: 10, about: 'Number of fires spaced along the ridge.' },
  hold: { default: 0.4, min: 0.15, max: 0.6, about: 'Seconds all the fires burn before the first one goes out.' },
  snuff: { default: 1.9, min: 1.1, max: 2.3, about: 'Seconds over which the fires go out from one end to the other.' },
  flameHeight: { default: 0.95, min: 0.6, max: 1.35, about: 'Half-height of a burning flame, in units.' },
  flare: { default: 1, min: 0.5, max: 1.6, about: 'How much a flame flares up and widens just before it goes out.' },
  smoke: { default: 1, min: 0.4, max: 1.6, about: 'Amount of smoke lifting off the ridge as fires snuff out.' },
  embers: { default: 9, min: 4, max: 18, about: 'Embers shed across the ridge as fires go out.' },
  rise: { default: 1, min: 0.5, max: 1.6, about: 'How fast the smoke lifts and drifts upward.' },
};

type Param = keyof typeof params;

const clamp01 = (x: number): number => (x < 0 ? 0 : x > 1 ? 1 : x);

/** Both the normal and the reduced-motion version share one builder so the two cannot drift apart. */
function ridgeFires(fx: Fx<Param>, calm: boolean): void {
  const p = fx.p;
  const n = Math.max(2, Math.round(p.fires));
  const k = Math.sqrt(fx.intensity);
  const dur = fx.duration;
  const tail = 0.24;
  const crest = 0.12;
  const outAt = (i: number): number => p.hold + p.snuff * (i / (n - 1));

  // 1. The ridge: a rocky ground ridge whose hot seam and ember patches cool from left to right as fires die.
  fx.shape(ridgeLine, {
    name: 'ridge', space: 'ground', dur, pos: [0, 0.04], size: [p.span + 0.45, 0.46],
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.22,
    alpha: keys([0, 1], [0.84, 1], [0.97, 0]),
    p: {
      relief: 0.72,
      spots: n,
      reach: p.span / (p.span + 0.45),
      linger: Math.min(2.4, (2.5 * 1.15) / Math.max(0.2, p.snuff)),
      front: (u: number) => -1.25 + 2.5 * clamp01((u * dur - p.hold) / Math.max(0.05, p.snuff)),
      erode: keys([0, 0], [0.78, 0], [0.96, 1]),
    },
  });

  // 2. One flame per fire, spaced along the ridge in 3D. Flames burn, flare, then snuff out one after another.
  for (let i = 0; i < n; i += 1) {
    const t = outAt(i);
    const frac = i / (n - 1);
    const x = -p.span + 2 * p.span * frac + fx.rand.range(-0.06, 0.06) * (p.span / 2.4);
    const v = fx.rand.range(0.78, 1.2);
    const halfH = p.flameHeight * v * k * (0.88 + 0.12 * p.flare);
    const halfW = halfH * 1.25;
    const y = crest + fx.rand.range(-0.03, 0.05) + halfH * 0.86;
    const layerDur = t + tail;
    const uOut = t / layerDur;
    const uFlare = Math.max(0.01, uOut - 0.14);
    const uSnuff = Math.min(0.985, uOut + 0.1);
    const peak = 1 + 0.5 * (p.flare - 0.5);
    const height = keys([0, 0.92], [uFlare, 0.98], [uOut, peak], [uSnuff, 0.52], [1, 0]);
    const width = keys([0, 0.86], [uFlare, 0.96], [uOut, 0.9 + 0.4 * (p.flare - 0.5)], [uSnuff, 0.38], [1, 0]);
    const sway = fx.rand.range(-0.35, 0.35) + (calm ? 0.12 : 0.55);

    fx.shape(ridgeFlame, {
      name: 'fires', at: 0, dur: layerDur, pos: [x, y], size: [halfW, (u: number) => halfH * height(u)],
      material: 'fire', color: 'core', color2: 'primary', color3: 'secondary', glow: 0.5,
      p: { width: (u: number) => 0.52 * width(u), sway, speed: 0.95 + 0.25 * v },
    });
  }

  // 3. Smoke lifting along the ridge as the fires are snuffed, emitted in a 3D volume and rising.
  fx.field({
    name: 'smoke', sprite: 'puff', material: 'smoke',
    at: p.hold, emit: p.snuff + 0.15,
    count: Math.max(1, Math.round(9 * p.smoke * n * fx.intensity * (calm ? 0.55 : 1))),
    life: [0.62, 0.96],
    from3d: { shape: 'box', w: 2 * p.span, h: 0.18, d: 0.4, at: [0, crest + 0.35, 0] },
    speed: [0.18, 0.65], gravity: -1.05 * p.rise, drag: 1.4,
    size: [0.2 * k, 0.34 * k],
    sizeOver: keys([0, 0.5], [0.45, 1], [1, 1.5]),
    color: ['secondary', 'primary', 'accent'],
    alphaOver: keys([0, 0], [0.15, 0.85], [1, 0]), glow: 0.03,
  });

  // 4. Embers thrown off in 3D as the fires go out, arcing and cooling.
  fx.field({
    name: 'embers', sprite: 'spark',
    at: Math.max(0, p.hold - 0.05), emit: p.snuff + 0.12,
    count: Math.max(1, Math.round(p.embers * n * fx.intensity * (calm ? 0.5 : 1))),
    life: [0.34, 0.7],
    from3d: { shape: 'box', w: 2 * p.span, h: 0.14, d: 0.4, at: [0, crest + 0.4, 0] },
    speed: [0.7, 2.4], gravity: 1.2, drag: 1.5,
    size: [0.045 * k, 0.085 * k], aspect: [1.5, 2.7], sizeOver: fall(0.5),
    color: ['core', 'accent', 'primary', 'secondary'], alphaOver: fall(0.45), glow: 0.9,
  });

  // 5. Fire crackle bed and a hiss as each fire goes out, climbing in pitch along the ridge.
  fx.sound('fire', { volume: calm ? 0.4 : 0.55 });
  for (let i = 0; i < n; i += 1) {
    const frac = i / (n - 1);
    fx.sound('hiss', { at: outAt(i), volume: calm ? 0.16 : 0.2, pitch: 0.8 + 0.3 * frac });
  }
}

export default defineEffect({
  id: 'fire.ridge-fires-out',
  title: 'Ridge fires going out',
  category: 'fire',
  use: 'Place along a ridge when a row of beacon fires should burn and go out one after another from left to right.',
  find: {
    en: ['ridge fires going out sequentially', 'row of fires going out one by one', 'beacon fires snuffed in sequence', 'fires dying along a ridge'],
    zh: ['山脊上的火逐个熄灭', '烽火依次熄灭', '一排火依次灭掉'],
  },
  events: ['scene.change', 'level.complete'],
  timing: 'once',
  duration: 4.2,
  extent: 3.5,
  extentMax: 4.3,
  center: [0, 0.65],
  kind: 'flame',
  objects: ['ridge'],
  elemental: true,
  params,
  variants: {
    slowSmoke: {
      about: 'The row lingers in slow motion with thicker smoke lifting slowly as the fires snuff out.',
      speed: 0.7,
      params: { hold: 0.6, snuff: 2.3, smoke: 1.5, rise: 1.25, flameHeight: 0.7 },
    },
    bare: {
      about: 'Only the bare flames flicker and snuff along an invisible ridge, with no rocks and no smoke.',
      parts: { ridge: { off: true }, smoke: { off: true } },
      params: { span: 3.1, fires: 9, hold: 0.28, snuff: 1.5, flameHeight: 0.9, flare: 1.3, embers: 14 },
    },
    coldRidge: {
      about: 'A cold blue-white ridge whose fires die out into thin pale wisps.',
      colors: ['#3f6fa8', '#16294d', '#9fd8ff', '#f2fbff'],
      params: { rise: 1.4, smoke: 0.8, embers: 6, snuff: 1.7, flare: 1.15 },
    },
    quickSnuff: {
      about: 'A short ridge with only a few small fires going out quickly.',
      params: { span: 1.7, fires: 4, flameHeight: 0.62, hold: 0.18, snuff: 1.2, embers: 5, smoke: 0.7 },
    },
  },
  build(fx) {
    ridgeFires(fx, false);
  },
  reduced(fx) {
    ridgeFires(fx, true);
  },
});
