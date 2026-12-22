import { clamp01, defineEffect, ease, lerp, TAU } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { mergingLights } from '../../shapes/light-warm-circle-merge.ts';

const sweep = (u: number, a: number, b: number) => ease.smooth(clamp01((u - a) / (b - a)));

export default defineEffect({
  id: 'light.warm-circle-merge',
  title: 'Warm light circles merging',
  category: 'light',
  use: 'Play at the meeting point when several fragments unite into one glowing reward.',
  find: {
    en: ['warm light circles merging', 'golden orbs coalescing', 'glowing discs joining into one', 'amber lights converging'],
    zh: ['暖色光圈融合', '金色光球汇聚', '几个发光圆盘合为一体', '暖光合并'],
  },
  events: ['achievement'],
  timing: 'once', duration: 1.65, extent: 2.5, extentMax: 3.25,
  kind: 'glow', objects: [], elemental: true,
  params: {
    count: { default: 3, min: 2, max: 5, about: 'Number of circles gathering into one light.' },
    spread: { default: 1.42, min: 1.05, max: 1.95, about: 'Starting distance from the meeting point in units.' },
    radius: { default: 0.56, min: 0.38, max: 0.73, about: 'Radius of each separate light in units.' },
    turn: { default: 0.48, min: -1.1, max: 1.1, about: 'Angle in radians swept on the way in, negative for clockwise.' },
    join: { default: 0.62, min: 0.48, max: 0.72, about: 'Fraction of the play at which the centres meet.' },
    rim: { default: 0.16, min: 0.07, max: 0.31, about: 'Share of the radius occupied by the luminous lip.' },
    swell: { default: 1.82, min: 1.42, max: 2.12, about: 'Size of the joined light relative to one starting circle.' },
    echo: { default: 1.55, min: 1.16, max: 1.88, about: 'How far the last ripple travels in merged radii.' },
  },
  variants: {
    twinCandles: {
      about: 'Two large honey lights meet almost head on and settle slowly.',
      params: { count: 2, turn: 0.05, radius: 0.68, spread: 1.68, join: 0.7 }, speed: 0.84,
      colors: ['#ffae32', '#db541d', '#ffdf79', '#fff6ce'],
    },
    roseSpiral: {
      about: 'Five small rose lights sweep clockwise into a quick pink bloom.',
      params: { count: 5, radius: 0.41, turn: -1.02, join: 0.54, swell: 2.1 }, speed: 1.24,
      colors: ['#ff6079', '#a62d63', '#ffbc90', '#fff1d2'],
    },
    moonPearls: {
      about: 'Four close silver-blue pearls become one quiet light without a ripple.',
      params: { count: 4, spread: 1.1, rim: 0.26, turn: 0.86 }, parts: { ripple: { off: true } },
      colors: ['#64baff', '#4154bf', '#9df7ff', '#f5fcff'],
    },
    mirrorGlints: {
      about: 'Two crisp white-gold rings of mirrored sunlight slide across and snap into one hot glint.',
      params: { count: 2, spread: 1.88, radius: 0.41, turn: 0.48, join: 0.62, rim: 0.31, swell: 1.78, echo: 1.88 },
      speed: 1.12, parts: { halos: { off: true }, gleam: { size: 1.35 } },
      colors: ['#fff3cc', '#c98222', '#cfeaff', '#ffffff'],
    },
  },
  build(fx) {
    const { count, spread, radius, turn, join, rim, swell, echo } = fx.p as Record<
      'count' | 'spread' | 'radius' | 'turn' | 'join' | 'rim' | 'swell' | 'echo', number>;
    const n = Math.round(count);
    const start = fx.rand.angle();
    const k = Math.sqrt(fx.intensity);
    const dur = fx.duration;
    const travel = (u: number) => sweep(u, 0.11, join);
    const distance = (u: number) => spread * (1 - travel(u));
    const heading = (u: number) => start + turn * travel(u);
    const opening = Math.min(radius, spread * Math.sin(Math.PI / n) * 0.86);
    const fused = radius * swell;
    const merge = (u: number) => sweep(u, join * 0.66, join + 0.045);
    const shrink = (u: number) => 1 - sweep(u, join + 0.085, 0.955);
    const size = (u: number) => lerp(opening, fused, merge(u)) * sweep(u, 0, 0.14);
    const frame = (u: number) => distance(u) + 1.76 * size(u) + 0.001;
    const warm = !fx.look.element;
    const tinted = !warm || fx.recoloured('circles');
    const shade = !warm || fx.recoloured('halos');

    // Individual halos follow the centres. Lose their separate edges as the light joins.
    for (let i = 0; i < n; i++) {
      const phase = TAU * i / n;
      const weight = fx.rand.range(0.89, 1.06);
      fx.shape(disc, {
        name: 'halos', dur, color: shade ? 'secondary' : 'gold', color2: shade ? 'accent' : 'core',
        pos: u => [k * distance(u) * Math.cos(heading(u) + phase), k * distance(u) * Math.sin(heading(u) + phase)],
        size: u => k * weight * opening * 1.82 * sweep(u, 0, 0.125) * (1 - merge(u)),
        alpha: fx.look.solid > 0 ? 1 : 0.32, glow: 0.68,
        p: { hole: -0.12, radius: 0.67, bloom: 1.1 },
      });
    }
    fx.shape(mergingLights, {
      name: 'circles', dur, size: u => k * frame(u) * shrink(u),
      color: tinted ? 'primary' : 'gold', color2: tinted ? 'accent' : 'core', color3: tinted ? 'secondary' : 'gold', glow: 0.42,
      p: {
        count: n, angle: heading, reach: u => distance(u) / frame(u), radius: u => size(u) / frame(u),
        neck: u => 0.56 * (1 - merge(u)), rim,
      },
    });
    // A small catchlight appears only after the separate centres have joined.
    fx.shape(disc, {
      name: 'gleam', dur, pos: u => [-0.24 * fused * k * shrink(u), 0.28 * fused * k * shrink(u)],
      size: u => fused * k * (0.21 + rim) * sweep(u, join - 0.07, join + 0.03) * (1 - sweep(u, join + 0.07, 0.91)),
      color: fx.recoloured('gleam') ? 'primary' : 'core', color2: fx.recoloured('gleam') ? 'accent' : 'core',
      p: { hole: -0.1, radius: 0.52, bloom: 0.56 }, glow: 0.48,
    });
    const at = dur * (join - 0.05);
    // Each incoming circle contributes one arc to the outgoing ripple.
    for (let i = 0; i < n; i++) {
      const phase = start + turn + TAU * i / n;
      fx.ribbon({
        name: 'ripple', at, dur: dur * (0.98 - join),
        color: warm && !fx.recoloured('ripple') ? ['gold', 'core', 'gold'] : ['accent', 'primary', 'accent'],
        path: (s, u) => {
          const a = phase + (s - 0.5) * TAU / n * (1 - sweep(u, 0.12, 0.95));
          const r = k * fused * lerp(0.76, echo, ease.outCubic(u));
          return [r * Math.cos(a), r * Math.sin(a)];
        },
        width: u => k * fused * rim * 0.79 * (1 - sweep(u, 0.24, 0.94)),
        taper: s => Math.sin(Math.PI * s) ** 0.5, glow: 0.74,
      });
    }
    fx.sound('sparkle', { at: join * dur, volume: 0.42 });
  },
  reduced(fx) {
    const { count, radius, swell, join, rim } = fx.p as Record<'count' | 'radius' | 'swell' | 'join' | 'rim', number>;
    const angle = fx.rand.angle();
    const size = radius * swell * Math.sqrt(fx.intensity);
    const dur = fx.duration;
    const tinted = fx.look.element || fx.recoloured('circles');
    fx.shape(mergingLights, {
      name: 'circles', dur, size: u => 2.1 * size * sweep(u, 0, 0.2) * (1 - sweep(u, 0.7, 0.96)),
      color: tinted ? 'primary' : 'gold', color2: tinted ? 'accent' : 'core', color3: tinted ? 'secondary' : 'gold', glow: 0.25,
      p: { count: Math.round(count), angle, reach: u => 0.32 * (1 - sweep(u, 0.12, join)),
        radius: u => 0.21 + 0.26 * sweep(u, 0.2, join), neck: u => 0.4 * (1 - sweep(u, 0.2, join)), rim },
    });
    fx.sound('sparkle', { at: join * dur, volume: 0.42 });
  },
});
