import { clamp01, defineEffect, ease, TAU } from '../../core/index.ts';
import type { Vec3 } from '../../core/index.ts';
import { echoCoupe } from '../../shapes/echo-coupe.ts';

type Controls = 'count' | 'reach' | 'size' | 'bend' | 'fade' | 'roof' | 'streak' | 'pace';

export default defineEffect({
  id: 'vehicle.car-afterimages', title: 'Car afterimages', category: 'vehicle',
  use: 'Place at the centre of a speeding car facing right to leave a looping train of fading copies behind it.',
  find: {
    en: ['faint car copies looping behind', 'car afterimage trail', 'ghost car boost', 'racing speed echoes', 'vehicle motion copies'],
    zh: ['汽车残影', '赛车加速拖影', '车后循环虚影', '跑车幻影尾迹'],
  },
  kind: 'echo', objects: ['car'], events: ['buff.speed'], elemental: true,
  timing: 'loop', duration: 2, release: 0.42, center: [-2.05, 0.36], extent: 3.35, extentMax: 5.2,
  params: {
    count: { default: 4, min: 3, max: 6, about: 'Number of successive car exposures in the wake.' },
    reach: { default: 5.1, min: 3.7, max: 6.4, about: 'Distance in units before the last copy disappears.' },
    size: { default: 1.12, min: 0.87, max: 1.34, about: 'Half length of the car in units.' },
    bend: { default: 1.15, min: -1.2, max: 1.85, about: 'Signed height of the bend in the trailing path.' },
    fade: { default: 0.67, min: 0.38, max: 0.92, about: 'Strength of the first exposure before the trail fades.' },
    roof: { default: 1, min: 0.8, max: 1.16, about: 'Height of the roof and split windows.' },
    streak: { default: 0.047, min: 0.02, max: 0.092, about: 'Thickness of the fine lines pulled off the tail lights.' },
    pace: { default: 1, min: 0.62, max: 1.65, about: 'Acceleration of the copies as they recede from the car.' },
  },
  variants: {
    straightaway: { about: 'Long straight amber exposures for a full throttle run.', colors: ['#ffb832', '#f53829', '#fff8c7'], params: { reach: 6.2, bend: 0, count: 4, roof: 0.82 }, speed: 1.4 },
    drift: { about: 'Three wide blue copies sweep below the car on a sliding turn.', colors: ['#3de4ff', '#5252dd', '#c6fdff'], params: { count: 3, bend: -1.2, reach: 4.5, size: 1.32, streak: 0.083 } },
    timeSlip: { about: 'A tight stack of violet ghosts hangs in the air during slow motion.', colors: ['#dd78ff', '#6e39e5', '#ffded6'], speed: 0.56, params: { count: 6, reach: 4.1, bend: 1.64, size: 0.94, fade: 0.51 } },
  },
  build(fx) {
    const { count, reach, size, bend, fade, roof, streak, pace } = fx.p as Record<Controls, number>;
    const calm = fx.reduced;
    const flat = fx.look.solid > 0;
    const phase = fx.rand.range(0, 1);
    const travel = fx.rand.range(0.94, 1.04) * reach;
    const weight = Math.sqrt(fx.intensity);
    const length = size * (0.84 + 0.16 * weight);
    const n = Math.max(3, Math.round(count * (0.7 + 0.3 * weight)));
    const pathY = (t: number) => bend * Math.sin(2.36 * t) * (0.68 + 0.32 * t);
    const close = { size: (v: number) => 1 - ease.smooth(clamp01(v * 1.32)) };
    const spin = (u: number) => TAU * (phase + (calm ? 0 : 3 * u));

    // Tail-light filaments trace the same bend as the exposures, with a staggered free end.
    // In space each filament sweeps back in depth behind the car, the two sides slightly apart.
    for (const side of [-1, 1]) {
      const span = fx.rand.range(0.56, 0.82);
      fx.ribbon({
        name: 'lightTrails', segments: 24, close: { ...close, alpha: close.size },
        path(s, u): Vec3 {
          const t = (1 - s) * (span + (calm ? 0 : 0.065 * Math.cos(TAU * (u + phase + side * 0.17))));
          return [
            -0.78 * length - travel * t,
            pathY(t) + length * (0.085 + side * (0.03 + 0.26 * t)),
            length * (side * 0.07 - 0.14 - 0.9 * t),
          ];
        },
        taper: s => Math.sin(s * 1.86), width: streak * weight * (side < 0 ? 1.3 : 0.75),
        color: side < 0 ? ['secondary', 'accent', 'primary'] : ['primary', 'accent', 'core'],
        glow: 0.44,
      });
    }

    // Each exposure starts behind the opaque body and is gone before its clock wraps.
    // The copies stand upright in space and each older one recedes a step further back in depth,
    // so the wake opens into a spatial fan while the 2D view reads the same x/y trail as before.
    for (let i = n - 1; i >= 0; i--) {
      const start = (i + phase) / n;
      const age = (u: number) => calm ? start : (start + u) % 1;
      const dist = (u: number) => 0.075 + 0.925 * age(u) ** (0.58 + 0.32 * pace);
      const strength = (u: number) => ease.smooth(clamp01(age(u) * 6.5)) * ease.smooth(clamp01((1 - age(u)) * 4.1));
      const radius = (u: number) => length * (1 - (0.24 + 0.036 * (n - 3)) * age(u)) * (flat ? 0.78 + 0.27 * fade : 1) * strength(u);
      // Each earlier heading is left slightly yawed in space, so the wake turns as it recedes.
      const yaw = (start - 0.5) * 0.8;
      fx.shape(echoCoupe, {
        name: 'echoes', close, facing: [Math.sin(yaw), 0, Math.cos(yaw)],
        pos: (u): Vec3 => [-travel * dist(u), pathY(dist(u)), -length * (0.16 + 1.0 * age(u))],
        size: [radius, u => 0.48 * radius(u)],
        color: 'secondary', color2: 'primary', color3: 'accent', glow: 0.23,
        alpha: flat ? 1 : u => fade * (1 - 0.78 * age(u)) * strength(u),
        p: { spin, roof, hollow: 1, trim: u => (flat ? 0.074 + 0.12 * fade : 0.055 + 0.095 * fade) * (1 - 0.58 * age(u)) },
      });
    }
    // The car itself stands upright in the scene plane facing the viewer, not turned to the camera,
    // so the 45 degree view sees its side elevation foreshorten while the wake behind it fans in depth.
    fx.shape(echoCoupe, {
      name: 'car', size: [length, 0.48 * length], color: 'primary', color2: 'secondary', color3: 'accent',
      facing: 'upright', pos: [0, 0, 0],
      p: { roof, spin }, close: { size: v => 1 - ease.smooth(clamp01((v - 0.12) * 1.37)) },
    });
    fx.sound('whoosh', { volume: 0.36, pitch: 0.8 });
  },
});
