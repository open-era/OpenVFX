import { clamp01, defineEffect, ease, fade, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { basketCoils, basketRim, doughPat } from '../../shapes/dough-basket-rings.ts';

type Param = 'radius' | 'rings' | 'imprint' | 'weave' | 'wobble' | 'stamp' | 'bulge' | 'rim' | 'flour';

const DURATION = 2.3;
// The shape quads reach a little past the dough pat outline.
const QUAD = 1.16;

function made(fx: Fx<Param>, calm: boolean): void {
  const { radius, rings, imprint, weave, wobble, stamp, bulge, rim, flour } = fx.p as Record<Param, number>;
  const k = Math.sqrt(fx.intensity);
  const R = radius * k;
  const quad = R * QUAD;
  const rimR = 0.655 * quad;
  const turn = fx.rand.range(-0.42, 0.42);
  const stampT = stamp;
  const t = (u: number): number => u * DURATION;
  // Press: fast settle down, hold, then the basket lifts and the grooves relax a little.
  const press = (u: number): number => ease.outCubic(clamp01(t(u) / stampT));
  const lift = (u: number): number => ease.inOut(clamp01((t(u) - (stampT + 0.42)) / 0.72));
  const settle = (u: number): number => 1 - 0.18 * ease.inOut(clamp01((t(u) - (stampT + 0.35)) / 0.85));
  // The stamped front moves inward from the rim to the centre as the basket compresses the dough.
  const front = (u: number): number => 1.16 - 1.30 * ease.outCubic(clamp01(t(u) / (stampT * 1.12)));
  // Closing tail: the whole pat shrinks away cleanly before the end (no ghost in flat themes).
  const tail = (u: number): number => 1 - ease.smooth(clamp01((u - 0.66) / 0.24));
  const size = (u: number): number => quad * tail(u);

  fx.shape(doughPat, {
    name: 'dough', space: 'ground', dur: DURATION, size,
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
    p: {
      press,
      bulge: (u: number) => bulge * press(u) * (1 - 0.55 * lift(u)),
      grain: 1, wobble, turn,
    },
  });
  fx.shape(basketCoils, {
    name: 'rings', space: 'ground', dur: DURATION, size,
    color: 'primary', color2: 'secondary', color3: 'core', glow: 0,
    p: {
      rings,
      press: (u: number) => imprint * press(u) * settle(u),
      front, weave, wobble, turn,
    },
  });
  fx.shape(basketRim, {
    name: 'rim', space: 'ground', dur: DURATION, size,
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
    p: {
      press: (u: number) => rim * press(u) * settle(u) * 0.9,
      front, weave, wobble, turn,
    },
  });

  // Flour puffs squeezed out from under the rim as the basket lands, then drifting back onto the dough.
  const calmSpeed = calm ? 0.45 : 1;
  fx.sprites({
    name: 'flour', space: 'ground', at: stampT * 0.55, sprite: 'puff',
    count: flour * 0.8 * fx.intensity, life: [0.42, 0.8],
    from: { shape: 'ring', r: rimR },
    speed: [R * 0.36 * calmSpeed, R * 0.82 * calmSpeed],
    drag: 4.4, gravity: calm ? 0.35 : 0.75,
    size: [R * 0.04, R * 0.095],
    sizeOver: keys([0, 0.15], [0.25, 1], [0.6, 0.78], [1, 0]),
    rot: [0, Math.PI * 2], spin: calm ? 0 : [-1.4, 1.4],
    alphaOver: fade(0.05, 0.55),
    color: ['core', 'primary', 'secondary'], glow: 0,
  });
  fx.sprites({
    name: 'flour', space: 'ground', at: stampT * 0.5, sprite: 'mote',
    count: flour * fx.intensity, life: [0.35, 0.7],
    from: { shape: 'ring', r: rimR },
    speed: [R * 0.55 * calmSpeed, R * 1.1 * calmSpeed],
    drag: 4.8, gravity: calm ? 0.7 : 1.2,
    size: [R * 0.03, R * 0.06],
    sizeOver: keys([0, 0.2], [0.3, 1], [1, 0]),
    color: ['core', 'primary', 'secondary'], glow: 0.15,
  });

  fx.feel({ at: stampT * 0.75, shake: 0.05 });
  fx.sound('whoosh', { at: 0, volume: 0.28, pitch: 0.72 });
  fx.sound('pop', { at: stampT * 0.82, volume: 0.26, pitch: 0.6 });
}

export default defineEffect({
  id: 'earth.dough-basket-rings',
  title: 'Basket rings on dough',
  category: 'earth',
  use: 'Place on a proofing dough pat when a woven basket is pressed down and leaves concentric woven ring marks with a puff of flour.',
  find: {
    en: ['basket rings on dough', 'concentric basket marks on dough', 'banneton imprint in dough', 'woven basket pressed into dough', 'bread proofing basket rings'],
    zh: ['篮子在面团上压出圈纹', '面团上的同心篮纹', '发酵篮印在面团上的圈', '面包篮压痕'],
  },
  events: ['hit.light', 'spawn'],
  timing: 'once',
  duration: DURATION,
  extent: 2,
  extentMax: 2.45,
  kind: 'deform',
  objects: ['dough', 'rim'],
  params: {
    radius: { default: 1.7, min: 1.35, max: 2.1, about: 'Half-size of the dough pat in units.' },
    rings: { default: 5, min: 3, max: 8, about: 'Number of concentric coiled rings pressed into the dough.' },
    imprint: { default: 0.95, min: 0.5, max: 1.25, about: 'Depth of the pressed coils and their shaded grooves.' },
    weave: { default: 0.85, min: 0.25, max: 1.25, about: 'Strength of the basket wrap stitches around each coil and rim.' },
    wobble: { default: 0.5, min: 0.12, max: 0.95, about: 'How uneven and soft the dough outline and rings are.' },
    stamp: { default: 0.3, min: 0.14, max: 0.62, about: 'Seconds the basket takes to press down and the rings spread in.' },
    bulge: { default: 0.7, min: 0.2, max: 1.05, about: 'How much the dough dips and swells in a collar under the press.' },
    rim: { default: 0.85, min: 0.35, max: 1.3, about: 'Depth of the braided rope rim pressed around the rings.' },
    flour: { default: 14, min: 5, max: 26, about: 'Number of flour puffs and grains knocked out from under the rim.' },
  },
  variants: {
    ryeLoaf: {
      about: 'A dark rye pat takes deep wide rings and a slow, heavy press.',
      colors: ['#b07a4a', '#5a351d', '#e2b981', '#f6e3bc'],
      params: { imprint: 1.18, rings: 4, weave: 1.1, stamp: 0.42, flour: 21 }, speed: 0.88,
    },
    quickPat: {
      about: 'A small soft pat for a quick roll stamp with fast rings and a lively flour puff.',
      scale: 0.94, speed: 1.22,
      params: { radius: 1.42, rings: 3, stamp: 0.16, bulge: 1, flour: 23 },
    },
    proofingBasket: {
      about: 'A large pale dough pat takes many fine gentle rings from a wide basket.',
      params: { radius: 2, rings: 8, wobble: 0.72, weave: 0.55, imprint: 0.72, stamp: 0.58, bulge: 0.9, flour: 8 }, speed: 0.8,
    },
    barePress: {
      about: 'A clean pale pat takes the rings with no flour flying.',
      parts: { flour: { off: true } },
      params: { imprint: 1.05, weave: 0.45, flour: 12 },
    },
    goldWaxRing: {
      about: 'A smooth pale wax pat takes a deep golden ring band pressed slowly into it, with no flour or basket rim.',
      parts: {
        dough: { colors: ['#efd8a0', '#b98a48', '#f9e9bc'] },
        rings: { colors: ['#ffd700', '#8a5a08', '#ffe27a', '#fff4a8'] },
        rim: { off: true },
        flour: { off: true },
      },
      params: { rings: 3, imprint: 1.25, weave: 0.25, wobble: 0.12, stamp: 0.6, bulge: 0.95, radius: 1.55 },
      speed: 0.9,
    },
  },
  build(fx) {
    made(fx, false);
  },
  reduced(fx) {
    made(fx, true);
  },
});
