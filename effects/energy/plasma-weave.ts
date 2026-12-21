import { defineEffect } from '../../core/index.ts';
import type { Fx } from '../../core/types.ts';
import { pillar } from '../../shapes/plasma-pillar.ts';

const duration = 1.7;

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const smooth = (v: number) => {
  const t = clamp01(v);
  return t * t * (3 - 2 * t);
};

// The leading point sweeps along the curve: quick off the mark, easing into the last obstacle.
const HEAD_POWER = 1.3;
const headOf = (drawTime: number, u: number) => 1 - (1 - clamp01(u / drawTime)) ** HEAD_POWER;
const passOf = (drawTime: number, s: number) => drawTime * (1 - clamp01(s) ** (1 / HEAD_POWER));

function drawWeave(fx: Fx, calm: boolean) {
  const { span, posts, weave, blockSize, width, wobble, drawTime, sparks } =
    fx.p as Record<'span' | 'posts' | 'weave' | 'blockSize' | 'width' | 'wobble' | 'drawTime' | 'sparks', number>;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const n = Math.max(2, Math.round(posts));
  const omega = Math.PI * n;
  const phase = fx.rand.angle();
  const side = fx.rand.sign();
  const skew = fx.rand.range(-0.24, 0.24);
  const drift = fx.rand.range(-0.03, 0.03);
  const motion = calm ? 0 : 1;
  const band = width * k;
  // The swing clears each block's top (p_halfH 0.54 of the block quad) by the weave margin.
  const swing = 0.54 * blockSize + weave;

  // The weave peaks where each obstacle stands, so the curve bends around every one in turn.
  const sx = (s: number) => -span + 2 * span * s;
  const baseY = (s: number) => side * swing * Math.sin(omega * s)
    + skew * Math.cos(omega * s) * Math.sin(Math.PI * s)
    + drift * Math.sin(Math.PI * s);
  const slope = (s: number) => side * swing * omega * Math.cos(omega * s)
    + skew * (-omega * Math.sin(omega * s) * Math.sin(Math.PI * s) + Math.PI * Math.cos(omega * s) * Math.cos(Math.PI * s))
    + drift * Math.PI * Math.cos(Math.PI * s);
  const ripple = (s: number, u: number) => wobble * motion * (0.016 * Math.sin(7 * Math.PI * s + phase + u * 6.4)
    + 0.009 * Math.sin(11 * Math.PI * s - phase * 2 + u * 9.3));
  const spine = (s: number, u: number): [number, number] => [sx(s), baseY(s) + ripple(s, u)];
  const normal = (s: number): [number, number] => {
    const dx = 2 * span;
    const dy = slope(s);
    const l = Math.hypot(dx, dy) || 1;
    return [-dy / l, dx / l];
  };
  const braid = (s: number, u: number): [number, number] => {
    const [x, y] = spine(s, u);
    const [nx, ny] = normal(s);
    const amp = wobble * band * 0.52 * (0.72 + 0.28 * Math.sin(5 * Math.PI * s + phase * 2 + u * 4.4 * motion));
    const off = Math.sin(5 * Math.PI * s + u * 8.2 * motion + phase) * amp;
    return [x + nx * off, y + ny * off];
  };

  const head = calm ? () => 1 : (u: number) => headOf(drawTime, u);
  const tail = calm ? () => 0 : (u: number) => smooth((u - 0.48) / 0.42);
  const life = (u: number) => (calm
    ? smooth(u / 0.14) * smooth((0.94 - u) / 0.24)
    : smooth(u / 0.085) * smooth((0.94 - u) / 0.14));
  const pinch = (q: number) => Math.sin(Math.PI * q) ** 0.45;

  // Obstacles: the blocks the plasma bends around, each flashing as the head passes it.
  for (let i = 0; i < n; i++) {
    const s = (i + 0.5) / n;
    const ox = sx(s);
    const size = blockSize;
    const passU = passOf(drawTime, s);
    const fStart = passU - 0.04 / duration;
    const fSpan = 0.34 / duration;
    const flare = calm ? () => 0 : (u: number) => clamp01((u - fStart) / fSpan);
    fx.shape(pillar, {
      name: 'obstacles', dur: duration, pos: [ox, 0], size,
      color: 'secondary', color2: 'primary', color3: 'accent', glow: 0.55,
      alpha: (u: number) => smooth(u / 0.055) * smooth((0.985 - u) / 0.13),
      p: { flare },
    });
    if (!calm) {
      const count = Math.max(1, Math.round(sparks * fx.intensity));
      fx.sprites({
        name: 'sparks', sprite: 'spark', at: Math.max(0, passU * duration - 0.03), dur: 0.6, count,
        life: [0.18, 0.46], from: { shape: 'ring', r: size * 0.56, at: [ox, 0] },
        speed: [1.1, 3.4], drag: 2.4, gravity: 1.6,
        size: [0.035, 0.075], aspect: [1.6, 3.2], sizeOver: (u: number) => 1 - 0.8 * u,
        alphaOver: (u: number) => 1 - u * u, color: ['core', 'accent', 'primary'], glow: 0.9,
      });
    }
  }

  // Plasma: a soft corona, the main band and a thin writ(h)ing filament riding it.
  const sweep = { dur: duration, head, tail };
  fx.ribbon({
    ...sweep, name: 'corona', path: spine, segments: 72,
    width: (u: number) => life(u) * width * k * (soft ? 1.5 : 1.3),
    taper: (q: number) => Math.sin(Math.PI * q) ** 0.4,
    color: ['secondary', 'secondary', 'primary', 'secondary', 'secondary'],
    alpha: soft ? 0.42 : 1, glow: 0.7,
  });
  fx.ribbon({
    ...sweep, name: 'ribbon', path: spine, segments: 88,
    width: (u: number) => life(u) * band,
    taper: (q: number) => pinch(q) * (0.84 + 0.16 * Math.sin(7 * Math.PI * q + phase)),
    color: ['secondary', 'primary', 'accent', 'core', 'accent', 'primary', 'secondary'],
    glow: 0.34,
  });
  fx.ribbon({
    ...sweep, name: 'filament', path: braid, segments: 76,
    width: (u: number) => life(u) * band * 0.38,
    taper: (q: number) => pinch(q) * (0.42 + 0.58 * (0.5 + 0.5 * Math.sin(9 * Math.PI * q + phase * 2)) ** 2),
    color: ['accent', 'core', 'primary', 'core', 'accent'], glow: 0.9,
  });
  fx.sound('zap', { volume: 0.85 });
  fx.sound('shimmer', { at: 0.12, volume: 0.45 });
}

export default defineEffect({
  id: 'energy.plasma-weave',
  title: 'Plasma obstacle weave',
  category: 'energy',
  use: 'Place along a row of obstacles when a glowing plasma arc should curve around each one in turn.',
  find: {
    en: ['glowing plasma curves around obstacles', 'plasma arc bending around blocks', 'energy ribbon weaving past obstacles', 'plasma slalom'],
    zh: ['等离子光线绕过障碍物', '发光等离子弧绕过方块', '能量带绕过障碍', '等离子蛇形光带'],
  },
  events: ['spell.cast', 'charge.release'],
  timing: 'once',
  duration,
  extent: 3.6,
  extentMax: 4.8,
  elemental: true,
  kind: 'trail',
  objects: ['obstacles'],
  params: {
    span: { default: 3.1, min: 2.4, max: 4.2, about: 'How far left and right the plasma runs.' },
    posts: { default: 4, min: 2, max: 6, about: 'How many obstacles the plasma bends around.' },
    weave: { default: 0.5, min: 0.42, max: 0.95, about: 'How far the plasma swings clear above and below each obstacle.' },
    blockSize: { default: 0.8, min: 0.58, max: 0.95, about: 'Half-size of the obstacle blocks.' },
    width: { default: 0.32, min: 0.2, max: 0.46, about: 'Width of the plasma band at its thickest.' },
    wobble: { default: 1, min: 0.4, max: 1.6, about: 'How much the inner filament and the band writhe as they go.' },
    drawTime: { default: 0.55, min: 0.38, max: 0.72, about: 'Share of the play the plasma takes to sweep past the obstacles.' },
    sparks: { default: 6, min: 2, max: 10, about: 'Sparks thrown off each obstacle as the plasma passes.' },
  },
  variants: {
    gauntlet: {
      about: 'A tight fast slalom past six close obstacles for a heavy cast.',
      speed: 1.25,
      params: { posts: 6, weave: 0.44, width: 0.24, blockSize: 0.62, drawTime: 0.46, sparks: 8 },
    },
    broad: {
      about: 'A wide lazy sweep around two big blocks for a slow spell.',
      speed: 0.85,
      params: { posts: 2, span: 4.0, weave: 0.88, blockSize: 0.92, width: 0.44, drawTime: 0.66, wobble: 1.3 },
    },
    ember: {
      about: 'A slow warm amber sweep with heavy sparks and a wide writhe.',
      speed: 0.8, colors: ['#ff9e3d', '#c43a1c', '#ffe889'],
      params: { posts: 3, weave: 0.78, width: 0.42, wobble: 1.5, drawTime: 0.68, sparks: 10 },
    },
  },
  build(fx) {
    drawWeave(fx, false);
  },
  reduced(fx) {
    drawWeave(fx, true);
  },
});
