import { defineEffect, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/types.ts';
import { fairRim, carHanger, fairCar, swingWake } from '../../shapes/ferris-wheel-cabin-rocking.ts';

// Keep the axle 0.67 units above the common centre so the layers close as one.
// Rotate the artwork inside the frame, not the empty corners of its bounding box.
function ride(calm: boolean) {
  return function build(fx: Fx) {
    const { width, height, drop, swing, cadence, bulbs, panes } = fx.p as
      Record<'width' | 'height' | 'drop' | 'swing' | 'cadence' | 'bulbs' | 'panes', number>;
    const phase = fx.rand.next() * TAU;
    const offset = fx.rand.next() * TAU;
    const amplitude = swing * Math.min(1.22, Math.sqrt(fx.intensity)) * (calm ? 0.16 : 1);
    // Two passes per period. A periodic change in pace leaves the seam and its velocity continuous.
    const beat = (u: number) => TAU * u * (calm ? 1 : 2) + phase + cadence * Math.sin(TAU * u + offset);
    const rock = (u: number) => amplitude * Math.sin(beat(u));
    const close = { size: (u: number) => Math.max(0, 1 - u * 1.18) ** 2 };
    const frame = { pos: [0, -0.67] as [number, number], close, glow: 0 };
    const reach = drop + height;
    const wakeBox = Math.max(1.85, reach + 0.34);
    fx.shape(fairRim, {
      name: 'wheel', size: 1.95, color: 'secondary', color2: 'primary', color3: 'accent', ...frame,
      p: { bulbs: Math.round(bulbs), chase: u => offset + (calm ? 0 : TAU * u) },
    });
    fx.shape(carHanger, {
      name: 'yoke', size: 1.42, color: 'primary', color2: 'secondary', color3: 'core', ...frame,
      p: { span: width, drop, tilt: rock },
    });
    fx.shape(fairCar, {
      name: 'cabin', size: 2.35, color: 'primary', color2: 'secondary', color3: 'accent', ...frame,
      p: { span: width, drop, height, tilt: rock, panes: Math.round(panes), gleam: u => Math.sin(beat(u) - 0.35) },
    });
    fx.shape(swingWake, {
      name: 'sway', size: wakeBox, color: 'accent', color2: 'core', ...frame, glow: 0.3,
      p: { reach, box: wakeBox, tilt: rock, drift: u => Math.cos(beat(u)), arc: amplitude },
    });
    fx.sound('hit', { pitch: 1.55, volume: 0.12 });
  };
}

export default defineEffect({
  id: 'vehicle.ferris-wheel-cabin-rocking',
  title: 'Ferris wheel cabin rocking',
  category: 'vehicle',
  use: 'Place at a Ferris wheel axle pin to swing a passenger gondola as the ride starts or pauses.',
  find: {
    en: ['ferris wheel cabin rocking', 'swinging fairground gondola', 'observation wheel car sway', 'amusement ride swinging basket'],
    zh: ['摩天轮座舱摇晃', '摩天轮吊舱摆动', '游乐场吊篮晃动'],
  },
  events: ['world.quake'], timing: 'loop', duration: 4, release: 0.55,
  extent: 2.35, extentMax: 2.7, center: [0, -0.67],
  kind: 'jolt', objects: ['wheel', 'yoke', 'cabin'],
  params: {
    width: { default: 0.94, min: 0.69, max: 1.15, about: 'Half width of the passenger cabin.' },
    height: { default: 1.35, min: 1.08, max: 1.55, about: 'Depth from canopy crown to footboard.' },
    drop: { default: 0.58, min: 0.41, max: 0.8, about: 'Distance from wheel pin to canopy.' },
    swing: { default: 0.36, min: 0.12, max: 0.56, about: 'Peak tilt to either side in radians.' },
    cadence: { default: 0.46, min: 0.05, max: 0.9, about: 'Variation in rocking speed between successive swings.' },
    bulbs: { default: 15, min: 7, max: 21, about: 'Lights along the curved wheel rim.' },
    panes: { default: 3, min: 2, max: 5, about: 'Number of framed windows across the cabin.' },
  },
  variants: {
    sunset: { about: 'A broad sightseeing car sways slowly under amber lights.', speed: 0.72,
      colors: ['#f55844', '#52265c', '#ffce57'], params: { width: 1.14, panes: 5, swing: 0.19, bulbs: 19 } },
    gust: { about: 'A gust sends a little two-seat car high to each side.', speed: 1.2,
      params: { width: 0.7, panes: 2, height: 1.12, swing: 0.56, cadence: 0.82, drop: 0.79 } },
    moonlit: { about: 'A long blue glass pod hangs close to a sparsely lit rim.',
      colors: ['#5382ec', '#292463', '#87ffe2'], params: { height: 1.55, drop: 0.42, bulbs: 7, panes: 4 } },
    level: { about: 'A stabilised sightseeing gondola sways on its hangers while the cabin stays almost level.',
      speed: 0.68, intensity: 0.25,
      params: { swing: 0.12, cadence: 0.05, panes: 4 } },
  },
  build: ride(false), reduced: ride(true),
});
