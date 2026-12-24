import { bump, clamp01, defineEffect, ease, fade, keys } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { washCar } from '../../shapes/wash-car.ts';

type Params = 'strips' | 'length' | 'width' | 'swing' | 'wave' | 'whip' | 'spray' | 'mist';

const DURATION = 1.8;
// The bay: a rail at RAIL_Y over a strip row spanning -ROW_HALF..ROW_HALF, standing on GROUND_Y.
const RAIL_Y = 1.36;
const ROW_HALF = 1.3;
const POST_X = 1.46;
const GROUND_Y = -1.5;
// The car passed in side view: its quad half-size, its centre line and how far its nose and tail reach from centre.
const CAR_HW = 0.943;
const CAR_HH = 0.655;
const CAR_Y = -0.871;
const CAR_FRONT = 0.9;
// When the car starts rolling and when the whole curtain has faded away inside the duration.
const T0 = 0.16;
const FADE_T0 = 1.5;
const FADE_T1 = 1.72;
const FADE_U0 = FADE_T0 / DURATION;
const FADE_U1 = FADE_T1 / DURATION;

/** How hard one strip is pushed at `tau` seconds from the moment the car passes it: fast rise, then a damped whip. */
function push(tau: number, whip: number): number {
  if (tau <= -0.14) return 0;
  if (tau < 0) return ease.outCubic((tau + 0.14) / 0.14);
  const damp = Math.exp(-(4.2 - 1.0 * whip) * tau);
  return damp * Math.cos(tau * (7.0 + 1.0 * whip));
}

/**
 * A car rolls through a row of hanging wash strips: the strips bend back in a ripple from left to right, whip over
 * the roof and spring back while droplets and mist flick off them. `calm` is the reduced-motion build: the same
 * ripple and car, with softer flutter and no wild spring-back.
 */
function curtains(fx: Fx<Params>, calm: boolean): void {
  const { length: rawLen, width: rawWid, swing, wave, spray, mist } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const L = rawLen * (1 + 0.04 * (k - 1));
  const W = rawWid * (1 + 0.06 * (k - 1));
  const whip = calm ? Math.min(fx.p.whip, 0.4) : fx.p.whip;
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const fadeOut = keys([0, 1], [FADE_U0, 1], [FADE_U1, 0]);

  // The car travels from left of the row (nose at the first strip) to right of it at V units a second, so the bend
  // ripple crosses the row in exactly `wave` seconds.
  const V = (2 * ROW_HALF) / wave;
  const xStart = -(ROW_HALF + CAR_FRONT);
  const xEnd = ROW_HALF + CAR_FRONT;
  const carDur = T0 + (xEnd - xStart) / V;
  const carX = (t: number): number => xStart + V * Math.max(0, t - T0);

  // ---- 1. The car, a side-profile silhouette rolling behind the strips from the left post to the right edge.
  fx.shape(washCar, {
    name: 'car', dur: carDur, pos: (u) => [carX(u * carDur), CAR_Y], size: [CAR_HW, CAR_HH],
    color: 'primary', color2: 'secondary', color3: 'accent', glow: soft ? 0.14 : 0,
    alpha: keys([0, 1], [Math.max(0.05, (carDur - 0.18) / carDur), 1], [1, 0]),
    p: { roof: 0.82, wheel: 0.31 },
  });

  // ---- 2. The wash bay frame: a rail over the row and a post at each end, standing on the wet floor.
  fx.ribbon({
    name: 'bay', dur: DURATION, segments: 6, width: 0.16 * (1 + 0.15 * (k - 1)), taper: () => 1, glow: soft ? 0.22 : 0,
    color: ['primary', 'secondary', 'primary'], alpha: fadeOut,
    path: (s) => [-POST_X - 0.28 + s * (2 * POST_X + 0.56), RAIL_Y + 0.02],
  });
  for (const side of [-1, 1]) {
    fx.ribbon({
      name: 'bay', dur: DURATION, segments: 4, width: 0.13 * (1 + 0.15 * (k - 1)), taper: () => 1, glow: soft ? 0.2 : 0,
      color: ['secondary', 'primary', 'secondary'], alpha: fadeOut,
      path: (s) => [side * POST_X, GROUND_Y + s * (RAIL_Y + 0.02 - GROUND_Y)],
    });
  }

  // ---- 3. The hanging wash strips: one ribbon each, bending back in a ripple as the car front reaches them.
  const n = Math.max(3, Math.round(fx.p.strips * fx.intensity));
  for (let i = 0; i < n; i += 1) {
    const f = n > 1 ? i / (n - 1) : 0.5;
    const x0 = -ROW_HALF + f * 2 * ROW_HALF + fx.rand.range(-0.025, 0.025);
    const phase = fx.rand.angle();
    const myL = L * fx.rand.range(0.95, 1.05);
    const myW = W * fx.rand.range(0.9, 1.1);
    // Peak bend when the car's roof is just under the strip, so the ripple follows the nose.
    const tPeak = T0 + (x0 + ROW_HALF + CAR_FRONT - 0.45) / V;
    const path = (s: number, u: number): Vec2 => {
      const t = u * DURATION;
      const p = push(t - tPeak, whip);
      const dx = swing * p;
      const bend = dx * s ** 1.65;
      const flutAmp = (0.025 + 0.04 * whip) * (0.25 + 0.75 * Math.min(1, Math.abs(p)));
      const flut = flutAmp * Math.sin(s * 5.4 - t * (10 + 2.5 * whip) + phase) * s;
      const idle = 0.024 * Math.sin(t * 2.1 + phase) * s;
      const lift = 0.45 * (dx / myL) ** 2;
      const y = RAIL_Y - myL * s * (1 - lift * s);
      return [x0 + bend + flut + idle, y];
    };
    fx.ribbon({
      name: 'curtain', dur: DURATION, segments: 16, path,
      width: () => myW, taper: (s) => 1 - 0.1 * s,
      color: ['secondary', 'primary', 'accent'], alpha: fadeOut, glow: soft ? 0.16 : 0,
    });
  }

  // ---- 4. Water droplets flicked off the whipping strips, flying ahead of the car and raining back down.
  const dropScale = flat ? 0.7 / Math.sqrt(fx.look.chunk) : 1;
  fx.sprites({
    name: 'spray', sprite: 'mote', at: T0 + 0.06, count: Math.max(0, spray * fx.intensity), emit: 1.15 * wave,
    life: [0.32, 0.55], from: { shape: 'box', w: 2 * ROW_HALF, h: 0.9, at: [0, RAIL_Y - L * 0.5] },
    dir: 0.35, spread: 1.5, speed: [1.1, 2.7], gravity: 5.5, drag: 0.9,
    size: [0.055 * dropScale, 0.11 * dropScale], aspect: [1.0, 1.5], rot: 'velocity',
    color: ['core', 'primary', 'accent'], alphaOver: fade(0.05, 0.45), glow: soft ? 0.85 : 0,
  });

  // ---- 5. Wet mist hanging in the bay and drifting up behind the strips.
  const wispScale = flat ? 0.68 / Math.sqrt(fx.look.chunk) : 1.05;
  fx.sprites({
    name: 'mist', sprite: 'puff', at: T0 + 0.04, count: Math.max(0, mist * fx.intensity), emit: 1.05 * wave,
    life: [0.38, 0.62], from: { shape: 'box', w: 2 * ROW_HALF, h: 0.85, at: [0, RAIL_Y - L * 0.42] },
    dir: Math.PI / 2, spread: 1.7, speed: [0.15, 0.55], drag: 1.6, gravity: -0.9,
    size: [0.16 * wispScale, 0.32 * wispScale], sizeOver: bump(0.35),
    color: ['primary', 'secondary', 'accent'], alpha: soft ? 0.42 : 1, alphaOver: fade(0.12, 0.45),
    glow: soft ? 0.15 : 0,
  });

  // ---- 6. The wet push: approach whoosh, splash through the strips, water settling, and a stray drip.
  fx.sound('whoosh', { at: T0, pitch: 0.8, volume: 0.35 });
  fx.sound('splash', { at: T0 + 0.25 * wave, pitch: 1.1, volume: 0.5 });
  fx.sound('water', { at: T0 + 0.7 * wave, pitch: 1.15, volume: 0.45 });
  fx.sound('drip', { at: clamp01(0.55 + 0.5 * wave) * DURATION * 0.72, pitch: 1.2, volume: 0.3 });
}

export default defineEffect({
  id: 'vehicle.car-wash-curtains',
  title: 'Car wash curtain ripple',
  category: 'vehicle',
  use: 'A car rolls through a car wash bay and the hanging wash strips bend back in a ripple and spring back with a flick of water. Play it across the bay opening as a vehicle drives through.',
  find: {
    en: ['car wash curtains', 'wash curtain ripple', 'hanging wash strips', 'car wash bay', 'strip curtain', 'car wash brushes', 'curtain strips bend back'],
    zh: ['洗车帘', '洗车房', '洗车条', '洗车门帘', '帘子后摆', '洗车通道'],
  },
  events: ['water.splash', 'dash'],
  timing: 'once',
  duration: DURATION,
  extent: 3.2,
  kind: 'strips',
  objects: ['car', 'bay'],
  params: {
    strips: { default: 9, min: 5, max: 12, about: 'Number of hanging wash strips across the bay; rounded to a whole number.' },
    length: { default: 2.05, min: 1.3, max: 2.75, about: 'How long each wash strip hangs from the rail, in units.' },
    width: { default: 0.22, min: 0.12, max: 0.34, about: 'Width of each hanging wash strip, in units.' },
    swing: { default: 1.25, min: 0.5, max: 1.8, about: 'How far the strips bend back as the car pushes through, in units.' },
    wave: { default: 0.55, min: 0.28, max: 0.78, about: 'Seconds the bend ripple takes to cross the whole row of strips.' },
    whip: { default: 1, min: 0.2, max: 2, about: 'How strongly and how long the strips whip and flutter as they spring back.' },
    spray: { default: 28, min: 0, max: 56, about: 'How many water droplets flick off the strips; 0 for none.' },
    mist: { default: 12, min: 0, max: 26, about: 'How many mist puffs drift up through the bay; 0 for none.' },
  },
  variants: {
    quick: {
      about: 'A quick flick for a fast car: a short row of narrow strips snapping back in a snappy wave with a modest splash.',
      params: { strips: 7, length: 1.75, width: 0.18, swing: 1.0, wave: 0.3, whip: 1.3, spray: 20, mist: 8 },
      speed: 1.15,
    },
    heavy: {
      about: 'A slow bruising push for a big truck: a dense row of long, wide strips bending far back through thick spray and mist.',
      params: { strips: 12, length: 2.6, width: 0.32, swing: 1.65, wave: 0.75, whip: 1.4, spray: 52, mist: 24 },
      speed: 0.95,
    },
    soak: {
      about: 'A drenched wash in cold blue: heavy mist and a dense shower of droplets flying off the bending strips.',
      colors: ['#25b4ff', '#0b4a9e', '#c8f4ff', '#ffffff'],
      params: { spray: 54, mist: 26, swing: 1.3, whip: 1.2 },
    },
    dry: {
      about: 'A mostly dry brush: the strips ripple back with only a few stray droplets and no mist at all.',
      params: { spray: 6, whip: 0.7, swing: 1.0 },
      parts: { mist: { off: true } },
    },
    mini: {
      about: 'A small compact bay: a short, narrow curtain rippling fast with a light splash.',
      params: { strips: 6, length: 1.5, width: 0.16, swing: 0.9, wave: 0.35, whip: 0.8, spray: 14, mist: 6 },
      scale: 0.7,
      speed: 1.1,
    },
    cloth: {
      about: 'Bare hanging cloth strips on their own, with no car or bay and no water, flicking up hard in warm fabric dyes.',
      objects: false,
      colors: ['#e0b06a', '#9b4f2c', '#fbeccb', '#ffffff'],
      params: { strips: 8, length: 1.55, width: 0.32, swing: 1.8, wave: 0.45, whip: 1.8, spray: 0, mist: 0 },
      parts: { spray: { off: true }, mist: { off: true } },
      sounds: { splash: false, water: false, drip: false },
    },
  },
  build(fx) {
    curtains(fx, false);
  },
  reduced(fx) {
    curtains(fx, true);
  },
});
