import { defineEffect, keys, ramp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { inclusionFlare, inclusionPrism } from '../../shapes/crystal-speck-flare.ts';

const duration = 1.4;

function illuminate(fx: Fx, calm: boolean) {
  const { radius, width, count, spread, flareSize, linger, bevel } = fx.p as Record<'radius' | 'width' | 'count' | 'spread' | 'flareSize' | 'linger' | 'bevel', number>;
  const scale = radius * Math.sqrt(fx.intensity);
  const body = keys([0, 0], [0.09, 0.94], [0.15, 1], [0.76, 1], [0.84, 0.88], [0.96, 0], [1, 0]);
  const sweep = calm ? 1.3 : ramp(-1.25, 1.25);
  // Sculpted double-cut prism tapering smoothly from the rear pavilion up to the full front girdle.
  const slices = [
    [-0.22, Math.max(0.72, 1 - 0.56 * bevel)],
    [-0.16, Math.max(0.8, 1 - 0.36 * bevel)],
    [-0.1, Math.max(0.88, 1 - 0.2 * bevel)],
    [-0.04, Math.max(0.95, 1 - 0.08 * bevel)],
    [0.02, 1],
  ] as const;
  for (const [zf, sf] of slices) {
    fx.shape(inclusionPrism, {
      name: 'crystal', facing: 'upright', dur: duration,
      pos: u => [0, 0, zf * scale * body(u)],
      size: [u => scale * width * sf * body(u), u => scale * sf * body(u)],
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      p: { bevel, sweep },
    });
  }

  // A low-discrepancy spiral keeps the trapped grains apart, even for sparse takes; batches sit at distinct depths.
  const phase = fx.rand.next() * Math.PI * 2;
  const grains = Math.max(3, Math.round(count * Math.sqrt(fx.intensity)));
  for (const rays of [0, 1]) {
    for (let first = 0; first < grains; first += 6) {
      const layer = first / 6;
      const zf = 0.07 + 0.045 * layer + (rays ? 0.015 : 0);
      fx.shape(inclusionFlare, {
        name: rays ? 'flares' : 'specks', facing: 'upright', dur: duration,
        pos: u => [0, 0, zf * scale * body(u)],
        size: u => scale * 1.24 * body(u),
        color: 'core', color2: 'primary', color3: 'accent', glow: rays ? 0.82 : 0.22,
        p: { first, grains, phase, widthRatio: width, spread, grainSize: flareSize, linger,
          mode: rays ? (calm ? 2 : 1) : 0 },
      });
    }
  }
  fx.sound('sparkle', { at: 0.32, volume: 0.38, pitch: 1.22 });
  fx.sound('sparkle', { at: 0.69, volume: 0.21, pitch: 1.56 });
}

export default defineEffect({
  id: 'light.crystal-speck-flare',
  title: 'Flaring specks in crystal',
  category: 'light',
  use: 'Place at the centre of a treasure or spell focus to make points of trapped light flare inside a cut crystal.',
  find: {
    en: ['bright specks flaring in crystal', 'gemstone inclusions lighting up', 'twinkling points inside quartz', 'sparkling jewel'],
    zh: ['水晶内部的亮点闪耀', '宝石星芒', '晶体内闪烁的光点'],
  },
  events: ['chest.open', 'spawn'],
  timing: 'once', duration, elemental: true,
  extent: 1.48, extentMax: 1.98,
  kind: 'glow', objects: ['crystal'],
  params: {
    radius: { default: 1.36, min: 0.94, max: 1.8, about: 'Half-height of the crystal and its field of inclusions.' },
    width: { default: 0.86, min: 0.62, max: 1.08, about: 'Width of the prism relative to its height.' },
    count: { default: 16, min: 7, max: 25, about: 'Number of individual specks inside the gem.' },
    spread: { default: 0.92, min: 0.55, max: 1, about: 'How far the grains reach toward the outer facets.' },
    flareSize: { default: 0.28, min: 0.18, max: 0.4, about: 'Length of the rays and size of the resting grains.' },
    linger: { default: 0.21, min: 0.12, max: 0.29, about: 'Fraction of the play each glint takes to dim after its peak.' },
    bevel: { default: 0.25, min: 0.13, max: 0.43, about: 'Depth of the polished cuts surrounding the central face.' },
  },
  variants: {
    ruby: { about: 'A squat red jewel with a few large flashes for a rare reward.', colors: ['#ff5669', '#64092e', '#ffad6a', '#fff9d8'], params: { width: 1.07, count: 8, flareSize: 0.39, bevel: 0.36 } },
    frostNeedle: { about: 'A slender ice crystal full of fine pinpricks that glitter slowly.', colors: ['#52cdff', '#224188', '#acecff', '#ffffff'], speed: 0.75, params: { width: 0.63, count: 24, flareSize: 0.2, linger: 0.27 } },
    inlay: { about: 'Only the inclusions and their quick glints, for an existing gem sprite.', parts: { crystal: { off: true } }, speed: 1.25, params: { spread: 0.83, flareSize: 0.35, count: 19 } },
  },
  build(fx) { illuminate(fx, false); },
  reduced(fx) { illuminate(fx, true); },
});
