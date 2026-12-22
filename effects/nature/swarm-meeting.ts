import { defineEffect } from '../../core/index.ts';
import type { Fx } from '../../core/types.ts';
import { swarmMoth } from '../../shapes/swarm-moth.ts';

function smooth(x: number) {
  const t = Math.max(0, Math.min(1, x));
  return t * t * (3 - 2 * t);
}

export default defineEffect({
  id: 'nature.swarm-meeting',
  title: 'Two insect swarms meeting',
  category: 'nature',
  use: 'Place at the meeting point of two differently colored flights of insects as they join and wheel away together.',
  find: {
    en: ['two colored insect swarms meeting', 'opposing swarms converging', 'two clouds of bugs merging', 'moths flying together', 'butterfly swarm collision'],
    zh: ['两群不同颜色的昆虫相遇', '双色虫群汇合', '飞虫对飞', '蝴蝶群交汇', '飞蛾聚集'],
  },
  events: ['hit.light'],
  timing: 'once', duration: 2.6,
  extent: 3.2, extentMax: 4.1,
  kind: 'flock', objects: [],
  params: {
    count: { default: 5, min: 3, max: 7, about: 'Pairs of insects in each approaching swarm.' },
    distance: { default: 2.1, min: 1.6, max: 2.7, about: 'Starting distance of each swarm from the meeting point.' },
    radius: { default: 0.85, min: 0.65, max: 1.12, about: 'Spread of the insects around each flight leader.' },
    size: { default: 0.31, min: 0.18, max: 0.38, about: 'Half span of an insect with open wings.' },
    flutter: { default: 5, min: 2, max: 7, about: 'Wing beats per second during the approach.' },
    curl: { default: 3.4, min: 1.4, max: 5, about: 'Angle in radians swept by the joined swarms.' },
    pollen: { default: 20, min: 6, max: 38, about: 'Grains shaken loose where the flights meet.' },
  },
  variants: {
    monarchs: { about: 'Large copper and blue wings drift together in a leisurely turn.', colors: ['#ff882f', '#43204c', '#2bc8ff'], speed: 0.72, params: { count: 3, size: 0.37, flutter: 2.5 } },
    midges: { about: 'A dense flight of tiny midges knots quickly around the center.', speed: 1.32, params: { count: 7, size: 0.21, curl: 5, pollen: 34 } },
    orchard: { about: 'Wide rose and lime flights cross through a shower of pollen.', colors: ['#ff5092', '#66418e', '#b7ee35'], params: { radius: 1.1, distance: 2.64, pollen: 38, curl: 1.5 } },
    starClouds: { about: 'Two dense clouds of tiny starlike points glow and drift together, then wheel away as one.', colors: ['#1f7fff', '#9b2dff', '#ff9d00'], speed: 0.82, intensity: 1.45, density: 1.6, glow: 2.4, particleSize: 2.3, shapes: { mote: 'star' }, params: { count: 7, size: 0.2, radius: 1.12, distance: 2.4, curl: 2.6, pollen: 38, flutter: 4 } },
  },
  build: flight(false),
  reduced: flight(true),
});

function flight(calm: boolean) {
  return function build(fx: Fx) {
    const { count, distance, radius, size, flutter, curl, pollen } = fx.p as Record<'count' | 'distance' | 'radius' | 'size' | 'flutter' | 'curl' | 'pollen', number>;
    const n = Math.round(count * Math.sqrt(fx.intensity));
    const turn = curl * (calm ? 0.25 : 1);
    const start = distance * (calm ? 0.68 : 1);
    const tau = 2 * Math.PI;
    for (let i = 0; i < n; i++) {
      for (const side of [-1, 1]) {
        const phase = fx.rand.next() * tau;
        const angle = i * 2.4 + side * 0.82 + 0.42 * fx.rand.next();
        const r = radius * Math.sqrt((n - i - 0.5) / n);
        const lag = 0.08 * fx.rand.next();
        const span = size * (0.84 + 0.24 * fx.rand.next() + 0.12 * i / n) / 0.46;
        const beat = (calm ? 1 : flutter) * (0.87 + 0.26 * fx.rand.next());
        const orbit = (u: number) => angle + turn * smooth((u - 0.36) / 0.65) + (calm ? 0.04 : 0.2) * Math.sin(phase + 14 * u);
        const join = (u: number) => smooth((u - lag - 0.06) / 0.48);
        const expand = (u: number) => r * (1 + 0.38 * smooth((u - 0.32) / 0.23) + 0.42 * smooth((u - 0.58) / 0.33));
        fx.shape(swarmMoth, {
          name: side < 0 ? 'leftSwarm' : 'rightSwarm', dur: 2.6,
          pos: u => [side * (start * (1 - join(u)) + 0.18 * join(u)) + expand(u) * Math.cos(orbit(u)),
            side * 0.38 * Math.sin(6 * u) + 1.16 * expand(u) * Math.sin(orbit(u)) + 0.08 * Math.sin(phase + 23 * u)],
          rot: u => (side < 0 ? 0 : Math.PI) + 0.36 * Math.sin(phase + 12 * u) + turn * smooth((u - 0.43) / 0.58),
          size: u => span * smooth((u + 0.05 - lag) / 0.13) * (1 - smooth((u - 0.65 - 1.5 * lag) / 0.21)),
          color: side < 0 ? 'primary' : 'accent', color2: 'secondary', color3: 'core', glow: 0.14,
          p: {
            fold: u => calm ? 0.94 : 0.74 + 0.25 * Math.sin(phase + beat * tau * u * 2.6),
            follow: u => calm ? 0.88 : 0.74 + 0.25 * Math.cos(phase + beat * tau * u * 2.3),
            drift: u => (calm ? 0.03 : 0.15) * Math.sin(phase + 17 * u),
          },
        });
      }
    }
    fx.sprites({ name: 'pollen', at: 1.09, sprite: 'mote', count: pollen * fx.intensity, emit: 0.32,
      from: { shape: 'disc', r: radius * 0.35 }, speed: [0.8, 3.1], drag: 2, gravity: 0.72,
      life: [0.4, 0.92], size: [0.04, 0.075], sizeOver: u => 1 - u * u,
      color: ['core', 'accent', 'primary'], glow: 0.55 });
    fx.sound('hit', { at: 1.09, volume: 0.14 });
  };
}
