import { defineEffect, keys, ramp } from '../../core/index.ts';
import { hedgeCrown, hedgeFlight } from '../../shapes/hedge-fireflies.ts';

export default defineEffect({
  id: 'ambient.hedge-fireflies',
  title: 'Fireflies along a dark hedge',
  category: 'ambient',
  use: 'Place at the crown of a garden hedge at dusk for two flights of fireflies blinking among and above the leaves.',
  find: {
    en: ['blinking fireflies along dark hedge', 'lightning bugs over bushes', 'flickering garden hedgerow', 'fireflies in night foliage'],
    zh: ['暗色树篱旁闪烁的萤火虫', '夜晚灌木丛', '花园流萤'],
  },
  events: ['ambient.fireflies'],
  timing: 'loop', duration: 6, release: 0.65,
  extent: 3.2, extentMax: 4.2,
  kind: 'motes', objects: ['hedge'],
  params: {
    span: { default: 3.2, min: 2.4, max: 4.2, about: 'Half-width of the garden patch in world units.' },
    height: { default: 0.46, min: 0.32, max: 0.6, about: 'Height of the hedge relative to the patch radius.' },
    leaves: { default: 10, min: 7, max: 20, about: 'Number of paired leaf tips per half of the hedge.' },
    count: { default: 8, min: 5, max: 12, about: 'Fireflies in each of the two flights.' },
    radius: { default: 0.033, min: 0.024, max: 0.045, about: 'Peak lantern radius as a fraction of the patch radius.' },
    drift: { default: 0.1, min: 0.045, max: 0.15, about: 'Reach of the wandering flight arcs.' },
    blinks: { default: 4, min: 2, max: 7, about: 'Base number of lantern pulses per six-second flight.' },
    lift: { default: 0.32, min: 0.18, max: 0.46, about: 'Separation between the low and high flights.' },
  },
  variants: {
    summer: { about: 'Warm yellow lanterns crowd a tall, leafy summer hedge.', colors: ['#ffe05c', '#184d52', '#96fc64'], params: { count: 12, height: 0.56, leaves: 18 } },
    moonlit: { about: 'Large blue lights hover lazily above low silver foliage.', colors: ['#79faff', '#364587', '#c1c7ff'], params: { radius: 0.044, count: 5, blinks: 2, height: 0.34, lift: 0.42 } },
    thicket: { about: 'Small, quick lights dart in and out of the dense canopy.', params: { drift: 0.145, lift: 0.19, leaves: 20, blinks: 6, radius: 0.026 }, speed: 1.2 },
  },
  build(fx) { garden(fx, false); },
  reduced(fx) { garden(fx, true); },
});

function garden(fx: Parameters<Parameters<typeof defineEffect>[0]['build']>[0], calm: boolean) {
  const p = fx.p as Record<'span' | 'height' | 'leaves' | 'count' | 'lift' | 'drift' | 'radius' | 'blinks', number>;
  const key = fx.rand.range(0, 1);
  const size = p.span;
  const dur = 6;
  for (const dz of [-0.09, 0, 0.09]) {
    fx.shape(hedgeCrown, {
      name: 'hedge', size, dur, pos: [0, 0, dz * size], facing: 'upright',
      color: 'secondary', color2: 'primary', color3: 'accent', glow: 0,
      p: { height: p.height, grain: p.leaves, key, dyed: fx.recoloured('hedge') ? 1 : 0 },
      close: { p: { fold: keys([0, 1], [0.25, 0.96], [0.82, 0]) }, alpha: keys([0, 1], [0.65, 1], [0.84, 0]) },
    });
  }
  const close = { p: { fold: keys([0, 1], [0.55, 0]) }, alpha: keys([0, 1], [0.36, 1], [0.6, 0]) };
  for (const row of [0, 1]) {
    const flight = {
      cells: Math.max(3, Math.round(p.count * Math.sqrt(fx.intensity)) - row), key, row,
      level: p.height - 0.47 + row*p.lift, range: p.drift * (calm ? 0.16 : 1),
      radius: p.radius * (row ? 0.84 : 1), phase: ramp(0, Math.PI*2),
      cycles: calm ? 1 : Math.round(p.blinks), calm: calm ? 1 : 0,
    };
    const flightZ = (u: number) => (row ? -0.14 : 0.16) * size + (calm ? 0 : 0.045 * size * Math.sin(u * Math.PI * 2 + row * 1.9));
    fx.shape(hedgeFlight, {
      name: 'halos', size, dur, pos: u => [0, 0, flightZ(u) - 0.012 * size], facing: 'upright',
      color: 'accent', color2: 'primary', glow: 0.8,
      p: { ...flight, aura: 4.5 }, close,
    });
    fx.shape(hedgeFlight, {
      name: 'fireflies', size, dur, pos: u => [0, 0, flightZ(u)], facing: 'upright',
      color: 'primary', color2: 'accent', color3: 'core', glow: 0.18,
      p: flight, close,
    });
  }
  fx.sound('wind' as Parameters<typeof fx.sound>[0], { loop: true, volume: 0.08 });
}
