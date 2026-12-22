import { defineEffect, keys, type Fx, type Vec3 } from '../../core/index.ts';
import { sapFlow } from '../../shapes/running-sap.ts';

type Param = 'run' | 'width' | 'spread' | 'bend' | 'flow' | 'pool' | 'pulse' | 'bubbles';

function draw(fx: Fx<Param>, calm: boolean) {
  const { run, width, spread, bend, flow, pool, pulse, bubbles } = fx.p;
  const size = 1.85 * Math.sqrt(fx.intensity);
  const swell = keys([0, 0.06], [0.08, 0.92], [0.16, 1], [0.76, 1], [0.86, 0.63], [0.93, 0]);
  const p = {
    run, width, spread, bend, pool, bubbles, phase: fx.rand.range(-1.4, 1.4),
    progress: (u: number) => calm ? 0.83 + 0.25 * u : u * fx.duration / flow,
    power: (u: number) => pulse * (calm ? 0.24 : 1) * (0.5 - 0.5 * Math.cos(16 * u)),
  };
  const onGround = run === 0;
  const facing: Vec3 = [-0.26, 0.14, 0.955];
  const at = (d: number): Vec3 => onGround
    ? [0, 0, d + 0.015]
    : [d * facing[0], d * facing[1], d * facing[2]];
  const layer = (d: number) => ({
    dur: fx.duration, size: (u: number) => size * swell(u),
    ...(onGround ? { space: 'ground' as const } : { facing }),
    pos: at(d),
  });
  fx.shape(sapFlow, {
    ...layer(0), name: 'radiance', color: 'primary', color2: 'accent', glow: 0.72,
    p: { ...p, coat: 0 },
  });
  fx.shape(sapFlow, {
    ...layer(0.022), name: 'resin', color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.06,
    p: { ...p, coat: 1 },
  });
  fx.shape(sapFlow, {
    ...layer(0.048), name: 'reflections', color: fx.recoloured('reflections', true) ? 'primary' : 'core',
    color2: 'accent', glow: 0.32, p: { ...p, coat: 2 },
  });
  fx.sound('pop', { at: 0.12, volume: 0.3, pitch: 0.66 });
  fx.sound('heal', { at: flow, volume: 0.28, pitch: 1.2 });
}

export default defineEffect({
  id: 'nature.running-sap',
  title: 'Glowing sap running down',
  category: 'nature',
  use: 'Centre on a tree trunk to show glowing sap creeping down its surface in thick winding streaks.',
  find: {
    en: ['glowing sap running down', 'luminous resin trickling', 'sticky sap rivulets', 'oozing tree sap'],
    zh: ['发光树液流下', '树脂流淌', '黏稠树汁', '发光树胶'],
  },
  kind: 'liquid',
  objects: [],
  events: ['pickup.health'],
  timing: 'once',
  duration: 2.6,
  extent: 1.85,
  params: {
    run: { default: 1, min: 0, max: 1.08, about: 'Length of the trails, with 0 for puddles on the ground.' },
    width: { default: 0.07, min: 0.045, max: 0.096, about: 'Thickness of each sticky strand.' },
    spread: { default: 0.42, min: 0.25, max: 0.49, about: 'Separation of the outer streams from the middle.' },
    bend: { default: 0.058, min: 0.015, max: 0.098, about: 'Sideways meander of the resin along the grain.' },
    flow: { default: 1.43, min: 0.85, max: 1.72, about: 'Seconds for the longest stream to reach its full length.' },
    pool: { default: 0.16, min: 0.105, max: 0.2, about: 'Radius of the spreading bead at each tip.' },
    pulse: { default: 0.52, min: 0.1, max: 1, about: 'Depth of the slow light pulse inside the sap.' },
    bubbles: { default: 4, min: 1, max: 7, about: 'Air bubbles caught inside each stream.' },
  },
  variants: {
    amberPuddles: {
      about: 'Broad pools of amber resin pulse with light on the forest floor.',
      colors: ['#ff9a13', '#9f3807', '#ffe43c', '#fff8b6'],
      params: { run: 0, pool: 0.2, pulse: 1, spread: 0.44, width: 0.09 },
    },
    quicksilver: {
      about: 'Thin blue streaks race down the grain of a frozen tree.',
      colors: ['#58dfff', '#243990', '#92ffec'], params: { width: 0.046, flow: 0.86, bend: 0.02, pool: 0.11 },
    },
    crimsonGum: {
      about: 'Heavy crimson gum gathers in short curling runs on a wounded stem.',
      colors: ['#e72343', '#741332', '#ff9265'], params: { run: 0.63, width: 0.094, bend: 0.096, flow: 1.71 },
    },
    icing: {
      about: 'Thick pink sugar icing creeps down slowly in fat glossy ribbons with rounded beads.',
      colors: ['#ffc0da', '#f285b2', '#ffffff', '#ffffff'],
      params: { run: 1.02, width: 0.096, spread: 0.39, bend: 0.02, flow: 1.72, pool: 0.2, pulse: 0.1, bubbles: 1 },
      parts: { radiance: { off: true } },
      glow: 0.3,
    },
    varnish: {
      about: 'A clear glossy varnish runs down the surface in sleek wet streaks with bright white glints.',
      colors: ['#c6efff', '#4e9cc8', '#ffffff', '#ffffff'],
      params: { run: 1.04, width: 0.047, spread: 0.47, bend: 0.018, flow: 1.62, pool: 0.11, pulse: 0.14, bubbles: 1 },
      parts: { radiance: { off: true } },
      glow: 0.24,
    },
  },
  build(fx) { draw(fx, false); },
  reduced(fx) { draw(fx, true); },
});
