import { clamp01, defineEffect, ease } from '../../core/index.ts';
import type { Curve, Fx, Vec2 } from '../../core/index.ts';
import { drainingBlooms, drainingPuddle, drainingRivulets, drainingStems } from '../../shapes/flower-color-drain.ts';

type Param =
  | 'flowers'
  | 'spread'
  | 'height'
  | 'bloom'
  | 'petals'
  | 'streams'
  | 'drips'
  | 'pool'
  | 'drainSpan'
  | 'wilt';

const D = 2.8;

/** Shared builder for normal and reduced-motion (`calm`) plays: calm softens the sway and the stream wobble. */
function make(fx: Fx<Param>, calm: boolean): void {
  const { flowers, spread, height, bloom, petals, streams, drips, pool, drainSpan, wilt } = fx.p as Record<Param, number>;
  const k = Math.sqrt(fx.intensity);
  const n = Math.max(3, Math.min(7, Math.round(flowers)));
  const ns = Math.max(1, Math.min(3, Math.round(streams)));
  const np = Math.max(3, Math.min(8, Math.round(petals)));
  const sway = calm ? 0.3 : 1;
  const flow = calm ? 0.35 : 1;
  const sd = spread * k;
  const ht = height * k;
  const bl = bloom * k;
  // One quad covers the whole patch: ground at its bottom edge, headroom above the tallest blossom.
  const halfW = sd * 0.5 + bl * 1.2 + 1.05 * k;
  const halfH = (ht * 1.1 + bl * 1.2 + 0.3 * k) * 0.5;
  const pad = 0.16 * k;
  const boxPos: Vec2 = [0, halfH - pad];
  const boxSize: readonly [Curve, Curve] = [halfW, halfH];
  // Fade the quad out as the last faded petals and puddle dry up, so nothing lingers at the end.
  const endAlpha = (u: number): number => 1 - ease.smooth(clamp01((u - 0.9) / 0.055));

  // Pigment puddle on the ground: gathers under the roots, dries and shrinks away before the end.
  const lobes = 3 + Math.round(fx.rand.range(0, 2));
  fx.shape(drainingPuddle, {
    name: 'pool', space: 'ground', pos: [0, 0.02 * k], dur: D,
    size: [pool * 1.55 * k, pool * 0.85 * k], alpha: endAlpha,
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.45,
    p: {
      spread: u => ease.outCubic(clamp01((u - 0.34) / 0.28)) * (1 - ease.smooth(clamp01((u - 0.8) / 0.14))),
      dry: u => ease.smooth(clamp01((u - 0.68) / 0.22)),
      lobes,
    },
  });

  // Stems and leaves under the blossoms, greying a beat after the petals as the colour runs down.
  fx.shape(drainingStems, {
    name: 'stems', pos: boxPos, size: boxSize, dur: D, alpha: endAlpha,
    color: 'secondary', color2: 'primary', color3: 'accent', glow: 0.2,
    p: { count: n, spread: sd, height: ht, wilt, drainSpan, sway, pad },
  });

  // Blossoms: vivid petals that pale to ash, narrow and curl as the pigment leaves.
  fx.shape(drainingBlooms, {
    name: 'petals', pos: boxPos, size: boxSize, dur: D, alpha: endAlpha,
    color: 'primary', color2: 'accent', color3: 'secondary', glow: 0.45,
    p: { count: n, spread: sd, height: ht, bloom: bl, petals: np, wilt, drainSpan, sway, pad },
  });

  // Pigment streams running down from the blossoms in wavy lanes to the roots.
  fx.shape(drainingRivulets, {
    name: 'rivulets', pos: boxPos, size: boxSize, dur: D, alpha: endAlpha,
    color: 'primary', color2: 'accent', color3: 'secondary', glow: 0.6,
    p: {
      count: n, spread: sd, height: ht, streams: ns, wilt, drainSpan, sway, flow,
      width: 0.17 * k, lane: 0.22 * k, groundY: 0.045 * k, scale: k, pad,
    },
  });

  // Pigment droplets that detach from the blossoms, fall under gravity and meet the puddle.
  if (drips > 0) {
    const count = Math.max(1, Math.round(drips * fx.intensity));
    const topLine = ht * 0.9;
    fx.sprites({
      name: 'drips', sprite: 'mote', count, at: D * 0.14, emit: D * 0.42,
      life: [0.55, 0.9], from: { shape: 'line', from: [-sd * 0.42, topLine], to: [sd * 0.42, topLine] },
      dir: -Math.PI / 2, spread: 0.65, speed: [0.2 * k, 1.0 * k], gravity: 7.5, drag: 0.3,
      size: [0.052 * k, 0.092 * k], sizeOver: u => 0.8 + 0.35 * u,
      color: ['core', 'accent', 'primary', 'secondary'],
      alphaOver: u => Math.min(1, u * 10) * Math.min(1, (1 - u) * 4),
      glow: 0.65,
    });
  }

  fx.sound('shimmer', { at: 0.02, pitch: 1.22, volume: 0.5 });
  fx.sound('drip', { at: D * 0.36, pitch: 1.15, volume: 0.5 });
  fx.sound('drip', { at: D * 0.52, pitch: 0.9, volume: 0.42 });
  fx.sound('hiss', { at: D * 0.56, pitch: 1.2, volume: 0.28 });
}

export default defineEffect({
  id: 'nature.flower-color-drain',
  title: 'Color draining from flowers',
  category: 'nature',
  use: 'Place on a patch of flowers when their vivid pigment runs off, greys the blossoms and pools at the roots.',
  find: {
    en: ['color drains from flowers', 'colour draining from flowers', 'flowers losing their colour', 'pigment running off petals', 'blossoms fading to grey'],
    zh: ['花朵褪色', '花色流失', '花瓣褪去颜色', '花丛色彩枯萎'],
  },
  events: ['death.enemy', 'enemy.lost', 'game.over'],
  timing: 'once', duration: D, extent: 3.05, extentMax: 3.65, center: [0, 1.35], elemental: true,
  kind: 'drops', objects: ['stems', 'petals'],
  params: {
    flowers: { default: 5, min: 3, max: 7, about: 'Number of flowers in the patch; rounded to a whole number.' },
    spread: { default: 2.6, min: 1.7, max: 3.4, about: 'Width of the patch from the leftmost root to the rightmost.' },
    height: { default: 1.85, min: 1.35, max: 2.35, about: 'Height of a full stalk from soil to blossom centre, in units.' },
    bloom: { default: 0.56, min: 0.36, max: 0.74, about: 'Radius of each flower head, in units.' },
    petals: { default: 5, min: 3, max: 8, about: 'Number of petals on each blossom; rounded to a whole number.' },
    streams: { default: 2, min: 1, max: 3, about: 'Pigment streams running down each stalk.' },
    drips: { default: 14, min: 0, max: 28, about: 'Pigment droplets falling from the blossoms, 0 for none.' },
    pool: { default: 0.9, min: 0.5, max: 1.35, about: 'Size of the pigment puddle that gathers at the roots.' },
    drainSpan: { default: 0.5, min: 0.3, max: 0.7, about: 'Share of the play over which the blossoms lose their colour.' },
    wilt: { default: 0.65, min: 0.25, max: 1, about: 'How much the petals curl and narrow as they drain.' },
  },
  variants: {
    spring: {
      about: 'A bright pastel patch of many small blooms draining quickly in the sun.',
      colors: ['#ff8fb8', '#63d471', '#ffe27a'],
      params: { flowers: 7, spread: 3.1, bloom: 0.4, streams: 2, drips: 20, pool: 0.8, drainSpan: 0.34 },
      speed: 1.12,
    },
    autumn: {
      about: 'Tall heavy rust-orange blooms drain slowly while their pigment floods the ground.',
      colors: ['#e2592b', '#7c2f12', '#ffbe3b'],
      params: { flowers: 4, height: 2.25, bloom: 0.68, streams: 3, drips: 26, pool: 1.25, drainSpan: 0.68, wilt: 0.85 },
      speed: 0.86,
    },
    frost: {
      about: 'Icy blue-white blossoms slowly bleed pale violet streams as the cold takes them.',
      colors: ['#bfe8ff', '#5a7fc4', '#e9d7ff'],
      params: { flowers: 5, bloom: 0.46, height: 1.95, streams: 3, drips: 8, pool: 0.72, drainSpan: 0.62, wilt: 0.4 },
      speed: 0.82,
    },
    bleak: {
      about: 'Three dull mauve flowers drain to grey without drips and leave no pool behind.',
      colors: ['#9c8f9a', '#4b4250', '#c9bfc4'],
      params: { flowers: 3, height: 1.55, bloom: 0.56, spread: 2.0, streams: 1, drips: 0, drainSpan: 0.4, wilt: 1 },
      parts: { pool: { off: true } },
      speed: 0.95,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
