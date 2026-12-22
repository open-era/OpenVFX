import { defineEffect, ease, fall, keys } from '../../core/index.ts';
import { jawGlint, watchPinion, watchTweezers } from '../../shapes/tweezers-gear-grip.ts';

export default defineEffect({
  id: 'tech.tweezers-gear-grip', category: 'tech', title: 'Tweezers gripping a tiny gear',
  use: 'Play at the centre of a loose gear as a watchmaker pinches it between polished tips and lifts it free.',
  find: {
    en: ['tweezers glint gripping tiny gear', 'watchmaker lifts a cog', 'precision tweezer tips closing', 'pinion pickup', 'clock repair'],
    zh: ['镊子夹起微小齿轮', '镊尖闪光', '钟表维修', '夹取小齿轮'],
  },
  events: ['pickup.item'], timing: 'once', duration: 1.2,
  center: [1, 1.12], extent: 2.03, extentMax: 2.55,
  kind: 'jolt', objects: ['gear', 'tweezers'],
  params: {
    radius: { default: 0.44, min: 0.32, max: 0.55, about: 'Outer radius of the gear in the open tips.' },
    teeth: { default: 10, min: 8, max: 16, about: 'Number of teeth rounded to pairs for opposite contact faces.' },
    opening: { default: 0.31, min: 0.13, max: 0.43, about: 'Clearance on each side before the pinch.' },
    gauge: { default: 0.19, min: 0.15, max: 0.25, about: 'Thickness of each steel leaf.' },
    pinch: { default: 0.44, min: 0.34, max: 0.55, about: 'Seconds until the two flats meet the teeth.' },
    travel: { default: 0.65, min: 0.28, max: 0.94, about: 'Distance the tweezers carry the pinion after contact.' },
    flare: { default: 0.57, min: 0.32, max: 0.8, about: 'Reach of the specular rays at each jaw.' },
    count: { default: 5, min: 2, max: 10, about: 'Loose flecks of light scattered from each contact.' },
  },
  variants: {
    jeweller: { about: 'Fine silver points lift a small gold watch wheel slowly.', speed: 0.8,
      colors: ['#c6def2', '#475470', '#ffb334', '#fffbe0'], params: { radius: 0.34, teeth: 14, gauge: 0.15, pinch: 0.52 } },
    snap: { about: 'A quick tight pinch and a short lift for a routine pickup.', speed: 1.38,
      scale: 0.83, params: { opening: 0.17, pinch: 0.35, travel: 0.32, count: 2, flare: 0.35 } },
    salvage: { about: 'Heavy copper jaws pluck out a coarse cog with a shower of flecks.',
      colors: ['#ffa255', '#7a3546', '#74e6ed', '#fff3cb'], params: { gauge: 0.24, radius: 0.54, teeth: 8, count: 10, travel: 0.9 } },
    gemPickup: { about: 'Bright silver tweezers pinch shut with a wide jaw glint and lift, leaving the faceted gem to the game.',
      colors: ['#e8f4ff', '#4a5a78', '#ffd36b', '#fffdf2'], params: { flare: 0.8, count: 8, travel: 0.72, opening: 0.26 },
      parts: { gear: { off: true } } },
  },
  build(fx) {
    const { radius, teeth, opening, gauge, pinch, travel, flare, count } = fx.p as
      Record<'radius' | 'teeth' | 'opening' | 'gauge' | 'pinch' | 'travel' | 'flare' | 'count', number>;
    const calm = fx.reduced;
    const k = Math.sqrt(fx.intensity);
    const duration = fx.duration;
    const hit = pinch / duration;
    const lean = fx.rand.range(0.64, 0.78);
    const cant = fx.rand.range(0.23, 0.42);
    const yaw = fx.rand.range(-0.22, 0.22);
    // Orthographic projection of the two axes of the tool. Keep the depth of each contact for the scatter.
    const dx = Math.sin(lean), dy = Math.cos(lean);
    const across = Math.cos(yaw);
    const along = Math.cos(cant);
    const step = (u: number, a: number, b: number) => ease.inOut(Math.min(1, Math.max(0, (u - a) / (b - a))));
    const closed = (u: number) => step(u, hit * 0.51, hit);
    const rise = (u: number) => travel * (calm ? 0.22 : 1) * step(u, hit + 0.06, 0.75);
    const size = (u: number) => k * (1 - step(u, 0.735, 0.965));
    const shaft = (u: number) => size(u) * (0.14 + 0.86 * step(u, 0, hit * 0.47));
    const approach = (u: number) => (calm ? 0.1 : 0.56) * (1 - step(u, 0, hit * 0.74));
    const gap = (u: number) => radius * 0.982 + opening * (calm ? 0.45 : 1) * (1 - closed(u));
    const project = (u: number, x: number, y: number): [number, number] => {
      const h = along * (y + k * rise(u));
      return [across * x * dy + dx * h, -across * x * dx + dy * h];
    };
    const gearSize = (u: number) => radius * size(u) * (0.55 + 0.45 * step(u, 0, 0.1)) / 0.92;
    const spin = calm ? 0 : fx.rand.range(0.35, 0.74);
    fx.shape(watchPinion, {
      name: 'gear', dur: duration, pos: u => project(u, 0, 0), rot: -lean,
      size: [u => across * gearSize(u), u => along * gearSize(u)],
      color: 'accent', color2: 'secondary', color3: 'core', glow: 0,
      p: { teeth: 2 * Math.round(teeth / 2), turn: u => spin * (1 - step(u, 0, hit)),
        shine: u => (u - hit - 0.11) * 11 },
    });
    const length = 1.66;
    const offset = (u: number) => k * approach(u) + shaft(u) * length * 0.49 / 0.55;
    fx.shape(watchTweezers, {
      name: 'tweezers', dur: duration, pos: u => project(u, 0, offset(u)), rot: -lean,
      size: [u => across * 1.26 * shaft(u), u => along * length * shaft(u)],
      color: 'primary', color2: 'secondary', color3: 'core', glow: 0,
      p: { gap: u => gap(u) / 1.26, gauge: gauge / 1.26, shine: u => 1.06 - 1.08 * u / hit },
    });
    for (const side of [-1, 1]) {
      const at = pinch - (side < 0 ? 0.066 : 0.012);
      const life = 0.31;
      const pulse = keys([0, 0], [0.23, 1], [0.42, 0.69], [0.8, 0.25], [1, 0]);
      const ray = flare * Math.min(1, radius / 0.43) * k * (calm ? 0.57 : 1) * (side < 0 ? 1 : 0.76);
      fx.shape(jawGlint, {
        name: 'glints', at, dur: life, pos: v => {
          const u = (at + life * v) / duration;
          return project(u, side * shaft(u) * (gap(u) + gauge * 0.18), k * approach(u));
        },
        size: [v => ray * pulse(v), v => 1.26 * ray * pulse(v)], rot: v => yaw + side * 0.33 * v,
        color: 'primary', color2: 'core', glow: 0.84,
      });
      const x = side * k * radius;
      const [px, py] = project(hit, x, 0);
      fx.field({
        name: 'flecks', at: pinch, count: count * fx.intensity, sprite: 'spark', life: [0.14, 0.29],
        from3d: { shape: 'sphere', at: [px, py, x * Math.sin(yaw)], r: 0.036 * k },
        speed: calm ? 0.45 : [1.4 * k, 3.5 * k], drag: 4, gravity: 1.6, size: [0.036, 0.064],
        sizeOver: fall(0.14), aspect: [1.3, 2.3], color: ['core', 'accent', 'primary'], glow: 0.65,
      });
    }
    fx.signal('grip', pinch);
    fx.sound('click', { at: pinch, volume: 0.6, pitch: 1.26 });
    fx.sound('tick', { at: pinch + 0.08, volume: 0.32, pitch: 1.6 });
  },
});
