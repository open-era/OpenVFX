import { defineEffect, ease, keys, ramp } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { wetLane } from '../../shapes/water-road-marking-spray.ts';

export default defineEffect({
  id: 'water.road-marking-spray',
  title: 'Water spray darkens road markings',
  category: 'water',
  use: 'Place on a lane divider as a wheel throws water along the road, leaving a dark track on the paint.',
  find: {
    en: ['water spray darkens road markings', 'tyre spray on painted lines', 'wet lane divider', 'tire splash on asphalt', 'rain soaked road stripes'],
    zh: ['水花打湿路面标线', '轮胎溅水', '车道线变暗', '湿沥青路面'],
  },
  events: ['water.splash'],
  timing: 'once', duration: 2.4, extent: 2.6, extentMax: 3.1,
  kind: 'spray', objects: ['roadMarkings'], elemental: true,
  params: {
    span: { default: 2.35, min: 1.6, max: 2.8, about: 'Half length of the painted road section.' },
    stripe: { default: 0.13, min: 0.075, max: 0.17, about: 'Width of each painted line relative to the lane.' },
    count: { default: 36, min: 12, max: 64, about: 'Drops in each sheet of spray.' },
    height: { default: 0.84, min: 0.38, max: 1.35, about: 'Peak height of the thrown water above the paint.' },
    passTime: { default: 0.86, min: 0.52, max: 1.15, about: 'Seconds taken to sweep the length of the markings.' },
    reach: { default: 0.53, min: 0.32, max: 0.72, about: 'Spread of the wet patches across the road.' },
    soak: { default: 0.7, min: 0.4, max: 0.91, about: 'Fraction of paint brightness lost on contact with water.' },
  },
  variants: {
    drizzle: { about: 'A few low drops leave separate damp spots on narrow lines.', params: { count: 14, height: 0.4, reach: 0.32, soak: 0.45, stripe: 0.085 } },
    flooded: { about: 'A deep puddle sends a high wall of water over both lines.', params: { count: 60, height: 1.32, reach: 0.71, soak: 0.9 }, speed: 0.85 },
    fastPass: { about: 'A fast wheel flings a short wake across broad paint.', params: { passTime: 0.53, span: 1.82, stripe: 0.17 }, speed: 1.35 },
    skidFan: { about: 'A skidding wheel throws a low, wide fan of puddle water across the paint.', params: { count: 60, height: 0.72, reach: 0.72, passTime: 0.56, span: 2.15, stripe: 0.15, soak: 0.88 }, speed: 1.28 },
  },
  build(fx) {
    const { span, stripe, count, height, passTime, reach, soak } = fx.p as Record<
      'span' | 'stripe' | 'count' | 'height' | 'passTime' | 'reach' | 'soak', number>;
    const grain = fx.rand.range(0, 6.28);
    const depth = span * 0.45;
    const flight = 0.46;
    const start = 0.08 + flight;
    const end = keys([0, 1], [0.79, 1], [0.97, 0], [1, 0]);
    const tinted = fx.recoloured('roadMarkings');
    fx.shape(wetLane, {
      name: 'roadMarkings', space: 'ground', dur: fx.duration, size: [span, depth],
      color: tinted ? 'secondary' : 'core', color2: 'accent', color3: tinted ? 'primary' : 'secondary', glow: 0,
      p: { grain, stripe, soak, reach, passTime, start, reveal: end, pavement: tinted ? 0.58 : 0.23 },
      alpha: u => fx.look.solid > 0 ? (end(u) > 0 ? 1 : 0) : end(u),
    });

    // The horizontal throw and ballistic rise share a flight time with the six paint contacts.
    for (let i = 0; i < 6; i++) {
      const s = i / 5;
      const x = span * (-0.61 + 1.22 * s);
      const z = depth * (0.16 * x / span + 0.07 * Math.sin(9 * s + grain));
      const at = 0.08 + s * passTime;
      const rise = height * fx.rand.range(0.78, 1.08);
      const vx = span * 0.3 / flight;
      const vy = 4 * rise / flight;
      const vz = depth * 0.43 / flight;
      const speed = Math.hypot(vx, vy, vz);
      fx.field({
        name: 'spray', sprite: 'spark', at, emit: passTime * 0.27, count: count * fx.intensity,
        from3d: { shape: 'box', at: [x - vx * flight, 0.025, z - vz * flight], w: span * 0.15, h: 0.065, d: depth * 0.21 },
        dir: Math.atan2(vy, vx), tilt: Math.asin(vz / speed), spread: 0.52 * reach,
        speed: [speed * 0.95, speed * 1.04], gravity: 2 * vy / flight, life: flight,
        size: [0.048, 0.094], aspect: [1.3, 2.5], sizeOver: keys([0, 0.55], [0.4, 1], [0.95, 0.83], [1, 0]),
        color: ['primary', 'core', 'primary', 'accent'], glow: 0.24,
      });
      fx.shape(ring, {
        name: 'ripples', space: 'ground', at: at + flight, dur: 0.36, pos: [x, z],
        size: [depth * reach, depth * reach * 0.86], color: 'core', color2: 'primary', glow: 0.26,
        p: { radius: ramp(0.08, 0.91, ease.outCubic), width: ramp(0.23, 0.028, ease.out), bloom: 0.22 },
        alpha: u => 1 - u * u,
      });
      fx.field({
        name: 'spatter', sprite: 'mote', at: at + flight, emit: 0.09, count: 0.46 * count * fx.intensity,
        from3d: { shape: 'sphere', at: [x, 0.035, z], r: 0.12 * reach }, dir: Math.PI / 2,
        spread: 2.15, tilt: fx.rand.range(-0.42, 0.42), speed: [1.1, 2.45], gravity: 15,
        life: [0.13, 0.26], size: [0.034, 0.069], sizeOver: u => 1 - u * u,
        color: ['core', 'primary', 'accent'], glow: 0.16,
      });
    }
    fx.sound('water', { at: 0.08, volume: 0.45 });
    fx.sound('splash', { at: start, volume: 0.38 });
  },
});
