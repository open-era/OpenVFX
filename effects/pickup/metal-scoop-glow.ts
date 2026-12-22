import { defineEffect, ease, keys } from '../../core/index.ts';
import { metalScoop, scoopRadiance, scoopStar } from '../../shapes/metal-scoop-glow.ts';

export default defineEffect({
  id: 'pickup.metal-scoop-glow',
  title: 'Metal scoop pickup glow',
  category: 'pickup',
  use: 'Play at the collection point when a player picks up a metal scoop to catch a streak of light on its rim.',
  find: {
    en: ['metal scoop pickup glow', 'collect steel scoop', 'shiny feed scoop reward', 'metal grain scoop glint', 'scoop tool pickup sparkle'],
    zh: ['金属铲勺拾取光效', '拾取金属舀勺', '不锈钢粮铲闪光', '获得工具光晕'],
  },
  events: ['pickup.item'],
  timing: 'once', duration: 1.04,
  kind: 'glow', objects: ['scoop'],
  extent: 1.72, extentMax: 2.25,
  params: {
    size: { default: 1.28, min: 0.93, max: 1.55, about: 'Length of the metal scoop from its centre to the end of the grip.' },
    breadth: { default: 1, min: 0.72, max: 1.28, about: 'Width of the open trough and its curved front lip.' },
    angle: { default: 0.54, min: 0.22, max: 0.96, about: 'Angle in radians at which the handle points up to the right.' },
    radius: { default: 1.56, min: 1.05, max: 1.97, about: 'Reach of the light and the wreath of floating sparks.' },
    count: { default: 12, min: 5, max: 23, about: 'Number of sparks that break away from the glow.' },
    gleam: { default: 0.38, min: 0.22, max: 0.56, about: 'Half length of the star catching on the cutting edge.' },
    sweepTime: { default: 0.46, min: 0.29, max: 0.62, about: 'Seconds for the reflection to cross from lip to handle.' },
  },
  variants: {
    flour: { about: 'A small pale steel flour scoop with a short glint for a quick kitchen pickup.', colors: ['#accbe6', '#3a5471', '#8cc4ff'], scale: 0.76, speed: 1.25, params: { breadth: 0.79, count: 6, gleam: 0.24, sweepTime: 0.32 } },
    brass: { about: 'A wide brass grain scoop throws an amber star as it enters the inventory.', colors: ['#edb154', '#91402b', '#ffda6b'], params: { breadth: 1.22, angle: 0.35, gleam: 0.54, count: 19 } },
    moonlit: { about: 'A long violet glow and a slow silver reflection mark a rare tool.', colors: ['#abb5ff', '#422b96', '#c57cff'], speed: 0.8, params: { radius: 1.94, sweepTime: 0.61, angle: 0.83, count: 21 } },
    rolling: { about: 'A scoop that rolls round as the reflected band sweeps across it, for a lively tool pickup.', spin: 4.2, params: { sweepTime: 0.58, gleam: 0.52 } },
  },
  build(fx) {
    const { size, breadth, angle, radius, count, gleam, sweepTime } = fx.p as Record<'size' | 'breadth' | 'angle' | 'radius' | 'count' | 'gleam' | 'sweepTime', number>;
    const k = Math.sqrt(fx.intensity);
    const open = keys([0, 0], [0.09, 0.75], [0.2, 1.06], [0.32, 1], [0.7, 1], [0.83, 0.87], [0.97, 0]);
    const lift = keys([0, -0.17], [0.25, 0.04], [0.62, 0.08], [0.83, 0.19], [1, 0.48]);
    const bloom = keys([0, 0], [0.14, 0.82], [0.28, 1.06], [0.52, 0.91], [0.77, 0.63], [0.96, 0]);
    const tilt = (u: number) => angle - 0.16 * (1 - ease.outCubic(u)) + 0.055 * u;
    const soft = fx.look.edge > 0.2;
    fx.shape(scoopRadiance, {
      name: 'halo', dur: 0.96, size: u => radius * k * bloom(u), rot: u => u * 0.35,
      color: 'accent', color2: 'secondary', glow: soft ? 0.86 : 0.12,
      alpha: soft ? 0.72 : 1, p: { rays: 12, reach: u => 0.58 + 0.4 * bloom(u) },
    });
    fx.sprites({
      name: 'sparks', at: 0.1, emit: 0.28, count: count * fx.intensity, life: [0.36, 0.59],
      sprite: 'flare', from: { shape: 'ring', r: radius * 0.48 * k }, speed: [0.55 * radius, 1.22 * radius],
      drag: 2.2, gravity: -0.65, size: [0.09, soft ? 0.23 : 0.154], rot: 0,
      sizeOver: keys([0, 0], [0.24, 1], [0.55, 0.76], [0.94, 0]),
      color: ['accent', 'core', 'primary'], glow: 0.86,
    });
    fx.shape(metalScoop, {
      name: 'scoop', dur: 0.96, size: u => size * k * open(u), pos: u => [0, lift(u) * k], rot: tilt,
      color: 'primary', color2: 'secondary', color3: 'core', glow: 0,
      p: { breadth, polish: 0.9, sweep: u => -1.04 + 2.1 * (0.96 * u - 0.12) / sweepTime },
    });
    // Keep the glint on the same rolled corner throughout the little pickup bounce.
    const start = 0.04 + sweepTime * 0.2;
    const flash = keys([0, 0], [0.27, 1], [0.5, 0.64], [0.79, 0.28], [1, 0]);
    fx.shape(scoopStar, {
      name: 'glint', at: start, dur: 0.38, size: u => gleam * k * flash(u), rot: u => 0.3 * u,
      pos: u => {
        const t = (start + u * 0.38) / 0.96;
        const c = Math.cos(tilt(t)), s = Math.sin(tilt(t));
        const x = -0.75 * size * open(t), y = 0.39 * breadth * size * open(t);
        return [k * (x * c - y * s), k * (lift(t) + x * s + y * c)];
      },
      color: 'core', color2: 'accent', glow: 0.85,
    });
    fx.sound('sparkle', { at: start, pitch: 1.24, volume: 0.43 });
  },
});
