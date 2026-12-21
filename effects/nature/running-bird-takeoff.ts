import { defineEffect, ease, TAU } from '../../core/index.ts';
import { flightFan, runner, runningLeg } from '../../shapes/running-bird-takeoff.ts';

const smooth = (a: number, b: number, u: number): number =>
  ease.smooth(Math.max(0, Math.min(1, (u - a) / (b - a))));

export default defineEffect({
  id: 'nature.running-bird-takeoff',
  title: 'Running bird takeoff',
  category: 'nature',
  use: 'Place at the start of a shorebird’s run as it kicks up grit, spreads its wings and climbs away to the right.',
  find: {
    en: ['running bird lifting into flight', 'bird running takeoff', 'shorebird taking flight', 'bird flapping after a ground run', 'bird sprint and liftoff'],
    zh: ['鸟助跑起飞', '水鸟振翅离地', '飞鸟起跑', '鸟儿奔跑展翅升空'],
  },
  kind: 'figure',
  objects: ['body', 'legs', 'wings'],
  events: ['jump'],
  timing: 'once',
  duration: 2.6,
  center: [2.55, 1.74], extent: 3.95, extentMax: 4.85,
  params: {
    size: { default: 1.43, min: 1.07, max: 1.65, about: 'Size of the bird, including its stride and feet.' },
    run: { default: 2.55, min: 1.9, max: 3.05, about: 'Ground distance before the last toe leaves the dirt.' },
    strides: { default: 5, min: 4, max: 7, about: 'Number of alternating foot plants before lift.' },
    rise: { default: 2.65, min: 1.55, max: 3.65, about: 'Height gained on the climb in units.' },
    span: { default: 1, min: 0.77, max: 1.08, about: 'Reach of the primary feathers on an open wing.' },
    beats: { default: 2.4, min: 1.4, max: 3.2, about: 'Wing beats from the launch to the final glide.' },
    grit: { default: 5, min: 2, max: 10, about: 'Dust flecks kicked back by each footfall.' },
  },
  variants: {
    sandpiper: { about: 'A chestnut bird patters over a long flat beach and stays low.',
      params: { size: 1.49, run: 3.05, strides: 7, rise: 1.55, beats: 3.1 }, speed: 1.18,
      colors: ['#dd642a', '#60306a', '#ffb045', '#fff1d5'] },
    snowGoose: { about: 'A broad white goose leaves the bank with slow black-tipped wing strokes.',
      params: { size: 1.5, span: 1.08, beats: 1.45, strides: 4, grit: 2 }, speed: 0.82,
      colors: ['#d5ecfc', '#26344c', '#ef8a38', '#ffffff'] },
    startled: { about: 'A bright teal bird springs into a steep climb with a spray of loose dirt.',
      params: { rise: 3.65, run: 1.9, grit: 10, beats: 3.2, span: 0.87 }, speed: 1.3,
      colors: ['#24ccc2', '#153580', '#f5dc43', '#c8fffa'] },
  },
  build(fx) {
    const { size, run, strides, rise, span, beats, grit } = fx.p as Record<
      'size' | 'run' | 'strides' | 'rise' | 'span' | 'beats' | 'grit', number>;
    const calm = fx.reduced;
    const steps = calm ? 3 : Math.round(strides);
    const ground = calm ? 1.36 : run;
    const lift = 0.46;
    const scale = size * (0.97 + 0.06 * fx.rand.next());
    const frequency = (calm ? 1 : beats) * (0.97 + 0.06 * fx.rand.next());
    const vanish = (u: number) => 1 - smooth(0.78, 0.985, u);
    const flight = (u: number) => Math.max(0, (u - lift) / (1 - lift));
    // Use distance as the stride clock, so the planted foot stays fixed even as the bird accelerates.
    const pace = (u: number) => {
      const t = Math.min(1, u / lift);
      return t * (0.72 + 0.28 * t);
    };
    const x = (u: number) => ground * pace(u) + (calm ? 1.6 : 3.05) * flight(u);
    const bob = (u: number) => (calm ? 0.025 : 0.086) * Math.sin(Math.PI * steps * pace(u)) ** 2;
    const height = (u: number) => 0.57 + bob(u) - 0.09 * smooth(0.36, 0.42, u) * (1 - smooth(0.42, lift, u));
    const phase = (u: number) => TAU * frequency * flight(u);
    const pos = (u: number, z: number): [number, number, number] => [x(u), scale * height(u) +
      (calm ? 0.55 : 1) * (rise * (0.72 * flight(u) + 0.28 * ease.out(flight(u))) - 0.066 * Math.sin(phase(u))), z];
    const bird = { dur: fx.duration, size: (u: number) => scale * vanish(u), glow: 0 };
    const tuck = (u: number) => smooth(lift, 0.61, u);
    const spread = (u: number) => smooth(0.24, lift, u);
    const shadowEnd = 0.79;
    const shadow = (u: number) => 1 - smooth(lift, shadowEnd, u * shadowEnd);
    fx.ribbon({ name: 'shadow', space: 'ground', dur: fx.duration * shadowEnd, segments: 16, color: 'secondary', glow: 0,
      path: (s, u) => [x(u * shadowEnd) + (s - 0.5) * scale * 1.35 * shadow(u), 0],
      width: u => 0.082 * scale * shadow(u) * (1 - 3 * bob(u * shadowEnd)), taper: s => Math.sin(Math.PI * s) });

    for (let i = 0; i < steps; i++) {
      // Invert pace at contact. The final kick throws a larger fan from the same footprint.
      const at = fx.duration * lift * (Math.sqrt(0.72 ** 2 + 1.12 * i / steps) - 0.72) / 0.56;
      const last = i === steps - 1;
      const footprint = ground * (i + 0.5) / steps;
      fx.sprites({ name: 'dust', at, sprite: 'puff', count: grit * fx.intensity * (last ? 1.8 : 1),
        from: { shape: 'point', at: [footprint, 0.035] }, dir: 2.55, spread: 0.68,
        speed: last ? [1.5, 3.1] : [0.9, 1.8], gravity: 3.8, drag: 1.5, life: last ? [0.28, 0.52] : [0.16, 0.32],
        size: [0.043, last ? 0.125 : 0.084], sizeOver: u => 1 - u * u, color: ['accent', 'primary', 'secondary'], glow: 0.08,
        depthOffset: p => (p.r[3] - 0.5) * 0.62 * scale * (0.3 + 0.7 * p.u) });
      fx.sound('hit', { at, volume: last ? 0.19 : 0.08, pitch: 1.3 + 0.07 * i });
    }
    fx.signal('takeoff', lift * fx.duration);
    const wing = (farSide: number) => ({ farSide, spread, span,
      beat: (u: number) => {
        const down = Math.cos(phase(u) + farSide * 0.17);
        const glide = smooth(0.71, 0.94, u);
        return (calm ? 0.55 : 1) * ((0.02 + 0.92 * down) * (1 - glide) + 0.46 * glide);
      } });
    fx.shape(flightFan, { ...bird, name: 'wings', pos: u => pos(u, -0.15 * scale * vanish(u)), facing: [-0.11, 0, 0.994],
      color: 'secondary', color2: 'primary', color3: 'accent', p: wing(1) });
    for (const side of [0, 1]) {
      const cycle = (u: number) => (steps * pace(u) + side) % 2;
      fx.shape(runningLeg, { ...bird, name: 'legs', pos: u => pos(u, (side ? 0.06 : -0.06) * scale * vanish(u)), facing: 'upright',
        color: side ? 'accent' : 'secondary', color2: 'accent',
        p: { side, tuck,
          footX: u => {
            const t = cycle(u);
            const stride = t < 1 ? 0.5 - t : ease.smooth(t - 1) - 0.5;
            const swing = t > 1 ? -0.16 * Math.sin(TAU * (t - 1)) : 0;
            return (stride * ground / (steps * scale) + swing) * (1 - tuck(u)) - (0.69 + side * 0.1) * tuck(u);
          },
          footY: u => {
            const up = Math.max(0, -Math.sin(Math.PI * cycle(u)));
            return (0.03 - height(u) + 0.255 * up) * (1 - tuck(u)) - (0.115 + side * 0.08) * tuck(u);
          },
        } });
    }
    fx.shape(runner, { ...bird, name: 'body', pos: u => pos(u, 0), facing: 'upright',
      color: 'primary', color2: 'core', color3: 'accent',
      p: { reach: u => 0.18 + 0.65 * tuck(u) + 1.5 * bob(u), tilt: u => -0.08 + 0.31 * spread(u) - 0.1 * tuck(u) } });
    fx.shape(flightFan, { ...bird, name: 'wings', pos: u => pos(u, 0.15 * scale * vanish(u)), facing: [0.11, 0, 0.994],
      color: 'secondary', color2: 'core', color3: 'primary', p: wing(0) });
  },
});
