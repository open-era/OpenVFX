import { defineEffect, keys } from '../../core/index.ts';
import { hillside, hillsideVeil } from '../../shapes/ambient-hillside-mist.ts';

export default defineEffect({
  id: 'ambient.hillside-mist',
  title: 'Soft mist peeling off hills',
  category: 'ambient',
  kind: 'fog',
  objects: ['farHills', 'nearHills'],
  use: 'Center on a valley saddle to show wind lifting soft streamers of morning mist from rolling hills.',
  find: {
    en: ['soft mist peeling off hills', 'fog lifting from rolling hills', 'hillside mist', 'wisps leaving a ridge', 'valley fog drifting uphill'],
    zh: ['薄雾从山坡飘起', '山间晨雾', '山岭云雾消散', '丘陵雾气升腾'],
  },
  events: ['weather.fog'],
  timing: 'loop',
  duration: 6,
  release: 1,
  extent: 3.8,
  extentMax: 4.8,
  params: {
    span: { default: 3.8, min: 2.8, max: 4.8, about: 'Half width of the hills and their mist in scene units.' },
    relief: { default: 1, min: 0.68, max: 1.28, about: 'Height of the shoulders above the saddle.' },
    count: { default: 7, min: 4, max: 10, about: 'Number of overlapping veils along the two ridges.' },
    rise: { default: 0.82, min: 0.35, max: 1.06, about: 'Distance a free tip lifts as a fraction of the half height.' },
    drift: { default: 0.45, min: -0.64, max: 0.64, about: 'Downwind travel across the slope, negative toward the left.' },
    thickness: { default: 1.14, min: 0.7, max: 1.58, about: 'Depth of the fog wrapped over each ridge.' },
    roll: { default: 0.83, min: 0.2, max: 1.4, about: 'Strength of the small curls that break up each veil.' },
    returnFlow: { default: 0.08, min: 0, max: 1, about: 'How much fog settles back onto the hill, with 0 for no return.' },
  },
  variants: {
    cliffFog: {
      about: 'Pale fog slides down steep slate ridges and settles against the rock.',
      colors: ['#48525b', '#20242c', '#a5b8c4', '#edf5f8'],
      params: { span: 2.8, relief: 1.28, count: 8, rise: 0.44, drift: -0.13, thickness: 1.37, roll: 0.32, returnFlow: 0 },
      reverse: true, speed: 0.92,
    },
    riseAndFall: {
      about: 'Fog rises over the hill and sinks back into the valley in a slow cycle.',
      colors: ['#7fa9bd', '#30465d', '#aacdd4', '#effaff'],
      params: { returnFlow: 1, rise: 0.79, drift: -0.12, thickness: 1.37, count: 6 }, speed: 0.75,
    },
    lowCloud: {
      about: 'A heavy bank of cold cloud hugs the low foothills.',
      colors: ['#72998b', '#203448', '#a3babb', '#edf0e9'],
      params: { count: 10, thickness: 1.57, rise: 0.38, roll: 0.36, relief: 0.8 },
    },
    sunset: {
      about: 'Fine sunlit wisps stream left from steep ridges in the evening breeze.',
      colors: ['#be8178', '#48385e', '#efae84', '#fff2cd'],
      params: { drift: -0.62, relief: 1.22, thickness: 0.8, count: 5, rise: 1.02 }, speed: 1.2,
    },
    sunriseHaze: {
      about: 'Warm golden morning haze lifts slowly off low, sunlit hills at dawn.',
      colors: ['#d68a5c', '#8f5a62', '#ffd9a4', '#fff6d8'],
      params: { relief: 0.8, count: 10, rise: 0.86, drift: 0.22, thickness: 1.45, roll: 0.45, returnFlow: 0.25 },
      speed: 0.62, glow: 1.15, intensity: 1.2,
    },
    dawnCliffs: {
      about: 'Distant steep cliffs fade into warm rose-dawn light while thin mist lifts off their ridges.',
      colors: ['#392e4e', '#141020', '#d49480', '#ffebbf'],
      params: { span: 3.1, relief: 1.28, count: 5, rise: 0.36, drift: 0.2, thickness: 1.15, roll: 0.32, returnFlow: 0.12 },
      speed: 0.58, glow: 1.35, intensity: 1.05,
    },
  },
  build(fx) {
    const { span, relief, count, rise, drift, thickness, roll, returnFlow } = fx.p as Record<
      'span' | 'relief' | 'count' | 'rise' | 'drift' | 'thickness' | 'roll' | 'returnFlow', number>;
    const size = [span, 3.05] as const;
    const close = { size: keys([0, 1], [0.35, 0.78], [0.82, 0]) };
    const banks = Math.max(4, Math.min(14, Math.round(count * Math.sqrt(fx.intensity))));
    const phase = fx.rand.next();
    // Paint the far mist behind the near ridge so it shows through the saddle.
    for (const farSide of [1, 0]) {
      fx.shape(hillside, {
        name: farSide ? 'farHills' : 'nearHills', size, close,
        color: farSide ? 'primary' : 'secondary', color2: farSide ? 'accent' : 'primary', color3: 'core',
        p: { relief, farSide },
      });
      for (let i = farSide; i < banks; i += 2) {
        const start = (phase + (1 - 0.6 * returnFlow) * i / banks) % 1;
        const origin = (i % 4 < 2 ? -0.38 : 0.37) + (fx.rand.next() - 0.5) * 0.34;
        const height = rise * (0.75 + fx.rand.next() * 0.25);
        fx.shape(hillsideVeil, {
          name: farSide ? 'valleyFog' : 'streamers', size, close,
          color: farSide ? 'primary' : 'accent', color2: 'core', color3: farSide ? 'accent' : 'primary',
          p: {
            relief, farSide, origin, grain: fx.rand.next(), thickness: thickness * Math.pow(fx.intensity, 0.2),
            drift, roll, rise: height, returnFlow,
            age: u => fx.reduced ? 0.22 + 0.54 * start : (start + u) % 1,
          },
        });
      }
    }
    fx.sound('whoosh', { loop: true, volume: 0.09 });
  },
});
