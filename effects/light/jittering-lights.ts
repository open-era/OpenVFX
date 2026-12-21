import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { jitterGlint } from '../../shapes/jitter-glint.ts';

type Params = 'count' | 'spread' | 'radius' | 'jitter' | 'flashes' | 'hold' | 'rays';

function build(fx: Fx<Params>): void {
  const { count, spread, radius, jitter, flashes, hold, rays } = fx.p as Record<Params, number>;
  const calm = fx.reduced;
  const flat = fx.look.solid > 0;
  const n = Math.max(3, Math.round(count * Math.sqrt(fx.intensity)));
  const turn = TAU * fx.rand.next();
  const beats = Math.round(flashes);
  // Trim only the outer tips when wide flares would join neighbouring lights.
  const rayLength = rays * Math.max(0.74, Math.min(1, 1.18 * spread / (radius * rays * Math.sqrt(n))));
  const close = { size: keys([0, 1], [0.16, 0.42], [0.34, 0]) };

  // Positions have separate phases, but every light uses exactly the same attack and decay.
  const pulse = (u: number): number => {
    if (calm) return 0.46 - 0.13 * Math.cos(TAU * u);
    const t = (u * beats) % 1;
    if (t < 0.12) return (t / 0.12) ** 2;
    if (t < 0.12 + hold) return 1;
    return Math.max(0, 1 - (t - 0.12 - hold) / 0.52) ** 2;
  };

  for (let i = 0; i < n; i++) {
    // Sunflower spacing leaves a clear pocket around each wandering point.
    const a = turn + i * 2.399963 + (fx.rand.next() - 0.5) * 0.24;
    const d = spread * Math.sqrt((i + 0.15) / n);
    const x = d * Math.cos(a);
    const y = d * Math.sin(a) * 0.8;
    const phase = TAU * fx.rand.next();
    const drift = TAU * fx.rand.next();
    const depth = i % 3;
    const r = radius * (1.06 - 0.14 * depth + fx.rand.next() * 0.14) * Math.pow(fx.intensity, 0.2);
    const pos = (u: number): [number, number] => {
      if (calm) return [x, y];
      const t = TAU * u;
      return [
        x + jitter * (0.65 * Math.sin(11 * t + phase) + 0.35 * Math.sin(17 * t + drift)),
        y + jitter * (0.61 * Math.sin(13 * t + drift) + 0.39 * Math.cos(19 * t + phase)),
      ];
    };
    const tint = depth === 0 ? 'accent' : depth === 1 ? 'primary' : 'secondary';
    const envelope = (u: number): number => 0.42 + 0.58 * pulse(u);
    fx.shape(jitterGlint, {
      name: depth === 0 ? 'nearLights' : depth === 1 ? 'middleLights' : 'farLights',
      pos, close, color: tint, color2: 'core', color3: 'primary', glow: 0.72,
      size: u => r * 4.1 * envelope(u), rot: 0.15 * Math.sin(phase),
      p: {
        flat: flat ? 1 : 0, power: pulse,
        bulb: u => (0.48 + 0.52 * pulse(u)) / (4.1 * envelope(u)),
        reach: u => rayLength * (0.18 + 0.82 * pulse(u)) / (4.1 * envelope(u)),
      },
    });
  }
  fx.sound('hit', { volume: 0.13, pitch: 1.6 });
}

export default defineEffect({
  id: 'light.jittering-lights', title: 'Jittering lights flashing together', category: 'light',
  use: 'Centre these trembling lights on a charging device to make them flash in unison until it fires.',
  find: {
    en: ['jittering lights flashing together', 'synchronized blinking lights', 'shaking points of light', 'trembling lights pulsing in unison'],
    zh: ['同步闪烁的抖动光点', '一起闪烁的灯光', '颤动的光群', '光点齐闪'],
  },
  events: ['charge.gather'], kind: 'glints', objects: [], elemental: true,
  timing: 'loop', duration: 2, attack: 0.08, release: 0.36, extent: 2.4, extentMax: 3.6,
  params: {
    count: { default: 9, min: 5, max: 13, about: 'Number of independently trembling lights.' },
    spread: { default: 1.6, min: 1.2, max: 2.2, about: 'Horizontal radius of the cluster in units.' },
    radius: { default: 0.17, min: 0.12, max: 0.23, about: 'Size of each bright centre at the peak.' },
    jitter: { default: 0.14, min: 0.04, max: 0.24, about: 'Maximum displacement from each resting point in units.' },
    flashes: { default: 3, min: 1, max: 4, about: 'Whole flashes on the shared two-second clock.' },
    hold: { default: 0.16, min: 0.06, max: 0.32, about: 'Fraction of each beat spent at full brightness.' },
    rays: { default: 3.1, min: 1.9, max: 4, about: 'Length of the glint tips in light radii.' },
  },
  variants: {
    warning: { about: 'Five amber beacons snap on together in short urgent bursts.', colors: ['#ff972e', '#ff4930', '#ffe892'], params: { count: 5, flashes: 4, radius: 0.22, hold: 0.08 } },
    frost: { about: 'A wide field of icy pinpoints holds each glint for a long beat.', colors: ['#4cbdff', '#806bff', '#9ffff5'], params: { spread: 2.1, count: 13, flashes: 2, jitter: 0.07, hold: 0.3, rays: 4 } },
    unstable: { about: 'A compact knot of violet lights shivers violently between pulses.', colors: ['#bd56ff', '#6942ff', '#ff79da'], params: { spread: 1.2, jitter: 0.24, rays: 2.2, count: 7 } },
  },
  build, reduced: build,
});
