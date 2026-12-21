import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/types.ts';
import { curledBrim, hatSash, leaningCrown } from '../../shapes/rocking-hat-tip.ts';

type Control = 'rise' | 'base' | 'span' | 'curl' | 'band' | 'stars' | 'sway' | 'rocks';

function build(fx: Fx<Control>) {
  const { rise, base, span, curl, band, stars, sway, rocks } = fx.p as Record<Control, number>;
  const phase = fx.rand.range(0, TAU);
  const pin = fx.rand.range(-0.14, 0.14);
  const swings = fx.reduced ? 1 : Math.round(rocks);
  const travel = sway * (fx.reduced ? 0.22 : 1);
  const angle = (u: number) => phase + TAU * swings * u;
  const size = 1.65 * Math.sqrt(fx.intensity);
  // The same pivot and closing curve keep all three pieces sewn together on release.
  const close = { size: keys([0, 1], [0.14, 0.98], [0.58, 0.33], [0.84, 0], [1, 0]) };
  fx.shape(curledBrim, {
    name: 'brim', size, close, color: 'secondary', color2: 'primary', color3: 'accent',
    p: { span, curl },
  });
  fx.shape(leaningCrown, {
    name: 'crown', size, close, color: 'primary', color2: 'secondary', color3: 'core',
    p: {
      rise, base, stars: Math.round(stars),
      swing: u => travel * Math.sin(angle(u)),
      lag: u => 1.45 * travel * Math.sin(angle(u) + 0.39),
    },
  });
  fx.shape(hatSash, {
    name: 'sash', size, close, color: 'accent', color2: 'secondary', color3: 'core',
    p: { base, rise, band, pin },
  });
  fx.sound('sparkle', { volume: 0.12, pitch: 0.87 });
}

export default defineEffect({
  id: 'ambient.rocking-hat-tip', title: 'Gently rocking pointed hat', category: 'ambient',
  use: 'Center on a hat in an idle pose or outfit preview to let its soft point rock back and forth above a steady brim.',
  find: {
    en: ['pointed hat tip rocks gently', 'floppy wizard hat sway', 'witch hat point bends back and forth', 'swaying felt hat idle'],
    zh: ['尖顶帽的帽尖轻轻摇摆', '巫师帽尖左右晃动', '魔法帽待机', '软帽尖弯曲'],
  },
  events: ['objective'], kind: 'jolt', objects: ['brim', 'sash'],
  timing: 'loop', duration: 4, release: 0.6, extent: 1.65,
  params: {
    rise: { default: 1.25, min: 0.99, max: 1.41, about: 'Height of the straightened crown in hat radii.' },
    base: { default: 0.46, min: 0.36, max: 0.54, about: 'Half-width where the crown meets the brim, in hat radii.' },
    span: { default: 0.82, min: 0.67, max: 0.93, about: 'Reach of the brim on either side, in hat radii.' },
    curl: { default: 0.1, min: 0.025, max: 0.22, about: 'Lift at the rolled ends of the brim, in hat radii.' },
    band: { default: 0.15, min: 0.1, max: 0.21, about: 'Width of the ribbon and its matching clasp, in hat radii.' },
    stars: { default: 3, min: 1, max: 5, about: 'Number of stars embroidered around the crescent.' },
    sway: { default: 0.29, min: 0.1, max: 0.43, about: 'Sideways reach of the point in hat radii.' },
    rocks: { default: 2, min: 1, max: 3, about: 'Whole sways in one four-second loop.' },
  },
  variants: {
    sleepy: { about: 'A low, broad hat nods slowly under a single star.', params: { rise: 1, base: 0.53, span: 0.92, rocks: 1, sway: 0.15, stars: 1 } },
    stargazer: { about: 'A tall narrow crown carries a full trail of stars.', params: { rise: 1.4, base: 0.38, stars: 5, span: 0.69, band: 0.11 }, hue: 48 },
    breezy: { about: 'A curled brim and wide sash frame a livelier bend in the wind.', params: { curl: 0.21, sway: 0.42, rocks: 3, band: 0.2 }, hue: -65 },
  },
  build, reduced: build,
});
