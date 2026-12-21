import { defineEffect, keys } from '../../core/index.ts';

export default defineEffect({
  id: 'light.angle-lock-outline',
  title: 'Thin light outline at a fixed angle',
  category: 'light',
  use: 'Centre on a held pose or aligned piece and stop when it leaves the chosen angle.',
  find: {
    en: ['thin light outline holding angle', 'fixed tilt glow outline', 'hold a lean', 'slanted light frame', 'angle lock', 'steady balance marker'],
    zh: ['保持角度的细光轮廓', '固定倾角光框', '倾斜发光边框', '角度锁定', '平衡姿势提示'],
  },
  events: ['buff.defense', 'shield.on'],
  timing: 'sustained', duration: 2, attack: 0.14, release: 0.46,
  extent: 1.64, extentMax: 2.52,
  kind: 'rim', objects: [], elemental: true,
  params: {
    length: { default: 1.25, min: 0.8, max: 1.78, about: 'Half the span along the locked axis in units.' },
    angle: { default: 0.54, min: -1.4, max: 1.4, about: 'Fixed angle above horizontal in radians.' },
    breadth: { default: 0.34, min: 0.21, max: 0.62, about: 'Half the breadth before foreshortening, in half spans.' },
    bank: { default: 0.55, min: 0.18, max: 0.88, about: 'Bank around the long axis in radians, bringing one edge forward.' },
    width: { default: 0.044, min: 0.027, max: 0.068, about: 'Thickness of the luminous edge in half spans.' },
    bevel: { default: 0.51, min: 0.23, max: 0.81, about: 'Fraction of each end cut away at the corners.' },
    sweep: { default: 0.17, min: 0.08, max: 0.32, about: 'Fraction of the perimeter lit by each passing glint.' },
    count: { default: 3, min: 1, max: 5, about: 'Number of registration marks outside each end.' },
  },
  variants: {
    downhill: { about: 'A long amber guide holds a shallow descending line.', colors: ['#ffa441', '#d64330', '#fff090'], params: { angle: -0.32, breadth: 0.24, length: 1.6, count: 2 } },
    upright: { about: 'A tall blue frame marks a nearly upright pose.', colors: ['#32bfff', '#494bcc', '#97fff8'], params: { angle: 1.36, breadth: 0.53, bevel: 0.26, sweep: 0.28 }, speed: 0.7 },
    level: { about: 'A small level outline with one notch at each end marks horizontal alignment.', params: { angle: 0, length: 0.85, width: 0.06, count: 1, bevel: 0.76 }, parts: { flecks: { off: true } } },
  },
  build(fx) {
    const { length, angle, breadth, bank, width, bevel, sweep, count } = fx.p as Record<
      'length' | 'angle' | 'breadth' | 'bank' | 'width' | 'bevel' | 'sweep' | 'count', number>;
    const r = length * Math.sqrt(fx.intensity);
    const c = Math.cos(angle), s = Math.sin(angle), foreshorten = Math.cos(bank), depth = Math.sin(bank);
    const point = (a: number, b: number): [number, number, number] =>
      [r * (a * c - b * foreshorten * s), r * (a * s + b * foreshorten * c), r * b * depth];
    const project = (a: number, b: number): [number, number] => {
      const [x, y] = point(a, b);
      return [x, y];
    };
    const w = r * width * (1 + 0.28 * fx.look.solid);
    const cut = breadth * bevel, end = 1 - cut, side = breadth - cut;
    const start = fx.rand.next();
    const pulse = (u: number) => fx.reduced ? 0 : Math.cos(2 * Math.PI * (u + start));
    const close = {
      size: keys([0, 1], [0.12, 1.04], [0.39, 0.48], [0.53, 0]),
      alpha: keys([0, 1], [fx.look.solid > 0 ? 0.37 : 0.21, 1], [0.5, 0]),
    };
    // Arc length on the banked frame, not screen distance: the highlights slow on the foreshortened ends.
    const diagonal = Math.SQRT2 * cut;
    const half = 2 * (end + diagonal + side);
    const rim = (t: number): [number, number] => {
      const turn = t - Math.floor(t);
      const sign = turn < 0.5 ? 1 : -1;
      let d = (turn * 2 % 1) * half;
      if (d < 2 * end) return project(sign * (d - end), sign * breadth);
      d -= 2 * end;
      if (d < diagonal) return project(sign * (end + d / Math.SQRT2), sign * (breadth - d / Math.SQRT2));
      d -= diagonal;
      if (d < 2 * side) return project(sign, sign * (side - d));
      d = (d - 2 * side) / Math.SQRT2;
      return project(sign * (1 - d), -sign * (side + d));
    };
    const frame = { path: rim, segments: 128, head: 1, tail: 0, taper: () => 1, close };
    fx.ribbon({ ...frame, name: 'edge', color: 'secondary', width: u => w * (1.6 + 0.18 * pulse(u)), glow: 0.14 });
    fx.ribbon({ ...frame, name: 'thread', color: ['primary', 'accent', 'primary', 'accent', 'primary'], width: u => w * (1 - 0.12 * pulse(u)), glow: 0.54 });
    const marks = Math.round(count);
    for (const sign of [-1, 1]) {
      for (let i = 0; i < marks; i++) {
        const offset = (i - (marks - 1) / 2) / marks;
        const reach = 0.185 * (1 - 1.13 * Math.abs(offset));
        fx.ribbon({ name: 'notches', segments: 4, head: 1, tail: 0, close,
          path: t => project(sign * (1.06 + t * reach), offset * breadth * 1.95),
          width: u => w * (1.13 + 0.22 * pulse(u - Math.abs(offset))), taper: t => 1 - 0.38 * t, color: ['accent', 'primary'], glow: 0.5 });
      }
      fx.ribbon({ name: 'glints', segments: 36, head: 1, tail: 0,
        path: (t, u) => rim(start + (fx.reduced ? 0 : u) + sign * 0.25 + sweep * t),
        width: w * 1.32, taper: t => Math.sin(Math.PI * t), color: ['primary', 'accent', 'core', 'accent'], glow: 0.8,
        close: { size: keys([0, 1], [0.42, 0]), alpha: keys([0, 1], [0.14, 1], [0.38, 0]) } });
      const at = point(sign * end, sign * breadth);
      fx.sprites({ name: 'flecks', sprite: 'mote', rate: 5 * fx.intensity, life: [0.24, 0.5],
        from: { shape: 'point', at: [at[0], at[1]] }, flight: { from3d: { shape: 'sphere', at, r: w * 0.65 } },
        speed: [0.12 * r, 0.38 * r], size: [0.54 * w, 1.08 * w], sizeOver: keys([0, 0], [0.24, 1], [1, 0]),
        color: ['core', 'accent', 'primary'], glow: 0.65, close: { size: keys([0, 1], [0.32, 0]) } });
    }
    fx.sound('shield', { volume: 0.32 });
  },
});
