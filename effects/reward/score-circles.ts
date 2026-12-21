import { clamp01, defineEffect, ease, fade, keys, ramp } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { glow, ring } from '../../shapes/basic.ts';
import { scoreMedal } from '../../shapes/score-medal.ts';
import { solidRing } from '../../shapes/solid.ts';

type Control =
  | 'count'
  | 'maxRadius'
  | 'thickness'
  | 'interval'
  | 'speed'
  | 'fade'
  | 'numberSize'
  | 'pop'
  | 'sparkles';

/** Radius the ring shape draws at, as a fraction of its quad half-size. */
const RING_FILL = 0.9;
/** Width of the score string in units above which it is scaled down to fit the rings. */
const TEXT_FIT = 1.9;
/** Longest any circle lives, before the speed setting shortens it. */
const RING_SPAN = 0.65;

/** Outer to inner roles of successive circles, so every list colour lands on a real share. */
const TINTS: readonly (readonly [Role, Role])[] = [
  ['core', 'accent'],
  ['accent', 'primary'],
  ['primary', 'secondary'],
];

/** Pop the layer in over its first moments, with `push` overshoot. */
function popIn(t: number, push: number): number {
  const p = clamp01(t / 0.16);
  return ease.outCubic(p) * (1 + push * Math.sin(Math.PI * p));
}

/** Hold then drain a flat-theme layer to nothing, so no ghost is left behind. */
function drain(u: number, from: number): number {
  return u < from ? 1 : 1 - ease.in(clamp01((u - from) / (1 - from)));
}

function make(fx: Fx<Control>, calm: boolean): void {
  const p = fx.p as Record<Control, number>;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const motion = calm ? 0.55 : 1;
  const overshoot = calm ? 0 : p.pop;

  const rings = Math.round(p.count);
  const label = fx.label || '+250';
  const glyphs = Array.from(label);
  const width = glyphs.reduce((n, c) => n + (c.charCodeAt(0) > 255 ? 1 : 0.62), 0);
  const unitSize = p.numberSize * k;
  const cap = unitSize * Math.min(1, TEXT_FIT / Math.max(0.8, width * unitSize));
  const textWidth = width * cap;
  const badgeR = Math.min(p.maxRadius * k * 0.76, Math.max(cap * 1.24, textWidth * 0.56 + 0.03));
  const ringQuad = (p.maxRadius * k) / RING_FILL;
  const ringLife = RING_SPAN / p.speed;
  const ringW = (p.thickness * k) / ringQuad;
  const startR = (badgeR * 0.12) / ringQuad;

  // ---- 1. Soft pool of light on the floor around the score, behind everything else.
  if (soft) {
    fx.shape(glow, {
      name: 'halo', space: 'ground', at: 0.02, dur: 0.72,
      size: (u) => Math.min(ringQuad * 0.98, badgeR * (1.25 + 0.95 * ease.outCubic(u))),
      color: 'accent', color2: 'primary', glow: 1,
      alpha: keys([0, 0.65], [0.09, 1], [0.42, 0.7], [1, 0]),
      p: { power: 1.6, radius: 1 },
    });
  }

  // ---- 2. Concentric circles spreading across the floor around the score, staggered out from under the badge.
  for (let i = 0; i < rings; i++) {
    const at = 0.03 + i * p.interval;
    const [c0, c1] = TINTS[i % TINTS.length]!;
    const lead = i === 0 ? 1.55 : 1.2;
    const hold = p.fade;
    if (flat) {
      fx.shape(solidRing, {
        name: 'circles', space: 'ground', at, dur: ringLife,
        size: ringQuad, color: c0, color2: c1, glow: 0,
        p: {
          radius: ramp(startR, RING_FILL, ease.outCubic),
          width: keys(
            [0, Math.min(0.4, ringW * lead)],
            [0.3, ringW * 1.12],
            [hold, ringW * 0.82],
            [0.93, ringW * 0.38],
            [1, 0],
          ),
        },
      });
    } else {
      fx.shape(ring, {
        name: 'circles', space: 'ground', at, dur: ringLife,
        size: ringQuad, color: c0, color2: c1, glow: 1,
        alpha: keys([0, 0.65], [0.07, 1], [hold, 0.9], [0.99, 0], [1, 0]),
        p: {
          radius: ramp(startR, RING_FILL, ease.outCubic),
          width: ramp(ringW * lead, ringW * 0.4, ease.out),
          bloom: 0.9,
        },
      });
    }
  }

  // ---- 3. A round score medal on the floor: bright field, ring band and rim, the number sitting inside it.
  const badgeDur = 1.5;
  fx.shape(scoreMedal, {
    name: 'medallion', space: 'ground', at: 0.02, dur: badgeDur,
    size: (u) => (badgeR / 0.86) * popIn(u * badgeDur, overshoot) * (flat ? drain(u, 0.8) : 1),
    color: 'secondary', color2: 'primary', color3: 'accent',
    glow: soft ? 0.35 : 0,
    alpha: flat ? 1 : keys([0, 0.4], [0.06, 1], [0.84, 1], [0.97, 0], [1, 0]),
    p: { radius: 0.86, band: 0.66, bandWidth: 0.12, bloom: 0.6 },
  });
  fx.shape(flat ? solidRing : ring, {
    name: 'medallion', space: 'ground', at: 0.02, dur: badgeDur,
    size: (u) => (badgeR / 0.86) * popIn(u * badgeDur, overshoot) * (flat ? drain(u, 0.8) : 1),
    color: 'accent', color2: 'core', glow: flat ? 0 : 0.6,
    alpha: flat ? 1 : keys([0, 0.4], [0.08, 1], [0.84, 1], [0.97, 0], [1, 0]),
    p: flat
      ? { radius: 0.86, width: keys([0, 0.15], [0.8, 0.11], [1, 0]) }
      : { radius: 0.86, width: 0.09, bloom: 0.5 },
  });

  // ---- 4. The score number, held inside the circles with a lively pop.
  const textDur = 1.46;
  fx.text({
    name: 'score', at: 0.02, dur: textDur, text: label, color: 'core',
    pos: [0, 0.02],
    size: (u) => cap * popIn(u * textDur, overshoot) * (flat ? drain(u, 0.82) : 1),
    alpha: flat ? 1 : keys([0, 0.4], [0.05, 1], [0.86, 1], [0.98, 0], [1, 0]),
  });

  // ---- 5. Golden glints scattering through the space around the medal under real gravity.
  const glints = p.sparkles * fx.intensity;
  if (glints > 0) {
    fx.sprites({
      name: 'sparkles', at: 0.06, sprite: 'flare', count: glints, emit: calm ? 0.08 : 0.02,
      life: [0.42, 0.92],
      from: { shape: 'ring', r: badgeR * 1.02 },
      flight: { from3d: { shape: 'sphere', at: [0, 0.16, 0], r: badgeR * 0.42 }, tilt: 0.35, dragZ: 2.1 },
      speed: [0.85 * motion, 2.4 * motion], drag: 2.1, gravity: 1.05,
      size: [0.06, 0.11], rot: [0, Math.PI * 2], spin: [-1.6, 1.6],
      sizeOver: flat
        ? keys([0, 0.55], [0.14, 1], [0.68, 0.5], [0.88, 0], [1, 0])
        : keys([0, 0.35], [0.14, 1], [0.7, 0.78], [1, 0]),
      alphaOver: flat ? 1 : fade(0.06, 0.42),
      color: ['core', 'accent', 'primary'], glow: 0.95,
    });
  }

  // ---- 6. Warm light and a light chime on the score.
  fx.light({
    name: 'halo', at: 0.02, dur: 0.9, color: 'accent', pos: [0, 0.2],
    intensity: keys([0, 0], [0.08, 1.8], [0.4, 1], [1, 0]),
    radius: badgeR * 5.5,
  });
  if (!calm) fx.feel({ at: 0.03, shake: 0.05, zoom: 0.025 });
  fx.sound('coin', { at: 0.02, pitch: 1.06, volume: 0.62 });
  fx.sound('sparkle', { at: 0.06, pitch: 1, volume: 0.5 });
}

export default defineEffect({
  id: 'reward.score-circles',
  title: 'Score in expanding circles',
  category: 'reward',
  use: 'Play at the scoring point when points are gained: the score number pops inside concentric circles that spread across the ground around it.',
  find: {
    en: ['score numbers inside expanding circles', 'score pop with expanding rings', 'points gained circles', 'score ring burst', 'floating score number'],
    zh: ['分数数字在扩散圆圈内', '得分圆环弹字', '加分扩散圆圈', '分数爆发圈'],
  },
  events: ['score.gain'],
  timing: 'once', duration: 1.8, extent: 1.85, extentMax: 2.3,
  kind: 'rings', objects: [], needs: ['text'],
  params: {
    count: { default: 4, min: 2, max: 5, about: 'Number of circles spreading out from the score.' },
    maxRadius: { default: 1.5, min: 1.05, max: 2, about: 'Radius the outermost circle reaches, in units.' },
    thickness: { default: 0.12, min: 0.065, max: 0.16, about: 'Band width of each expanding circle, in units.' },
    interval: { default: 0.14, min: 0.06, max: 0.18, about: 'Seconds between one circle leaving and the next.' },
    speed: { default: 1, min: 0.65, max: 1.5, about: 'How fast each circle spreads to its full radius.' },
    fade: { default: 0.55, min: 0.3, max: 0.8, about: 'Fraction of a circle’s life it stays bright before fading.' },
    numberSize: { default: 0.62, min: 0.42, max: 0.78, about: 'Cap height of the score number in units.' },
    pop: { default: 0.32, min: 0, max: 0.6, about: 'Overshoot of the score number as it pops in; 0 for none.' },
    sparkles: { default: 20, min: 0, max: 44, about: 'Glints scattering in 3D around the score; 0 for none.' },
  },
  variants: {
    jackpot: {
      about: 'A rich gold jackpot with five broad rings and a shower of glints.',
      colors: ['#ffc42e', '#c2480c', '#fff29a'],
      params: { count: 5, maxRadius: 1.85, thickness: 0.13, numberSize: 0.72, pop: 0.48, sparkles: 36 },
    },
    mini: {
      about: 'A quick, compact score pop for frequent small points.',
      params: { count: 3, maxRadius: 1.1, thickness: 0.07, interval: 0.1, numberSize: 0.44, sparkles: 8 },
      speed: 1.3,
    },
    clean: {
      about: 'A tidy blue score in three thin circles with no glow or glints.',
      colors: ['#8fe9ff', '#1f3e7a', '#e6fbff'],
      parts: { halo: { off: true }, sparkles: { off: true } },
      params: { count: 3, maxRadius: 1.4, thickness: 0.075, numberSize: 0.58 },
    },
  },
  build(fx) { make(fx, false); },
  reduced(fx) { make(fx, true); },
});
