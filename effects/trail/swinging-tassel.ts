import { clamp01, defineEffect, ease, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/types.ts';
import { burst, disc, ring } from '../../shapes/basic.ts';

type Knob = 'cord' | 'length' | 'swing' | 'spread' | 'count' | 'lag' | 'linger' | 'width';
type Point = [number, number];

function weave(calm: boolean) {
  return function build(fx: Fx<Knob>) {
    const { cord, length, swing, spread, count, lag, linger, width } = fx.p as Record<Knob, number>;
    const weight = Math.sqrt(fx.intensity);
    const phase = fx.rand.range(-0.38, 0.38);
    const angle = (u: number) => swing * (calm ? 0.18 : 1) * Math.sin(TAU * u + phase);
    const close = {
      size: (u: number) => 1 - ease.smooth(clamp01(u / 0.66)),
      alpha: (u: number) => 1 - ease.smooth(clamp01((u - 0.42) / 0.24)),
    };
    const knot = (u: number, depth = 0, side = 0): Point => {
      const a = angle(u), r = cord + depth;
      return [r * Math.sin(a) + side * Math.cos(a), -r * Math.cos(a) + side * Math.sin(a)];
    };

    // Each successive bit of silk turns later than its root. The centre thread also draws the wake.
    const silk = (s: number, u: number, side: number, trim: number, curl: number): Point => {
      const [x, y] = knot(u, 0.1);
      const a = angle(u - lag * s) * (1 - 0.17 * s);
      const reach = length * trim * s;
      const fan = spread * (side * (0.16 + 0.84 * s) + curl * s * Math.sin(7 * s - 2 * TAU * u));
      return [x + reach * Math.sin(a) + fan * Math.cos(a), y - reach * Math.cos(a) + fan * Math.sin(a)];
    };
    const tip = (u: number) => silk(1, u, 0, 1, 0);
    const wake = (offset: number, span: number) => (s: number, u: number): Point => {
      const age = (1 - s) * span;
      const [x, y] = tip(u - linger * age);
      return [x, y + width * offset * Math.sin(age * 2.4)];
    };
    const stroke = width * weight * (calm ? 0.62 : 1);
    fx.ribbon({ name: 'streak', path: wake(0, 1), segments: 44, width: stroke,
      taper: s => s ** 0.72, color: ['secondary', 'primary', 'accent'], glow: 0.48, close });
    fx.ribbon({ name: 'streak', path: wake(0, 0.91), segments: 40, width: stroke * 0.37,
      taper: s => s, color: ['primary', 'accent', 'core'], glow: 0.95, close });
    for (const side of [-1, 1]) {
      fx.ribbon({ name: 'afterglow', path: wake(side * 0.81, side > 0 ? 0.82 : 0.61), segments: 32,
        width: stroke * 0.16, taper: s => Math.sin(Math.PI * s), color: ['secondary', 'accent'], glow: 0.7, close });
    }

    // Two plies of the hanging cord interlace between the eye and the weighted bead.
    for (const side of [-1, 1]) {
      fx.ribbon({ name: 'cord', segments: 52, width: (side > 0 ? 0.06 : 0.1) * weight, taper: () => 1,
        path: (s, u) => knot(u, cord * (s - 1), side * 0.018 * weight * Math.cos(10 * Math.PI * s)),
        color: side > 0 ? 'primary' : 'secondary', glow: 0, close });
    }
    fx.shape(ring, { name: 'cord', size: 0.22 * weight, color: 'accent', color2: 'primary',
      p: { radius: 0.416, width: 0.215, bloom: 0.2 }, glow: 0.1, close });

    const pairs = Math.round((count - 1) / 2);
    for (let i = -pairs; i <= pairs; i++) {
      const side = i / pairs;
      const trim = i === 0 ? 1 : fx.rand.range(0.87, 1.01) - side * side * 0.08;
      const curl = i === 0 ? 0 : fx.rand.range(-0.11, 0.11);
      const strand = (0.052 + spread / pairs * 0.55) * weight;
      fx.ribbon({ name: 'fringe', segments: 9, width: strand, close,
        path: (s, u) => silk(s, u, side, trim, curl), taper: s => 1 - 0.55 * s ** 4,
        color: i % 3 === 0 ? ['secondary', 'primary', 'accent'] : i % 2 === 0 ? 'secondary' : ['primary', 'accent'],
        glow: 0.08 });
    }
    fx.shape(disc, { name: 'bead', pos: u => knot(u), size: 0.31 * weight, color: 'secondary',
      color2: 'primary', p: { hole: -0.1, radius: 0.58, bloom: 0.25 }, glow: 0, close });
    fx.shape(disc, { name: 'bead', pos: u => knot(u, -0.047 * weight, -0.044 * weight),
      size: 0.129 * weight, color: 'accent', color2: 'core', p: { hole: -0.1, radius: 0.49, bloom: 0.2 }, glow: 0.3, close });
    for (const row of [0, 1]) {
      fx.ribbon({ name: 'bead', width: (row ? 0.045 : 0.083) * weight, segments: 10, taper: () => 1,
        path: (s, u) => knot(u, (0.14 + row * 0.071 + 0.024 * Math.sin(Math.PI * s)) * weight,
          (s - 0.5) * (0.25 + 0.26 * spread) * weight), color: ['primary', 'core', 'accent'], glow: 0.1, close });
    }
    fx.shape(burst, { name: 'glint', pos: tip, size: u => stroke * (1.32 + 0.28 * Math.cos(2 * TAU * u + phase * 2)),
      rot: angle, color: 'accent', color2: 'core', p: { spikes: 4, sharp: 2.2, inner: 0.34, jitter: 0 }, glow: 0.94, close });
    fx.sound('whoosh', { volume: 0.22, pitch: 1.4 });
  };
}

export default defineEffect({
  id: 'trail.swinging-tassel', title: 'Swinging tassel with a light trail', category: 'trail',
  use: 'Place the eye at a charm or weapon attachment to swing a silk tassel and trace a luminous arc with its tips.',
  find: {
    en: ['dangling tassel leaving light streak', 'swinging silk fringe', 'pendulum charm with glowing trail', 'luminous tassel arc'],
    zh: ['垂挂的流苏划出光痕', '摆动的穗子', '发光挂饰拖尾', '丝穗弧形光带'],
  },
  kind: 'trail', objects: ['cord', 'fringe', 'bead'], events: ['buff.luck'], elemental: true,
  timing: 'loop', duration: 2, release: 0.4, center: [0, -1.4], extent: 2.28, extentMax: 3.36,
  params: {
    cord: { default: 1.4, min: 0.85, max: 1.78, about: 'Distance from the eye to the bead.' },
    length: { default: 1.22, min: 0.75, max: 1.52, about: 'Length of the longest silk thread.' },
    swing: { default: 0.84, min: 0.42, max: 1.08, about: 'Maximum cord angle from vertical in radians.' },
    spread: { default: 0.36, min: 0.2, max: 0.5, about: 'Half the fan of silk at the hem.' },
    count: { default: 11, min: 7, max: 17, about: 'Number of strands rounded to a central thread and matching pairs.' },
    lag: { default: 0.091, min: 0.035, max: 0.15, about: 'Fraction of a swing cycle by which the tips follow the cord.' },
    linger: { default: 0.28, min: 0.12, max: 0.4, about: 'Fraction of a cycle visible in the light streak.' },
    width: { default: 0.18, min: 0.1, max: 0.26, about: 'Breadth of the light stroke and its glint.' },
  },
  variants: {
    ember: { about: 'A broad hot sweep for a fast weapon flourish.', colors: ['#ff6035', '#ab1838', '#ffcd53'], speed: 1.35, params: { swing: 1.06, width: 0.25, lag: 0.14 } },
    moonSilk: { about: 'Long pale silk with a slow lingering double arc.', colors: ['#7cafff', '#6550bd', '#93fff1'], speed: 0.68, params: { length: 1.48, linger: 0.39, spread: 0.48, count: 17 } },
    charm: { about: 'A short jade fringe and a bright single stroke for a luck charm.', colors: ['#20cfa6', '#14768d', '#ffc552'], params: { cord: 1.15, length: 0.91, count: 7, spread: 0.34, swing: 0.75, width: 0.24, linger: 0.32 }, parts: { afterglow: { off: true } } },
    goldenLantern: { about: 'A smaller gold lantern with a few golden tassel streaks and a single bright trail.', colors: ['#ffd700', '#ff9d2e', '#fff2a8'], speed: 0.82, params: { cord: 1.35, length: 1.05, count: 9, spread: 0.3, swing: 0.78, lag: 0.12, linger: 0.37, width: 0.22 }, parts: { afterglow: { off: true } } },
    silverSleeve: { about: 'A wide fast silver ribbon sweeps a long pale light trail like a spinning sleeve.', colors: ['#8c9cb0', '#c9d8e8', '#f2f8ff'], speed: 1.24, glow: 1.15, params: { cord: 1.55, length: 1.5, swing: 1.08, spread: 0.48, count: 15, lag: 0.13, linger: 0.4, width: 0.24 } },
    glacierFringe: { about: 'Many thin ice-blue strands flicker as they trail a fast spinning arc.', colors: ['#7fe6ff', '#3f66ff', '#f4ffff'], speed: 1.12, glow: 1.5, params: { cord: 1.34, length: 1.38, swing: 1.04, spread: 0.46, count: 17, lag: 0.11, linger: 0.34, width: 0.16 } },
    spinningStreak: { about: 'A pure curved light streak spinning on its own with the tassel body hidden.', colors: ['#a4efff', '#3a63ff', '#ffffff'], speed: 1.2, glow: 1.5, params: { cord: 1.25, length: 1.42, swing: 1.06, spread: 0.42, lag: 0.15, linger: 0.4, width: 0.26 }, parts: { cord: { off: true }, fringe: { off: true }, bead: { off: true } } },
  },
  build: weave(false), reduced: weave(true),
});
