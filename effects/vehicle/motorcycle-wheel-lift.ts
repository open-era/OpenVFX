import { defineEffect } from '../../core/index.ts';
import { asphaltStrip, frontFork, frontWheel } from '../../shapes/motorcycle-wheel-lift.ts';

function smooth(t: number): number {
  const x = Math.min(1, Math.max(0, t));
  return x * x * (3 - 2 * x);
}

export default defineEffect({
  id: 'vehicle.motorcycle-wheel-lift',
  title: 'Motorcycle front wheel lift',
  category: 'vehicle',
  use: 'Place at the front contact patch when a motorcycle accelerates into a wheelie on asphalt.',
  find: {
    en: ['motorcycle tire rising off asphalt', 'motorcycle front wheel lift', 'motorbike wheelie', 'front tyre leaving the road', 'bike fork unloading', 'wheelie takeoff'],
    zh: ['摩托车前轮离地', '摩托车翘头', '轮胎离开柏油路', '摩托车起步抬头'],
  },
  events: ['jump', 'dash'],
  timing: 'once', duration: 1.35,
  extent: 2.1, extentMax: 3.05, center: [0, 1.42],
  kind: 'jolt', objects: ['asphalt', 'wheel', 'fork'],
  params: {
    radius: { default: 0.86, min: 0.66, max: 1.03, about: 'Outside radius of the tire in game units.' },
    lift: { default: 1.05, min: 0.48, max: 1.55, about: 'Clearance between the airborne tire and the asphalt.' },
    riseTime: { default: 0.46, min: 0.28, max: 0.6, about: 'Fraction of the play spent bringing the axle up.' },
    spin: { default: 0.86, min: 0.32, max: 1.6, about: 'Wheel turns during the launch before slowing in the air.' },
    spokes: { default: 5, min: 3, max: 8, about: 'Number of swept spokes in the rim.' },
    bead: { default: 0.68, min: 0.57, max: 0.77, about: 'Rim radius as a fraction of the outer tire radius.' },
    rake: { default: 0.4, min: 0.24, max: 0.68, about: 'Initial angle of the fork back from vertical in radians.' },
    road: { default: 1.92, min: 1.42, max: 2.34, about: 'Half the length of the scrolling asphalt strip.' },
    grit: { default: 16, min: 6, max: 32, about: 'Loose flecks of grit kicked behind the contact patch.' },
  },
  variants: {
    hardLaunch: { about: 'A deep orange wheelie with a fast fork extension and a spray of gravel.',
      colors: ['#ff792c', '#524d63', '#ffd876', '#fff2c9'], params: { lift: 1.52, riseTime: 0.3, spin: 1.48, grit: 30, spokes: 3 } },
    street: { about: 'A low, clean front wheel hop on a thin street tire.',
      params: { radius: 0.73, lift: 0.52, bead: 0.76, spokes: 8, rake: 0.26, grit: 6 }, speed: 1.25 },
    cruiser: { about: 'A tall sidewall and long raked fork lift slowly over a wide strip of road.',
      colors: ['#90c6ec', '#484a65', '#fff0b3'], params: { radius: 1, bead: 0.58, rake: 0.66, riseTime: 0.59, spin: 0.38, road: 2.3 }, speed: 0.8 },
  },
  build(fx) {
    const { radius, lift, riseTime, spin, spokes, bead, rake, road, grit } = fx.p as Record<
      'radius' | 'lift' | 'riseTime' | 'spin' | 'spokes' | 'bead' | 'rake' | 'road' | 'grit', number>;
    const phase = fx.rand.angle();
    const calm = fx.reduced;
    const gap = (u: number) => smooth((u - 0.16) / riseTime);
    const open = (u: number) => (0.62 + 0.38 * smooth(u / 0.085)) * (1 - smooth((u - 0.78) / 0.19));
    const roll = (u: number) => spin * (calm ? 0.12 : 1) * u * (1.32 - 0.52 * u);
    const x = (u: number) => radius * (0.28 * gap(u) - 0.08 * (1 - gap(u)));
    const hub = (u: number): [number, number] => [x(u), radius * open(u) + lift * gap(u) * (calm ? 0.55 : 1) + radius * (1 - open(u)) * gap(u)];
    const wheelSize = (u: number) => radius * open(u);
    fx.shape(asphaltStrip, {
      name: 'asphalt', pos: [0, -0.095], size: [u => road * open(u), u => 0.39 * open(u)],
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      p: { roll: u => roll(u) * radius * 3 / road, gap, offset: u => x(u) / road },
    });
    fx.shape(frontWheel, {
      name: 'wheel', pos: hub, size: u => wheelSize(u) / 0.9,
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      p: { spin: u => phase + 2 * Math.PI * roll(u), bead, spokes: Math.round(spokes) },
    });
    fx.shape(frontFork, {
      name: 'fork', pos: hub, size: u => 1.8 * wheelSize(u),
      color: 'primary', color2: 'secondary', color3: 'core', glow: 0,
      p: { rake: u => rake + 0.26 * gap(u), travel: u => 0.13 * gap(u) - 0.09 * Math.sin(Math.PI * smooth(u / 0.21)) },
    });
    fx.sprites({
      name: 'dust', at: 0.23, emit: 0.11, sprite: 'puff', count: Math.ceil(grit * 0.55 * fx.intensity),
      from: { shape: 'point', at: [-0.08, 0.06] }, dir: 2.8, spread: 0.46,
      speed: calm ? [0.6, 1.1] : [1.3, 3.4], drag: 2.3, gravity: -0.32, life: [0.29, 0.53],
      size: [0.08, 0.16], sizeOver: u => Math.sin(Math.PI * Math.sqrt(u)),
      color: ['accent', 'primary', 'secondary'], alphaOver: u => 0.8 * (1 - u * u), glow: 0.1,
    });
    // Skim pavement chips back from the trailing edge as the contact patch unloads.
    fx.sprites({
      name: 'roadChips', at: 0.21, emit: 0.085, sprite: 'shard', count: grit * fx.intensity,
      from: { shape: 'point', at: [-0.14 * radius, 0.035] }, dir: 2.64, spread: 0.5,
      speed: calm ? [1.1, 1.8] : [2.3, 4.4], gravity: 6.4, drag: 1.25, life: [0.2, 0.43],
      size: [0.025, 0.058], aspect: [1.1, 1.85], spin: [-9, 9], sizeOver: u => 1 - u * u,
      color: ['core', 'accent', 'secondary'], glow: 0,
    });
    fx.feel({ at: 0.22, shake: 0.075 });
    fx.sound('hit', { at: 0.22, volume: 0.32, pitch: 0.74 });
  },
});
