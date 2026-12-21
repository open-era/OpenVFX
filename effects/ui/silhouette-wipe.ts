import { clamp01, defineEffect, ease } from '../../core/index.ts';
import type { Fx } from '../../core/types.ts';
import { silhouetteWipe } from '../../shapes/silhouette-wipe.ts';

type Control = 'radius' | 'span' | 'lift' | 'height' | 'angle' | 'travel' | 'breadth';

function stencil(calm: boolean) {
  return function build(fx: Fx<Control>) {
    const { radius, span, lift, height, angle, travel, breadth } = fx.p as Record<Control, number>;
    const dur = fx.duration;
    const scale = radius * Math.sqrt(fx.intensity);
    const size = (u: number) => scale * ease.outCubic(clamp01(u / 0.16)) * ease.smooth(clamp01((0.97 - u) / 0.18));
    const inclination = angle + 0.065 * Math.sin(fx.rand.angle());
    const across = Math.abs(Math.cos(inclination));
    const along = Math.abs(Math.sin(inclination)) * height;
    const run = calm ? 0.15 : span * across + Math.max(0.54, lift) * along + breadth * 0.5 + 0.04;
    const front = (u: number) => {
      const t = clamp01(0.5 + (u - 0.46) / travel);
      return run * (1.2 * t + 0.8 * ease.smooth(t) - 1);
    };
    const p = { span, lift, height, angle: inclination, front, breadth };
    const mark = { dur, size, space: 'ground' as const, glow: 0 };
    fx.shape(silhouetteWipe, { ...mark, name: 'silhouette', color: 'secondary', color2: 'accent', p });
    fx.shape(silhouetteWipe, { ...mark, name: 'paint', color: 'primary', p: { ...p, pass: 1 } });
    fx.shape(silhouetteWipe, { ...mark, name: 'edge', color: 'accent', color2: 'core', p: { ...p, pass: 2 } });
    fx.sound('sweep', { at: dur * (0.46 - travel * 0.35), pitch: 1.12, volume: 0.28 });
  };
}

export default defineEffect({
  id: 'ui.silhouette-wipe', title: 'Solid color wipe within a silhouette', category: 'ui',
  use: 'Place a winged heart under a player when a revive completes, wiping new paint across only the emblem.',
  find: {
    en: ['solid color wipe within silhouette', 'masked color fill', 'clipped paint sweep', 'winged heart changing color', 'ground emblem refill'],
    zh: ['剪影内纯色擦除转场', '轮廓内扫过换色', '蒙版填色', '带翅膀的爱心变色', '地面复活标记'],
  },
  events: ['ui.confirm', 'ui.select'], timing: 'once', duration: 1.8, extent: 2.2, extentMax: 3,
  kind: 'sweep', objects: [],
  params: {
    radius: { default: 2.2, min: 1.3, max: 3, about: 'Half-size of the ground stencil in units.' },
    span: { default: 0.91, min: 0.71, max: 0.95, about: 'Reach of the outer feathers in stencil radii.' },
    lift: { default: 0.48, min: 0.27, max: 0.65, about: 'Height of the wing tips above the middle of the emblem.' },
    height: { default: 1.16, min: 0.83, max: 1.4, about: 'Length of the silhouette along the ground away from the player.' },
    angle: { default: -0.32, min: -1.57, max: 3.14, about: 'Direction of the fill in radians, starting toward the right.' },
    travel: { default: 0.64, min: 0.38, max: 0.78, about: 'Fraction of the play spent moving the paint across the stencil.' },
    breadth: { default: 0.13, min: 0.05, max: 0.29, about: 'Width of the bright leading stripe in stencil radii.' },
  },
  variants: {
    refill: { about: 'A red fill climbs the heart from its tip to the tops of the wings.', colors: ['#ed3157', '#622849', '#ffb668'], params: { angle: 1.57, height: 1.36, span: 0.76, lift: 0.6, travel: 0.76 } },
    reverseSweep: { about: 'A broad mint stripe sweeps right to left across low wings.', colors: ['#23e5aa', '#36479a', '#e1ff88'], params: { angle: 3.14, lift: 0.29, breadth: 0.26, height: 0.94 } },
    stamp: { about: 'A small two-tone seal fills quickly on a diagonal without a leading stripe.', params: { radius: 1.45, travel: 0.39, angle: 0.84, span: 0.8 }, parts: { edge: { off: true } }, speed: 1.2 },
  },
  build: stencil(false),
  reduced: stencil(true),
});
