import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { basinLip, basinPool } from '../../shapes/basin-swarm.ts';

type Knob = 'radius' | 'count' | 'sway' | 'spread' | 'length' | 'flutter' | 'rim' | 'ripple' | 'flecks';

function build(fx: Fx<Knob>) {
  const { radius, count, sway, spread, length, flutter, rim, ripple, flecks } = fx.p as Record<Knob, number>;
  const calm = fx.reduced;
  const R = radius * Math.sqrt(fx.intensity);
  const phase = fx.rand.range(0, TAU);
  const swing = sway * (calm ? 0.23 : 1);
  const beat = (u: number) => TAU * u + phase;
  const drift = (u: number) => swing * Math.sin(beat(u));
  const eddy = (u: number) => 0.46 * swing * Math.sin(2 * beat(u) + 0.46);
  const close = { size: keys([0, 1], [0.26, 0.94], [0.72, 0.08], [0.83, 0]) };
  const vanish = { size: keys([0, 1], [0.26, 0.26], [0.36, 0]), alpha: keys([0, 1], [0.16, 0.94], [0.34, 0]) };
  const plane = { space: 'ground' as const, size: R, close, glow: 0 };
  fx.shape(basinPool, { ...plane, name: 'water', color: 'secondary', color2: 'primary', color3: 'accent',
    p: { rim, drift, eddy, ripple: ripple * (calm ? 0.32 : 1) } });
  fx.shape(basinLip, { ...plane, name: 'basin', color: 'accent', color2: 'secondary', color3: 'primary', p: { rim } });

  // The scattered pinpoints occupy a shallow volume above the bed, not a flat disc.
  const speed = (calm ? 0.018 : 0.07) * R;
  fx.field({ name: 'flecks', space: 'ground', sprite: 'mote', rate: flecks * fx.intensity, life: 2,
    from: { shape: 'disc', r: 0.55 * R },
    from3d: { shape: 'box', at: [0, 0, 0.075 * R], w: 0.96 * R, h: 0.81 * R, d: 0.13 * R },
    dir: phase, spread: TAU, speed: [0.2 * speed, speed], drag: 1.3,
    flow: { strength: speed, scale: 0.29 * R, scroll: 1, z: speed * 0.3 },
    size: [0.014 * R, 0.032 * R], sizeOver: u => Math.sin(Math.PI * u),
    color: ['primary', 'core', 'accent'], glow: 0.65, close: vanish });

  // Each swimmer samples the same current a little late. Its tail retraces its own turns.
  const n = Math.round(count * Math.sqrt(fx.intensity));
  const bodyWidth = Math.min(0.89, 0.96 * Math.sqrt(26 / n) * Math.sqrt(spread / 0.31));
  for (let i = 0; i < n; i++) {
    const a = i * 2.39996 + phase;
    const distance = spread * Math.sqrt((i + 0.5) / n);
    const lag = fx.rand.range(-0.054, 0.054);
    const spin = fx.rand.range(0, TAU);
    const flick = fx.rand.range(0.6, 1.2) * flutter * (calm ? 0.24 : 1);
    const size = length * R * fx.rand.range(1.12, 1.68);
    const point = (s: number, u: number): [number, number] => {
      const t = u + lag - 0.018 * (1 - s);
      const b = beat(t);
      const angle = a + 0.45 * Math.sin(b + spin) * flick;
      const curl = 0.033 * flick * Math.cos(3 * b + spin);
      const x = drift(t) + distance * Math.cos(angle) + curl;
      const y = eddy(t) + distance * Math.sin(angle) * 0.88 + 0.041 * flick * Math.sin(2 * b + spin);
      // Carry a little tail length through the turn when the group comes to rest.
      const heading = Math.atan2(0.92 * Math.cos(2 * b + 0.46), Math.cos(b)) + 0.42 * flick * Math.sin(3 * b + spin + s);
      const tail = size * (1 - s);
      const px = x - tail * Math.cos(heading) / R;
      const py = y - tail * Math.sin(heading) / R;
      const reach = Math.hypot(px, py);
      const bank = 0.85 - rim;
      const fit = reach > bank ? (bank + 0.045 * Math.tanh((reach - bank) / 0.045)) / reach : 1;
      return [R * px * fit, R * py * fit];
    };
    fx.ribbon({ name: 'swarm', space: 'ground', path: point, segments: 9,
      width: size * bodyWidth, taper: s => Math.sqrt(1 - (2 * s - 1) ** 2) * (0.29 + s),
      color: i % 3 === 0 ? ['primary', 'accent', 'accent', 'core'] : ['accent', 'primary', 'core', 'core'], glow: 0.24, close: vanish });
  }
  fx.sound('water', { loop: true, volume: 0.14 });
}

export default defineEffect({
  id: 'ambient.basin-swarm', title: 'Swaying basin swarm', category: 'ambient',
  use: 'Place at the centre of a shallow basin to show a swarm of tiny swimmers drifting back and forth in the current.',
  find: {
    en: ['swaying swarm drifting in basin', 'shoal swaying in a stone bowl', 'tiny swimmers in a pool', 'glowing swarm in a water basin'],
    zh: ['水盆里摇曳的鱼群', '在池中来回漂游的光点', '石盆里的游鱼群'],
  },
  events: ['ambient.fireflies'], timing: 'loop', duration: 6, release: 0.62,
  extent: 2.1, extentMax: 2.7, kind: 'flock', objects: ['basin', 'water'],
  params: {
    radius: { default: 2, min: 1.35, max: 2.6, about: 'Outer scale of the basin and its current.' },
    count: { default: 26, min: 12, max: 42, about: 'Number of swimmers following the current.' },
    sway: { default: 0.28, min: 0.09, max: 0.35, about: 'Distance the swarm travels to either side in basin radii.' },
    spread: { default: 0.31, min: 0.18, max: 0.36, about: 'Radius of the shoal relative to the basin.' },
    length: { default: 0.066, min: 0.042, max: 0.087, about: 'Length of each tapered swimmer in basin radii.' },
    flutter: { default: 0.85, min: 0.22, max: 1.2, about: 'Strength of individual turns against the current.' },
    rim: { default: 0.11, min: 0.075, max: 0.16, about: 'Width of the scalloped stone border.' },
    ripple: { default: 0.86, min: 0.28, max: 1.3, about: 'Contrast of the moving reflections around the swarm.' },
    flecks: { default: 24, min: 8, max: 46, about: 'Small suspended points of light born each second.' },
  },
  variants: {
    lanternFry: { about: 'A handful of broad golden swimmers wander slowly in dark water.', speed: 0.68,
      colors: ['#ffb837', '#16334c', '#ff722d', '#fff3ba'], params: { count: 13, length: 0.086, spread: 0.35, flecks: 10 } },
    whirlpool: { about: 'A compact shoal darts across a narrow turquoise current.', speed: 1.38,
      colors: ['#3cd9c1', '#122b49', '#aafa68', '#ecffe6'], params: { spread: 0.21, flutter: 1.2, sway: 0.35, rim: 0.15, count: 32 } },
    moonPool: { about: 'A wide silver shoal moves gently among dense reflections in a moonlit pool.',
      colors: ['#8aafff', '#292053', '#c9adff', '#ffffff'], params: { count: 41, flecks: 45, sway: 0.13, length: 0.047, rim: 0.078, spread: 0.36 } },
  },
  build, reduced: build,
});
