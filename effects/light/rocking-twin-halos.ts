import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Vec3 } from '../../core/types.ts';
import { disc } from '../../shapes/basic.ts';
import { rockingRim } from '../../shapes/rocking-rim.ts';

/** Unit facing normal from a yaw about the up axis and a pitch up from the viewer axis. */
function hoopFacing(yaw: number, pitch: number): Vec3 {
  const c = Math.cos(pitch);
  return [Math.sin(yaw) * c, Math.sin(pitch), Math.cos(yaw) * c];
}

export default defineEffect({
  id: 'light.rocking-twin-halos',
  title: 'Two rocking outlines around a light',
  category: 'light',
  use: 'Centre the rocking circles on a selected point and stop them when the selection clears.',
  find: {
    en: ['two outlines rocking light circle', 'twin halos swaying around a light', 'wobbling double circle', 'counter rocking luminous rings'],
    zh: ['双线摇摆光圈', '围绕光点摆动的双环', '摇晃的双圆轮廓', '交错发光圆环'],
  },
  events: ['ui.select'],
  timing: 'sustained', duration: 3, release: 0.48,
  extent: 1.95, extentMax: 3.05,
  kind: 'rings', objects: [], elemental: true,
  params: {
    radius: { default: 1.15, min: 0.7, max: 1.65, about: 'Mean radius of the two outlines in units.' },
    gap: { default: 0.18, min: 0.09, max: 0.35, about: 'Difference in radii as a fraction of the mean radius.' },
    swing: { default: 0.29, min: 0, max: 0.42, about: 'Sideways travel in radii, 0 for centred outlines.' },
    cycles: { default: 2, min: 1, max: 4, about: 'Whole back and forth swings in three seconds.' },
    orbit: { default: 0.14, min: 0, max: 1, about: 'Roundness of the outline paths, from a straight swing at 0 to full orbits.' },
    width: { default: 0.074, min: 0.05, max: 0.105, about: 'Thickness of the light tubes relative to their size.' },
    shine: { default: 0.45, min: 0.12, max: 0.95, about: 'Spread of the moving highlight on each rim.' },
    fill: { default: 0.46, min: 0.18, max: 0.95, about: 'Peak size of the light disc inside the smaller outline.' },
    swell: { default: 0.27, min: 0, max: 0.91, about: 'Fraction of the disc radius lost between beats, 0 for a steady disc.' },
    tremor: { default: 0.018, min: 0, max: 0.14, about: 'Vibration amplitude of the centre in radii, 0 for a still base.' },
  },
  variants: {
    vibratingBase: {
      about: 'Two glowing outlines circle a trembling orange base.',
      colors: ['#ff9136', '#fb3759', '#ffd757', '#fff9c7'],
      params: { orbit: 1, swing: 0.22, tremor: 0.13, fill: 0.55, swell: 0.09, gap: 0.24, width: 0.086 },
    },
    swellingFill: {
      about: 'A small light grows to fill a single stationary outline and draws back again.',
      parts: { outerRing: { off: true } },
      params: { fill: 0.92, swell: 0.9, swing: 0, tremor: 0, cycles: 1, width: 0.053 },
    },
    pendulum: {
      about: 'Two fine violet hoops swing wide and slow around an empty centre.',
      colors: ['#c486ff', '#7151fc', '#ff89d2', '#fff3ff'],
      parts: { base: { off: true } },
      params: { swing: 0.42, orbit: 0, cycles: 1, gap: 0.1, width: 0.05, shine: 0.9 },
    },
  },
  build(fx) {
    const { radius, gap, swing, cycles, orbit, width, shine, fill, swell, tremor } = fx.p as Record<
      'radius' | 'gap' | 'swing' | 'cycles' | 'orbit' | 'width' | 'shine' | 'fill' | 'swell' | 'tremor', number>;
    const calm = fx.reduced;
    const r = radius * Math.sqrt(fx.intensity);
    const phase = fx.rand.angle();
    const tilt = fx.rand.range(-0.32, 0.32);
    const beat = (u: number) => TAU * u * (calm ? 1 : Math.round(cycles));
    const angle = (u: number) => beat(u) + phase;
    const travel = r * swing * (calm ? 0.18 : 1);
    const close = { size: keys([0, 1], [0.1, 1.025], [0.52, 0.24], [0.73, 0], [1, 0]) };
    const jitter = calm ? 0 : tremor * r;
    const baseRadius = r * (1 - gap / 2) * fill;
    // Built in space: the twin halos are hoops standing on their own tilted planes around the
    // light, the outer leaning open one way and the inner the other, and the rocking motion
    // swings them through depth as well as sideways. The light sits between the two hoops and
    // its tremor carries a little depth too. Flat hosts ignore z and facing, so the 2D view is
    // the exact projection of the original drawing.
    fx.shape(disc, {
      name: 'base', color: 'primary', color2: 'core', glow: 0.55,
      close: { size: keys([0, 1], [0.32, 0.94], [0.57, 0.5], [0.76, 0], [1, 0]) },
      pos: u => [jitter * Math.sin(21 * TAU * u + phase), jitter * 0.65 * Math.sin(16 * TAU * u + 2 * phase), jitter * 0.8 * Math.cos(14 * TAU * u + phase)],
      size: u => baseRadius / 0.68 * (1 - (calm ? 0.09 : 0.5) * swell * (1 + Math.cos(beat(u)))),
      p: { radius: 0.68, hole: -0.2, bloom: 1.45 },
    });
    // Quadrature gives a shallow rocker at small orbit and a circular path at one.
    for (const side of [1, -1]) {
      const outer = side > 0;
      fx.shape(rockingRim, {
        name: outer ? 'outerRing' : 'innerRing', close,
        color: outer ? 'secondary' : 'accent', color2: 'primary', color3: 'core', glow: 0.46,
        size: r * (1 + side * gap / 2) / 0.76,
        facing: outer ? hoopFacing(0.58, 0.18) : hoopFacing(-0.42, 0.54),
        pos(u) {
          const x = side * travel * Math.sin(angle(u));
          const y = side * travel * orbit * Math.cos(angle(u));
          const z = -side * (0.08 + travel * 1.15 * Math.cos(angle(u)));
          return [x * Math.cos(tilt) - y * Math.sin(tilt), x * Math.sin(tilt) + y * Math.cos(tilt), z];
        },
        p: {
          width, shine,
          angle: u => tilt + side * Math.PI / 2 - (calm ? 0.07 : 1.12 - 0.12 * orbit) * Math.sin(angle(u)),
        },
      });
    }
    fx.sound('sparkle', { volume: 0.23 });
  },
});
