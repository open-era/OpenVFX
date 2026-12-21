import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx, Vec2, Vec3 } from '../../core/types.ts';
import { samaraNut, samaraVane } from '../../shapes/spinning-seed-streak.ts';

const params = {
  radius: { default: 0.31, min: 0.22, max: 0.42, about: 'Half length of the seed kernel in units.' },
  wing: { default: 3.25, min: 2.15, max: 4, about: 'Length of the papery wing in kernel radii.' },
  turns: { default: 2.35, min: 1.1, max: 3.4, about: 'Number of turns about the tilted spindle during flight.' },
  bend: { default: 0.7, min: 0.22, max: 1.14, about: 'Height of the bends in the flight path.' },
  length: { default: 0.49, min: 0.28, max: 0.75, about: 'Fraction of the flight retained as a light streak.' },
  width: { default: 0.32, min: 0.17, max: 0.46, about: 'Width of the luminous wake at the seed.' },
  pollen: { default: 30, min: 12, max: 60, about: 'Grains shed from the spinning wing over the flight.' },
};

function build(fx: Fx<keyof typeof params>) {
  const { radius, wing, turns, bend, length, width, pollen } = fx.p as Record<keyof typeof params, number>;
  const calm = fx.reduced;
  const k = Math.sqrt(fx.intensity);
  const phase = fx.rand.range(0.5, 2.6);
  const drift = fx.rand.range(-0.32, 0.32);
  const side = fx.rand.sign();
  const arrive = keys([0, 0], [0.1, 1.05], [0.18, 1], [0.78, 1], [0.9, 0.56], [0.965, 0]);
  const size = (u: number) => radius * k * arrive(u);
  const angle = (u: number) => phase + (calm ? 0.34 : TAU * turns) * (u + 0.03 * Math.sin(TAU * u));
  // Tilt the spindle away from the viewer. Its projected length and the face catching light vary together.
  const axis = (u: number): Vec3 => {
    const a = angle(u);
    return [Math.cos(a), 0.8 * Math.sin(a), 0.6 * Math.sin(a)];
  };
  const spin = (u: number) => Math.atan2(axis(u)[1], axis(u)[0]);
  const bank = (u: number) => axis(u)[2] / 0.6;
  const center = (u: number): Vec3 => {
    const f = u + 0.12 * u * (1 - u);
    const wave = TAU * f + drift;
    return [4.65 * (f - 0.5) * (calm ? 0.12 : 1), side * bend * Math.sin(wave) * (calm ? 0.15 : 1),
      0.42 * bend * Math.cos(wave)];
  };
  const onWing = (u: number, distance: number): Vec3 => {
    const [x, y, z] = center(u);
    const [dx, dy, dz] = axis(u);
    const arm = size(u) * distance;
    return [x + dx * arm, y + dy * arm, z + dz * arm];
  };
  const project = ([x, y]: Vec3): Vec2 => [x, y];
  const kernel = (u: number) => project(onWing(u, -0.34));
  const vane = (u: number) => project(onWing(u, 0.12 + wing * 0.48));
  const span = (u: number) => Math.min(length, u, 2.6 * (1 - u));
  const path = (s: number, u: number): Vec2 => {
    const t = u - (1 - s) * span(u);
    const [x, y] = kernel(t);
    return calm ? [x - 3.2 * (u - t), y + 0.16 * Math.sin(Math.PI * s)] : [x, y];
  };
  const wake = keys([0, 0], [0.085, 1], [0.75, 1], [0.9, 0.48], [0.965, 0]);
  const fade = keys([0, 1], [0.84, 1], [0.94, 0]);
  const band = (u: number) => k * width * wake(u);
  fx.ribbon({ name: 'wake', path, segments: 42, width: u => band(u) * 1.48,
    taper: s => s ** 0.76, color: ['secondary', 'primary', 'accent'], glow: 0.46,
    alpha: u => fade(u) * (fx.look.solid > 0 ? 1 : 0.69) });
  fx.ribbon({ name: 'streak', path, segments: 42, width: u => band(u) * 0.48,
    taper: s => Math.sqrt(s), color: ['primary', 'accent', 'core'], glow: 0.94, alpha: fade });

  // A short release at each wingtip sample leaves the grains free to drift away from the flight path.
  for (let i = 0; i < 6; i++) {
    const t = 0.1 + 0.118 * i;
    fx.field({ name: 'pollen', at: t * fx.duration, emit: 0.05, count: Math.round(pollen * fx.intensity / 6),
      from3d: { shape: 'sphere', at: onWing(t, wing * 0.7), r: 0.08 * k },
      sprite: 'mote', life: [0.22, 0.41], speed: calm ? 0.16 : [0.48, 1.45], drag: 1.6, gravity: 1.8,
      size: [0.043 * k, 0.085 * k], sizeOver: u => 1 - u * u, color: ['core', 'accent', 'primary'], glow: 0.78 });
  }
  fx.shape(samaraVane, { name: 'wing', pos: vane, rot: spin, color: 'accent', color2: 'secondary', color3: 'core',
    size: [u => size(u) * wing * 0.57 * Math.hypot(axis(u)[0], axis(u)[1]), u => size(u) * (0.38 + wing * 0.23)],
    p: { bank }, glow: 0.12 });
  fx.shape(samaraNut, { name: 'seed', pos: kernel, rot: spin, size, color: 'primary', color2: 'secondary',
    color3: 'core', p: { bank }, glow: 0.1 });
  fx.sound('whoosh', { at: 0.06, volume: 0.34, pitch: 1.28 });
  fx.sound('sparkle', { at: 0.32, volume: 0.45 });
}

export default defineEffect({
  id: 'nature.spinning-seed-streak', title: 'Spinning seed with a light streak', category: 'nature',
  use: 'Place midway across a nature spell’s flight to send a spinning winged seed from left to right.',
  find: {
    en: ['spinning seed leaves light streak', 'winged maple seed light trail', 'glowing samara', 'twirling seed projectile'],
    zh: ['旋转种子拖出光痕', '发光枫树翅果', '飞旋种子拖尾', '种子弹道'],
  },
  events: ['projectile.fire', 'spell.cast'], kind: 'trail', objects: ['seed', 'wing'], elemental: true,
  timing: 'once', duration: 1.8, extent: 3.05, extentMax: 3.8, params,
  variants: {
    spring: { about: 'A broad green wing carries a long golden pollen trail.', colors: ['#90df51', '#197254', '#ffd95a'],
      params: { wing: 3.95, radius: 0.38, pollen: 54, turns: 1.65 } },
    dart: { about: 'A fast seed spins along a shallow arc with a long copper streak.', speed: 1.42,
      colors: ['#fd8b34', '#bd3919', '#ffdc68'],
      params: { bend: 0.23, turns: 3.15, radius: 0.32, length: 0.72, width: 0.35, pollen: 12 } },
    moonlit: { about: 'A slow silver-blue seed draws a broad luminous S in the air.', speed: 0.78,
      colors: ['#89caff', '#5644c8', '#a8fffa'], params: { bend: 1.09, length: 0.74, width: 0.36, turns: 1.25 } },
  },
  build, reduced: build,
});
