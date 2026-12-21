import { bump, defineEffect, ease, fade, fall, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { burst } from '../../shapes/basic.ts';
import { dartNeedle, foamRipple, foamSlab } from '../../shapes/foam-dart-dent.ts';

type Params =
  | 'dentDepth'
  | 'dentWidth'
  | 'padWidth'
  | 'padHeight'
  | 'dartLength'
  | 'dartLean'
  | 'rebound'
  | 'ripple'
  | 'puffs'
  | 'crumbs';

const DURATION = 1.2;
const HIT = 0.08;
const uHit = HIT / DURATION;

/** Shared builder for normal and reduced-motion (`calm`) plays. */
function play(fx: Fx<Params>, calm: boolean): void {
  const {
    dentDepth, dentWidth, padWidth, padHeight, dartLength, dartLean, rebound, ripple, puffs, crumbs,
  } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;
  const motion = calm ? 0.4 : 1;
  const spring = rebound * motion;

  // Foam slab quad: its top edge (uv 0.90) sits on the effect origin and it runs down two padHeight units.
  const quadH = padHeight / 0.90;
  const quadW = padWidth / 0.88;

  // Timing curves over the whole effect (u = fraction of DURATION).
  const dentGrow = keys(
    [0, 0], [uHit, 0], [uHit + 0.035, 1.12], [uHit + 0.11, 1.0], [0.42, 0.9], [0.72, 0.86], [1, 0.86],
  );
  const squishRaw = keys(
    [0, 0], [uHit, 0], [0.086, 1.0], [0.156, -0.45], [0.238, 0.24], [0.33, -0.12], [0.43, 0.055],
    [0.54, -0.02], [0.64, 0],
  );
  const lipCurve = keys([0, 0], [uHit, 0], [0.095, 1.0], [0.20, 0.78], [0.34, 0.4], [0.54, 0.18], [1, 0.1]);
  const foamEnd = flat ? keys([0, 1], [0.74, 1], [0.86, 0], [1, 0]) : (_u: number) => 1;
  const foamAlpha = flat ? 1 : keys([0, 1], [0.75, 1], [0.90, 0], [1, 0]);

  // ---- 1. Foam cushion block (`foamPad`): squishes on impact and holds a tight dent under the dart tip.
  fx.shape(foamSlab, {
    name: 'foamPad', dur: DURATION, pos: [0, -padHeight],
    size: [u => quadW * foamEnd(u), u => quadH * foamEnd(u)],
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0, alpha: foamAlpha,
    p: {
      dent: u => dentDepth * dentGrow(u),
      dentW: 0.26 * dentWidth,
      squish: u => spring * squishRaw(u),
      lip: u => lipCurve(u),
    },
  });

  // ---- 2. Flattened pressure ripple across the foam's top face (`ripple`).
  const ripDur = Math.min(DURATION - HIT, 0.8);
  if (ripple > 0.01) {
    const reach = padWidth * (0.35 + 0.65 * ripple);
    const ripQuad = reach * 1.12;
    const widthCurve = keys([0, 0.55], [0.10, 1], [0.55, 0.55], [0.84, 0.14], [1, 0]);
    fx.shape(foamRipple, {
      name: 'ripple', at: HIT, dur: ripDur, pos: [0, -0.36 * padHeight], size: [ripQuad, ripQuad],
      color: 'primary', color2: 'core', color3: 'accent', glow: soft ? 0.55 : 0.05,
      alpha: flat ? 1 : keys([0, 0.9], [0.14, 1], [0.68, 0.45], [1, 0]),
      p: {
        radius: u => 0.14 + 0.74 * ease.outCubic(u),
        width: u => 0.10 * widthCurve(u),
        squash: 0.26,
        echo: u => keys([0, 0], [0.15, 1], [0.7, 0.45], [1, 0])(u) * (calm ? 0.5 : 1),
      },
    });
  }

  // ---- 3. Dart (`dart`): comes down from above, tip pinned in the dent, and quivers as it sticks.
  const halfLen = dartLength / 2;
  const tipOff = halfLen * 0.94;
  const halfW = 0.20 + 0.26 * dartLength;
  const dartTail = flat ? keys([0, 1], [0.74, 1], [0.86, 0], [1, 0]) : (_u: number) => 1;
  const dartAlpha = flat ? 1 : keys([0, 1], [0.76, 1], [0.90, 0], [1, 0]);
  const angOf = (u: number): number => {
    const t = u * DURATION - HIT;
    const quiver = t > 0 ? 0.20 * motion * (0.5 + rebound) * Math.exp(-t * 5.5) * Math.sin(t * 34) : 0;
    return dartLean + quiver;
  };
  const tipOf = (u: number): [number, number] => {
    if (u < uHit) {
      const s = u / uHit;
      const dist = 0.5 * (1 - s * s);
      const a = dartLean;
      return [Math.sin(a) * dist, Math.cos(a) * dist];
    }
    const dipWorld = (0.10 * spring * squishRaw(u) + 0.30 * dentDepth * dentGrow(u)) * quadH;
    return [0, -dipWorld - 0.035];
  };
  fx.shape(dartNeedle, {
    name: 'dart', dur: DURATION, color: 'primary', color2: 'core', color3: 'accent',
    glow: soft ? 0.18 : 0.02, alpha: dartAlpha,
    pos: (u) => {
      const ang = angOf(u);
      const [tx, ty] = tipOf(u);
      const off = tipOff * dartTail(u);
      return [tx + Math.sin(ang) * off, ty + Math.cos(ang) * off];
    },
    rot: (u) => -angOf(u),
    size: [u => halfW * dartTail(u), u => halfLen * dartTail(u)],
    p: { fin: 1 },
  });

  // ---- 4. Foam dust puffs (`puffs`) blown up and out from the puncture, falling under real gravity.
  if (puffs > 0.01) {
    const puffSizeOver = flat
      ? keys([0, 0.55], [0.16, 1], [0.72, 0.75], [1, 0])
      : bump(0.2);
    const puffAlphaOver = flat ? undefined : fade(0.08, 0.42);
    fx.sprites({
      name: 'puffs', at: HIT, sprite: 'puff', count: Math.round(puffs * fx.intensity), emit: 0.05,
      life: [0.28, 0.56], from: { shape: 'point', at: [0, -0.02] },
      dir: Math.PI / 2, spread: 2.3, speed: [0.9 * k, 2.1 * k],
      gravity: 4.2, drag: 2.6,
      size: [0.06, 0.13], sizeOver: puffSizeOver, alphaOver: puffAlphaOver,
      color: ['core', 'accent', 'primary'], glow: soft ? 0.5 : 0.05,
    });
  }

  // ---- 5. Foam crumbs (`crumbs`) kicked out of the pressed lip.
  if (crumbs > 0.01) {
    const crumbSizeOver = flat
      ? keys([0, 0.7], [0.16, 1], [0.75, 0.8], [1, 0])
      : keys([0, 0.85], [0.15, 1], [1, 0.7]);
    fx.sprites({
      name: 'crumbs', at: HIT, sprite: 'shard', count: Math.round(crumbs * fx.intensity), emit: 0.035,
      life: [0.3, 0.62], from: { shape: 'point', at: [0, 0] },
      dir: Math.PI / 2, spread: 2.6, speed: [1.4 * k, 3.4 * k],
      gravity: 8.5, drag: 1.6,
      size: [0.05, 0.095], sizeOver: crumbSizeOver,
      alphaOver: flat ? undefined : fade(0.05, 0.55),
      rot: [0, 6.28], spin: [-8, 8],
      color: ['core', 'accent', 'primary'], glow: soft ? 0.3 : 0.05,
    });
  }

  // ---- 6. Tiny contact glitter (`spark`) and impact light, shared part.
  const sparkDur = 0.16;
  const sparkEnd = keys([0, 1], [0.55, 1], [0.90, 0], [1, 0]);
  fx.shape(burst, {
    name: 'spark', at: HIT, dur: sparkDur, size: u => (0.10 + 0.24 * ease.outCubic(u)) * sparkEnd(u) * k,
    rot: 0.35, color: 'core', color2: 'accent', glow: soft ? 0.9 : 0.05,
    alpha: flat ? 1 : keys([0, 1], [0.4, 1], [1, 0]),
    p: { radius: 0.95, spikes: 7, sharp: 1.7, inner: 0.2, jitter: 0.5 },
  });
  fx.light({ name: 'spark', at: HIT, dur: 0.3, color: 'accent', intensity: fall(0.35, ease.out), radius: 2.0 * padWidth * k });

  fx.feel({ at: HIT, shake: 0.09, hitstop: 16, zoom: 0.012 });
  fx.sound('whoosh', { at: 0, volume: 0.26, pitch: 1.55 });
  fx.sound('hit', { at: HIT, volume: 0.7, pitch: 0.68 });
  fx.sound('pop', { at: HIT + 0.02, volume: 0.3, pitch: 1.35 });
}

export default defineEffect({
  id: 'impact.foam-dart-dent',
  title: 'Dart Foam Dent',
  category: 'impact',
  use: 'Play where a small dart strikes a foam cushion or pad, pressing a narrow dent under its tip and puffing foam dust out of the lip.',
  find: {
    en: ['dart compressing foam on impact', 'dart hitting foam', 'foam dent', 'dart tip dent', 'foam pad puncture', 'small dart impact soft surface'],
    zh: ['飞镖扎泡沫', '飞镖压缩泡沫', '泡沫凹陷', '飞镖击中泡沫', '泡沫垫扎痕'],
  },
  events: ['hit.light', 'bullet.impact'],
  timing: 'once',
  duration: DURATION,
  extent: 1.78,
  extentMax: 2.38,
  kind: 'deform',
  objects: ['foamPad', 'dart'],
  params: {
    dentDepth: { default: 1.0, min: 0.45, max: 1.6, about: 'How deeply the dart presses the narrow dent into the foam.' },
    dentWidth: { default: 1.0, min: 0.55, max: 1.7, about: 'How wide the compressed dent and its raised lip spread across the foam top.' },
    padWidth: { default: 1.05, min: 0.82, max: 1.35, about: 'Half width of the foam cushion in units.' },
    padHeight: { default: 0.62, min: 0.45, max: 0.82, about: 'Half height of the foam cushion in units.' },
    dartLength: { default: 1.15, min: 0.8, max: 1.7, about: 'Full length of the dart in units.' },
    dartLean: { default: 0.14, min: -0.4, max: 0.4, about: 'Lean of the dart away from vertical in radians; positive leans its tail to the right.' },
    rebound: { default: 0.62, min: 0.25, max: 1.0, about: 'How springy the foam squish and the dart quiver are after the hit.' },
    ripple: { default: 1.0, min: 0, max: 1.3, about: 'How far the flattened surface ripple spreads from the tip; 0 for none.' },
    puffs: { default: 12, min: 0, max: 24, about: 'How many foam dust puffs blow out of the dent; 0 for none.' },
    crumbs: { default: 10, min: 0, max: 22, about: 'How many foam crumbs are kicked out of the pressed lip; 0 for none.' },
  },
  variants: {
    softSponge: {
      about: 'A deep wide dent in a soft sponge pad that springs back slowly and throws a heavy cloud of dust and crumbs.',
      speed: 0.82,
      params: { dentDepth: 1.5, dentWidth: 1.55, rebound: 0.92, puffs: 22, crumbs: 20, ripple: 1.25 },
    },
    hardBoard: {
      about: 'A stiff foam board barely dents and snaps back sharply with a tight ripple and almost no crumbs.',
      speed: 1.25,
      params: { dentDepth: 0.5, dentWidth: 0.6, rebound: 0.88, puffs: 0, crumbs: 4, ripple: 0.5 },
    },
    longPin: {
      about: 'A long thin dart sinks a narrow, very deep puncture into the pad with only a little dust.',
      params: { dartLength: 1.65, dentDepth: 1.45, dentWidth: 0.62, padHeight: 0.72, puffs: 6, crumbs: 8 },
    },
    fullQuiver: {
      about: 'A springy pad rings the dart so hard that it quivers long after the hit, shaking loose every crumb.',
      params: { rebound: 1.0, ripple: 1.3, puffs: 18, crumbs: 22 },
    },
  },
  build(fx) { play(fx, false); },
  reduced(fx) { play(fx, true); },
});
