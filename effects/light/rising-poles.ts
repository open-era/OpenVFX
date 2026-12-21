import { defineEffect, keys } from '../../core/index.ts';
import type { Fx } from '../../core/types.ts';

function build(fx: Fx) {
  const { count, span, height, length, width, wake, stagger } = fx.p as Record<
    'count' | 'span' | 'height' | 'length' | 'width' | 'wake' | 'stagger', number>;
  const calm = fx.reduced;
  const flat = fx.look.solid > 0;
  const n = Math.max(3, Math.min(13, Math.round(count * Math.sqrt(fx.intensity))));
  const spacing = span / (n - 1);
  const open = keys([0, 0], [0.1, 1], [0.7, 1], [0.86, 0.8], [1, 0]);
  const stretch = keys([0, 0], [0.16, 1], [0.76, 1], [1, 0]);
  const tail = keys([0, 0], [0.2, 0.45], [0.54, 1], [0.75, 0.84], [0.94, 0]);

  for (let i = 0; i < n; i++) {
    const lane = i / (n - 1) * 2 - 1;
    const x = lane * span * 0.5 + spacing * fx.rand.range(-0.12, 0.12);
    const reach = height * (1 - 0.2 * Math.abs(lane)) * fx.rand.range(0.86, 1.04);
    const h = length * fx.rand.range(0.76, 1.1);
    const w = Math.min(spacing * 0.52, width * fx.rand.range(0.84, 1.12));
    const at = stagger * (Math.abs(lane) * fx.rand.range(0.62, 0.96) + fx.rand.range(0, 0.04));
    const dur = (fx.duration - stagger) * fx.rand.range(0.88, 1);
    const time = { at, dur };
    // All the fittings ride the same rail. The wake can only occupy track already travelled.
    const foot = (u: number) => reach * (calm ? 0.21 + 0.24 * u : u * (1.55 - 0.55 * u));
    const top = (u: number) => foot(u) + h * stretch(u);
    const breadth = (u: number) => w * open(u);
    const trail = (u: number) => Math.min(foot(u), wake * tail(u) * (calm ? 0.45 : 1));
    fx.ribbon({ ...time, name: 'trails', segments: 8,
      path: (s, u) => [x, foot(u) - (1 - s) * trail(u)],
      width: u => breadth(u) * (flat ? 0.5 : 1.03), taper: s => s ** 0.55,
      alpha: flat ? 1 : 0.31, color: ['secondary', 'primary', 'accent'], glow: 0.46 });
    fx.ribbon({ ...time, name: 'shafts', segments: 12,
      path: (s, u) => [x, foot(u) + s * h * stretch(u)],
      width: breadth, taper: s => Math.min(1, 0.58 + 6 * Math.min(s, 1 - s)),
      color: ['secondary', 'secondary', 'primary', 'primary', 'accent'], glow: 0.18 });
    fx.ribbon({ ...time, name: 'facets', segments: 6,
      path: (s, u) => [x - 0.23 * breadth(u), foot(u) + (0.12 + 0.86 * s) * h * stretch(u)],
      width: u => 0.31 * breadth(u), taper: s => 0.4 + 0.6 * s,
      color: ['primary', 'accent', 'core'], glow: 0.52 });
    fx.ribbon({ ...time, name: 'collars', segments: 4,
      path: (s, u) => [x, foot(u) + (0.03 + 0.085 * s) * h * stretch(u)],
      width: u => 1.26 * breadth(u), taper: () => 1,
      color: ['accent', 'core', 'accent'], glow: 0.34 });
    fx.ribbon({ ...time, name: 'caps', segments: 4,
      path: (s, u) => [x, top(u) - (1 - s) * 0.11 * h * stretch(u)],
      width: u => 1.18 * breadth(u), taper: s => 1 - 0.48 * s * s,
      color: ['accent', 'core'], glow: 0.58 });
  }
  fx.sound('hit', { volume: 0.18, pitch: 1.45 });
}

export default defineEffect({
  id: 'light.rising-poles', title: 'Rising poles', category: 'light',
  use: 'Place at a spawn point to lift a rank of slender light poles with faint trails behind their feet.',
  find: {
    en: ['rising poles with faint trails', 'ascending light rods', 'vertical poles leaving dim streaks', 'rising bars of light'],
    zh: ['带有淡淡拖尾的上升光杆', '竖直升起的光柱', '上浮光棒', '微光尾迹'],
  },
  events: ['spawn', 'respawn'], timing: 'once', duration: 1.35,
  center: [0, 1.85], extent: 2, extentMax: 2.95,
  kind: 'trail', objects: [], elemental: true,
  params: {
    count: { default: 7, min: 3, max: 11, about: 'Number of poles in the rising row.' },
    span: { default: 3, min: 2.1, max: 4.2, about: 'Distance across the outer lanes.' },
    height: { default: 2.85, min: 1.7, max: 3.65, about: 'Upward travel of the centre pole.' },
    length: { default: 1.12, min: 0.68, max: 1.55, about: 'Length of a fully extended pole.' },
    width: { default: 0.145, min: 0.09, max: 0.21, about: 'Thickness of each shaft before spacing limits it.' },
    wake: { default: 1.32, min: 0.45, max: 2.2, about: 'Maximum length of the faint trail below each collar.' },
    stagger: { default: 0.32, min: 0.08, max: 0.53, about: 'Seconds over which the poles launch from centre to edges.' },
  },
  variants: {
    trio: { about: 'Three stout pillars climb together for a compact spawn cue.',
      params: { count: 3, span: 2.1, width: 0.21, length: 1.48, stagger: 0.09 } },
    curtain: { about: 'A broad curtain of fine poles trails long threads of light.',
      params: { count: 11, span: 4.1, width: 0.105, wake: 2.1, stagger: 0.48 }, speed: 0.8 },
    quicksilver: { about: 'Short bright batons shoot high with barely a trace underneath.',
      params: { height: 3.55, length: 0.71, wake: 0.5, stagger: 0.17 }, speed: 1.4, hue: 55 },
  },
  build, reduced: build,
});
