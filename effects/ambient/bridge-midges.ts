import { defineEffect, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';

type Controls = 'count' | 'radius' | 'depth' | 'pulse' | 'beats' | 'dart' | 'size' | 'span' | 'rail';

function flight(calm: boolean) {
  return function build(fx: Fx<Controls>) {
    const { count, radius, depth, pulse, beats, dart, size, span, rail } = fx.p as Record<Controls, number>;
    const shrink = (u: number) => Math.max(0, 1 - u * 1.55) ** 2;
    const close = { size: shrink, alpha: (u: number) => Math.max(0, 1 - u * 1.55) };
    const level = 1.52;
    const arch = (x: number) => 1.38 - 1.78 * Math.abs(x) ** 3;
    // The arch meets the deck at its crown, leaving open spandrels on either side.
    fx.ribbon({ name: 'bridge', path: s => [(2 * s - 1) * span, level, 0],
      segments: 2, width: 0.21, taper: () => 1, color: 'secondary', close });
    fx.ribbon({ name: 'bridge', path: s => [(2 * s - 1) * span * 0.9, arch(2 * s - 1), 0],
      segments: 36, width: 0.21, taper: s => 0.8 + (2 * s - 1) ** 2, color: ['secondary', 'primary', 'secondary'], close });
    for (const side of [-1, 1]) {
      fx.ribbon({ name: 'bridge', path: s => [side * span * 0.91, level - 2.32 * s, 0],
        width: 0.25, segments: 3, taper: s => 1 + s * 0.55, color: 'secondary', close });
      fx.ribbon({ name: 'bridge', path: s => [side * span * 0.71, level - (level - arch(0.71 / 0.9)) * s, 0],
        width: 0.105, segments: 2, taper: () => 1, color: 'secondary', close });
    }
    for (let i = -5; i <= 5; i++) {
      fx.ribbon({ name: 'bridge', path: s => [span * i * 0.19, level + rail * s, 0],
        segments: 2, width: 0.061, taper: () => 1, color: 'primary', close });
    }
    fx.ribbon({ name: 'bridge', path: s => [(2 * s - 1) * span, level + rail, 0],
      segments: 2, width: 0.078, taper: () => 1, color: 'accent', close });

    const phase = fx.rand.angle();
    const cycles = calm ? 1 : Math.round(beats);
    // A travelling reflection follows the swarm along the underside of the arch.
    fx.ribbon({ name: 'bridge', path: (s, u) => {
      const x = (s - 0.5) * 0.65 + (calm ? 0.08 : 0.39) * Math.sin(TAU * u + phase);
      return [x * span * 0.9, arch(x) - 0.061, 0.03];
    }, segments: 14, width: u => 0.06 + 0.025 * Math.cos(TAU * u * cycles + phase),
    taper: s => Math.sin(Math.PI * s), color: 'accent', glow: 0.45, close });
    const flat = fx.look.solid > 0;
    for (const near of [false, true]) {
      const n = Math.max(3, Math.round(count * fx.intensity * (near ? 0.27 : 0.73)));
      const insects = Array.from({ length: n }, (_, i) => {
        const a = fx.rand.angle();
        const r = Math.sqrt((i * 0.61803398875 + fx.rand.range(0, 0.12)) % 1);
        return { x: r * Math.cos(a), y: r * Math.sin(a), turn: fx.rand.angle(),
          rate: calm ? 1 : 3 + fx.rand.int(5), scale: fx.rand.range(0.72, 1.23), bias: fx.rand.next() };
      });
      // The swarm holds itself against wind and weight. Integrate just the offset from its hover point.
      fx.sim({ name: near ? 'midges' : 'cloud',
        facing: 'upright',
        init: () => ({ x: 0, y: 0, vx: 0, vy: 0 }),
        step(state, dt, _t, _rng, io) {
          state.vx += (io.wind - 18 * state.vx - 86 * state.x) * dt;
          state.vy += (0.75 * (1 - io.gravity) - 10 * state.vy - 23 * state.y) * dt;
          state.x += state.vx * dt;
          state.y += state.vy * dt;
        },
        draw(state, pen, t, io) {
          const time = TAU * (t / fx.duration % 1);
          const tide = time * cycles + phase;
          const drift = Math.sin(time + phase) * (calm ? 0.035 : 0.19);
          const active = Math.round(n * io.density);
          for (let i = 0; i < active; i++) {
            const b = insects[i]!;
            const wave = 0.5 + 0.5 * Math.cos(tide - b.x * 0.82 - b.bias * 0.45);
            // Foreground wings need room even when the rear cloud knots together.
            const swell = 1 - pulse * (calm ? 0.23 : near ? 0.76 : 1) * wave ** 2;
            const yaw = time * b.rate + b.turn;
            const jitter = dart * (calm ? 0.15 : 1) * (0.5 + b.bias);
            const x = state.x + drift + radius * b.x * swell + jitter * Math.sin(yaw + Math.sin(yaw));
            const y = state.y - 0.19 + depth * b.y * swell + 0.19 * (1 - swell)
              + jitter * Math.cos(yaw + time + b.turn) - 0.16 * b.x ** 2;
            const shell = Math.sqrt(Math.max(0.06, 1 - 0.82 * (b.x * b.x + b.y * b.y)));
            const zUnit = shell * Math.sin(b.turn * 1.7 + b.bias * TAU);
            const z = (near ? 0.14 : -0.05) + radius * 0.68 * zUnit * swell + jitter * Math.sin(yaw * 0.8 + b.turn);
            const leave = io.stopped ? Math.max(0, 1 - io.sinceStop * (3.5 + b.bias * 3)) : 1;
            const weight = (flat ? 1 : 1.65) * (calm ? 1.14 : 1);
            const h = size * weight * b.scale * (near ? 1 : 0.55) * leave * (1 + wave * 0.22);
            const top = io.floor ? Math.max(y, io.floor.y + h) : y;
            const tilt = Math.cos(yaw) * (calm ? 0.18 : 0.55);
            if (near) {
              const flap = 0.84 + 0.41 * Math.sin(time * (calm ? 2 : 19) + b.turn);
              for (const sign of [-1, 1]) {
                const angle = tilt + sign * flap;
                pen.mark({ x: x + Math.sin(angle) * h * 1.42, y: top + Math.cos(angle) * h * 1.42, z: z + sign * h * 0.4,
                  size: h * 0.65, aspect: 1.95, rot: Math.PI / 2 - angle, sprite: 'petal',
                  color: sign < 0 ? 'primary' : 'core', glow: 0.26 });
              }
            }
            pen.mark({ x, y: top, z, size: h, aspect: near ? 1.4 : 1.15, rot: Math.PI / 2 - tilt,
              sprite: 'disc', color: near ? 'accent' : i % 3 ? 'primary' : 'secondary',
              glow: flat ? 0 : 0.24 + 0.36 * wave });
          }
        },
      });
    }
    fx.sound('charge', { loop: true, volume: 0.11, pitch: 1.52 });
  };
}

export default defineEffect({
  id: 'ambient.bridge-midges',
  title: 'Pulsing insect cloud under a bridge',
  category: 'ambient',
  use: 'Place the centre of a hovering midge swarm beneath a river crossing, hiding the arch if the scene has its own bridge.',
  find: {
    en: ['pulsing insect cloud under bridge', 'midges swarming under an arch', 'dancing gnats over water', 'breathing fly swarm'],
    zh: ['桥下脉动的虫群', '桥洞下飞舞的蚊蚋', '水面聚散的飞虫', '成群的小飞虫'],
  },
  events: ['ambient.fireflies'],
  timing: 'loop', duration: 3, release: 0.48,
  extent: 2.65, extentMax: 3.25, center: [0, 0.2],
  kind: 'flock', objects: ['bridge'],
  params: {
    count: { default: 86, min: 38, max: 132, about: 'Number of flying insects in the near and far layers together.' },
    radius: { default: 1.58, min: 0.95, max: 1.86, about: 'Horizontal reach of the open cloud.' },
    depth: { default: 0.93, min: 0.55, max: 1.1, about: 'Vertical reach of the cloud beneath the crown.' },
    pulse: { default: 0.51, min: 0.18, max: 0.64, about: 'Fraction of the cloud drawn inward on each beat.' },
    beats: { default: 2, min: 1, max: 4, about: 'Whole pulses per three seconds, rounded to close the loop.' },
    dart: { default: 0.135, min: 0.04, max: 0.22, about: 'Reach of each insect’s independent dart around its hover point.' },
    size: { default: 0.059, min: 0.043, max: 0.078, about: 'Radius of a foreground midge before its wings open.' },
    span: { default: 2.42, min: 2.21, max: 3.05, about: 'Distance from the middle of the deck to either end.' },
    rail: { default: 0.36, min: 0.23, max: 0.56, about: 'Height of the open railing above the deck.' },
  },
  variants: {
    hatch: { about: 'A dense gold hatch bunches and spreads quickly at sunset.', colors: ['#ffc451', '#975735', '#ffed96'], params: { count: 129, beats: 4, size: 0.047, pulse: 0.6 } },
    mayflies: { about: 'Large pale mayflies drift lazily in a low band over a quiet stream.', colors: ['#95efdf', '#40748d', '#ffb690'], params: { count: 40, size: 0.077, depth: 0.56, beats: 1, dart: 0.07 }, speed: 0.7 },
    freeCloud: { about: 'A narrow column of gnats hovers without the arch for a crossing already in the scene.', parts: { bridge: { off: true } }, params: { radius: 1, depth: 1.1, pulse: 0.35 } },
    wingedAnts: { about: 'A loose swarm of large amber winged ants bursts wide and gathers back into a tight cluster.', colors: ['#bf5b24', '#4e2713', '#a4441f'], glow: 0.5, parts: { bridge: { off: true } }, params: { count: 46, radius: 1.86, depth: 0.9, pulse: 0.64, beats: 1, dart: 0.18, size: 0.078 } },
  },
  build: flight(false),
  reduced: flight(true),
});
