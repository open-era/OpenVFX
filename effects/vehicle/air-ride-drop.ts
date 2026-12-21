import { defineEffect, ease, keys } from '../../core/index.ts';
import { rideShell, rideWash, rideWheel } from '../../shapes/vehicle-air-ride-drop.ts';

const duration = 2.2;

export default defineEffect({
  id: 'vehicle.air-ride-drop',
  title: 'Air ride drop',
  category: 'vehicle',
  use: 'Place at pavement level between the axles when a parked car vents its air suspension and settles flat.',
  find: {
    en: ['ride sinking level to pavement', 'air ride drop', 'lower car suspension', 'air out a lowrider', 'car laying frame', 'slammed stance'],
    zh: ['气动避震放气', '车身水平下降', '底盘降至贴地', '低趴改装车'],
  },
  events: ['land'],
  timing: 'once', duration, center: [0, 0.94], extent: 2.95, extentMax: 3.5,
  kind: 'jolt', objects: ['body', 'wheels'],
  params: {
    travel: { default: 0.53, min: 0.28, max: 0.7, about: 'Vertical travel of both ends of the chassis together.' },
    dropTime: { default: 0.91, min: 0.46, max: 1.22, about: 'Seconds from the valve opening to the sill reaching the ground.' },
    roof: { default: 0.59, min: 0.4, max: 0.73, about: 'Height of the cabin above the belt line.' },
    stripe: { default: 0.11, min: 0.055, max: 0.23, about: 'Width of the contrasting stripe along the door.' },
    rim: { default: 0.61, min: 0.42, max: 0.73, about: 'Radius of the metal rim inside each tire.' },
    spokes: { default: 6, min: 4, max: 10, about: 'Spokes on each parked wheel.' },
    vents: { default: 9, min: 4, max: 17, about: 'Number of air puffs escaping by each wheel.' },
    jet: { default: 2.2, min: 1.2, max: 3.1, about: 'Speed of the air released toward each bumper.' },
    pool: { default: 2.67, min: 2.1, max: 3.24, about: 'Half length of the light reflected by the pavement.' },
  },
  variants: {
    showCar: { about: 'A slow show-floor descent with broad striping and polished multi-spoke rims.', params: { stripe: 0.22, spokes: 10, rim: 0.73, dropTime: 1.2, pool: 3.2 }, hue: 65 },
    hardPark: { about: 'A tall ride drops quickly with two strong jets of air.', params: { travel: 0.69, dropTime: 0.47, vents: 17, jet: 3 }, speed: 1.18 },
    chopped: { about: 'A short roof, deep tires and narrow trim for a subdued custom coupe.', params: { roof: 0.4, rim: 0.43, spokes: 4, stripe: 0.055, vents: 4, pool: 2.16 }, hue: -95 },
  },
  build(fx) {
    const { travel, dropTime, roof, stripe, rim, spokes, vents, jet, pool } = fx.p as Record<
      'travel' | 'dropTime' | 'roof' | 'stripe' | 'rim' | 'spokes' | 'vents' | 'jet' | 'pool', number>;
    const calm = fx.reduced;
    const phase = fx.rand.range(0, Math.PI * 2);
    const shine = fx.rand.range(0.06, 0.51);
    const start = 0.21;
    const landing = start + dropTime;
    const exit = keys([0, 1], [0.77, 1], [0.95, 0], [1, 0]);
    const size = (u: number) => ease.smooth(exit(u));
    const clearance = (u: number) => {
      const t = u * duration - start;
      const progress = ease.smooth(Math.min(1, Math.max(0, t / dropTime)));
      const settle = Math.max(0, Math.min(1, (t - dropTime) / 0.23));
      return 0.045 + travel * (calm ? 0.55 : 1) * (1 - progress)
        + (calm ? 0 : 0.085 * travel * Math.sin(Math.PI * settle));
    };

    fx.shape(rideWash, {
      name: 'underlight', pos: u => [0, 0.28 * size(u)], size: [u => pool * size(u), u => 0.5 * size(u)],
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.32,
      p: { clearance },
    });
    for (const side of [-1, 1]) {
      // The lower end stays on the axle while the upper sleeve goes up into the arch.
      fx.ribbon({
        name: 'wheels', color: ['secondary', 'accent', 'secondary'], glow: 0,
        path: (s, u) => [side * 1.49 * size(u), (0.45 + s * (clearance(u) + 0.23)) * size(u)],
        width: u => 0.116 * size(u), alpha: size,
      });
      fx.shape(rideWheel, {
        name: 'wheels', pos: u => [side * 1.49 * size(u), 0.45 * size(u)], size: u => 0.5 * size(u),
        color: 'primary', color2: 'secondary', color3: 'core', glow: 0,
        p: { rim, spokes: Math.round(spokes), phase: side * phase },
      });
    }
    fx.shape(rideShell, {
      name: 'body', pos: u => [0, (0.75 + clearance(u)) * size(u)],
      size: [u => 2.6 * size(u), u => 0.85 * size(u)],
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      p: { roof, stripe, shine: u => shine + 0.4 * (clearance(u) - 0.3) },
    });
    for (const side of [-1, 1]) {
      fx.sprites({
        name: 'airJets', at: start + dropTime * 0.32, emit: dropTime * 0.64,
        from: { shape: 'point', at: [side * 2.13, 0.15] }, count: vents * fx.intensity,
        sprite: 'puff', life: [0.29, 0.46], size: [0.09, 0.18], aspect: 1.65,
        dir: side > 0 ? 0.06 : Math.PI - 0.06, spread: 0.34, speed: [jet * 0.52, jet],
        drag: 1.75, gravity: -0.85, color: ['core', 'accent', 'secondary'],
        sizeOver: keys([0, 0.32], [0.36, 1], [1, 0]), glow: 0.18,
      });
    }
    fx.signal('settled', landing);
    fx.sound('hit', { at: landing, pitch: 0.64, volume: 0.32 });
  },
});
