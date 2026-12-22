import { defineEffect } from '../../core/index.ts';
import { lanternFlotilla } from '../../shapes/lantern-flotilla.ts';

const duration = 2.8;
type Builder = Parameters<Parameters<typeof defineEffect>[0]['build']>[0];

function scene(calm: boolean): (fx: Builder) => void {
  return function build(fx) {
    const { count, spacing, breadth, height, swell, reach, glow, travel, speed } = fx.p as Record<'count' | 'spacing' | 'breadth' | 'height' | 'swell' | 'reach' | 'glow' | 'travel' | 'speed', number>;
    const rows = Math.round(count);
    const size = 3.6 * Math.sqrt(fx.intensity);
    for (let row = rows - 1; row >= 0; row--) {
      const depth = Math.pow(1.68, row) - 1;
      // Shorten the lens in proportion to focus distance to hold the first row steady.
      const projection = (u: number) => {
        const t = Math.min(1, Math.max(0, (u - 0.09) / 0.72));
        const move = t * t * (3 - 2 * t) - 0.5;
        const focus = Math.exp(-move * travel * (calm ? 0.08 : 1));
        return focus / (focus + depth);
      };
      const opening = (u: number) => {
        const v = Math.max(0, Math.min(1, (u - row * 0.012) / 0.14, (0.96 - u - row * 0.012) / 0.19));
        return v * v * (3 - 2 * v);
      };
      const alpha = (u: number) => Math.min(1, opening(u) * 2);
      const p = {
        row, projection, spacing, breadth, height, reach, opening, light: glow,
        swell: swell * (calm ? 0.14 : 1), phase: (u: number) => u * speed * (calm ? 0.25 : 1),
      };
      const zRow = 0.32 - (row / Math.max(1, rows - 1)) * 1.12;
      fx.shape(lanternFlotilla, {
        name: 'halos', dur: duration, size, alpha, facing: 'upright', pos: [0, 0, zRow - 0.04],
        color: 'primary', color2: 'secondary', color3: 'accent',
        glow: 0.85, p: { ...p, pass: 0 },
      });
      fx.shape(lanternFlotilla, {
        name: 'reflections', dur: duration, size, alpha, facing: 'upright', pos: [0, 0, zRow - 0.015],
        color: 'primary', color2: 'secondary', color3: 'accent',
        glow: 0.35, p: { ...p, pass: 1 },
      });
      fx.shape(lanternFlotilla, {
        name: 'lanterns', dur: duration, size, alpha, facing: 'upright', pos: [0, 0, zRow],
        color: row % 2 ? 'accent' : 'primary', color2: 'secondary', color3: 'core',
        glow: 0.12, p: { ...p, pass: 2 },
      });
    }
    fx.sound('chime' as Parameters<typeof fx.sound>[0]);
  };
}

export default defineEffect({
  id: 'light.lantern-sea-dolly',
  title: 'Lantern sea dolly zoom',
  category: 'light',
  use: 'Centre on a floating paper lantern for a festival reveal as the lights behind it recede across the water.',
  find: {
    en: ['dolly zoom glowing lantern sea', 'floating paper lanterns', 'vertigo zoom festival lights', 'lantern reflections on water'],
    zh: ['灯海滑动变焦', '河灯倒影', '水灯节', '发光的纸灯笼', '推拉变焦'],
  },
  events: ['pickup.coin'],
  timing: 'once', duration, extent: 3.6, elemental: true,
  kind: 'reflect', objects: ['lanterns'],
  params: {
    count: { default: 4, min: 3, max: 5, about: 'Number of lantern rows stretching to the horizon.' },
    spacing: { default: 0.55, min: 0.46, max: 0.78, about: 'Distance between neighbours along the same wave.' },
    breadth: { default: 1, min: 0.7, max: 1.15, about: 'Width of the paper shades and their pools of light.' },
    height: { default: 1, min: 0.65, max: 1.25, about: 'Height of the pleated shades above the water.' },
    swell: { default: 1, min: 0.2, max: 1.8, about: 'Wave amplitude in the floating trays and ripples.' },
    reach: { default: 1, min: 0.45, max: 1.2, about: 'Length of the broken reflections on the water.' },
    glow: { default: 0.82, min: 0.45, max: 1.15, about: 'Strength of the halo around each lantern.' },
    travel: { default: 1.65, min: 0.55, max: 2.25, about: 'Distance covered by the compensating camera move.' },
    speed: { default: 8, min: 3, max: 13, about: 'Speed of the swell and candle flicker.' },
  },
  variants: {
    festival: { about: 'Dense rows of amber and vermilion lanterns for a festival.', colors: ['#ff9d26', '#a42729', '#ffdc66'], params: { count: 5, spacing: 0.46, height: 0.8 } },
    moonlit: { about: 'Sparse blue lanterns float on nearly still water for a vigil.', colors: ['#53d9ff', '#4343b8', '#b9ffed'], params: { count: 3, spacing: 0.76, swell: 0.22, travel: 0.7 }, speed: 0.7 },
    rush: { about: 'Tall narrow lanterns rush into the distance for a sudden reveal.', params: { height: 1.25, breadth: 0.7, travel: 2.25, reach: 0.52 }, speed: 1.6 },
    fog: { about: 'Pale mist-coloured lanterns broaden into glowing halos as they drift away into sea fog.', colors: ['#a8c4cf', '#5b7c8c', '#e6f0f3'], params: { breadth: 1.15, glow: 0.98, swell: 0.45, reach: 0.68, travel: 2.1 }, speed: 0.5 },
  },
  build: scene(false),
  reduced: scene(true),
});
