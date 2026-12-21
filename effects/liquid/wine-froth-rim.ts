import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { glassRim, wineFroth, wineSurface } from '../../shapes/wine-froth-rim.ts';

type Params = 'radius' | 'froth' | 'cell' | 'recede' | 'settle' | 'bubbles' | 'swirl' | 'sheen' | 'pops';

const DURATION = 2.8;
/** Outer radius of the froth band in its own quad, just under the rim (froth quad half-size is 1.06 of the rim). */
const FROTH_OUTER = 0.8;

export default defineEffect({
  id: 'liquid.wine-froth-rim',
  title: 'Wine froth settling at rim',
  category: 'liquid',
  use: 'Place on a glass of red wine when the fine froth at the edge pulls back to the rim and settles, as after a swirl or the pour stops.',
  find: {
    en: ['wine froth settling at rim', 'fine wine foam receding along glass rim', 'frothy wine settling in glass', 'wine bubbles clinging to rim', 'red wine foam ring at glass edge'],
    zh: ['红酒泡沫沿杯口回落', '酒杯边缘的细密泡沫', '红酒泡沫沉降在杯沿', '杯口红酒沫'],
  },
  events: ['water.splash'],
  timing: 'once',
  duration: DURATION,
  extent: 1.16,
  extentMax: 1.52,
  kind: 'bubbles',
  objects: ['glass'],
  params: {
    radius: { default: 1, min: 0.8, max: 1.25, about: 'Radius of the glass rim and of the whole froth ring.' },
    froth: { default: 0.42, min: 0.2, max: 0.62, about: 'How far inward from the rim the opening froth band reaches, in rim radii.' },
    cell: { default: 0.072, min: 0.05, max: 0.096, about: 'Size of one fine froth bubble in the ring.' },
    recede: { default: 1, min: 0.55, max: 1.5, about: 'How far the froth pulls back to the rim by the end.' },
    settle: { default: 1.9, min: 0.9, max: 2, about: 'Seconds the froth takes to pull back and settle.' },
    bubbles: { default: 180, min: 60, max: 320, about: 'Loose fine bubbles drifting on the wine as the froth breaks.' },
    swirl: { default: 0.55, min: 0.1, max: 1.6, about: 'Radians per second the froth pattern and sheen turn.' },
    sheen: { default: 1, min: 0.25, max: 1.8, about: 'Strength of the highlights on the wine and the froth bubbles.' },
    pops: { default: 16, min: 4, max: 30, about: 'Tiny rim sparkles as froth bubbles pop.' },
  },
  variants: {
    rose: {
      about: 'A pale rosé in a slender glass with a wider lacy froth that lingers in very fine bubbles.',
      colors: ['#ff9ec4', '#7c2a52', '#ffe3ef', '#fff6fb'],
      params: { froth: 0.5, cell: 0.06, sheen: 1.25, bubbles: 260, recede: 0.8 },
    },
    slowSettle: {
      about: 'A slow, heavy red that takes nearly the whole play to pull back to the rim, with few pops.',
      params: { settle: 2, recede: 0.75, swirl: 0.25, pops: 8, bubbles: 140 },
      speed: 0.85,
    },
    mini: {
      about: 'A small tasting glass of frothy red for close-up ui or table-top scenes.',
      scale: 0.62,
      params: { radius: 0.82, froth: 0.34, cell: 0.058, bubbles: 110, pops: 10, settle: 1.2 },
    },
    quickFizz: {
      about: 'A brisk pour: the froth breaks into arcs quickly and the rim pops with fast sparkles.',
      params: { settle: 0.9, recede: 1.35, swirl: 1.25, pops: 28, bubbles: 300, sheen: 1.35 },
    },
  },
  build(fx: Fx<Params>) {
    const { radius, froth, cell, recede, settle, bubbles, swirl, sheen, pops } = fx.p;
    const k = Math.sqrt(fx.intensity);
    const D = fx.duration;
    const R = radius * k;
    const S = R * 1.06;
    const Sg = R * 1.04;
    const Sw = R * 0.92;
    const phase = fx.rand.range(0, TAU);
    const flat = fx.look.solid > 0;

    const appear = (u: number): number => ease.outCubic(clamp01(u / 0.12));
    const vanish = (u: number): number => 1 - ease.inOut(clamp01((u - 0.86) / 0.12));
    const env = (u: number): number => appear(u) * vanish(u);

    // Opening band width in quad units (1 = rim radius in uv: froth quad half-size is 1.06 rim radii).
    const startW = froth * 0.943;
    // Remainder fraction of the band once it has pulled back to the rim; smaller recede leaves a wider window.
    const remain = 0.42 - 0.36 * clamp01((recede - 0.55) / 0.95);
    const endW = Math.max(0.024, startW * remain);
    const innerAt = (u: number): number => {
      const t = clamp01((u * D) / settle);
      const p = ease.inOut(t);
      return FROTH_OUTER - (startW + (endW - startW) * p);
    };
    const cover = keys([0, 1], [0.2, 1], [0.5, 0.76], [0.72, 0.42], [0.88, 0.14], [0.97, 0]);
    const rimW = keys([0, 0.5], [0.14, 1], [0.66, 1], [0.9, 0.4], [0.97, 0]);
    const phaseAt = (u: number): number => phase + swirl * u * D;

    // Wine inside the rim: a horizontal pool on the ground plane.
    fx.shape(wineSurface, {
      name: 'glass', space: 'ground', dur: D,
      size: [u => Sw * env(u), u => Sw * env(u)],
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      p: { sheen, swirl: u => phase * 0.4 + swirl * u * D * 0.65 },
    });

    // Glass rim: a ring lying flat around the wine.
    fx.shape(glassRim, {
      name: 'glass', space: 'ground', dur: D,
      size: [u => Sg * env(u), u => Sg * env(u)],
      color: 'core', color2: 'accent', color3: 'primary', glow: 0.18,
      p: { sheen, phase: u => phase * 0.3 + swirl * u * D * 0.5 },
    });

    // Fine froth band hugging the inner rim, receding toward the rim and breaking into arcs.
    fx.shape(wineFroth, {
      name: 'froth', space: 'ground', dur: D,
      size: [u => S * env(u), u => S * env(u)],
      color: 'core', color2: 'primary', color3: 'accent', glow: 0.2,
      p: {
        inner: innerAt,
        outer: () => FROTH_OUTER,
        cell,
        cover,
        phase: phaseAt,
        sheen,
        rim: rimW,
      },
    });

    // Loose fine bubbles sitting on the froth in small 3D puffs around the ring, drifting outward and popping.
    const bandMid = FROTH_OUTER - startW * 0.5;
    const ringR = R * bandMid * 1.06;
    const bubbleCount = Math.max(24, Math.round(bubbles * fx.intensity * (flat ? 0.5 : 1)));
    const patches = 6;
    const perPatch = Math.max(4, Math.round(bubbleCount / patches));
    for (let i = 0; i < patches; i++) {
      const a = phase + (i + 0.4 * (fx.rand.next() - 0.5)) * TAU / patches;
      const rr = ringR * (0.9 + 0.14 * fx.rand.next());
      fx.field({
        name: 'bubbles', sprite: 'mote', space: 'ground', flat: true,
        count: perPatch,
        from: { shape: 'ring', r: ringR },
        from3d: { shape: 'sphere', at: [Math.cos(a) * rr, Math.sin(a) * rr, 0], r: R * 0.24 },
        emit: 0.9,
        life: [0.6, 1.05],
        speed: [0.015 * R, 0.09 * R], drag: 0.8,
        orbit: [swirl * 0.3, swirl * 0.9],
        size: [0.016 * R, 0.032 * R],
        sizeOver: keys([0, 0.35], [0.14, 1], [0.74, 0.88], [1, 0]),
        color: ['core', 'primary', 'secondary', 'accent'],
        glow: 0.35,
      });
    }

    // Tiny bright sparkles where froth bubbles pop along the rim.
    fx.sprites({
      name: 'fizz', sprite: 'flare', space: 'ground', at: 0.18,
      count: Math.max(3, Math.round(pops * fx.intensity)), emit: 1.9,
      from: { shape: 'ring', r: R * 0.86 },
      dir: 0, spread: Math.PI * 2, speed: [0.01 * R, 0.1 * R], drag: 2.2,
      life: [0.2, 0.38], size: [0.014 * R, 0.036 * R], aspect: 1,
      sizeOver: keys([0, 0.1], [0.25, 1], [1, 0]),
      color: ['core', 'accent', 'primary'], glow: 0.85,
    });

    fx.sound('bubble', { at: 0.12, volume: 0.42, pitch: 0.88 });
    fx.sound('shimmer', { at: 0.55, volume: 0.24, pitch: 1.2 });
    fx.sound('pop', { at: 1.05, volume: 0.3, pitch: 1.12 });
  },
});
