import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { mobileCord, mobileCrib, mobileHoop, mobileMoon, mobileShine } from '../../shapes/moon-mobile.ts';

type Params = 'count' | 'radius' | 'tilt' | 'moonSize' | 'phase' | 'drop' | 'beats' | 'unison' | 'bars' | 'cribWidth';
const period = 6;

function mobile(fx: Fx<Params>, calm: boolean) {
  const p = fx.p;
  const k = Math.sqrt(fx.intensity);
  const count = Math.round(p.count);
  const start = fx.rand.next() * TAU;
  const close = { size: keys([0, 1], [0.16, 0.94], [0.55, 0.24], [0.81, 0]) };
  const layer = { dur: period, close, glow: 0 };
  const hub = 1.29;
  const depth = p.radius * p.tilt;
  const cribDepth = 0.42 * k;
  for (const z of [-cribDepth, cribDepth]) {
    fx.shape(mobileCrib, {
      ...layer, name: 'crib', pos: [0, -1.29 * k, z], facing: 'upright', size: [p.cribWidth * k, 0.94 * k],
      color: 'primary', color2: 'secondary', color3: 'accent', p: { bars: Math.round(p.bars) },
    });
  }
  fx.shape(mobileHoop, {
    ...layer, name: 'hoop', pos: [0, (hub + 0.24 * p.radius) * k, 0], facing: 'upright', size: [1.12 * p.radius * k, p.radius * k],
    color: 'secondary', color2: 'primary', color3: 'accent', p: { depth: p.tilt },
  });
  const turn = (u: number) => start + (calm ? 0 : TAU * u);
  const panel = depth + 0.5 * p.drop + 0.16;
  fx.shape(mobileCord, {
    ...layer, name: 'threads', close: { size: keys([0, 1], [0.14, 0.82], [0.29, 0]) },
    pos: [0, (hub - 0.5 * p.drop) * k, 0], facing: 'upright', size: [(p.radius + 0.18) * k, panel * k],
    color: 'primary', color2: 'accent',
    p: { count, angle: turn, radius: p.radius / panel, depth: depth / panel, drop: p.drop / panel, thickness: 0.022 / panel },
  });
  for (let i = 0; i < count; i++) {
    const offset = TAU * i / count;
    const angle = (u: number) => turn(u) + offset;
    const beat = (u: number) => Math.cos(TAU * u * (calm ? 1 : Math.round(p.beats)) + offset * (1 - p.unison));
    const lit = (u: number) => 0.5 + (calm ? 0.13 : 0.5) * beat(u);
    const x = (u: number) => k * p.radius * Math.cos(angle(u));
    const y = (u: number) => k * (hub + depth * Math.sin(angle(u)));
    const rayPos = (u: number): [number, number, number] => [x(u), y(u) - k * p.drop, -0.02];
    const moonPos = (u: number): [number, number, number] => [x(u), y(u) - k * p.drop, 0.02];
    const size = (u: number) => p.moonSize * k * (0.94 - 0.13 * Math.sin(angle(u)) + 0.12 * lit(u));
    const rot = (u: number) => 0.32 + 0.23 * Math.sin(angle(u) * 2) + i % 2 * 2.15;
    fx.shape(mobileShine, {
      ...layer, name: 'rays', pos: rayPos, facing: 'upright', size: u => size(u) * 2.06, rot: u => rot(u) * 0.32,
      color: 'primary', color2: 'accent', glow: 0.72, p: { lit },
    });
    fx.shape(mobileMoon, {
      ...layer, name: 'moons', pos: moonPos, facing: 'upright', size, rot,
      color: i % 2 ? 'primary' : 'accent', color2: 'secondary', color3: 'core', p: { phase: p.phase, lit },
    });
  }
  fx.sound('sparkle', { pitch: 0.68, volume: 0.16 });
}

export default defineEffect({
  id: 'ambient.moon-mobile',
  title: 'Glowing moons orbit a crib',
  category: 'ambient',
  use: 'Place between a crib and its hanging mobile to mark a sleeping spot with gently turning crescent nightlights.',
  find: {
    en: ['glowing moons orbit crib', 'moon mobile', 'nursery nightlight', 'crescent moons above cradle', 'spinning baby mobile'],
    zh: ['发光月亮环绕婴儿床', '月亮床铃', '摇篮上方的弯月', '旋转月亮小夜灯'],
  },
  events: ['debuff.sleep'],
  timing: 'loop', duration: period, release: 0.72,
  extent: 2.46, extentMax: 2.95,
  kind: 'orbit', objects: ['crib', 'hoop', 'threads'],
  params: {
    count: { default: 3, min: 2, max: 5, about: 'Number of crescent lights on the mobile.' },
    radius: { default: 1.26, min: 1, max: 1.58, about: 'Distance from the spindle to each thread.' },
    tilt: { default: 0.27, min: 0.17, max: 0.35, about: 'Depth of the orbit seen from above.' },
    moonSize: { default: 0.41, min: 0.29, max: 0.49, about: 'Size of the hanging moons and their beams.' },
    phase: { default: 0.51, min: 0.32, max: 0.83, about: 'Thickness of the illuminated crescent.' },
    drop: { default: 0.86, min: 0.71, max: 1.04, about: 'Length from the hoop down to each moon centre.' },
    beats: { default: 2, min: 1, max: 5, about: 'Number of brightness pulses in one revolution.' },
    unison: { default: 0.2, min: 0, max: 1, about: 'At zero the light travels around the hoop; at one all moons brighten together.' },
    bars: { default: 7, min: 4, max: 10, about: 'Number of uprights along the front rail.' },
    cribWidth: { default: 1.76, min: 1.4, max: 2.08, about: 'Half width of the crib and bedding.' },
  },
  variants: {
    inSync: {
      about: 'Four free-floating moons glow in unison without the nursery furniture.',
      objects: false, colors: ['#77bcff', '#8651de', '#ffe990'],
      params: { count: 4, unison: 1, beats: 3, tilt: 0.35, radius: 1.48, drop: 1.04, moonSize: 0.47 },
    },
    lullaby: {
      about: 'Two large peach crescents take a slow turn over a small cot at bedtime.',
      speed: 0.65, colors: ['#ffab78', '#96527b', '#ffdc9a'],
      params: { count: 2, phase: 0.74, moonSize: 0.49, bars: 5, beats: 1, cribWidth: 1.51 },
    },
    starParade: {
      about: 'Five slender mint moons chase a ripple of light around a wide hoop.',
      colors: ['#48d6b0', '#4166b8', '#e4ffab'],
      params: { count: 5, radius: 1.48, moonSize: 0.31, phase: 0.38, unison: 0, beats: 4 },
    },
  },
  build(fx) { mobile(fx, false); },
  reduced(fx) { mobile(fx, true); },
});
