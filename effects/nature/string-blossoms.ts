import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import type { Vec2, Vec3 } from '../../core/types.ts';
import { silkBlossom } from '../../shapes/string-blossoms.ts';

const smooth = (x: number) => ease.smooth(clamp01(x));
const arch = (s: number) => 4 * s * (1 - s);
const project = (x: number, y: number, z: number): Vec2 => [x, y + 0.28 * z];

export default defineEffect({
  id: 'nature.string-blossoms', title: 'White flowers blooming along a string', category: 'nature',
  use: 'Play midway between two tie points as a hanging garland blooms from left to right.',
  find: {
    en: ['white flowers blooming along string', 'blossoms opening along a line', 'flower garland', 'buds on a hanging cord', 'daisy chain blooming'],
    zh: ['白花沿着细绳依次绽放', '花串盛开', '悬挂的花环', '一线花开', '绳上的雏菊'],
  },
  kind: 'growth', objects: ['string'], events: ['spawn', 'spell.cast'],
  timing: 'once', duration: 3.4, extent: 2.85, extentMax: 3.55,
  params: {
    span: { default: 5, min: 4.2, max: 6, about: 'Distance between the two ends of the string.' },
    sag: { default: 1.15, min: 0.18, max: 1.95, about: 'Drop from the ties to the belly of the cord.' },
    width: { default: 0.067, min: 0.04, max: 0.12, about: 'Thickness of the twisted string.' },
    count: { default: 6, min: 3, max: 8, about: 'Number of buds threaded on the string.' },
    radius: { default: 0.46, min: 0.32, max: 0.57, about: 'Size of each fully unfolded flower.' },
    petals: { default: 5, min: 4, max: 8, about: 'Petals unfolding around each centre.' },
    travel: { default: 1.34, min: 0.6, max: 1.8, about: 'Seconds between the first and last buds opening.' },
    pollen: { default: 8, min: 3, max: 15, about: 'Grains shaken free by each blossom.' },
  },
  variants: {
    bridal: { about: 'Three large ivory blooms open slowly on a deep sweep of green silk.',
      params: { count: 3, sag: 1.88, radius: 0.57, travel: 1.78 }, colors: ['#8bbf89', '#327c68', '#ffbf4a', '#fffdf0'] },
    daisyChain: { about: 'A tight chain of little white daisies opens almost at once.',
      params: { count: 8, petals: 8, sag: 0.24, radius: 0.35, travel: 0.7 }, colors: ['#92cd57', '#577139', '#ffad20', '#ffffff'] },
    lanterns: { about: 'Four broad scarlet petals unfold at each knot on a thick festive cord.',
      params: { petals: 4, width: 0.12, count: 5, pollen: 15, span: 5.7 }, colors: ['#ff9e3e', '#982864', '#ffdb57', '#ff5147'] },
  },
  build(fx) {
    const { span, sag, width, count, radius, petals, travel, pollen } = fx.p as Record<
      'span' | 'sag' | 'width' | 'count' | 'radius' | 'petals' | 'travel' | 'pollen', number>;
    const k = Math.sqrt(fx.intensity);
    const n = Math.round(count);
    const dur = fx.duration * 0.96;
    const bow = fx.rand.range(-0.34, 0.34);
    const twist = fx.rand.angle();
    // The suspended cord bows out from the wall. The ribbon and flower quads take its XY projection.
    const knot = (s: number): Vec3 => [span * (s - 0.5), sag * (0.5 - arch(s)),
      arch(s) * (bow + 0.19 * Math.sin(2 * Math.PI * s + twist))];
    for (const side of [-1, 1]) {
      fx.ribbon({ name: 'string', dur, segments: 90, head: 1, taper: () => 1,
        path: s => {
          const [x, y, z] = knot(s);
          const angle = s * 22 * Math.PI + twist;
          return project(x, y + side * width * 0.22 * Math.sin(angle), z + side * width * 0.22 * Math.cos(angle));
        },
        width: u => width * k * 0.82 * smooth(u / 0.06) * smooth((0.965 - u) / 0.11),
        color: side < 0 ? 'secondary' : 'primary',
      });
    }
    const knots = Array.from({ length: n }, (_, i) => {
      const t = i / (n - 1);
      const s = 0.08 + 0.84 * t;
      const [x, y, z] = knot(s);
      const [px, py] = project(x, y, z);
      const at = 0.23 + t * travel;
      const turn = fx.rand.angle();
      const tilt = fx.rand.range(-0.17, 0.17);
      const spacing = 0.84 * span / (n - 1);
      const r = radius * k * fx.rand.range(0.88, 1.06) * Math.min(1, spacing / (1.3 * radius + 0.35));
      const open = (u: number) => smooth((dur * u - at) / 0.45);
      const life = (u: number) => smooth((u - 0.012 * t) / 0.065) * smooth((0.87 + 0.08 * t - u) / 0.14);
      return { i, x, y, z, px, py, at, r, tilt, turn, open, life };
    });
    // Keep all the foliage in a single ribbon pass behind the blooms.
    for (const { i, x, y, z, r, tilt, open, life } of knots) {
      for (const side of [-1, 1]) {
        const up = side * (i % 2 ? -1 : 1);
        fx.ribbon({ name: 'leaves', dur, segments: 9, head: 1,
          path: (v, u) => {
            const length = v * r * life(u) * (0.32 + 1.08 * open(u));
            return project(x + length * side * (0.68 + tilt), y + length * up * (0.76 + 0.22 * (1 - v)), z + 0.35 * length * side);
          },
          width: u => r * 0.47 * life(u) * (0.46 + 0.54 * open(u)), taper: v => arch(v) ** 0.83,
          color: ['secondary', 'primary', 'accent'],
        });
      }
    }
    for (const { px, py, r, tilt, turn, open, life } of knots) {
      fx.shape(silkBlossom, {
        name: 'flowers', dur, pos: [px, py], color: 'core', color2: 'secondary', color3: 'accent',
        size: u => r * life(u) * (0.77 + 0.23 * open(u)),
        p: { turn: u => turn + (fx.reduced ? 0 : 0.32 * open(u)), tilt, petals: Math.round(petals), open },
      });
    }
    for (const { at, px, py, z, r } of knots) {
      fx.field({ name: 'pollen', at: at + 0.29, emit: 0.12, count: Math.round(pollen * fx.intensity),
        from3d: { shape: 'sphere', at: [px, py, z], r: 0.82 * r }, sprite: 'spark',
        life: [0.38, 0.72], speed: fx.reduced ? [0.5, 0.95] : [1.25, 1.95], gravity: -1.24, drag: 1.85,
        size: [0.055, 0.086], sizeOver: keys([0, 0.3], [0.36, 1], [0.62, 0.84], [1, 0]),
        color: ['accent', 'core', 'primary'], glow: 0.48,
      });
    }
    fx.sound('rise', { at: 0.2, volume: 0.23 });
    fx.sound('sparkle', { at: 0.45, pitch: 1.05, volume: 0.26 });
    fx.sound('sparkle', { at: travel + 0.47, pitch: 1.42, volume: 0.28 });
  },
});
