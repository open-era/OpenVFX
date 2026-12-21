import { defineEffect, ease } from '../../core/index.ts';
import { queueSkier } from '../../shapes/ambient-skier-line-gap-closing.ts';

const span = (t: number) => ease.smooth(Math.max(0, Math.min(1, t)));

export default defineEffect({
  id: 'ambient.skier-line-gap-closing',
  title: 'Skier line gap closing',
  category: 'ambient',
  use: 'Place at the middle of a lift queue when the skiers behind an empty space push forward to fill it.',
  find: {
    en: ['skier line gap closing', 'ski lift queue shuffles forward', 'skiers catching up', 'ski pole push', 'ski line moves up'],
    zh: ['滑雪队伍补位', '滑雪者排队前移', '缆车队伍缩短间距', '雪杖撑地滑行'],
  },
  events: ['footstep'],
  timing: 'once', duration: 2.4,
  extent: 4.25, extentMax: 6.8,
  kind: 'figure', objects: ['leader', 'followers'],
  params: {
    count: { default: 3, min: 2, max: 4, about: 'Number of skiers including the stationary leader.' },
    size: { default: 1.1, min: 0.82, max: 1.24, about: 'Scale of each skier and the matching ski spacing.' },
    gap: { default: 1.95, min: 0.85, max: 2.8, about: 'Extra distance the followers must glide in ski lengths.' },
    spacing: { default: 1.75, min: 1.58, max: 1.98, about: 'Final separation in skier half-heights.' },
    glide: { default: 0.39, min: 0.27, max: 0.46, about: 'Fraction of the play spent sliding into place.' },
    reach: { default: 1, min: 0.55, max: 1.24, about: 'How far back the skier plants the pole.' },
    powder: { default: 9, min: 4, max: 18, about: 'Snow grains shed by each pair of braking skis.' },
  },
  variants: {
    lastPair: { about: 'Two tall skiers close a long gap in one brisk push.', speed: 1.3, params: { count: 2, size: 1.24, gap: 2.8, glide: 0.28 } },
    skiSchool: { about: 'Four small skiers take turns shuffling up in a tight queue.', params: { count: 4, size: 0.87, spacing: 1.6, gap: 1.1 }, colors: ['#f67832', '#2964a2', '#ffda63'] },
    freshSnow: { about: 'Long, slow strokes throw a spray of loose powder behind each skier.', speed: 0.8, params: { powder: 18, reach: 1.22, glide: 0.46 }, colors: ['#4dc9ee', '#3750ad', '#aadfff'] },
  },
  build(fx) {
    const { count, size, gap, spacing, glide, reach, powder } = fx.p as Record<'count' | 'size' | 'gap' | 'spacing' | 'glide' | 'reach' | 'powder', number>;
    const n = Math.round(count);
    const calm = fx.reduced;
    const k = size * Math.sqrt(fx.intensity);
    const distance = gap * (calm ? 0.34 : 1);
    const front = ((n - 1) * spacing + distance) / 2;
    const appear = (u: number) => span(u / 0.1) * span((0.94 - u) / 0.14);
    for (let i = 0; i < n; i++) {
      const h = k * fx.rand.range(0.93, 1.03);
      const start = 0.15 + Math.max(0, i - 1) * 0.075;
      const phase = (u: number) => (u - start) / glide;
      const x = (u: number) => k * (front - i * spacing - (i ? distance * (1 - span(phase(u))) : 0));
      const push = (u: number) => i ? span((phase(u) + 0.23) / 0.48) * span((0.9 - phase(u)) / 0.61) * (calm ? 0.25 : 1) : 0;
      const y = -0.77 * k;
      // Twin grooves remain behind the tails, then contract towards the bindings.
      for (const side of [-1, 1]) {
        fx.ribbon({ name: 'tracks', segments: 6, color: side > 0 ? 'secondary' : 'primary',
          path: (s, u) => [x(u) + (s - 1) * (0.73 * k + (x(u) - x(0)) * 0.53) * appear(u), y + k * (side * 0.055 - 0.012)],
          width: u => k * 0.063 * appear(u), alpha: appear, taper: s => Math.sin(Math.PI * s),
        });
      }
      fx.shape(queueSkier, {
        name: i === 0 ? 'leader' : 'followers',
        pos: u => [x(u), y + h * 0.77 * appear(u)], size: u => h * appear(u),
        color: i % 2 ? 'primary' : 'accent', color2: 'secondary', color3: i % 2 ? 'accent' : 'primary',
        p: { push, reach, stride: u => 0.082 * push(u) },
      });
      if (i > 0) {
        const brake = start + glide * 0.82;
        fx.sprites({ name: 'powder', at: brake * fx.duration, emit: 0.08, count: powder * fx.intensity,
          from: { shape: 'box', at: [x(brake) - 0.42 * k, y], w: 0.38 * k, h: 0.07 * k }, sprite: 'mote',
          life: [0.22, 0.41], speed: [1.6 * k, 3.9 * k], dir: 2.31, spread: 0.91, drag: 1.8, gravity: 9 * k,
          size: [0.046 * k, 0.099 * k], sizeOver: u => 1 - u * u, color: ['core', 'primary', 'secondary'],
        });
        fx.sound('hit', { at: start * fx.duration, volume: 0.09, pitch: 1.4 + 0.08 * i });
      }
    }
  },
});
