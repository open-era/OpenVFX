import { defineEffect, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { carBodies, carLamps, carPools, carWave } from '../../shapes/vehicle-car-culture.ts';

type Params = 'cars' | 'length' | 'ripple' | 'lampSize' | 'beam' | 'flare' | 'blink' | 'bodies';

/** One run of the row, in seconds: a whole number of drawings in both stepped themes (12 and 15 a second). */
const PERIOD = 5;
/** When the ripple starts, in seconds into the run. */
const START = 0.25;
/** How long the ripple takes to run the row at ripple 1, in seconds. */
const SWEEP = 2.4;
/** The lights go out together over these seconds of the run, ready for it to begin again. */
const OFF_FROM = 4.55;
const OFF_TO = 4.9;
/** A car cell's height as a share of its width: room for the cabin, the lamps' flares and the pools in front. */
const HEIGHT = 0.92;

/** The row's own geometry from the parameters: pure, so every layer agrees on where the cars and the ripple are. */
function row(fx: Fx<Params>) {
  const cars = Math.round(fx.p.cars);
  const cell = fx.p.length / cars;
  const margin = Math.min(0.7 * cell, 1.3);
  const half = fx.p.length / 2 + margin;
  const high = HEIGHT * cell;
  const step = SWEEP / fx.p.ripple / Math.max(1, cars - 1);
  // Where the quad's own edge is, in the shape's height units.
  const edge = margin / high;
  return { cars, cell, margin, half, high, step, edge };
}

/** Both versions share one builder; `calm` is the reduced-motion one: no blink and no flares or wave, just the lamps coming on. */
function make(fx: Fx<Params>, calm: boolean): void {
  const g = row(fx);
  const dir = fx.rand.sign();
  const seed = fx.rand.next();
  const t0 = START + fx.rand.range(0, 0.42);
  const boost = 0.82 + 0.18 * Math.min(2, fx.intensity);
  const time = (u: number): number => u * PERIOD;
  const gone = keys([0, 0], [OFF_FROM / PERIOD, 0], [OFF_TO / PERIOD, 1], [1, 1]);
  const size: readonly [number, number] = [g.half, g.high];
  const stand = { cars: g.cars, edge: g.edge, seed };
  const sweep = { time, t0, step: g.step, gone, dir };
  // Close to zero within a third of the release so flat themes leave no ghost and the next cycle never fires during release.
  const closing = { size: keys([0, 1], [0.34, 0], [1, 0]) };
  const last = t0 + (g.cars - 1) * g.step;

  const lift = 0.35 * g.cell;

  // ---- The parked cars: front-view outlines that are there all the time.
  if (fx.p.bodies > 0) {
    fx.shape(carBodies, {
      name: 'cars', facing: 'upright', pos: [0, lift, -0.06], size, color: 'secondary', alpha: 1, close: closing, glow: 0.25,
      p: { ...stand, weight: fx.p.bodies },
    });
  }

  // ---- The pools of light on the ground, growing as each car lights.
  if (fx.p.beam > 0) {
    fx.shape(carPools, {
      name: 'pools', space: 'ground', pos: [0, 0.26 * g.cell, 0.02], size, color: 'accent', alpha: 1, glow: 0.65, close: closing,
      p: { ...stand, ...sweep, beam: fx.p.beam * boost },
    });
  }

  // ---- The headlamps, each pair coming on in turn, and their flares at the moment of switching on.
  fx.shape(carLamps, {
    name: 'lamps', facing: 'upright', pos: [0, lift, 0.04], size, color: 'primary', color2: 'core', alpha: 1, glow: 1, close: closing,
    p: { ...stand, ...sweep, size: fx.p.lampSize * boost, flick: calm ? 0 : fx.p.blink, lamps: 1, flares: 0, flare: 0 },
  });
  if (!calm && fx.p.flare > 0) {
    fx.shape(carLamps, {
      name: 'flares', facing: 'upright', pos: [0, lift, 0.1], size, color: 'primary', color2: 'core', alpha: 1, glow: 1, close: closing,
      p: { ...stand, ...sweep, size: fx.p.lampSize * boost, flick: fx.p.blink, lamps: 0, flares: 1, flare: fx.p.flare * boost },
    });
  }

  // ---- The ripple itself: a tapered light glint that runs down the row with the front of the lit cars.
  if (!calm) {
    const firstX = -fx.p.length / 2 + 0.5 * g.cell;
    const lastX = fx.p.length / 2 - 0.5 * g.cell;
    const at = (u: number): number => {
      const progress = (time(u) - t0) / Math.max(g.step * (g.cars - 1), 0.01);
      const c = Math.max(0, Math.min(1, progress));
      return dir >= 0 ? firstX + (lastX - firstX) * c : lastX - (lastX - firstX) * c;
    };
    const live = (u: number): number => {
      const t = time(u);
      return t < t0 - 0.08 ? 0 : t > last + 0.28 ? 0 : Math.min(1, (t - t0 + 0.08) / 0.18, (last + 0.28 - t) / 0.2);
    };
    fx.shape(carWave, {
      name: 'wave',
      facing: 'upright',
      size: [(u) => 0.42 * g.cell * boost * live(u), (u) => 0.52 * g.cell * boost * live(u)],
      pos: (u) => [at(u), lift + 0.05 * g.cell, 0.18],
      color: 'accent', color2: 'core', glow: 1, alpha: (u) => live(u), close: closing,
    });
  }

  for (let i = 0; i < g.cars; i += 1) fx.sound('sparkle', { at: t0 + i * g.step, volume: 0.2, pitch: 1 + 0.5 * (i / Math.max(1, g.cars - 1)) });
  fx.sound('sweep', { at: OFF_FROM, volume: 0.25, pitch: 0.7 });
}

export default defineEffect({
  id: 'vehicle.car-culture',
  title: 'Headlight row wake',
  category: 'vehicle',
  kind: 'lamprow',
  objects: ['cars'],
  use: 'A row of parked cars wakes at dusk: headlights switch on one by one along the row as a ripple of light runs down it, then all go dark and it starts again. Place it on the row.',
  find: {
    en: ['headlights', 'car park', 'parking lot', 'cars at dusk', 'row of cars', 'car meet', 'lights turning on', 'ripple of light', 'street lights', 'car culture'],
    zh: ['车灯', '停车场', '黄昏', '一排汽车', '车展', '大灯', '灯光涟漪'],
  },
  events: ['objective', 'ui.target'],
  timing: 'loop',
  duration: PERIOD,
  release: 0.6,
  extent: 5.3,
  extentMax: 7.5,
  params: {
    cars: { default: 6, min: 3, max: 10, about: 'Cars in the row. Rounded to a whole number.' },
    length: { default: 8, min: 4, max: 12, about: 'Length of the whole row in units: the same cars spread wider or packed tighter.' },
    ripple: { default: 1.2, min: 0.8, max: 2.5, about: 'How fast the ripple of light runs down the row; 2.5 lights it in under a second, 0.8 takes three.' },
    lampSize: { default: 1, min: 0.6, max: 1.8, about: 'Size of each headlamp and its bloom.' },
    beam: { default: 1, min: 0, max: 1.6, about: 'Size of the light each car throws on the ground in front of it; 0 for none.' },
    flare: { default: 1, min: 0, max: 1.6, about: 'Length of the star flare as a lamp switches on; 0 for none.' },
    blink: { default: 0.6, min: 0, max: 1, about: 'How far each lamp dips and relights as it settles, the blink of a lamp warming up; 0 is a clean switch-on.' },
    bodies: { default: 1, min: 0, max: 1.6, about: 'Thickness of the outlines of the cars; 0 draws the lights alone.' },
  },
  variants: {
    sodium: {
      about: 'Orange sodium lamps, like an old street-lit lot.',
      colors: ['#ffa830', '#8a3a00', '#ff6a1a', '#fff0c8'], params: { beam: 1.4, blink: 0.9, flare: 0.6 },
    },
    xenon: {
      about: 'Cold blue-white xenon headlights with long sharp flares, for a show of new sports cars.',
      colors: ['#bfe6ff', '#2a62c9', '#7cc4ff', '#ffffff'], params: { flare: 1.5, lampSize: 1.3, blink: 0.2 },
    },
    showroom: {
      about: 'A packed row of many cars lit in a quick ripple, for a big meet.',
      params: { cars: 10, length: 10, ripple: 2, lampSize: 0.8 },
    },
    slowRoll: {
      about: 'A short row lighting very slowly with big lamps, for a quiet moment.',
      params: { cars: 4, length: 6, ripple: 0.8, lampSize: 1.5, blink: 1 }, volume: 0.6,
    },
    mini: {
      about: 'Headlights and ground glow alone on a compact row, with no car outlines.',
      params: { cars: 5, length: 5.6, bodies: 0, beam: 1.1, lampSize: 1.6, ripple: 1.9, flare: 1.3 },
    },
    broadFlash: {
      about: 'A wide top row of bright lights flashing quickly with big flares and broad downward glow, with no car outlines.',
      colors: ['#fff9eb', '#e0a938', '#ffd269', '#ffffff'],
      speed: 2.4, intensity: 1.4, glow: 1.4,
      params: { cars: 8, length: 8.4, ripple: 2.5, lampSize: 1.8, beam: 1.6, flare: 1.6, blink: 0, bodies: 0 },
      parts: { wave: { size: 1.25, colors: '#ffffff' } },
    },
    streetLights: {
      about: 'Warm street lights along a row flickering on one by one as a linking glint connects them, with no car outlines.',
      colors: ['#ffb84d', '#703408', '#ffd98a', '#fff5d6'],
      glow: 1.15,
      params: { cars: 7, length: 8.4, ripple: 0.95, lampSize: 1.15, beam: 1.45, flare: 1.35, blink: 1, bodies: 0 },
      parts: { wave: { size: 1.35, colors: '#ffe7a8' } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
