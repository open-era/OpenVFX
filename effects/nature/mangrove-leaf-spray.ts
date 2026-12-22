import { defineEffect } from '../../core/index.ts';
import type { Vec2, Vec3 } from '../../core/types.ts';

const duration = 2.25;
const pi = Math.PI;
const project = ([x, y]: Vec3): Vec2 => [x, y];
const blade = (s: number) => Math.sin(pi * s) ** 0.73 * (0.77 + 0.45 * s);

export default defineEffect({
  id: 'nature.mangrove-leaf-spray', title: 'Mangrove leaves scatter droplets', category: 'nature',
  use: 'Place at a wet mangrove shoot when a branch is struck and sways, throwing water off its leaves in alternating fans.',
  find: {
    en: ['swaying mangrove leaves scatter droplets', 'wet branch shakes off rain', 'wind flings dew from leaf tips'],
    zh: ['摇曳的红树叶甩出水珠', '湿树枝抖落雨滴', '叶尖飞溅露水'],
  },
  events: ['hit.heavy'], elemental: true, timing: 'once', duration, extent: 2.7, extentMax: 3.55,
  kind: 'spray', objects: ['stem', 'leaves', 'veins'],
  params: {
    length: { default: 1.12, min: 0.83, max: 1.33, about: 'Length of the longest mangrove blade.' },
    width: { default: 0.45, min: 0.28, max: 0.56, about: 'Breadth of the waxy leaves.' },
    sway: { default: 0.36, min: 0.16, max: 0.53, about: 'Sideways travel of the shoot in each direction.' },
    count: { default: 7, min: 3, max: 12, about: 'Drops thrown from each wet tip per swing.' },
    speed: { default: 3.5, min: 2.2, max: 4.4, about: 'Launch speed of the leading drops.' },
    spread: { default: 1.28, min: 0.62, max: 1.67, about: 'Opening angle of each fan of water.' },
    radius: { default: 0.102, min: 0.062, max: 0.132, about: 'Radius of the largest beads on the leaf edges.' },
  },
  variants: {
    saltSquall: { about: 'A hard coastal gust flings a broad fan of fine spray.', speed: 1.23,
      params: { sway: 0.53, count: 12, speed: 4.4, spread: 1.46, radius: 0.074 } },
    morningDew: { about: 'A few heavy beads roll off broad blades in a light breeze.', speed: 0.78,
      params: { width: 0.55, count: 3, speed: 2.3, sway: 0.19, radius: 0.13 } },
    estuary: { about: 'A compact green shoot flicks bright brackish water from narrow leaves.',
      colors: ['#68c777', '#126050', '#c2e766', '#e3ffef'], params: { length: 0.86, width: 0.33, spread: 0.65 },
      parts: { spray: { colors: ['#69daed', '#207db3', '#bcffff'] } } },
    leafShed: { about: 'A swaying green mangrove bundle sheds loose leaves on each swing.',
      colors: ['#22dd55', '#0b6b2e', '#adf06b', '#e9ffd8'], gravity: 0.45,
      params: { length: 1.26, width: 0.5, sway: 0.5, count: 12, speed: 2.2, spread: 1.25, radius: 0.13 },
      parts: { spray: { sprite: 'petal', size: 2.25, colors: ['#22dd55', '#0b7a30', '#79ee67'] } } },
  },
  build(fx) {
    const { length, width, sway, count, speed, spread, radius } = fx.p as Record<
      'length' | 'width' | 'sway' | 'count' | 'speed' | 'spread' | 'radius', number>;
    const motion = fx.reduced ? 0.23 : 1;
    const lean = fx.rand.range(-0.1, 0.1);
    const halfCycle = 0.56;
    const phase = (u: number) => (duration * u - 0.23) * pi / halfCycle;
    const open = (u: number) => Math.min(1, Math.max(0, (0.97 - u) / 0.21));
    const stem = (s: number, u: number): Vec3 => [
      (-0.22 + (0.36 + lean) * s + sway * motion * s * s * Math.sin(phase(u) - 0.42 * s)) * open(u),
      (-1.22 + 2.08 * s - 0.07 * s * Math.cos(phase(u)) * motion) * open(u),
      0.16 * s * Math.cos(phase(u)) * motion * open(u),
    ];
    fx.ribbon({ alpha: open, name: 'stem', path: (s, u) => project(stem(s, u)), segments: 16, head: 1, tail: 0,
      width: u => 0.135 * open(u), taper: s => 1 - 0.56 * s, color: ['secondary', 'primary', 'accent'] });

    // Opposite pairs fan forward and back. One spine drives both the projected blade and the spatial launch.
    for (let i = 0; i < 6; i++) {
      const row = Math.floor(i / 2);
      const side = i % 2 ? 1 : -1;
      const joint = 0.37 + row * 0.28 + side * 0.024;
      const reach = length * (1 - row * 0.084) * fx.rand.range(0.94, 1.03);
      const pitch = -0.38 + 0.54 * row + fx.rand.range(-0.1, 0.1);
      const yaw = (row === 1 ? -side : side) * fx.rand.range(0.18, 0.53);
      const bow = fx.rand.range(0.12, 0.21);
      const delay = 0.035 * row + fx.rand.range(0, 0.034);
      const swing = (u: number) => Math.sin(phase(u) - 0.74 - delay * pi / halfCycle);
      const breadth = (u: number) => width * (1 - 0.09 * row) * (0.93 + 0.1 * motion * side * swing(u)) * open(u);
      const rib = (s: number, u: number): Vec3 => {
        const [x, y, z] = stem(joint, u);
        const a = pitch - side * motion * sway * (0.62 * swing(u) + 0.22 * s * Math.sin(phase(u) - 1.3));
        const b = yaw + 0.17 * motion * Math.cos(phase(u) - s);
        const r = reach * s * open(u);
        return [x + side * r * Math.cos(a) * Math.cos(b), y + r * (Math.sin(a) + 4 * bow * (1 - s)), z + r * Math.cos(a) * Math.sin(b)];
      };
      const face = (s: number, u: number): Vec2 => project(rib(s, u));
      fx.ribbon({ alpha: open, name: 'leaves', path: face, width: breadth, taper: blade, head: 1, tail: 0, segments: 18,
        color: row === 1 ? ['secondary', 'accent', 'primary'] : ['secondary', 'primary', 'accent'] });
      fx.ribbon({ alpha: open, name: 'leaves', path: (s, u) => {
        const [x, y] = face(s, u);
        const shift = breadth(u) * blade(s) * 0.23;
        return [x + side * Math.sin(pitch) * shift, y - Math.cos(pitch) * shift];
      }, width: u => breadth(u) * 0.46, taper: blade, head: 1, tail: 0, segments: 18,
      color: ['secondary', 'secondary', 'primary'] });
      fx.ribbon({ alpha: open, name: 'veins', path: face, head: 0.94, tail: 0, segments: 12,
        width: u => breadth(u) * 0.074, taper: s => 1 - s * 0.86, color: ['accent', 'core', 'primary'] });

      const first = (side > 0 ? 0.36 : 0.36 + halfCycle) + delay;
      const wet = (u: number) => {
        const t = duration * u;
        const until = first - t + (side > 0 && t > first ? 2 * halfCycle : 0);
        return radius * Math.max(0, Math.min(1, (0.52 - until) * 3.2, until * 32));
      };
      fx.ribbon({ alpha: open, name: 'dew', head: 1, tail: 0, segments: 8, width: u => wet(u) * 1.88,
        taper: s => Math.sqrt(4 * s * (1 - s)), color: ['core', 'primary', 'accent'],
        path: (s, u) => { const [x, y] = face(1, u); return [x, y - wet(u) * 2.1 * s]; } });
      for (let at = first; at < 1.68; at += 2 * halfCycle) {
        const [x, y, z] = rib(1, at / duration);
        // The middle blade snaps furthest outward; the upper pair tosses water high.
        const velocity = speed * (fx.reduced ? 0.49 : 1) * (row === 1 ? 1.1 : 0.94) * fx.rand.range(0.92, 1.04);
        const elevation = -0.04 + 0.39 * row;
        fx.sprites({ name: 'spray', sprite: 'drop', at, count: count * fx.intensity, emit: 0.045,
          from: { shape: 'disc', at: [x, y], r: radius * 0.58 },
          flight: { from3d: { shape: 'sphere', at: [x, y, z], r: radius * 0.58 }, tilt: yaw, dragZ: 1.5 },
          dir: side > 0 ? elevation : pi - elevation, spread, speed: [velocity * 0.5, velocity],
          life: [0.32, 0.56], drag: 1.7, gravity: fx.reduced ? 3.4 : 7.8,
          size: [radius * 0.65, radius * (1.12 + 0.39 * fx.look.edge)], rot: 'velocity', aspect: [1.08, 1.52],
          sizeOver: u => Math.min(1, 3.4 * (1 - u)), color: ['core', 'core', 'primary', 'accent'], glow: 0.08 });
      }
    }
    for (let i = 0; i < 3; i++) fx.sound('whoosh', { at: 0.26 + i * halfCycle, volume: 0.13, pitch: 1.38 + i * 0.09 });
  },
});
