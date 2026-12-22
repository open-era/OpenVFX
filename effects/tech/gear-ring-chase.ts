import { defineEffect, keys } from '../../core/index.ts';
import { chaseWheel, chasePulses } from '../../shapes/gear-ring-chase.ts';

function drive(fx: Parameters<Parameters<typeof defineEffect>[0]['build']>[0], reduced: boolean) {
  const { radius, count, depth, web, lens, reach, beats, chase } = fx.p as Record<
    'radius' | 'count' | 'depth' | 'web' | 'lens' | 'reach' | 'beats' | 'chase', number
  >;
  const n = Math.round(count);
  const size = radius * Math.sqrt(fx.intensity);
  const lift = 0.92 * size;
  const turn = reduced ? 0 : (u: number) => u;
  const close = { size: keys([0, 1], [0.13, 1.035], [0.61, 0.16], [0.77, 0], [1, 0]) };
  const common = { size, close, dur: 4, facing: 'upright' as const };
  for (const zf of [-0.125, -0.095, -0.065, -0.035, -0.005, 0.025]) {
    fx.shape(chaseWheel, {
      ...common, pos: [0, lift, zf * size], name: 'wheel', color: 'secondary', color2: 'primary', color3: 'accent', glow: 0,
      p: { count: n, turn, depth, web },
    });
  }
  // At high counts, leave enough clearance between neighbouring echoes even at full reach.
  const clearance = 0.605 * Math.sin(Math.PI / n);
  const lamps = {
    count: n, turn, lens: lens * Math.min(1, clearance / 0.2), reach: reach * Math.min(1, clearance / 0.23),
    phase: (u: number) => u * (reduced ? 1 : Math.round(beats)),
    chase: Math.round(chase), calm: reduced ? 1 : 0,
  };
  fx.shape(chasePulses, {
    ...common, pos: [0, lift, -0.16 * size], alpha: 0.45, name: 'echoes', color: 'secondary', color2: 'accent', glow: 0.42,
    p: { ...lamps, echo: 1 },
  });
  fx.shape(chasePulses, {
    ...common, pos: [0, lift, 0.082 * size], name: 'echoes', color: 'secondary', color2: 'accent', glow: 0.62,
    p: { ...lamps, echo: 1 },
  });
  fx.shape(chasePulses, {
    ...common, pos: [0, lift, -0.145 * size], alpha: 0.55, name: 'rings', color: 'accent', color2: 'core', color3: 'primary', glow: 0.28,
    p: lamps,
  });
  for (const zf of [0.055, 0.088]) {
    fx.shape(chasePulses, {
      ...common, pos: [0, lift, zf * size], name: 'rings', color: 'accent', color2: 'core', color3: 'primary', glow: 0.35,
      p: lamps,
    });
  }
  fx.sound('coin', { volume: 0.32, pitch: 0.72 });
}

export default defineEffect({
  id: 'tech.gear-ring-chase',
  title: 'Flashing rings on a turning gear',
  category: 'tech',
  use: 'Place at the axle of an active machine to show rings of light chasing each other around its turning gear.',
  find: {
    en: ['flashing rings along turning gear', 'rotating cog with pulse lights', 'clockwork ring chase', 'blinking sprocket lights'],
    zh: ['旋转齿轮上的闪光环', '齿轮跑马灯', '机械轮缘脉冲', '转动的发光齿轮'],
  },
  events: ['objective', 'charge.gather'],
  timing: 'loop',
  duration: 4,
  release: 0.48,
  extent: 2.1,
  extentMax: 2.75,
  center: [0, 1.85],
  kind: 'lamprow',
  objects: ['wheel'],
  params: {
    radius: { default: 2, min: 1.35, max: 2.65, about: 'Scale the entire wheel and its ring of lights together.' },
    count: { default: 8, min: 5, max: 11, about: 'Number of lamps, with a spoke and two teeth for each lamp.' },
    depth: { default: 0.15, min: 0.09, max: 0.205, about: 'How far the cog teeth project beyond the rim.' },
    web: { default: 0.063, min: 0.036, max: 0.089, about: 'Half width of a spoke at its waist.' },
    lens: { default: 0.108, min: 0.073, max: 0.13, about: 'Radius of each flashing ring at its brightest.' },
    reach: { default: 0.205, min: 0.15, max: 0.22, about: 'Outer reach of the expanding echo around each light.' },
    beats: { default: 5, min: 1, max: 8, about: 'Pulses of each light per revolution.' },
    chase: { default: 2, min: 0, max: 3, about: 'Number of moving pulse crests; 0 makes all the lights flash together.' },
  },
  variants: {
    slowPulse: {
      about: 'A free circle of lights swells and flashes in unison for a slow waiting signal.',
      objects: false, params: { count: 10, beats: 2, chase: 0, lens: 0.125, reach: 0.22 },
      colors: ['#51ebe3', '#4270ce', '#83eaff', '#fcffdb'],
    },
    foundry: {
      about: 'Broad teeth and six amber warning lights mark a hot industrial drive.',
      colors: ['#ef7831', '#943548', '#ffd04a', '#fffadc'],
      params: { count: 6, depth: 0.2, web: 0.089, beats: 7, chase: 3, lens: 0.13 },
    },
    watch: {
      about: 'A single moving glint traces a finely cut watch wheel with narrow spokes.',
      colors: ['#ffcf7c', '#9e6054', '#84fff5', '#fffbee'],
      speed: 0.64, params: { count: 11, depth: 0.095, web: 0.037, lens: 0.085, chase: 1, beats: 3 },
    },
  },
  build(fx) { drive(fx, false); },
  reduced(fx) { drive(fx, true); },
});
