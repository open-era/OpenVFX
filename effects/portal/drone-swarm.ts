import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import { scoutDrone, slipRim, slipWell } from '../../shapes/drone-swarm.ts';

export default defineEffect({
  id: 'portal.drone-swarm',
  title: 'Drones pouring through glowing portals',
  category: 'portal',
  use: 'Place between two rifts as flying reinforcements stream out toward the right, then stop when the wave is through.',
  find: {
    en: ['drones pouring through glowing portals', 'drone swarm', 'quadcopter reinforcements', 'sci fi warp gates', 'robots flying out of rifts'],
    zh: ['无人机从发光传送门涌出', '无人机群', '四旋翼增援', '双重跃迁门', '机械蜂群'],
  },
  events: ['portal.open', 'teleport.gate'],
  timing: 'loop', duration: 3, release: 0.65,
  center: [2, 0], extent: 3.75, extentMax: 4.85,
  kind: 'flock', objects: ['drones'], elemental: true,
  params: {
    count: { default: 4, min: 2, max: 6, about: 'Scouts in flight from each gate at once.' },
    radius: { default: 1.12, min: 0.8, max: 1.32, about: 'Half-height of each portal including its aura.' },
    gap: { default: 2.28, min: 2, max: 3, about: 'Vertical distance between the two apertures.' },
    band: { default: 0.095, min: 0.052, max: 0.15, about: 'Hot rim thickness compared with the portal radius.' },
    size: { default: 0.76, min: 0.5, max: 0.9, about: 'Wingspan from the centre to a rotor tip at cruising distance.' },
    reach: { default: 5.4, min: 3.8, max: 6.6, about: 'Flight distance from a gate before the drones vanish.' },
    spread: { default: 0.82, min: 0.24, max: 1.24, about: 'How far the drones peel away from their formation.' },
    wake: { default: 1.32, min: 0.35, max: 2.2, about: 'Length of the exhaust beyond each rotor in drone half-spans.' },
    launch: { default: 0.44, min: 0.18, max: 0.78, about: 'Initial speed as a fraction of average flight speed before accelerating.' },
  },
  variants: {
    sentries: { about: 'A slow patrol of large sentries with short wakes.', speed: 0.65, params: { count: 2, size: 0.86, wake: 0.4, launch: 0.7 } },
    scramble: { about: 'A rapid wave of tiny interceptors fans out of hot orange gates.', speed: 1.38, colors: ['#ff7a26', '#842160', '#ffcf53'], params: { count: 6, size: 0.54, spread: 1.2, wake: 2.1 } },
    convoy: { about: 'Twin files of scouts hold close ranks on a long blue transit route.', colors: ['#31d4f8', '#293697', '#9dffcb'], params: { gap: 2.9, spread: 0.25, reach: 6.5, band: 0.055, launch: 0.78 } },
  },
  build(fx) {
    const { count, radius, gap, band, size, reach, spread, wake, launch } = fx.p as Record<
      'count' | 'radius' | 'gap' | 'band' | 'size' | 'reach' | 'spread' | 'wake' | 'launch', number>;
    const calm = fx.reduced;
    const total = Math.min(6, Math.max(2, Math.round(count * Math.sqrt(fx.intensity) * (calm ? 0.72 : 1))));
    const shut = { size: keys([0, 1], [0.22, 1.04], [0.78, 0]) };
    const leave = { size: keys([0, 1], [0.14, 0.8], [0.34, 0]) };
    for (const side of [1, -1]) {
      const x = side > 0 ? -0.5 : 0;
      const y = side * gap * 0.5;
      const zGate = side * 0.42;
      const offset = fx.rand.angle();
      const turn = (u: number) => offset + (calm ? 0 : side * TAU * u);
      const aperture = {
        size: [radius * 0.65, radius] as const, rot: -0.18,
        facing: [0.62, 0, 0.78] as const,
        close: shut,
      };
      fx.shape(slipWell, { ...aperture, pos: [x - 0.06, y, zGate - 0.08] as const, name: 'tunnels', color: 'secondary', color2: 'primary', color3: 'accent', glow: 0.14, p: { turn } });
      fx.shape(slipRim, { ...aperture, pos: [x, y, zGate] as const, name: 'rims', color: 'primary', color2: 'core', color3: 'accent', glow: 0.85, p: { turn, band } });

      for (let i = 0; i < total; i++) {
        // Interleave the two streams. At the wrap the hull and wake have both shrunk to nothing.
        const start = (i + (side > 0 ? 0.21 : 0.71) + fx.rand.range(-0.06, 0.06)) / total;
        const phase = fx.rand.angle();
        const lane = (i % 2 === 0 ? 1 : -1) * fx.rand.range(0.68, 1);
        const zLane = (i % 2 === 0 ? -1 : 1) * fx.rand.range(0.55, 1.05);
        const span = size * fx.rand.range(0.91, 1.06) * Math.min(1, 4.8 / total);
        const age = (u: number) => calm ? start : (start + u) % 1;
        const scale = (t: number) => ease.outCubic(clamp01(t / 0.22)) * (0.46 + 0.78 * t) * ease.smooth(clamp01((1 - t) / 0.2));
        const course = (t: number) => [
          x + reach * t * (launch + (1 - launch) * t),
          y + spread * (lane * ease.out(t) * 0.82 + 0.19 * Math.sin(t * TAU + phase) * Math.sin(t * Math.PI)),
          zGate + spread * (zLane * ease.out(t) * 1.15 + 0.3 * Math.cos(t * TAU + phase) * Math.sin(t * Math.PI)),
        ] as const;
        const hull = (u: number) => span * scale(age(u));
        const bank = (u: number) => lane * 0.24 * (1 - age(u)) + 0.13 * Math.sin(TAU * age(u) + phase);
        const jet = (u: number) => wake * ease.smooth(clamp01(age(u) / 0.5));
        // Keep the centre of the airframe on its course as the exhaust lengthens behind it.
        fx.shape(scoutDrone, {
          name: 'drones', facing: 'camera', rot: bank,
          pos: u => {
            const [cx, cy, cz] = course(age(u));
            const shift = hull(u) * jet(u) * 0.5;
            return [cx - shift * Math.cos(bank(u)), cy - shift * Math.sin(bank(u)), cz];
          },
          size: [u => hull(u) * (1 + jet(u) * 0.5), hull],
          color: 'secondary', color2: 'accent', color3: 'core', glow: 0.08,
          p: { rotor: u => phase + (calm ? 0 : TAU * 9 * u), wake: jet }, close: leave,
        });
      }
    }
    fx.sound('portal', { loop: true, volume: 0.42, pitch: 1.15 });
    fx.sound('whoosh', { when: 'stop', volume: 0.36, pitch: 0.84 });
  },
});
