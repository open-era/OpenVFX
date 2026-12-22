import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { cockpitGauge, cockpitPointer, cockpitTrack, flightReference } from '../../shapes/ui-orbiting-cockpit-gauge-dials.ts';

type DialParam = 'count' | 'radius' | 'dialSize' | 'divisions' | 'sweep' | 'cycles' | 'trackWidth' | 'bank';

function instruments(calm: boolean) {
  return function build(fx: Fx<DialParam>) {
    const { count, radius, dialSize, divisions, sweep, cycles, trackWidth, bank } = fx.p as Record<DialParam, number>;
    const k = Math.sqrt(fx.intensity);
    const n = Math.round(count);
    const orbit = radius * k;
    const face = orbit * dialSize;
    const start = fx.rand.range(0, TAU);
    const phase = fx.rand.range(0, TAU);
    const course = (u: number) => start - (calm ? 0.025 * Math.sin(TAU * u) : TAU * u);
    const close = { size: keys([0, 1], [0.12, 1], [0.64, 0.14], [0.76, 0], [1, 0]) };

    fx.shape(cockpitTrack, {
      name: 'orbit', size: orbit / 0.8, facing: 'upright', pos: [0, 0, -0.16 * orbit],
      color: 'secondary', color2: 'primary', color3: 'accent',
      p: { count: n, angle: course, width: trackWidth }, glow: 0.16,
      close: { size: keys([0, 1], [0.18, 0.96], [0.56, 0.25], [0.69, 0], [1, 0]) },
    });
    fx.shape(flightReference, {
      name: 'horizon', size: orbit * 0.49, facing: 'upright', pos: [0, 0, 0.26 * orbit],
      color: 'primary', color2: 'accent', color3: 'core',
      p: { bank: u => bank * (calm ? 0.12 : 1) * Math.sin(TAU * u + phase) },
      close: { size: keys([0, 1], [0.12, 0.9], [0.45, 0], [1, 0]) },
    });

    for (let i = 0; i < n; i++) {
      const offset = TAU * i / n;
      const seed = fx.rand.range(0, TAU);
      const bias = fx.rand.range(-0.34, 0.34);
      const rate = Math.round(cycles) + i % 2;
      const dialPos = (u: number): [number, number, number] => {
        const a = course(u) + offset;
        return [orbit * Math.cos(a), orbit * Math.sin(a), 0.04 * orbit];
      };
      const needlePos = (u: number): [number, number, number] => {
        const a = course(u) + offset;
        return [orbit * Math.cos(a), orbit * Math.sin(a), 0.04 * orbit + 0.18 * face];
      };
      const reading = (u: number) => {
        const t = TAU * rate * u + seed;
        const travel = 0.78 * Math.sin(t) + 0.22 * Math.sin(2 * t + phase);
        return bias + sweep * (calm ? 0.08 * travel + 0.55 * Math.sin(seed) : travel);
      };
      fx.shape(cockpitGauge, {
        name: 'dials', pos: dialPos, facing: 'upright', size: face, color: 'primary', color2: 'secondary', color3: 'accent',
        p: { divisions: Math.round(divisions) + (i % 2) * 2, limit: 1.05 + 0.19 * (i % 3),
          readout: u => 0.5 + reading(u) / 4.7 }, close, glow: 0,
      });
      fx.shape(cockpitPointer, {
        name: 'needles', pos: needlePos, facing: 'upright', size: face, rot: u => -reading(u),
        color: 'accent', color2: 'primary', color3: 'core', p: { length: 0.67 }, close, glow: 0.1,
      });
    }
    fx.sound('whoosh', { volume: 0.22, pitch: 1.36 });
    fx.sound('pop', { when: 'stop', volume: 0.18, pitch: 0.85 });
  };
}

export default defineEffect({
  id: 'ui.orbiting-cockpit-gauge-dials',
  title: 'Orbiting cockpit gauge dials',
  category: 'ui',
  use: 'Center on the flight reticle to circle it with upright cockpit instruments whose needles sweep independently.',
  find: {
    en: ['orbiting cockpit gauge dials', 'rotating flight instruments', 'aircraft HUD gauge carousel', 'orbiting analog meters', 'banking attitude indicator'],
    zh: ['环绕座舱仪表盘', '飞行仪表环绕旋转', '飞机抬头显示器', '指针式仪表组', '姿态指示器'],
  },
  events: ['ui.target'],
  timing: 'loop', duration: 6, release: 0.48,
  extent: 2.3, extentMax: 3.05,
  kind: 'rings', objects: ['dials'],
  params: {
    count: { default: 4, min: 3, max: 5, about: 'Number of instruments around the flight marker.' },
    radius: { default: 1.5, min: 1.1, max: 1.94, about: 'Distance from the center to each instrument pivot.' },
    dialSize: { default: 0.48, min: 0.35, max: 0.55, about: 'Dial radius relative to the orbit radius.' },
    divisions: { default: 8, min: 5, max: 12, about: 'Major intervals across the face of the first dial.' },
    sweep: { default: 1.48, min: 0.48, max: 1.96, about: 'Needle travel in radians to either side of its resting bearing.' },
    cycles: { default: 2, min: 1, max: 4, about: 'Full needle swings per orbit, with alternate needles one swing faster.' },
    trackWidth: { default: 0.018, min: 0.01, max: 0.036, about: 'Weight of the orbit line and its moving bearing bands.' },
    bank: { default: 0.32, min: 0.08, max: 0.72, about: 'Maximum roll angle of the horizon in radians.' },
  },
  variants: {
    cruise: { about: 'Three large, slow instruments with steady needles for level flight.', speed: 0.7,
      params: { count: 3, dialSize: 0.55, cycles: 1, bank: 0.09, sweep: 0.72 } },
    overload: { about: 'Five closely spaced amber instruments race through a heavy bank during a warning.',
      colors: ['#ffd36b', '#853023', '#ff5631'], speed: 1.25,
      params: { count: 5, cycles: 4, bank: 0.66, sweep: 1.94, trackWidth: 0.032 } },
    nightFlight: { about: 'Small green gauges leave a clear center for an existing night sight.',
      colors: ['#6aefad', '#155971', '#f5ef88'], parts: { horizon: { off: true } },
      params: { dialSize: 0.36, divisions: 6, radius: 1.82, trackWidth: 0.011 } },
  },
  build: instruments(false),
  reduced: instruments(true),
});
