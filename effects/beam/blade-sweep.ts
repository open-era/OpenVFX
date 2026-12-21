import { clamp01, defineEffect, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { bladeFan, edgeStars, keenRay } from '../../shapes/blade-sweep.ts';

type Param = 'radius' | 'count' | 'breadth' | 'fan' | 'slope' | 'width' | 'travel' | 'glint';

function sweep(calm: boolean) {
  return function build(fx: Fx<Param>) {
    const { radius, count, breadth, fan, slope, width, travel, glint } = fx.p as Record<Param, number>;
    const phase = fx.rand.angle();
    const tilt = slope + 0.055 * Math.sin(phase);
    const blades = Math.round(count);
    const gauge = breadth * (3 / blades) ** 0.68;
    const reach = radius * Math.sqrt(fx.intensity);
    const size = keys([0, 0], [0.055, reach * 0.83], [0.14, reach], [0.76, reach], [0.84, reach * 0.88], [0.95, 0]);
    const power = keys([0, 0], [0.08, 0], [0.19, 1], [0.7, 1], [0.84, 0]);
    const scan = (u: number) => {
      const t = clamp01((u - 0.46) / travel + 0.5);
      return 0.115 + (calm ? 0.22 : 0.92) * (2 * t - 1) * (1.2 - 0.2 * (2 * t - 1) ** 2);
    };
    const rig = { blades, gauge, fan, tilt, scan, power, phase };
    const dur = fx.duration;
    const height = 2.24;
    const away = height * (2 - Math.sqrt(3));
    // Each blade is cut on the same taper as its polished face. The point
    // begins at the intersection of the long bevel and the tip bevel.
    for (let i = 0; i < blades; i++) {
      const f = 2 * i / (blades - 1) - 1;
      const tip = 0.87 - 0.18 * Math.abs(f) + 0.035 * Math.sin(phase + i * 2.7);
      const shoulder = tip - gauge * 0.78 / (0.39 - 0.22 * gauge / (tip + 0.46));
      const w = 0.39 * (tip - shoulder);
      const point = (x: number, y: number): [number, number] => [f * (0.455 + y * fan * 0.44) + x, y];
      fx.mesh({ name: 'blades', dur, size, pos: [0, away, height], variation: 0,
        geometry: { kind: 'extrude', depth: gauge * 0.64, bevel: gauge * 0.23,
          outline: [point(-0.90 * gauge, -0.46), point(0.90 * gauge, -0.46), point(0.90 * w, shoulder),
            point(0, tip - 0.12 * gauge), point(-0.90 * w, shoulder)] },
        color: 'primary', color2: 'secondary', color3: 'accent', emissive: 0.05, fallback: 'none' });
    }
    const plane = (z: number) => (u: number): [number, number, number] => [0, height, -away + gauge * z * size(u)];
    fx.shape(bladeFan, {
      facing: 'upright', pos: plane(0.33),
      name: 'blades', dur, size, color: 'primary', color2: 'secondary', color3: 'accent',
      p: { ...rig, width },
    });
    fx.shape(keenRay, {
      facing: 'upright', pos: plane(0.36),
      name: 'beam', dur, size, color: 'accent', color2: 'primary', color3: 'core', glow: 0.68,
      p: { tilt, scan, power, width },
    });
    fx.shape(edgeStars, {
      facing: 'upright', pos: plane(0.39),
      name: 'glints', dur, size, color: 'core', color2: 'accent', color3: 'primary', glow: 0.9,
      p: { ...rig, glint: glint * (calm ? 0.65 : 1) },
    });
    fx.sound('hit', { at: dur * 0.44, pitch: 1.85, volume: 0.26 });
  };
}

export default defineEffect({
  id: 'beam.blade-sweep',
  title: 'Light sweeping across blades',
  category: 'beam',
  use: 'Centre on a weapon reveal to send a sharp diagonal shaft of light up a fan of drawn swords.',
  find: {
    en: ['sharp light beam sweeping blades', 'sword edge glint', 'light sliding up polished blades', 'diagonal weapon shine', 'steel reflection sweep'],
    zh: ['锐利光束扫过刀锋', '剑刃反光', '斜光掠过利剑', '刀刃闪光', '武器亮相'],
  },
  events: ['spell.cast'],
  timing: 'once', duration: 1.5, elemental: true,
  center: [0, 2.24], extent: 2.4, extentMax: 3.3,
  kind: 'sweep', objects: ['blades'],
  params: {
    radius: { default: 2.4, min: 1.6, max: 3.3, about: 'Half-size of the weapon display and its light in world units.' },
    count: { default: 3, min: 2, max: 5, about: 'Number of blades the light crosses.' },
    breadth: { default: 0.097, min: 0.066, max: 0.121, about: 'Half-width of each blade at its shoulder before fitting the row.' },
    fan: { default: 0.36, min: 0.08, max: 0.56, about: 'How far the outer swords lean away from the centre.' },
    slope: { default: 0.56, min: 0.22, max: 0.85, about: 'Downward slant of the shaft of light from left to right.' },
    width: { default: 0.046, min: 0.022, max: 0.082, about: 'Thickness of the bright stripe and its reflection.' },
    travel: { default: 0.68, min: 0.42, max: 0.8, about: 'Fraction of the play spent moving the light up the blades.' },
    glint: { default: 0.16, min: 0.085, max: 0.235, about: 'Length of the star points where the beam strikes an edge.' },
  },
  variants: {
    twinDaggers: { about: 'A narrow, quick silver glint for drawing a pair of daggers.', colors: ['#9dc9dd', '#35406d', '#56eaff', '#fcffff'], speed: 1.3, scale: 0.8, params: { count: 2, fan: 0.54, width: 0.027, travel: 0.49 } },
    royalGuard: { about: 'A slow sweep of gold over five closely ranked ceremonial swords.', colors: ['#ffce60', '#893758', '#ff8429', '#fffaeb'], speed: 0.8, params: { count: 5, fan: 0.13, slope: 0.26, travel: 0.79 } },
    emberSteel: { about: 'A thick copper ray flares on broad blades for a fiery weapon enchantment.', colors: ['#f65535', '#812264', '#ffb434', '#fff3b2'], params: { breadth: 0.12, width: 0.078, glint: 0.225, slope: 0.8 } },
    edgeGlint: { about: 'Three bright glints sweep along one thin gleaming metal edge.', colors: ['#c3d7ea', '#3a4a66', '#7fa6cc', '#f4fbff'], speed: 1.1, scale: 1, glow: 0.75, params: { width: 0.022, glint: 0.235, travel: 0.78, slope: 0.3 }, parts: { blades: { off: true } } },
  },
  build: sweep(false),
  reduced: sweep(true),
});
