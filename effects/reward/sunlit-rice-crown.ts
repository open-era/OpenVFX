import { defineEffect } from '../../core/index.ts';
import { burst } from '../../shapes/basic.ts';

function smooth(v: number) {
  const t = Math.min(1, Math.max(0, v));
  return t * t * (3 - 2 * t);
}

export default defineEffect({
  id: 'reward.sunlit-rice-crown',
  title: 'Sunlit rice crown',
  category: 'reward',
  use: 'Play above the winner of a harvest contest as loose rice gathers into a crown and sunlight catches each point.',
  find: {
    en: ['rice grains form sunlit crown', 'harvest coronation', 'rice kernels gathering into a tiara', 'sunshine on a grain crown'],
    zh: ['米粒聚成阳光下的王冠', '丰收加冕', '稻米汇聚成皇冠', '米粒冠冕闪光'],
  },
  events: ['reward.big', 'achievement'],
  timing: 'once', duration: 2, extent: 2.05, extentMax: 2.75,
  kind: 'grains', objects: [],
  params: {
    span: { default: 1.38, min: 1.1, max: 1.65, about: 'Half the distance between the outside points.' },
    height: { default: 1, min: 0.78, max: 1.26, about: 'Height of the five prongs above the circlet.' },
    count: { default: 9, min: 7, max: 12, about: 'Grains in the lower course of the curved band.' },
    plumpness: { default: 1, min: 0.76, max: 1.28, about: 'Thickness of each polished grain.' },
    scatter: { default: 1.68, min: 1.14, max: 2.32, about: 'Outer radius of the loose rice before it gathers.' },
    gather: { default: 0.92, min: 0.66, max: 1.12, about: 'Seconds until the central point locks into place.' },
    gleam: { default: 0.34, min: 0.19, max: 0.52, about: 'Size of the sun glints travelling across the tips.' },
  },
  variants: {
    festival: { about: 'A tall saffron crown with broad glints for a harvest festival.', colors: ['#ffc64e', '#c36021', '#fff29d'], params: { height: 1.24, gleam: 0.51, scatter: 2.18 } },
    pearl: { about: 'A small low pearl tiara that snaps together for a quick bonus.', colors: ['#c7f9ff', '#547ece', '#e1caff'], scale: 0.72, speed: 1.26, params: { height: 0.8, count: 7, gather: 0.67 } },
    redRice: { about: 'A wide braid of red rice that assembles slowly for a ceremonial prize.', colors: ['#ff8861', '#a73456', '#ffe3a2'], params: { span: 1.65, plumpness: 1.25, count: 12, gather: 1.11 } },
  },
  build(fx) {
    const { span, height, count, plumpness, scatter, gather, gleam } = fx.p as Record<
      'span' | 'height' | 'count' | 'plumpness' | 'scatter' | 'gather' | 'gleam', number>;
    const k = Math.sqrt(fx.intensity);
    const calm = fx.reduced;
    const grains: [number, number, number, number, 'band' | 'points' | 'filigree'][] = [];
    const tips: [number, number][] = [];
    const base = (x: number) => -0.62 + 0.13 * x * x;
    // Two courses follow the same bow, with staggered joints like a woven basket.
    for (let row = 0; row < 2; row++) {
      const n = Math.round(count) + row;
      for (let j = 0; j < n; j++) {
        const x = (2 * j + 1) / n - 1;
        const half = (0.82 + 0.035 * row) * span;
        grains.push([x * half, base(x) + row * 0.18, Math.atan(0.26 * x / half), 1.93 * half / n, row ? 'filigree' : 'band']);
      }
    }
    const outline: [number, number][] = [[-0.82 * span, base(1) + 0.16]];
    for (let j = -2; j <= 2; j++) {
      const tip: [number, number] = [span * j / 2, -0.33 + height * (1.28 - 0.18 * Math.abs(j))];
      tips.push(tip);
      outline.push(tip);
      if (j < 2) outline.push([span * (j + 0.5) * 0.46, -0.37 + height * (0.39 - 0.1 * Math.abs(j + 0.5))]);
      grains.push([tip[0], tip[1] + 0.105, Math.PI / 2 - 0.14 * j, 0.23, 'filigree']);
      for (const side of [-1, 1]) {
        const root = j * 0.353;
        grains.push([span * root + side * 0.085, base(root) + 0.38, Math.PI / 2 - 0.66 * side - 0.08 * j, 0.26, 'filigree']);
      }
    }
    outline.push([0.82 * span, base(1) + 0.16]);
    for (let j = 1; j < outline.length; j++) {
      const [x, y] = outline[j - 1]!;
      const [tx, ty] = outline[j]!;
      const dx = tx - x, dy = ty - y, d = Math.hypot(dx, dy);
      const n = Math.max(2, Math.round(d / 0.28));
      for (let i = 0; i < n; i++) {
        const t = (i + 0.5) / n;
        grains.push([x + dx * t, y + dy * t, Math.atan2(dy, dx), 0.97 * d / n, 'points']);
      }
    }
    // Curve the assembled tiara into a 3D semicircular arc in z; 2D ignores z and stays identical.
    const crownZ = (x: number): number => {
      const nx = Math.min(1, Math.abs(x) / Math.max(0.01, span * 1.05));
      return span * 0.88 * (Math.sqrt(Math.max(0, 1 - nx * nx)) - 0.45);
    };
    const crownSlopeZ = (x: number): number => {
      const d = 0.04;
      return Math.max(-1.4, Math.min(1.4, (crownZ(x + d) - crownZ(x - d)) / (2 * d)));
    };
    // Each kernel has a rounded belly and a slightly narrower germ. Wind cannot
    // detach the grains from their seats while the light travels across them.
    for (const [x, y, angle, length, name] of grains) {
      const z = crownZ(x) + (name === 'filigree' ? 0.035 : 0);
      const slopeZ = crownSlopeZ(x);
      const a = fx.rand.angle(), r = scatter * fx.rand.range(0.56, 1);
      const dx = calm ? 0 : r * Math.cos(a) - x;
      const dy = calm ? 0 : r * Math.sin(a) - y;
      const spin = calm ? 0 : fx.rand.range(-3.7, 3.7);
      const dz = calm ? 0 : scatter * 0.62 * Math.sin(a * 1.7 + spin);
      const start = fx.rand.range(0, 0.1);
      const lock = gather * (0.7 + 0.22 * (y + 0.65) / 1.95 + fx.rand.range(0, 0.08));
      const end = 0.915 + 0.045 * x / span + 0.08 * (gather - 0.92) - fx.rand.range(0, 0.035);
      const width = plumpness * Math.min(0.128, length * 0.49) * fx.rand.range(0.92, 1.08);
      const scale = (u: number) => smooth((u - start) / 0.105) * smooth((end - u) / 0.18);
      const shine = (u: number) => Math.max(0, 1 - Math.abs(2 * u - gather - 0.23 - 0.21 * x / span) / 0.19);
      fx.ribbon({ name, segments: 5, dur: 2 * end, head: 1, tail: 0,
        path: (s, age) => {
          const u = age * end;
          const t = 1 - smooth((2 * u - start * 2) / (lock - start * 2));
          const arc = t * (1 - t) * 0.66;
          const theta = angle + t * spin;
          const l = (s - 0.5) * length * scale(u);
          const lx = l * Math.cos(theta);
          const ly = l * Math.sin(theta);
          return [
            k * (x + dx * t - dy * arc + lx),
            k * (y + dy * t + dx * arc + ly),
            k * (z + dz * t + Math.sin(t * Math.PI) * arc * 0.6 * (name === 'band' ? -1 : 1) + lx * slopeZ),
          ];
        },
        width: age => k * width * scale(age * end) * (1 + 0.26 * shine(age * end)),
        taper: s => Math.pow(4 * s * (1 - s), 0.39) * (1.12 - 0.24 * s),
        color: name === 'points' ? ['gold', 'core', 'gold'] : name === 'band' ? ['primary', 'secondary', 'secondary'] : ['secondary', 'accent', 'gold'],
        glow: 0.16,
      });
    }
    for (const [x, y] of tips) {
      const size = gleam * k * (x === 0 ? 1.1 : 0.83) * (calm ? 0.68 : 1);
      fx.shape(burst, { name: 'sunlight', pos: [k * x, k * (y + 0.2), k * (crownZ(x) + 0.05)],
        at: gather + 0.07 + 0.21 * x / span, dur: 0.42,
        size: u => size * Math.sin(Math.PI * u), color: 'gold', color2: 'core',
        p: { spikes: 4, inner: 0.24, sharp: 1.95, jitter: 0 }, glow: 0.8 });
    }
    fx.sound('hit', { at: gather, volume: 0.23, pitch: 1.65 });
  },
});
