import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import type { Vec2 } from '../../core/types.ts';
import { glow } from '../../shapes/basic.ts';
import { barefoot } from '../../shapes/forest-spirit-flash.ts';

// Bend in local coordinates so a fork can start exactly on the parent's grain.
function rootPath(x: number, y: number, angle: number, length: number, bend: number, phase: number) {
  const dx = Math.cos(angle), dy = Math.sin(angle);
  return (t: number): Vec2 => {
    const cross = bend * Math.sin(Math.PI * t) * (Math.sin(8 * t + phase) + 0.32 * Math.sin(17 * t + phase));
    return [x + length * (dx * t - dy * cross), y + length * (dy * t + dx * cross)];
  };
}

export default defineEffect({
  id: 'footstep.glowing-roots', title: 'Glowing roots from a footstep', category: 'footstep',
  use: 'Play at a planted foot as luminous roots sprout from the sole, fork across the ground and put out tiny leaves.',
  find: {
    en: ['glowing roots sprout from foot', 'tree roots branching out from a footprint', 'magic roots spreading on the ground', 'druid footstep', 'take root underfoot'],
    zh: ['脚下长出发光的树根', '脚印生根', '树根沿地面分叉蔓延', '德鲁伊脚步', '落地生根'],
  },
  events: ['footstep', 'spell.cast'], timing: 'once', duration: 1.42, extent: 2.14, extentMax: 2.84,
  kind: 'growth', objects: ['footprint'], elemental: true,
  params: {
    count: { default: 7, min: 4, max: 9, about: 'Number of main roots emerging from the sole.' },
    reach: { default: 1.72, min: 1.18, max: 2.27, about: 'Length of the longest root beyond the foot.' },
    girth: { default: 0.19, min: 0.12, max: 0.26, about: 'Width of the roots where they meet the foot.' },
    bend: { default: 0.104, min: 0.046, max: 0.16, about: 'How far the roots twist away from a straight path.' },
    fork: { default: 0.38, min: 0.23, max: 0.49, about: 'Length of the side shoots as a fraction of the parent root.' },
    growth: { default: 0.58, min: 0.36, max: 0.76, about: 'Seconds for the longest roots to reach full length.' },
    sole: { default: 0.76, min: 0.54, max: 0.94, about: 'Half-size of the luminous barefoot impression.' },
    leaf: { default: 0.3, min: 0.14, max: 0.39, about: 'Length of a newly unfurled leaf at a fork.' },
  },
  variants: {
    sapling: { about: 'A small quick step leaves four slender green roots with broad new leaves.',
      colors: ['#5eda85', '#167055', '#c9fc68', '#fff7b4'], speed: 1.23, params: { count: 4, reach: 1.22, girth: 0.13, leaf: 0.33, growth: 0.4 } },
    ancient: { about: 'Heavy amber roots slowly anchor a guardian to the ground.',
      colors: ['#f8ae46', '#7f4225', '#ffe073', '#fff7ce'], speed: 0.82, params: { count: 6, reach: 2.21, girth: 0.26, growth: 0.75, sole: 0.92 } },
    moonlit: { about: 'A dense network of fine blue roots curls away from an unseen foot.',
      colors: ['#62bfff', '#5950bb', '#9effef', '#ecfaff'], parts: { footprint: { off: true } },
      params: { count: 9, bend: 0.15, fork: 0.47, girth: 0.14, leaf: 0.15 } },
  },
  build(fx) {
    const { count, reach, girth, bend, fork, growth, sole, leaf } = fx.p as Record<
      'count' | 'reach' | 'girth' | 'bend' | 'fork' | 'growth' | 'sole' | 'leaf', number>;
    const k = Math.sqrt(fx.intensity), soft = fx.look.edge > 0.2;
    const n = Math.round(count), stamp = sole * k;
    const step = keys([0, 0.72], [0.1, 1], [0.62, 1], [0.89, 0], [1, 0]);
    const glowPulse = keys([0, 0.46], [0.14, 1], [0.47, 0.56], [1, 0]);
    if (soft) fx.shape(glow, { name: 'footprint', space: 'ground', dur: 1.16,
      size: [stamp, 1.42 * stamp], color: 'primary', color2: 'accent', alpha: u => 0.58 * glowPulse(u), glow: 0.7 });

    const tips: { start: number; travel: number; path: (s: number) => Vec2; width: number }[] = [];
    for (let i = 0; i < n; i++) {
      // Stagger the two banks, leaving space beyond the toes and behind the heel.
      const side = i % 2 ? -1 : 1;
      const bank = Math.ceil((n - i % 2) / 2);
      const row = (Math.floor(i / 2) + 0.5) / bank;
      const theta = -1.49 + 2.54 * row + 0.13 * side + fx.rand.range(-0.15, 0.15);
      const angle = side === 1 ? theta : Math.PI - theta;
      const length = reach * k * fx.rand.range(0.79, 1);
      const width = girth * k * fx.rand.range(0.86, 1.14);
      const start = 0.038 + row * 0.075 + fx.rand.range(0, 0.045);
      const travel = growth * fx.rand.range(0.8, 1);
      const end = 1.34 - fx.rand.range(0, 0.09);
      const base = rootPath(0, 0, angle, length, bend, fx.rand.range(0, 6.28));
      const path = (s: number): Vec2 => {
        const [x, y] = base(s);
        return [x, y + (row - 0.56) * stamp * 0.78 * ease.out(clamp01(s * 4))];
      };
      const retreat = (t: number) => fx.reduced ? 1 : ease.smooth(clamp01((end - t - 0.04) / 0.31));
      const settle = ([x, y]: Vec2, t: number): Vec2 => {
        const scale = retreat(t);
        return [x * scale, y * scale];
      };
      const front = (t: number) => fx.reduced ? 1 : ease.out(clamp01((t - start) / travel));
      const weight = (t: number) => ease.out(clamp01((t - start) / (fx.reduced ? 0.26 : 0.11))) *
        ease.smooth(clamp01((end - t) / 0.43));
      const taper = (s: number) => (1 - 0.76 * s) * clamp01(9 * (1 - s)) * (1 + 0.1 * Math.sin(17 * s));
      const root = { space: 'ground' as const, dur: end, segments: 15, head: 1, tail: 0, taper,
        path: (s: number, u: number) => settle(path(s * front(u * end)), u * end) };
      fx.ribbon({ ...root, name: 'roots', width: u => width * weight(u * end),
        color: ['secondary', 'secondary', 'primary'], glow: 0.16 });
      fx.ribbon({ ...root, name: 'sap', width: u => width * 0.49 * weight(u * end),
        color: ['primary', 'primary', 'accent', 'core'], glow: 0.76 });
      tips.push({ start, travel, path, width });

      for (let j = 0; j < 2; j++) {
        const joint = 0.35 + j * 0.29 + fx.rand.range(-0.045, 0.045);
        const [x, y] = path(joint);
        const turn = (j ? -side : side) * fx.rand.range(0.61, 1.03);
        const shoot = rootPath(x, y, angle + turn, length * fork * (j ? 0.73 : 1), bend * 0.86, fx.rand.range(0, 6.28));
        // Invert the parent's ease-out to wait for the growing tip to reach this fork.
        const split = start + travel * (1 - Math.sqrt(1 - joint));
        const span = travel * (j ? 0.37 : 0.48);
        const open = (t: number) => ease.out(clamp01((t - split) / span));
        fx.ribbon({ name: 'rootlets', space: 'ground', dur: end, head: 1, tail: 0, segments: 7,
          path: (s, u) => settle(shoot(s * (fx.reduced ? 1 : open(u * end))), u * end),
          width: u => width * (j ? 0.47 : 0.61) * (soft ? 1 : 1.24) * weight(u * end) * open(u * end), taper: s => (1 - s) ** 0.56,
          color: ['primary', 'accent', 'accent'], glow: 0.5 });
        if (j === 0) {
          const [bx, by] = shoot(0.78);
          const leafAngle = angle + 1.54 * turn;
          const size = leaf * k * fx.rand.range(0.83, 1.08);
          const unfold = (t: number) => ease.out(clamp01((t - split - span * 0.58) / 0.16)) *
            ease.smooth(clamp01((end - t - 0.12) / 0.32));
          fx.ribbon({ name: 'leaves', space: 'ground', dur: end, head: 1, tail: 0, segments: 6,
            path: (s, u) => {
              const a = leafAngle - turn * s * 0.37;
              const r = size * s * unfold(u * end);
              return settle([bx + Math.cos(a) * r, by + Math.sin(a) * r], u * end);
            }, width: u => size * 0.52 * unfold(u * end), taper: s => Math.sin(Math.PI * s) ** 0.84,
            color: ['primary', 'accent', 'core'], glow: 0.32 });
        }
      }
    }
    // Keep the ribbons together in the ground pass, then add light at the moving tips.
    if (soft && !fx.reduced) {
      for (const { start, travel, path, width } of tips) {
        fx.shape(glow, { name: 'sap', space: 'ground', at: start, dur: travel,
          pos: u => path(ease.out(u)), size: u => width * 1.62 * Math.sin(Math.PI * u),
          color: 'accent', color2: 'core', glow: 0.84, alpha: 0.7 });
      }
    }
    fx.shape(barefoot, { name: 'footprint', space: 'ground', dur: 1.35,
      size: soft ? stamp : u => stamp * step(u), alpha: soft ? step : 1,
      color: 'secondary', color2: 'primary', color3: 'core',
      glow: 0.38, p: { heat: u => glowPulse(u) * 0.68 } });
    fx.sound('pop', { pitch: 0.69, volume: 0.33 });
    fx.sound('sparkle', { at: growth * 0.48, pitch: 0.93, volume: 0.29 });
  },
});
