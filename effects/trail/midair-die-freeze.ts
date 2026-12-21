import { clamp01, defineEffect, ease } from '../../core/index.ts';
import type { Vec2, Vec3 } from '../../core/types.ts';
import { airborneDie } from '../../shapes/airborne-die.ts';
import { ring } from '../../shapes/basic.ts';

export default defineEffect({
  id: 'trail.midair-die-freeze', title: 'Thrown die freezes in midair', category: 'trail',
  use: 'Play at the release point to suspend a tumbling die and its curved streak in midair before the roll resolves.',
  find: {
    en: ['thrown die freezes midair trail', 'time stop dice throw', 'floating six sided die', 'dice roll suspended in the air', 'frozen dice streak'],
    zh: ['抛出的骰子和拖尾定格在半空', '时间停止掷骰子', '悬空骰子', '投骰轨迹凝固'],
  },
  events: ['projectile.fire', 'ui.confirm'], elemental: true,
  timing: 'once', duration: 1.8, center: [1.55, 0.86], extent: 2.88, extentMax: 3.98,
  kind: 'trail', objects: ['die'],
  params: {
    reach: { default: 3.1, min: 2.3, max: 3.8, about: 'Horizontal distance from release to the suspended die.' },
    rise: { default: 1.65, min: 0.72, max: 2.38, about: 'Height of the die above its release when time stops.' },
    freezeAt: { default: 0.66, min: 0.42, max: 0.98, about: 'Seconds of free flight before both the die and its wake stop.' },
    radius: { default: 0.96, min: 0.72, max: 1.18, about: 'Size of the die from centre to its farthest corner.' },
    turns: { default: 1.15, min: 0.4, max: 1.7, about: 'Turns about the long arc of the tumble before the catch.' },
    width: { default: 0.34, min: 0.16, max: 0.51, about: 'Width of the central streak and spacing of its two fine edges.' },
    count: { default: 17, min: 7, max: 32, about: 'Number of suspended flecks at the instant the roll stops.' },
    pip: { default: 0.185, min: 0.14, max: 0.222, about: 'Radius of each recessed spot relative to the half face.' },
  },
  variants: {
    quickFlick: { about: 'A small die skims low and stops with a hairline trail.', params: { reach: 3.75, rise: 0.76, radius: 0.73, width: 0.17, freezeAt: 0.44, count: 8 } },
    highRoll: { about: 'A slow high lob with a broad gold wake and a shower of sparks.', colors: ['#ffac32', '#93341a', '#ffde6b', '#fff4cd'], params: { reach: 2.58, rise: 2.34, radius: 1.15, width: 0.46, freezeAt: 0.94, count: 30 } },
    timeLock: { about: 'A violet streak snaps still after a tight spin with no scattering flecks.', colors: ['#9662ed', '#40227d', '#44e2ff', '#ebfaff'], params: { turns: 1.64, width: 0.49, pip: 0.22, freezeAt: 0.55 }, parts: { flecks: { off: true } } },
  },
  build(fx) {
    const { reach, rise, freezeAt, radius, turns, width, count, pip } = fx.p as Record<
      'reach' | 'rise' | 'freezeAt' | 'radius' | 'turns' | 'width' | 'count' | 'pip', number>;
    const k = Math.sqrt(fx.intensity), calm = fx.reduced;
    const yaw = fx.rand.range(0.48, 0.76), pitch = fx.rand.range(0.39, 0.58);
    const cant = fx.rand.range(-0.32, 0.19), bend = fx.rand.range(0.35, 0.62);
    const travel = (u: number) => {
      const t = clamp01(u * fx.duration / freezeAt);
      return calm ? 0.74 + 0.26 * ease.smooth(t) : t;
    };
    const spin = (u: number) => (1 - travel(u)) * turns * Math.PI * (calm ? 0.32 : 2);
    const exit = (u: number) => 1 - ease.smooth(clamp01((u - 0.75) / 0.19));
    const depth = (t: number) => 4 * bend * t * (1 - t);
    const arc = (t: number, edge = 0): Vec3 => [reach * t, rise * t * (2.17 - 1.17 * t) + edge, depth(t)];
    // Shape and ribbon positions use the same projection, with the freeze point on the focal plane.
    const project = ([x, y, z]: Vec3): Vec2 => [x / (1 + z * 0.22), (y - z * 0.18) / (1 + z * 0.22)];
    const size = radius * k, band = width * k;
    const head = (u: number) => project(arc(travel(u)));
    const lock = project(arc(1));
    const clear = (u: number) => ease.in(clamp01((u - 0.7) / 0.21));
    fx.ribbon({ name: 'streak', path: s => project(arc(s)), head: travel, tail: clear,
      width: u => band * exit(u), taper: s => Math.pow(s, 0.66), segments: 30,
      color: ['secondary', 'primary', 'accent'], glow: 0.26 });
    for (const side of [-1, 1]) {
      fx.ribbon({ name: 'filaments', head: travel, tail: clear,
        path: s => project(arc(s, side * band * (0.3 + 0.75 * Math.sin(Math.PI * s)) * Math.sqrt(s))),
        width: u => band * 0.23 * exit(u), taper: s => Math.sin(Math.PI * s), segments: 30,
        color: side < 0 ? ['secondary', 'accent'] : ['primary', 'core'], glow: 0.38 });
    }
    fx.shape(ring, { name: 'catchRing', at: freezeAt, dur: 0.32, pos: lock, size: size * 1.19,
      color: 'accent', color2: 'core', glow: 0.28,
      p: { radius: u => 0.58 + (calm ? 0.15 : 0.28) * ease.outCubic(u), width: u => 0.089 * (1 - u) ** 2 } });
    fx.sprites({ name: 'flecks', sprite: 'spark', at: freezeAt, count: count * fx.intensity,
      from: { shape: 'ring', at: lock, r: 0.76 * size },
      flight: { from3d: { shape: 'sphere', at: arc(1), r: 0.83 * size }, dragZ: 10 },
      life: [0.34, 0.52], speed: calm ? 0.6 : [3.2 * size, 5.3 * size], drag: 10,
      size: [0.043 * size, 0.073 * size], aspect: [1.4, 2.4], sizeOver: u => 1 - u * u,
      color: ['core', 'accent', 'primary'], glow: 0.42 });
    fx.shape(airborneDie, { name: 'die', pos: head,
      size: u => size * ease.out(clamp01(u / 0.1)) * exit(u) / (1 + 0.22 * depth(travel(u))),
      rot: u => cant + spin(u) * 0.35, color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      p: { yaw: u => yaw - spin(u), pitch: u => pitch + spin(u) * 0.67, pip } });
    fx.signal('freeze', freezeAt);
    fx.sound('hit', { at: freezeAt, pitch: 1.65, volume: 0.48 });
    fx.feel({ at: freezeAt, hitstop: 32 });
  },
});
