import { defineEffect, ease } from '../../core/index.ts';
import { sundewGnat, sundewMoon } from '../../shapes/sundew-gnats.ts';

type Point = [number, number];
const step = (x: number) => ease.smooth(Math.min(1, Math.max(0, x)));

export default defineEffect({
  id: 'nature.sundew-gnats',
  title: 'Moonlit gnats sticking to sundews',
  category: 'nature',
  use: 'Place at the centre of a bog trap as gnats land on sticky sundew hairs and pull against the dew.',
  find: {
    en: ['moonlit gnats sticking to sundews', 'sundew catching flies', 'insects trapped on glistening sticky hairs', 'carnivorous plant snaring midges', 'drosera flypaper trap'],
    zh: ['月光下的茅膏菜粘住小飞虫', '食虫植物捕虫', '露珠黏住飞蚊', '腺毛捕食蠓虫'],
  },
  events: ['hit.light'],
  timing: 'once', duration: 3.2, extent: 2.65, extentMax: 3.3,
  kind: 'flock', objects: ['moon', 'leaf', 'hairs'],
  params: {
    count: { default: 4, min: 2, max: 6, about: 'Number of gnats caught on separate hairs.' },
    size: { default: 0.32, min: 0.23, max: 0.42, about: 'Wing span and body size of the gnats.' },
    span: { default: 1.65, min: 1.34, max: 1.98, about: 'Half width of the cupped sundew leaf.' },
    length: { default: 0.89, min: 0.59, max: 1.14, about: 'Length of the glandular hairs.' },
    dew: { default: 0.14, min: 0.094, max: 0.2, about: 'Size of the adhesive beads on the tips.' },
    flight: { default: 0.43, min: 0.29, max: 0.56, about: 'Fraction of the scene spent flying to the first bead.' },
    tug: { default: 0.36, min: 0.14, max: 0.58, about: 'How far each struggling gnat stretches its thread of sap.' },
    curl: { default: 0.43, min: 0.18, max: 0.63, about: 'Inward bend of the hairs after contact.' },
  },
  variants: {
    bog: { about: 'A broad green leaf with red glands traps a crowd of little flies.', colors: ['#9bd859', '#276455', '#ff5367', '#fffad8'], params: { count: 6, size: 0.24, span: 1.96, length: 0.72 } },
    frost: { about: 'Two slow silver insects tug long threads from oversized beads of blue dew.', colors: ['#64e1ff', '#3953a8', '#c5adff', '#f4ffff'], params: { dew: 0.2, size: 0.41, count: 2, tug: 0.57 }, speed: 0.8 },
    snap: { about: 'A short amber trap snaps inward quickly in daylight.', colors: ['#ffc247', '#a53255', '#ff7728'], parts: { moon: { off: true } }, speed: 1.45, params: { flight: 0.3, curl: 0.63, span: 1.4, length: 0.68 } },
  },
  build(fx) {
    const { count, size, span, length, dew, flight, tug, curl } = fx.p as Record<
      'count' | 'size' | 'span' | 'length' | 'dew' | 'flight' | 'tug' | 'curl', number>;
    const calm = fx.reduced;
    const k = Math.sqrt(fx.intensity);
    const n = Math.round(count);
    const open = (u: number) => k * step(u / 0.115) * step((0.985 - u) / 0.176);
    const exit = (u: number) => step((0.97 - u) / 0.11);
    const point = (x: number, y: number, u: number): Point => [x * open(u), y * open(u)];
    const blade = (t: number) => -1.13 + 0.55 * t * t + 0.17 * t;
    fx.shape(sundewMoon, {
      name: 'moon', pos: [-1.58 * k, 1.64 * k], size: u => 0.65 * open(u),
      color: 'primary', color2: 'core', glow: 0.35,
    });
    fx.ribbon({
      name: 'leaf', alpha: exit, segments: 16, color: ['secondary', 'primary'], width: u => 0.25 * open(u),
      path: (s, u) => point(-1.28 + 1.28 * s * s, -2.26 + 1.13 * s, u), taper: s => 0.6 + 0.5 * s,
    });
    for (const side of [-1, 1]) {
      fx.ribbon({
        name: 'leaf', alpha: exit, segments: 18, color: ['secondary', 'primary', 'accent'],
        path: (s, u) => point(-0.95 + side * s * 0.98, -1.99 + 0.39 * s + 0.18 * Math.sin(s * Math.PI), u),
        width: u => 0.36 * open(u), taper: s => Math.sin(Math.PI * s) ** 0.76,
      });
    }
    for (const [thickness, offset] of [[0.58, -0.14], [0.32, 0], [0.062, 0.075]] as const) {
      fx.ribbon({
        name: 'leaf', alpha: exit, segments: 32, width: u => thickness * open(u),
        color: offset < 0 ? 'secondary' : offset > 0 ? 'core' : ['accent', 'primary', 'accent'],
        path: (s, u) => point((2 * s - 1) * span, blade(2 * s - 1) + offset * Math.sin(Math.PI * s), u),
        taper: s => Math.sin(Math.PI * s) ** 0.55,
      });
    }

    // Reserve spaced tips for the landings; untouched glands keep their own sway.
    const insects: { fly: (u: number) => Point; scale: number; t: number; phase: number; pull: (u: number) => number; hit: number }[] = [];
    const seats = new Map<number, number>();
    for (let j = 0; j < n; j++) {
      const rank = j % 2 === 0 ? Math.floor(j / 2) : n - 1 - Math.floor(j / 2);
      seats.set(Math.round(1 + 10 * rank / (n - 1)), j);
    }
    for (let i = 0; i <= 12; i++) {
      const t = (i - 6) / 6;
      const j = seats.get(i);
      const hit = j === undefined ? 2 : flight + 0.19 * j / (n - 1);
      const phase = fx.rand.angle();
      const radius = dew * fx.rand.range(0.83, 1.14);
      const height = length * (j === undefined ? fx.rand.range(0.56, 0.89) : fx.rand.range(1, 1.15));
      const lean = 0.56 * t + fx.rand.range(-0.065, 0.065);
      const bend = (u: number) => curl * step((u - hit) / 0.18);
      const hair = (s: number, u: number): Point => {
        const sway = calm ? 0 : 0.036 * Math.sin(10 * u + phase);
        const x = t * span + height * s * (lean + sway - (t * 0.96 + 0.16) * bend(u) * s);
        const y = blade(t) + height * s * (1 - 0.44 * bend(u) * s) + 0.11 * s * (1 - s);
        return point(x, y, u);
      };
      const tip = (u: number) => hair(1, u);
      fx.ribbon({
        name: 'hairs', alpha: exit, segments: 5, path: hair, color: ['primary', 'accent', 'accent'],
        width: u => (0.086 + 0.024 * fx.look.solid) * open(u), taper: s => 1.18 - 0.52 * s,
      });
      // Round cross sections keep both the bead and its highlight in the hair batch.
      const bead = (u: number) => open(u) * radius * (0.8 + 0.32 * Math.exp(-1100 * (u - hit) ** 2));
      const round = (s: number) => Math.sqrt(Math.max(0, 4 * s * (1 - s)));
      fx.ribbon({
        name: 'dew', segments: 12, alpha: exit, color: ['core', 'accent', 'secondary', 'accent'], glow: 0.26,
        width: u => 2 * bead(u), taper: round,
        path: (s, u) => {
          const [x, y] = tip(u);
          return [x, y + (2 * s - 1) * bead(u)];
        },
      });
      fx.ribbon({
        name: 'dew', segments: 4, alpha: exit, color: 'core', glow: 0.55,
        width: u => bead(u) * (0.55 + 0.18 * Math.cos(12 * u - 4 * t)), taper: round,
        path: (s, u) => {
          const [x, y] = tip(u);
          return [x - 0.25 * bead(u), y + (0.06 + 0.61 * s) * bead(u)];
        },
      });
      if (j !== undefined) {
        const scale = size * fx.rand.range(0.91, 1.08);
        const startX = 1.22 * t + 0.39 + fx.rand.range(-0.13, 0.13);
        const startY = fx.rand.range(1.28, 2.08);
        const approach = (u: number) => step((u - 0.07 - 0.035 * j) / (hit - 0.07 - 0.035 * j));
        const pull = (u: number) => {
          const a = Math.max(0, u - hit);
          return tug * (calm ? 0.28 : 1.28) * Math.sin(25 * a) ** 2 * Math.exp(-6 * a);
        };
        const fly = (u: number): Point => {
          const [x, y] = tip(u);
          const q = (1 - approach(u)) * (calm ? 0.38 : 1);
          const wander = calm ? 0 : q * 0.24 * k;
          return [x + q * (k * startX - x) + wander * Math.sin(32 * u + phase) + t * pull(u) * open(u),
            y + q * (k * startY - y) + wander * Math.sin(23 * u + phase) + open(u) * (radius * 0.55 + pull(u))];
        };
        fx.ribbon({
          name: 'sap', segments: 5, alpha: exit, color: ['accent', 'core'], glow: 0.35,
          width: u => u < hit ? 0 : open(u) * (0.065 + 0.21 * radius),
          path: (s, u) => {
            const [x, y] = tip(u);
            const [a, b] = fly(u);
            return [x + s * (a - x), y + s * (b - y)];
          }, taper: s => 1.7 - Math.sin(Math.PI * s),
        });
        insects.push({ fly, scale, t, phase, pull, hit });
        fx.sound('sparkle', { at: hit * fx.duration, pitch: 1.48 - 0.09 * j, volume: 0.095 });
      }
    }
    for (const { fly, scale, t, phase, pull, hit } of insects) {
      fx.shape(sundewGnat, {
        name: 'gnats', pos: fly, size: u => scale * open(u),
        rot: u => -0.45 * t + (calm ? 0 : 0.2 * Math.sin(22 * u + phase) + 1.6 * pull(u)),
        color: 'secondary', color2: 'primary', color3: 'core',
        p: { beat: u => 0.53 + (calm ? 0.06 : 0.44) * Math.cos(104 * u + phase) * (1 - step((u - hit) / 0.23)) },
      });
    }
  },
});
