import { defineEffect, keys, bump } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/types.ts';
import { sealedLetter } from '../../shapes/sealed-letter.ts';

const duration = 1.25;

function flight(calm: boolean) {
  return function build(fx: Fx) {
    const { reach, arch, size, trail, width, count, seal, glide } = fx.p as Record<'reach' | 'arch' | 'size' | 'trail' | 'width' | 'count' | 'seal' | 'glide', number>;
    const k = Math.sqrt(fx.intensity);
    const span = reach * (calm ? 0.24 : 1);
    const bow = arch * (calm ? 0.16 : 1);
    const arrive = (u: number) => {
      const t = Math.min(1, u / glide);
      return t + 0.095 * Math.sin(Math.PI * (2 * t - 1));
    };
    const point = (s: number): Vec2 => [span * (s - 0.5), bow * (Math.sin(Math.PI * s) - 0.44)];
    const body = keys([0, 0], [0.11, 1.08], [0.19, 1], [glide, 1], [0.96, 0]);
    const tail = (u: number) => Math.max(0, arrive(u) - trail * Math.min(1, Math.max(0, (0.96 - u) / (0.96 - glide))));
    const wake = keys([0, 0], [0.14, 1], [glide, 1], [0.95, 0]);
    const ribbonLife = 0.96;
    const strand = (offset: number) => (s: number, age: number): Vec2 => {
      const u = age * ribbonLife;
      const start = tail(u);
      const [x, y] = point(start + (arrive(u) - start) * s);
      const lag = (calm ? 1.85 : 0.43) * (1 - s) * size * wake(u);
      return [x - lag, y + offset * (1 - s * s) * size * wake(u)];
    };
    const band = width * k * (calm ? 0.84 : 1);
    const streak = (age: number) => band * wake(age * ribbonLife);
    fx.ribbon({
      name: 'lightTrail', dur: duration * ribbonLife, path: strand(0), segments: 32,
      width: u => streak(u), taper: s => Math.sqrt(s),
      color: ['secondary', 'primary', 'primary'], glow: 0.52,
    });
    fx.ribbon({
      name: 'lightTrail', dur: duration * ribbonLife, path: strand(0), segments: 32,
      width: u => 0.36 * streak(u), taper: s => s,
      color: ['accent', 'core'], glow: 0.78,
    });
    for (const side of [-1, 1]) {
      fx.ribbon({
        name: 'streamers', dur: duration * ribbonLife, path: strand(side * 0.46), segments: 28,
        width: u => 0.44 * streak(u), taper: s => Math.sin(Math.PI * s),
        color: side > 0 ? 'accent' : 'secondary', glow: 0.4,
      });
    }
    // Scatter short-lived sparks from successive points on the route, not the emitter origin.
    const total = Math.round(count * fx.intensity);
    for (let i = 0; i < 7; i++) {
      const u = (0.1 + i * 0.135) * glide;
      const [x, y] = point(arrive(u));
      fx.sprites({
        name: 'sparks', at: u * duration, count: Math.round((i + 1) * total / 7) - Math.round(i * total / 7),
        from: { shape: 'disc', at: [x - size * 0.6, y], r: size * 0.51 },
        sprite: 'flare', life: [0.19, 0.31], speed: calm ? 0.16 : [0.35, 1.25], drag: 3,
        size: [0.09 * k, 0.19 * k], sizeOver: bump(0.29),
        color: ['core', 'accent', 'secondary'], glow: 0.68,
      });
    }
    fx.shape(sealedLetter, {
      name: 'letter', dur: duration, pos: u => point(arrive(u)),
      size: u => size * body(u) * Math.pow(fx.intensity, 0.15),
      rot: u => calm ? 0.08 : 0.74 * Math.atan(Math.PI * bow * Math.cos(Math.PI * arrive(u)) / span),
      p: { seal }, color: 'primary', color2: 'accent', color3: 'secondary', glow: 0,
    });
    fx.sound('whoosh', { volume: 0.42, pitch: 1.3 });
    fx.sound('sparkle', { at: glide * duration, volume: 0.48 });
  };
}

export default defineEffect({
  id: 'light.flying-letter',
  title: 'Flying letter with a light trail',
  category: 'light',
  use: 'Place midway between sender and recipient to send a sealed message arcing from left to right.',
  find: {
    en: ['folded message flying light trail', 'flying envelope', 'send mail', 'magic letter delivery', 'sealed note with sparkling wake'],
    zh: ['信封飞行光轨', '折叠信件', '发送邮件', '魔法传信', '飞信拖尾'],
  },
  events: ['ui.confirm'], timing: 'once', duration, extent: 2.9, extentMax: 3.65,
  kind: 'trail', objects: ['letter'],
  params: {
    reach: { default: 4, min: 2.6, max: 5, about: 'Distance between the two ends of the flight.' },
    arch: { default: 1.08, min: 0.12, max: 1.85, about: 'Height of the arc above the delivery point.' },
    size: { default: 0.79, min: 0.54, max: 1, about: 'Half-width of the folded letter and spread of the wake.' },
    trail: { default: 0.58, min: 0.32, max: 0.94, about: 'Fraction of the flight traced by the luminous tail.' },
    width: { default: 0.22, min: 0.12, max: 0.36, about: 'Width of the main streak just behind the paper.' },
    count: { default: 28, min: 10, max: 56, about: 'Number of glints shed along the flight path.' },
    seal: { default: 0.19, min: 0.11, max: 0.32, about: 'Radius of the seal relative to the paper half-width.' },
    glide: { default: 0.76, min: 0.62, max: 0.82, about: 'Fraction of the play before the letter reaches its destination.' },
  },
  variants: {
    express: { about: 'Fast, nearly level air mail with a long electric blue streak.', speed: 1.32, colors: ['#37bcff', '#2937ad', '#80fff3'], params: { arch: 0.18, size: 0.62, trail: 0.92, width: 0.16 } },
    invitation: { about: 'A rose invitation with a large seal that floats over a high arc.', speed: 0.82, colors: ['#ff91ab', '#952b61', '#ffd68a'], params: { size: 0.97, seal: 0.3, arch: 1.72, count: 42 } },
    secret: { about: 'A short violet dispatch with a narrow wake and no side streamers.', colors: ['#ae87f7', '#492394', '#ffb7ef'], parts: { streamers: { off: true } }, params: { reach: 2.8, count: 12, width: 0.13, trail: 0.34 } },
    glowingNote: { about: 'A glowing golden note that drifts slowly upward on a wide, soft halo of light.', speed: 0.62, glow: 2.4, colors: ['#fff4c2', '#ffb02e', '#ff8a3d'], params: { reach: 3.2, arch: 1.58, size: 0.74, trail: 0.82, width: 0.36, count: 20, seal: 0.14, glide: 0.82 } },
  },
  build: flight(false), reduced: flight(true),
});
