import { defineEffect, ease, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { cloudedDial, compassHand, dewLens } from '../../shapes/foggy-glass-needle.ts';

type Controls = 'radius' | 'ticks' | 'turns' | 'bearing' | 'breadth' | 'reach' | 'mist' | 'grain';

function build(fx: Fx<Controls>): void {
  const { radius, ticks, turns, bearing, breadth, reach, mist, grain } = fx.p as Record<Controls, number>;
  const salt = fx.rand.next();
  const travel = fx.reduced ? 0.4 : TAU * (turns + 0.23 * salt);
  const R = radius * Math.sqrt(fx.intensity);
  const size = (u: number) => R * ease.outCubic(Math.min(1, u / 0.16)) * ease.smooth(Math.min(1, Math.max(0, (0.97-u)/0.17)));
  const run = (u: number) => Math.min(1, Math.max(0, (u-0.055)/0.59));
  const rotation = (u: number) => {
    const overshoot = Math.max(0, u - 0.645);
    const recoil = fx.reduced ? 0 : 0.24 * Math.sin(overshoot * 44) * Math.exp(-17 * overshoot);
    return bearing + travel * (1-run(u)) ** 2 - recoil;
  };
  const ticksCount = 4 * Math.round(ticks / 4);
  for (const slice of [-0.2, -0.16, -0.12, -0.08, -0.04, 0]) {
    fx.shape(cloudedDial, {
      name: 'dial', facing: 'upright', pos: u => [0, 0, slice * size(u)],
      size, color: 'accent', color2: 'secondary', color3: 'primary', glow: 0,
      p: { ticks: ticksCount },
    });
  }
  fx.shape(compassHand, {
    name: 'needle', facing: 'upright', pos: u => [0, 0, 0.05 * size(u)],
    size, rot: rotation, color: 'accent', color2: 'primary', color3: 'core', glow: 0,
    p: { reach, breadth, arc: u => fx.reduced ? 0 : 2.4 * (1-run(u)) },
  });
  fx.shape(disc, {
    name: 'pivot', facing: 'upright', pos: u => [0, 0, 0.085 * size(u)],
    size: u => size(u) * (breadth + 0.055), color: 'secondary', color2: 'core', glow: 0,
    p: { radius: 0.8, hole: -0.1, bloom: 0 },
  });
  fx.shape(dewLens, {
    name: 'mist', facing: 'upright', pos: u => [0, 0, 0.13 * size(u)],
    size, color: 'secondary', color2: 'accent', color3: 'primary', glow: 0,
    p: { mist: u => mist * (1 - 0.44 * ease.smooth(run(u))), grain, salt, angle: rotation,
      drift: u => fx.reduced ? 0 : 0.49 * u },
  });
  fx.sound('whoosh', { at: 0.09, volume: 0.28, pitch: 1.1 });
  fx.sound('hit', { at: fx.duration * 0.645, volume: 0.15, pitch: 1.8 });
}

export default defineEffect({
  id: 'ui.foggy-glass-needle',
  title: 'Spinning needle under foggy glass',
  category: 'ui',
  use: 'Place at the centre of a navigation cue when a misted compass spins up and finds a bearing.',
  find: {
    en: ['foggy glass spinning needle', 'compass needle settling', 'steamed up gauge', 'spinning pointer under misted glass', 'wet compass dial'],
    zh: ['雾面玻璃下旋转的指针', '指南针转动', '结雾仪表盘', '罗盘指针回摆', '玻璃水珠'],
  },
  events: ['spawn'],
  timing: 'once', duration: 2.4, extent: 1.75, extentMax: 2.35,
  kind: 'sweep', objects: ['dial', 'pivot'],
  params: {
    radius: { default: 1.56, min: 0.85, max: 2.15, about: 'Radius of the glass and its rim in effect units.' },
    ticks: { default: 32, min: 12, max: 56, about: 'Number of scale divisions rounded to a multiple of four.' },
    turns: { default: 2.1, min: 0.65, max: 3.2, about: 'Clockwise revolutions before the pointer catches.' },
    bearing: { default: 1.02, min: -3.1, max: 3.1, about: 'Final angle in radians measured from the right.' },
    breadth: { default: 0.105, min: 0.065, max: 0.17, about: 'Half width of the needle at the spindle relative to the radius.' },
    reach: { default: 0.78, min: 0.57, max: 0.84, about: 'Distance from spindle to tip as a share of the radius.' },
    mist: { default: 0.73, min: 0.34, max: 1, about: 'Density of the condensation bank around the rim.' },
    grain: { default: 6, min: 3, max: 10, about: 'Number of droplet cells per radius of glass.' },
  },
  variants: {
    frost: { about: 'An icy lens with thick condensation and a slow broad hand for a frozen compass.',
      colors: ['#57bacf', '#193653', '#cefaff'], params: { mist: 1, grain: 4, turns: 0.8, breadth: 0.15 }, speed: 0.83 },
    alarm: { about: 'A red hand races to the end of a finely divided pressure gauge.',
      colors: ['#ffc064', '#451735', '#ff3829'], params: { ticks: 52, bearing: -0.54, turns: 3, mist: 0.4 }, speed: 1.25 },
    pocket: { about: 'A small brass dial with sparse markings points west for a treasure hint.',
      colors: ['#dcad54', '#37453d', '#e9f5ab'], params: { radius: 1.02, ticks: 12, bearing: 3.05, grain: 5, breadth: 0.14 } },
  },
  build, reduced: build,
});
