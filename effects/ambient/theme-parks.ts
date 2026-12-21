import { bump, defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { liftCars, liftChain, liftRail } from '../../shapes/ambient-chainlift.ts';

type Param = 'liftAngle' | 'railLen' | 'cars' | 'clicks' | 'carSize' | 'linkSize' | 'lightUp' | 'sparks';

/** One cycle: the train moves up by exactly one car spacing, in `clicks` ticks. A whole number of 1/3 s. */
const PERIOD = 3;
const RELEASE = 0.6;
/** Half-width of the rail and the room under it for posts, in units. */
const RAIL = 0.12;
const DROP = 0.55;

function lift(fx: Fx<Param>): void {
  const { cars: count, clicks: ticks, liftAngle: a, railLen: RL, linkSize, carSize, lightUp, sparks } = fx.p as Record<Param, number>;
  const cars = Math.round(count);
  const clicks = Math.round(ticks);
  const sp = RL / cars;
  const link = 0.09 * linkSize;
  const carL = 0.4 * sp * carSize;
  const carH = 0.5 * carL;
  const ride = RAIL + 2 * link + 1.4 * carH;
  // The incline starts at (0, 0) in these working units and climbs to (dx, dy); the quad is put round it.
  const dx = RL * Math.cos(a);
  const dy = RL * Math.sin(a);
  const xlo = -0.4, xhi = dx + 0.4, ylo = -DROP, yhi = dy + ride + carH + 0.4;
  const S = (Math.max(xhi - xlo, yhi - ylo) / 2) * 1.08;
  const cx = (xlo + xhi) / 2, cy = (ylo + yhi) / 2;
  const layout = { x0: -cx / S, y0: -cy / S, ang: a, len: RL / S };
  const shrink = { size: keys([0, 1], [0.5, 1], [0.8, 0]) };

  const span = Math.min(0.24, carH * 0.95);
  const railParams = { ...layout, railw: RAIL / S, post: 0.8 / S, ybot: (-DROP - cy) / S };
  // Two lines of posts support a beam spanning the train's wheel gauge.
  for (let i = -2; i <= 2; i++) {
    fx.shape(liftRail, {
      name: 'rail', size: S, facing: 'upright', pos: [0, 0, i * span / 2],
      color: 'secondary', color2: 'accent', glow: i === 2 ? 0.3 : 0,
      p: { ...railParams, beam: Math.abs(i) === 2 ? 0 : 1 }, close: shrink,
    });
  }
  fx.shape(liftChain, {
    name: 'chain', facing: 'upright', pos: [0, 0, 0], size: S, color: 'primary', color2: 'core', color3: 'accent', glow: 0.6,
    p: { ...layout, clicks, pitch: sp / clicks / S, off: (RAIL + link) / S, linkh: link / S, lit: 1 }, close: shrink,
  });
  // The side panels carry the glass and wheels. Inset body slices share the exact stepped clock.
  for (let i = -3; i <= 3; i++) {
    const shell = Math.abs(i) === 3;
    fx.shape(liftCars, {
      name: 'cars', size: S, facing: 'upright', pos: [0, 0, i * span / 3],
      color: 'primary', color2: 'accent', color3: 'core', glow: i === 3 ? 0.6 : 0,
      p: { ...layout, clicks, cars, cl: carL / S, ch: carH / S, lift: ride / S, lit: lightUp, shell: shell ? 1 : 0 }, close: shrink,
    });
  }

  // Sparks knocked off the chain as it clicks, falling.
  const spray = fx.rand.range(0.85, 1.15);
  if (sparks > 0) {
    fx.sprites({
      name: 'sparks', sprite: 'spark', rate: sparks * fx.intensity, life: [0.3, 0.5],
      depthOffset: (p) => (p.r[3]! - 0.5) * spray * (span + p.u * 1.2),
      from: { shape: 'line', from: [-cx, -cy + 0.1], to: [dx - cx, dy - cy + 0.1] }, speed: [0.3, 1.2], gravity: 4,
      size: [0.04, 0.07], aspect: [1.5, 2.5], sizeOver: bump(0.3), color: ['core', 'accent'], glow: 1, close: { size: keys([0, 1], [0.4, 0]) },
    });
  }
  fx.light({
    name: 'crest', color: 'core', radius: 1.2 + 0.2 * RL, pos: [dx - cx, dy - cy + ride], intensity: (u) => 0.5 + 0.3 * Math.sin(u * TAU) * lightUp,
  });
  for (let k = 0; k < clicks; k++) fx.sound('pop', { at: ((k + 0.7) / clicks) * PERIOD, volume: 0.25 });
}

export default defineEffect({
  id: 'ambient.theme-parks',
  title: 'Chain lift',
  category: 'ambient',
  kind: 'wave',
  use: 'An amusement-park ride: a train of cars ticks up a steep chain lift while the chain links flash past. Play it in the middle of the incline and stop it when the ride ends.',
  find: {
    en: ['chain lift', 'roller coaster', 'coaster lift hill', 'amusement park ride', 'theme park', 'train of cars', 'ticking chain', 'fairground ride'],
    zh: ['过山车', '链条提升', '游乐园', '游乐设施', '爬坡链条'],
  },
  events: ['ambient.dust'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.3,
  extent: 2.6,
  extentMax: 3.4,
  params: {
    liftAngle: { default: 0.75, min: 0.35, max: 1.1, about: 'How steep the incline is, in radians: 0.35 is a gentle slope, 1.1 nearly a wall.' },
    railLen: { default: 4, min: 2.5, max: 6, about: 'Length of the incline in units.' },
    cars: { default: 4, min: 2, max: 6, about: 'How many cars are on the incline at once; rounded to a whole number.' },
    clicks: { default: 3, min: 2, max: 6, about: 'Ticks of the chain in one cycle: few is a slow heavy climb, many a fast rattle. Rounded to a whole number.' },
    carSize: { default: 1, min: 0.6, max: 1.2, about: 'Size of each car along the rail.' },
    linkSize: { default: 1, min: 0.6, max: 1.6, about: 'Thickness of the chain links.' },
    lightUp: { default: 0.8, min: 0, max: 1, about: 'How bright each car glows as it nears the crest; 0 for none.' },
    sparks: { default: 6, min: 0, max: 14, about: 'Sparks knocked off the chain per second; 0 for none.' },
  },
  variants: {
    night: {
      about: 'A night ride: warm lamp colours, cars that blaze as they reach the crest and plenty of sparks.',
      colors: ['#ffb02e', '#ffe27a', '#6a3d1a', '#fff6d6'], params: { lightUp: 1, sparks: 12 },
    },
    kiddie: {
      about: 'A children\'s ride: a short gentle slope with six small bright cars.',
      colors: ['#ff5ea8', '#3ec7ff', '#ffd93d', '#ffffff'], params: { liftAngle: 0.4, railLen: 3, cars: 6, carSize: 0.8, clicks: 4 },
    },
    steep: {
      about: 'A huge steep lift hill: a near-vertical climb of three heavy cars and slow loud clicks.',
      params: { liftAngle: 1.05, railLen: 5.5, cars: 3, clicks: 2, linkSize: 1.5, carSize: 1.1 },
    },
    rusty: {
      about: 'An old rusty coaster: dull orange steel, dim cars and no sparks.',
      colors: ['#b5651d', '#d9a066', '#5a3a1a', '#f0d9b5'], params: { lightUp: 0.2, sparks: 0, linkSize: 1.3 },
    },
  },
  build(fx) {
    lift(fx);
  },
});
