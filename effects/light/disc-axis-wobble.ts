import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/types.ts';
import { disc, ring } from '../../shapes/basic.ts';
import { axisPlate, axisRay } from '../../shapes/disc-axis-wobble.ts';

type Control = 'radius' | 'height' | 'tilt' | 'cycles' | 'ticks' | 'hub' | 'flutter';

function axis(calm: boolean) {
  return function build(fx: Fx<Control>) {
    const { radius, height, tilt, cycles, ticks, hub, flutter } = fx.p as Record<Control, number>;
    const phase = fx.rand.angle();
    const hand = fx.rand.sign();
    const drift = fx.rand.angle();
    const k = Math.sqrt(fx.intensity);
    const r = radius * k;
    const h = height * k;
    const turn = (u: number) => phase + hand * TAU * u * (calm ? 1 : Math.round(cycles));
    const lean = (u: number) => Math.atan(tilt * (calm ? 0.16 : 1) * (1 + flutter * Math.sin(3 * turn(u) + drift)));
    const bearing = (u: number) => turn(u) + 0.16 * Math.sin(2 * turn(u) + drift);
    const close = { size: keys([0, 1], [0.2, 0.9], [0.72, 0]) };
    const retract = { size: keys([0, 1], [0.1, 0.92], [0.52, 0]) };

    fx.shape(axisPlate, {
      name: 'disc', space: 'ground', size: [r * 1.1, r * 0.56], close,
      color: 'secondary', color2: 'primary', color3: 'accent', glow: 0.14,
      p: { bearing, ticks: Math.round(ticks), offset: drift },
    });
    fx.shape(ring, {
      name: 'socket', space: 'ground', size: [r * hub * 1.6, r * hub * 0.816], close,
      color: 'accent', color2: 'primary', glow: 0.52, p: { radius: 0.475, width: 0.119 },
    });
    // Stack short cylinders along a single ray. At elevation z the ray has
    // travelled z * tan(lean) over the plate, in the direction of the reflection.
    const slope = (u: number) => Math.tan(lean(u));
    const dx = (u: number) => slope(u) * Math.cos(bearing(u));
    const dy = (u: number) => Math.sqrt(0.75) + 0.5 * slope(u) * Math.sin(bearing(u));
    const step = h / 7;
    fx.mesh({
      name: 'socket', geometry: 'spikes', size: u => 0.33 * h / Math.cos(lean(u)), tilt: lean, rot: bearing,
      color: 'primary', color2: 'secondary', color3: 'accent', emissive: 0.55, rim: 0.62,
      close: retract, fallback: 'none',
    });
    for (let i = 0; i < 7; i++) {
      const z = step * i;
      fx.mesh({
        name: 'axis', geometry: 'column', pos: [0, 0, z], radius: u => z * slope(u),
        size: u => 1.01 * step / Math.cos(lean(u)), tilt: lean, rot: bearing, variation: 0,
        color: i < 2 ? 'primary' : i < 5 ? 'accent' : 'core', color2: 'primary', color3: 'core', emissive: 0.72, rim: 0.7,
        close: { size: keys([0, 1], [0.02 + (6 - i) * 0.08, 1], [0.1 + (6 - i) * 0.08, 0]) },
        fallback: i ? 'none' : { shape: axisRay, spec: {
          size: h * 1.36, color: 'core', color2: 'primary', color3: 'accent', glow: 0.75,
          p: { dx, dy }, close: retract,
        } },
      });
    }
    const collar = 5.8 * step;
    fx.mesh({
      name: 'halo', geometry: 'ring3', pos: [0, 0, collar], radius: u => collar * slope(u),
      size: u => step * (0.8 + (calm ? 0 : 0.12 * Math.sin(2 * turn(u)))), tilt: lean, rot: bearing,
      color: 'accent', color2: 'primary', color3: 'core', emissive: 0.79, rim: 0.65,
      close: { size: keys([0, 1], [0.2, 0]) }, fallback: 'none',
    });
    fx.shape(disc, {
      name: 'pivot', space: 'ground', size: [r * hub * 1.08, r * hub * 0.56], close,
      color: 'primary', color2: 'core', glow: 0.78, p: { radius: 0.56, hole: -0.2 },
    });
    fx.sound('charge', { loop: true, volume: 0.1, pitch: 0.86 });
  };
}

export default defineEffect({
  id: 'light.disc-axis-wobble', title: 'Wobbling light axis on disc', category: 'light',
  kind: 'lightcast', objects: ['disc'], elemental: true,
  use: 'Place at the centre of an unstable gyroscope or beacon to show a shaft of light wobbling around its pivot.',
  find: {
    en: ['wobbling light axis on disc', 'precessing beam on a disk', 'unsteady gyroscope light', 'tilting beacon on a circular base'],
    zh: ['圆盘上摇摆的光轴', '陀螺进动光束', '晃动的光柱', '圆形底座上的倾斜信标'],
  },
  events: ['objective'], timing: 'loop', duration: 3, release: 0.55,
  center: [0, 0.79], extent: 1.62, extentMax: 2.8,
  params: {
    radius: { default: 1.25, min: 0.88, max: 1.65, about: 'Outside radius of the graduated disc.' },
    height: { default: 2.05, min: 1.4, max: 2.65, about: 'Vertical distance from the pivot to the luminous tip.' },
    tilt: { default: 0.43, min: 0.14, max: 0.65, about: 'Mean lateral reach of the tip per unit of height.' },
    cycles: { default: 2, min: 1, max: 4, about: 'Whole turns around the pivot per three seconds.' },
    ticks: { default: 24, min: 8, max: 36, about: 'Number of divisions around the disc rim.' },
    hub: { default: 0.38, min: 0.24, max: 0.55, about: 'Radius of the luminous socket relative to the disc.' },
    flutter: { default: 0.22, min: 0.04, max: 0.38, about: 'Fractional variation of tilt as the axis rocks.' },
  },
  variants: {
    survey: { about: 'A slim blue alignment signal with a slow, small wobble.', colors: ['#49bbff', '#204096', '#6affe4'], params: { tilt: 0.16, cycles: 1, height: 2.52, ticks: 36 } },
    unstable: { about: 'An amber warning beacon that leans hard and shudders as it turns.', colors: ['#ffac39', '#972f25', '#ffed64'], params: { tilt: 0.64, flutter: 0.37, cycles: 3, hub: 0.51 } },
    pocket: { about: 'A compact violet spindle on a small dial with broad markings.', colors: ['#b374ff', '#42258a', '#ff90de'], params: { height: 1.42, radius: 0.9, ticks: 8, hub: 0.29 } },
  },
  build: axis(false), reduced: axis(true),
});
