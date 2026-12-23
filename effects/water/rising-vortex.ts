import { defineEffect, ease, fade, fall, keys } from '../../core/index.ts';
import { liftedTide } from '../../shapes/lifted-tide.ts';

type Builder = Parameters<Parameters<typeof defineEffect>[0]['build']>[0];
const duration = 2.4;

function spout(fx: Builder, calm: boolean) {
  const { radius, height, turns, speed, sway, fullness, foam, power, spray } = fx.p as Record<
    'radius' | 'height' | 'turns' | 'speed' | 'sway' | 'fullness' | 'foam' | 'power' | 'spray', number
  >;
  const k = Math.sqrt(fx.intensity);
  const size = 2 * k;
  const end = keys([0, 0], [0.08, 0.65], [0.19, 1], [0.76, 1], [0.87, 0.88], [0.96, 0]);
  const fill = keys([0, 0.02], [0.08, 0.26], [0.24, 0.76], [0.39, 1], [0.8, 1], [0.95, 0.81]);
  const surface = {
    radius: radius / 2, height: height / 2, turns, fullness, foam, power,
    sway: sway * (calm ? 0.22 : 0.5),
    phase: (u: number) => speed * (calm ? 0.09 : 1) * (u * 1.2 - u*u*0.2),
    top: (u: number) => calm ? 0.95 : fill(u),
    base: (u: number) => calm ? 0 : 0.76 * ease.outCubic(Math.max(0, (u-0.74)/0.26)),
    pulse: (u: number) => calm ? 0.54 : (u-0.22)*1.9,
  };
  const body = { dur: duration, size: (u: number) => size * end(u) };
  fx.shape(liftedTide, {
    ...body, name: 'undertow', color: 'secondary', color2: 'accent', color3: 'primary',
    p: { ...surface, face: 0 }, glow: 0.04,
  });
  fx.shape(liftedTide, {
    ...body, name: 'waves', color: 'secondary', color2: 'primary', color3: 'accent',
    p: { ...surface, face: 1 }, glow: 0.13,
  });
  fx.shape(liftedTide, {
    ...body, name: 'foam', color: 'accent', color2: 'core',
    p: { ...surface, face: 2 }, glow: 0.32,
  });
  fx.shape(liftedTide, {
    ...body, name: 'pulse', color: 'core', color2: 'accent',
    p: { ...surface, face: 3 }, glow: 0.86, alpha: fade(0.15, 0.76),
  });
  fx.sprites({
    name: 'spray', sprite: 'mote', at: 0.45, count: spray*fx.intensity, emit: 1.03,
    dir: Math.PI / 2, spread: 1.3, speed: calm ? [0.7, 1.5] : [2.5, 4.25], gravity: 6.3,
    life: [0.35, 0.69], size: [0.038, 0.089], aspect: [1, 1.7], sizeOver: fall(1, ease.in),
    color: ['primary', 'accent', 'core'], glow: 0.36,
  });
  fx.sound('rise', { pitch: 0.78, volume: 0.45 });
  fx.sound('pop', { at: 1.74, pitch: 0.73, volume: 0.24 });
}

export default defineEffect({
  id: 'water.rising-vortex',
  title: 'Rising water vortex',
  category: 'water',
  use: 'Place at the waist of a waterspout as foaming currents spiral up into a wide open crown.',
  find: {
    en: ['rising water vortex layers', 'waterspout', 'water tornado', 'spiraling tidal column', 'upward whirlpool', 'stacked waves'],
    zh: ['上升的分层水旋涡', '水龙卷', '螺旋水柱', '层叠浪花'],
  },
  events: ['spell.cast'],
  timing: 'once', duration, elemental: true,
  extent: 2.1, extentMax: 2.4, kind: 'vortex', objects: [],
  params: {
    radius: { default: 1.38, min: 0.95, max: 1.56, about: 'Radius of the open crown in units.' },
    height: { default: 2.85, min: 2.2, max: 3.04, about: 'Distance from the foot to the lip in units.' },
    turns: { default: 4.5, min: 3, max: 6, about: 'Number of overlapping wave turns on the column.' },
    speed: { default: 4.7, min: 2.2, max: 6.5, about: 'How many crests travel through the throat during the rise.' },
    sway: { default: 0.19, min: 0.04, max: 0.26, about: 'Sideways travel of the curling lip in units.' },
    fullness: { default: 0.78, min: 0.56, max: 0.95, about: 'Fraction of each turn filled by the front sheet of water.' },
    foam: { default: 0.068, min: 0.036, max: 0.11, about: 'Thickness of the breaking whitecaps.' },
    power: { default: 0.42, min: 0.24, max: 1.8, about: 'Width and reach of the light climbing the spout.' },
    spray: { default: 40, min: 12, max: 65, about: 'Number of droplets spun off at the waist.' },
  },
  variants: {
    risingPulse: {
      about: 'A bright golden pulse climbs a deep blue vortex to signal a charge.',
      colors: ['#2764c4', '#182960', '#40c4ec'], parts: { pulse: { colors: { core: '#fffed2', accent: '#ffb638' } } },
      params: { power: 1.8, spray: 16, turns: 4, fullness: 0.91, speed: 3.2 },
    },
    seaGlass: {
      about: 'A quiet, slender green spout rises slowly with long open spaces between waves.',
      colors: ['#29c79a', '#146776', '#a0feda'], speed: 0.76,
      params: { radius: 0.96, speed: 2.5, turns: 3.1, fullness: 0.59, spray: 14 },
    },
    breaker: {
      about: 'A short, wide whitewater funnel churns quickly for a close-range surge.',
      speed: 1.32, params: { radius: 1.55, height: 2.28, turns: 5.5, spray: 64, speed: 6.3, foam: 0.11 },
    },
    paleHover: {
      about: 'A pale near-white funnel hangs clear above the sea and turns slowly with barely a sway.',
      speed: 0.8, colors: ['#c6dde8', '#8fb3c6', '#eaf5f9', '#ffffff'], saturation: 0.8,
      parts: {
        undertow: { offset: [0, 0.46] },
        waves: { offset: [0, 0.46] },
        foam: { offset: [0, 0.46], colors: { accent: '#f1fafd', core: '#ffffff' } },
        pulse: { offset: [0, 0.46], colors: { core: '#f4fdff', accent: '#cfe8f2' } },
        spray: { offset: [0, 0.46], colors: ['#e6f4fa', '#bcd9e7', '#ffffff'], glow: 0.22 },
      },
      params: { radius: 0.98, height: 2.85, turns: 3.6, speed: 2.6, sway: 0.04, fullness: 0.93, foam: 0.042, power: 0.28, spray: 20 },
    },
    glassPitcher: {
      about: 'Clear aqua water coils tightly up a tall, slender glass column with a steady swirl and fine foam.',
      colors: ['#7fe0f0', '#2f86b0', '#e8fbff'],
      speed: 0.88,
      params: { radius: 0.95, height: 3.04, turns: 6, speed: 3, sway: 0.04, fullness: 0.56, foam: 0.036, power: 0.36, spray: 12 },
      parts: { undertow: { opacity: 0.55, colors: ['#bfeef6', '#6fbad0', '#e8fbff'] }, spray: { size: 0.72, glow: 0.24 } },
    },
    milkFroth: {
      about: 'A tall, thick column of warm white milk froth rises slowly with heavy cream foam and a dense spray of white droplets.',
      colors: ['#faf3e6', '#c9b795', '#ffffff', '#fffaf0'],
      saturation: 0.9,
      speed: 0.9,
      parts: {
        foam: { size: 1.35, glow: 0.45, colors: { accent: '#ffffff', core: '#fffdf6' } },
        pulse: { size: 0.85, glow: 0.5, colors: { core: '#fff8e8', accent: '#f2e4c4' } },
        spray: { size: 1.35, glow: 0.4, colors: ['#fffdf8', '#d9ccb4', '#ffffff'] },
      },
      params: { radius: 1.28, height: 3.04, turns: 5.4, speed: 3.9, sway: 0.13, fullness: 0.95, foam: 0.11, power: 0.3, spray: 64 },
    },
  },
  build(fx) { spout(fx, false); },
  reduced(fx) { spout(fx, true); },
});
