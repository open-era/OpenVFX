import { clamp01, defineEffect, ease, fade, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { dimplePress, loafDome } from '../../shapes/ambient-loaf-tightening.ts';

type Params =
  | 'loafSize'
  | 'skinTightness'
  | 'pleatCount'
  | 'pullLines'
  | 'dimpleCount'
  | 'dimpleDepth'
  | 'dimpleSize'
  | 'dimpleSpread'
  | 'flourPuffs';

// One shaping pass of a loaf: slack skin pulls taut, then fingertips press a few soft dimples.
const DURATION = 2.6;
// Loaf quad half-size over loaf radius; the dome sits inside it leaving room for glow and ink.
const QUAD = 1.38;
// Dome radius as a share of the quad half-size.
const BASE_R = 0.74;
// Extra dome radius at full skin tightness, as a share of the base.
const SWELL = 0.07;
// Each dimple press lasts this many seconds.
const PRESS_DUR = 0.68;
// Seconds into the effect the first dimple presses.
const PRESS_START = 0.85;
// Golden angle spreads the dimples round the crown instead of lining them up.
const GOLDEN = 2.399963;

/** The loaf swells into being over the first tenth of a second and folds away at the very end. */
function popScale(u: number): number {
  const rise = u < 0.04 ? ease.outCubic(clamp01(u / 0.04)) : 1;
  const fall = u < 0.88 ? 1 : 1 - ease.inOut(clamp01((u - 0.88) / 0.12));
  return rise * fall;
}

/** One fingertip press: quick push in, a short hold, then a slow spring back to flat. */
function pressCurve(u: number): number {
  const up = ease.outCubic(clamp01(u / 0.16));
  const down = ease.inOut(clamp01((u - 0.36) / 0.64));
  return up * (1 - down);
}

/** Loose pleats gather round the shoulder on a slightly flattened base; mirrors the loaf shape's y squash. */
const BASE_SQUASH = 1.30;

/** World y on the flattened loaf quad for a point at p-space height pY (uv units of the quad). */
function domeY(pY: number, size: number): number {
  let v = pY;
  for (let k = 0; k < 8; k += 1) {
    const t = clamp01((v + 0.55) / 0.70);
    const sm = t * t * (3 - 2 * t);
    const ys = 1 + (BASE_SQUASH - 1) * (1 - sm);
    v = pY / ys;
  }
  return v * size;
}

/** Both versions share one builder; `calm` is the reduced-motion one, where lines ease in rather than sweep. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { loafSize, skinTightness, pleatCount, pullLines, dimpleCount, dimpleDepth, dimpleSize, dimpleSpread, flourPuffs } = fx.p;
  const R = loafSize * Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const tightness = Math.max(0.2, skinTightness);
  const tautEnd = clamp01(0.55 + 0.45 * tightness);
  const shineEnd = clamp01(0.5 + 0.5 * tightness);
  // World half-size of the loaf quad and its dome radius once the skin is taut.
  const S = R * QUAD;
  const Rshare = BASE_R * (1 + SWELL * Math.min(1.6, tightness));
  const domeR = S * Rshare;

  // Tightening phase: the loose pleats smooth out and the dome swells taut over the first third.
  const tighten = (u: number): number => ease.outCubic(clamp01(u / 0.36));
  const creaseFade = (u: number): number => 1 - ease.inOut(clamp01(u / 0.34));

  // ---- 1. The loaf: a slack pleated dome that pulls smooth, swells and turns glossy.
  // Extrude the boule into a rounded 3D hemisphere behind z = 0; 2D keeps only the exact front slice.
  for (const [zf, sf, back] of [
    [-0.70, 0.71, true],
    [-0.56, 0.83, true],
    [-0.42, 0.91, true],
    [-0.28, 0.96, true],
    [-0.14, 0.99, true],
    [0, 1, false],
  ] as const) {
    fx.shape(loafDome, {
      name: 'loaf',
      facing: 'upright',
      pos: (u) => [0, 0, zf * domeR * popScale(u)],
      size: (u) => S * sf * popScale(u),
      color: 'primary', color2: 'accent', color3: 'secondary',
      glow: !back && soft ? 0.24 : 0,
      p: {
        radius: (u) => BASE_R * (1 + SWELL * tighten(u) * tightness),
        taut: (u) => tighten(u) * tautEnd,
        crease: (u) => creaseFade(u) * (calm ? 0.85 : 1),
        pleats: Math.max(2, Math.min(12, Math.round(pleatCount))),
        pull: (u) => ease.outCubic(clamp01(u / 0.32)),
        shade: back ? 1.35 : 1,
        shine: back ? 0 : shineEnd,
        solid: flat ? 1 : 0,
        noHalo: back ? 1 : 0,
      },
    });
  }

  // ---- 2. Pull lines: curved crease arcs that draw across the skin, pull in toward the crown and vanish.
  const nLines = Math.max(2, Math.min(11, Math.round(pullLines * (0.75 + 0.25 * fx.intensity))));
  const side = fx.rand.next() * TAU;
  for (let i = 0; i < nLines; i += 1) {
    const frac = (i + 0.5) / nLines;
    const a0 = side + i * GOLDEN * 0.7 + (fx.rand.next() - 0.5) * 0.45;
    const rBase = 0.88 - 0.46 * frac;
    const span = 1.25 + 0.55 * fx.rand.next() + 0.25 * frac;
    const at = 0.12 + i * 0.06;
    const dur = 0.78;
    fx.ribbon({
      name: 'pullLines',
      at, dur,
      path: (s, u) => {
        const e = calm ? ease.inOut(clamp01(u / 0.85)) : ease.outCubic(clamp01(u / 0.70));
        const rf = rBase * (1 - 0.42 * e) * Rshare;
        const ang = a0 + (s - 0.5) * span * (1 - 0.25 * e);
        const px = Math.cos(ang) * rf;
        const py = Math.sin(ang) * rf;
        const rn = Math.min(1, rf / Rshare);
        const pz = (0.04 + 0.14 * Math.sqrt(Math.max(0, 1 - rn * rn))) * S;
        return [px * S, domeY(py, S), pz];
      },
      head: calm
        ? (u) => clamp01(ease.inOut(clamp01(u / 0.42)))
        : (u) => clamp01(ease.outCubic(clamp01(u / 0.45))),
      tail: calm
        ? (u) => clamp01(ease.inOut(clamp01((u - 0.30) / 0.70)))
        : (u) => clamp01(ease.inOut(clamp01((u - 0.28) / 0.72))),
      width: (u) => R * 0.058 * (1 - 0.45 * u),
      taper: (s) => Math.pow(Math.max(0, Math.sin(s * Math.PI)), 0.5),
      color: ['secondary', 'primary', 'core'],
      glow: soft ? 0.5 : 0,
      segments: 18,
    });
  }

  // ---- 3. Dimples: fingertips press in one after another at seeded places over the taut dome and spring back.
  const nDimples = Math.max(1, Math.min(12, Math.round(dimpleCount * (0.7 + 0.3 * fx.intensity))));
  const rd = Math.max(0.04, dimpleSize * R);
  const maxF = Math.max(0.05, 0.90 - (rd * 1.22) / Math.max(0.01, domeR));
  const spacing = nDimples > 1 ? Math.min(0.30, 1.0 / (nDimples - 1)) : 0.30;
  const puffs = Math.max(0, Math.round(flourPuffs));
  for (let i = 0; i < nDimples; i += 1) {
    const ang = side + i * GOLDEN + (fx.rand.next() - 0.5) * 0.35;
    const frac = (i + 0.5) / nDimples;
    const f = Math.min(maxF, dimpleSpread * (0.42 + 0.58 * frac) * (0.88 + 0.24 * fx.rand.next()));
    const cx = Math.cos(ang) * f * Rshare * S;
    const cy = domeY(Math.sin(ang) * f * Rshare, S);
    const sizeJ = 0.86 + 0.28 * fx.rand.next();
    const t0 = PRESS_START + i * spacing;

    fx.shape(dimplePress, {
      name: 'dimples',
      at: t0, dur: PRESS_DUR,
      facing: 'upright',
      pos: [cx, cy, (0.045 + 0.09 * Math.sqrt(Math.max(0, 1 - f * f))) * S],
      size: rd * sizeJ * 2.0,
      color: 'primary', color2: 'core', color3: 'secondary',
      glow: soft ? 0.2 : 0,
      p: {
        depth: (u) => pressCurve(u) * dimpleDepth * 0.95,
        shine: 1,
        solid: flat ? 1 : 0,
      },
    });

    if (puffs > 0) {
      fx.sprites({
        name: 'flour',
        at: t0 + 0.07,
        sprite: 'mote',
        count: Math.max(1, Math.round(puffs * fx.intensity)),
        life: [0.32, 0.58],
        from: { shape: 'ring', r: rd * sizeJ * 1.05, at: [cx, cy] },
        depthOffset: 0.42 * R,
        speed: [0.35 * R, 1.0 * R],
        gravity: 2.1,
        drag: 2.4,
        size: [0.028 * Math.sqrt(R), 0.052 * Math.sqrt(R)],
        sizeOver: keys([0, 0.15], [0.38, 1], [0.78, 0.85], [1, 0]),
        alpha: flat ? 1 : 0.9,
        alphaOver: flat ? undefined : fade(0.05, 0.4),
        color: ['core', 'primary', 'accent'],
        glow: soft ? 0.6 : 0,
      });
    }

    fx.sound('pop', { at: t0 + 0.10, volume: 0.3, pitch: 0.75 + 0.05 * i });
  }

  // ---- 4. Sounds: the skin pulls with a soft breath, then turns glossy.
  fx.sound('whoosh', { at: 0.03, volume: 0.35, pitch: 0.8 });
  fx.sound('shimmer', { at: 0.62, volume: 0.2, pitch: 1.05 });
}

export default defineEffect({
  id: 'ambient.loaf-tightening',
  title: 'Loaf tightening and dimpling',
  category: 'ambient',
  kind: 'deform',
  objects: ['loaf'],
  source: 'bread-scoring-blade-flick/dough-surface-skin-tension',
  use: 'A shaped loaf of dough pulls its slack skin taut into a smooth glossy dome, then takes a few gentle fingertip dimples that spring back. Play it where the loaf sits while it is being shaped.',
  find: {
    en: [
      'loaf tightening and dimpling', 'loaf tightening', 'dough skin tightening', 'dimpling dough', 'dough dimple',
      'taut dough dome', 'bread shaping', 'shaped loaf', 'finger dimples', 'loaf dimpling', 'kneading dough',
    ],
    zh: ['面团收紧', '面包整形', '按压凹痕', '面团凹陷', '面包皮收紧', '揉面整形', '面团紧致', '面团指压'],
  },
  events: ['spawn'],
  timing: 'once',
  duration: DURATION,
  extent: 1.45,
  extentMax: 2.15,
  elemental: true,
  params: {
    loafSize: { default: 1, min: 0.7, max: 1.5, about: 'Width of the loaf in units; 1 is about a character wide.' },
    skinTightness: { default: 1, min: 0.35, max: 1.6, about: 'How far the skin pulls tight: 1.6 swells the dome and sharpens the gloss, 0.35 stays soft.' },
    pleatCount: { default: 5, min: 2, max: 8, about: 'Loose pleats gathered round the slack dough at the start; rounded to a whole number.' },
    pullLines: { default: 4, min: 2, max: 8, about: 'Crease arcs that sweep across the skin, pull in toward the crown and vanish as it tightens; rounded to a whole number.' },
    dimpleCount: { default: 4, min: 2, max: 7, about: 'Fingertip dimples pressed into the taut dome one after another; rounded to a whole number.' },
    dimpleDepth: { default: 1, min: 0.4, max: 1.6, about: 'How deep each fingertip dimple presses into the dough.' },
    dimpleSize: { default: 0.28, min: 0.14, max: 0.46, about: 'Radius of each dimple as a share of the loaf radius.' },
    dimpleSpread: { default: 0.62, min: 0.35, max: 0.8, about: 'How far out from the crown the dimples are placed, as a share of the dome radius.' },
    flourPuffs: { default: 12, min: 0, max: 30, about: 'Flour specks puffed out of each pressed dimple; 0 for none.' },
  },
  variants: {
    brioche: {
      about: 'A big golden egg-washed brioche with a deep glossy swell and slow, deep dimples.',
      colors: ['#ffdca3', '#b5702f', '#fff4d8'],
      speed: 0.82,
      params: { skinTightness: 1.45, dimpleDepth: 1.35, dimpleSize: 0.36, dimpleCount: 4, flourPuffs: 8 },
    },
    quickRoll: {
      about: 'A small, briskly shaped roll pulled tight quickly and dotted with many small pokes.',
      speed: 1.3,
      params: { loafSize: 0.78, pleatCount: 7, pullLines: 8, dimpleCount: 6, dimpleSize: 0.19, dimpleDepth: 0.9, flourPuffs: 10 },
    },
    floured: {
      about: 'A pale dusted country loaf throwing up a generous puff of flour from every dimple, with no pull lines.',
      colors: ['#fff3df', '#c9a274', '#ffffff'],
      params: { flourPuffs: 28, dimpleDepth: 1.2, dimpleSize: 0.32, skinTightness: 1.15 },
      parts: { pullLines: { off: true } },
    },
    slowProof: {
      about: 'A large slow-proofed boule that eases into a taut dome with only a few deep lingering dimples.',
      colors: ['#f2d9b8', '#9c6a45', '#fff0d0'],
      speed: 0.7,
      params: { loafSize: 1.35, skinTightness: 1.5, dimpleCount: 2, dimpleDepth: 1.55, dimpleSize: 0.42, flourPuffs: 5 },
    },
    drumSkin: {
      about: 'A pale stretched drum skin going taut, with a deep round dent pressed in that springs back clean.',
      colors: ['#f0e4c8', '#a4703f', '#fff7e8'],
      speed: 0.78,
      params: { skinTightness: 1.6, pleatCount: 2, dimpleCount: 2, dimpleDepth: 1.6, dimpleSize: 0.46, dimpleSpread: 0.5, flourPuffs: 0 },
      parts: { pullLines: { off: true } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
