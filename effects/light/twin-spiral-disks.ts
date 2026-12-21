import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { disc, glow } from '../../shapes/basic.ts';

const duration = 2.2;

function build(fx: Fx) {
  const { radius, turns, spin, width, angle, count, eye } = fx.p as Record<
    'radius' | 'turns' | 'spin' | 'width' | 'angle' | 'count' | 'eye', number>;
  const calm = fx.reduced;
  const flat = fx.look.solid > 0;
  const k = Math.sqrt(fx.intensity);
  const phase = fx.rand.range(-0.32, 0.32);
  const dur = duration * 0.94;
  const open = keys([0, 0], [calm ? 0.28 : 0.14, 1], [calm ? 0.7 : 0.87, 1], [0.98, 0]);
  const draw = keys([0, 0], [0.25, 1], [0.72, 1], [0.98, 0]);
  const tilt = (u: number) => angle + (calm ? 0 : 0.14 * Math.sin(TAU * (u - 0.28)));
  const gather = keys([0, 0.54], [0.19, 1], [0.73, 1], [0.88, 0.62], [0.98, 0]);
  const span = (u: number) => radius * k * (calm ? 1 : gather(u) * (0.84 + 0.16 * Math.sin(Math.PI * u)));
  const thick = (u: number) => width * span(u) * open(u) * (flat ? 1.25 : 1.08);

  // The two centres are antipodes on the floor. Reflecting the first coil through
  // the join preserves its tangent there, even while the pitch is changing.
  const centre = (side: number, u: number): [number, number] =>
    [side * span(u) * Math.cos(tilt(u)), side * span(u) * Math.sin(tilt(u))];
  const coil = (side: number, t: number, u: number, offset: number): [number, number] => {
    const [x, y] = centre(side, u);
    const wind = calm ? 0 : spin * (u - 0.5);
    const a = tilt(u) + offset + (1 - t) * (TAU * turns + phase + wind);
    const r = side * span(u) * (0.075 + 0.925 * t);
    return [x - r * Math.cos(a), y - r * Math.sin(a)];
  };
  const bridge = (s: number, u: number) => s < 0.5 ? coil(-1, 2 * s, u, 0) : coil(1, 2 - 2 * s, u, 0);
  const taper = (s: number) => 0.22 + 0.78 * Math.sin(Math.PI * s) ** 0.6;

  for (const side of [-1, 1]) {
    const pos = (u: number) => centre(side, u);
    const hue = side < 0 ? 'primary' : 'accent';
    if (!flat) fx.shape(glow, { name: 'haze', space: 'ground', pos, dur, size: u => 1.24 * span(u) * open(u),
      color: 'secondary', color2: hue, glow: 0.75, alpha: 0.58, p: { power: 1.45 } });
    fx.ribbon({ name: 'outerArms', space: 'ground', dur, segments: 48,
      path: (s, u) => coil(side, s, u, Math.PI), head: u => 0.97 * (calm ? 1 : draw(u)),
      width: u => 1.08 * thick(u), taper: s => Math.sin(Math.PI * s) ** 0.42,
      color: ['core', hue, hue, hue, 'secondary'], glow: 0.48 });
  }

  fx.ribbon({ name: 'wake', space: 'ground', dur, path: bridge, segments: 96,
    width: u => thick(u) * (flat ? 1.45 : 1.95), taper, color: 'secondary', alpha: flat ? 1 : 0.42, glow: 0.52 });
  fx.ribbon({ name: 'spirals', space: 'ground', dur, path: bridge, segments: 96,
    width: thick, taper, color: ['core', 'primary', 'primary', 'accent', 'accent', 'core'], glow: 0.58 });
  fx.ribbon({ name: 'seam', space: 'ground', dur, path: bridge, segments: 96,
    width: u => 0.36 * thick(u) * draw(u), taper: s => Math.sin(Math.PI * s) ** 3,
    color: ['primary', 'primary', 'core', 'accent', 'accent'], glow: 0.86 });

  for (const side of [-1, 1]) {
    fx.shape(disc, { name: 'eyes', space: 'ground', pos: u => centre(side, u), dur,
      size: u => 1.5 * span(u) * eye * open(u), color: side < 0 ? 'primary' : 'accent', color2: 'core',
      p: { radius: 0.52, hole: -0.1, bloom: 0.36 }, glow: 0.65 });
  }
  // Flecks escape above and below the meeting plane rather than sliding on it.
  fx.field({ name: 'stardust', space: 'ground', at: 0.26, emit: 1.04, count: count * fx.intensity,
    from3d: { shape: 'sphere', r: 0.24 * radius * k }, life: [0.34, 0.72], sprite: 'mote',
    speed: calm ? 0.28 : [1.2 * radius * k, 2.55 * radius * k], drag: 1.9, dragZ: 1.1,
    size: [0.035 * k, 0.078 * k], sizeOver: keys([0, 0], [0.14, 1], [0.55, 0.8], [1, 0]),
    color: ['core', 'accent', 'primary'], glow: 0.85 });
  fx.sound('whoosh', { volume: 0.32, pitch: 0.8 });
  fx.sound('sparkle', { at: 0.48, volume: 0.38 });
}

export default defineEffect({
  id: 'light.twin-spiral-disks', title: 'Twin spiral disks', category: 'light',
  use: 'Play midway between two linked spells as their spinning disks blend into a single light trail.',
  find: {
    en: ['two spiral disks blending trails', 'twin spiral discs', 'merging galaxy trails', 'linked whirlpools of light', 'double spiral vortex'],
    zh: ['两个螺旋光盘轨迹交融', '双螺旋星盘', '相连的光涡', '星系尾迹融合'],
  },
  events: ['pickup.powerup', 'checkpoint'], timing: 'once', duration, extent: 2.65, extentMax: 3.6,
  elemental: true, kind: 'trail', objects: [],
  params: {
    radius: { default: 1.24, min: 0.8, max: 1.65, about: 'Radius of each disk at full spread.' },
    turns: { default: 1.23, min: 0.94, max: 1.5, about: 'Turns of each arm from its eye to the rim.' },
    spin: { default: 4.6, min: 1.6, max: 6.4, about: 'Radians wound into each spiral during the link.' },
    width: { default: 0.155, min: 0.1, max: 0.21, about: 'Trail width as a share of the disk radius.' },
    angle: { default: 0.42, min: -0.65, max: 1.1, about: 'Inclination of the line between the eyes in radians.' },
    count: { default: 58, min: 18, max: 105, about: 'Number of motes thrown out of the shared trail.' },
    eye: { default: 0.19, min: 0.12, max: 0.26, about: 'Size of each bright eye relative to its disk.' },
  },
  variants: {
    binaryStars: { about: 'A slow pair of blue and gold stars with dense, finely wound arms.',
      colors: ['#49cbff', '#5534aa', '#ffb638'], speed: 0.72, params: { turns: 1.48, width: 0.11, eye: 0.22, count: 98 } },
    whirlpools: { about: 'Broad turquoise currents run side by side for a water spell.',
      colors: ['#16c6bc', '#23569a', '#93fff4'], params: { angle: 0, width: 0.2, turns: 1.05, spin: 3 } },
    quickLink: { about: 'A compact diagonal knot snaps tight for a quick pickup.',
      speed: 1.55, scale: 0.72, params: { angle: -0.62, spin: 6, count: 23, eye: 0.12 } },
  },
  build, reduced: build,
});
