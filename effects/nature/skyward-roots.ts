import { clamp01, defineEffect, ease, lerp, TAU } from '../../core/index.ts';
import type { Vec3 } from '../../core/index.ts';
import { pendantFoliage } from '../../shapes/pendant-foliage.ts';

const duration = 2.6;
const smooth = (x: number) => ease.smooth(clamp01(x));

export default defineEffect({
  id: 'nature.skyward-roots', category: 'nature', title: 'Inverted tree roots turning skyward',
  use: 'Place at the root collar when an upside-down tree hangs in the air and its exposed roots turn upward.',
  find: {
    en: ['inverted tree roots turning skyward', 'upside down tree', 'roots curling upwards', 'hanging tree canopy', 'upturned root system'],
    zh: ['倒悬的树根转向天空', '倒挂的树', '树根朝天', '根须向上弯曲', '倒置树冠'],
  },
  events: ['spawn'], timing: 'once', duration, extent: 2.36, extentMax: 3.05,
  kind: 'branch', objects: ['trunk', 'canopy'],
  params: {
    pairs: { default: 3, min: 2, max: 4, about: 'Pairs of roots flanking the central taproot.' },
    spread: { default: 1.76, min: 1.2, max: 2.22, about: 'Half span of the outer roots after turning.' },
    reach: { default: 2, min: 1.48, max: 2.55, about: 'Height reached by the taproot.' },
    girth: { default: 0.23, min: 0.15, max: 0.32, about: 'Thickness at the base of each main root.' },
    twist: { default: 0.105, min: 0.04, max: 0.17, about: 'Depth of the bends along each woody strand.' },
    turn: { default: 0.93, min: 0.54, max: 1.28, about: 'Seconds taken to lift each root from its droop.' },
    crown: { default: 1, min: 0.72, max: 1.28, about: 'Spread of the hanging canopy and its branches.' },
    forks: { default: 0.44, min: 0.25, max: 0.65, about: 'Length of the fine side roots.' },
  },
  variants: {
    ancient: { about: 'A broad old oak with a few massive roots slowly uncurls.', colors: ['#c08049', '#573637', '#85bd53', '#ffe09b'], params: { pairs: 2, crown: 1.27, girth: 0.31, turn: 1.27, twist: 0.16 } },
    frost: { about: 'Fine icy roots rise in a tall narrow spire.', colors: ['#71ccee', '#384c98', '#b9fafa', '#efffff'], params: { reach: 2.55, spread: 1.25, girth: 0.16, pairs: 4, crown: 0.78 } },
    bare: { about: 'A leafless tree flicks its roots into a low wide fan.', parts: { canopy: { off: true } }, params: { spread: 2.2, reach: 1.53, forks: 0.58, turn: 0.55 }, speed: 1.15 },
  },
  build(fx) {
    const { pairs, spread, reach, girth, twist, turn, crown, forks } = fx.p as Record<
      'pairs' | 'spread' | 'reach' | 'girth' | 'twist' | 'turn' | 'crown' | 'forks', number>;
    const n = Math.round(pairs);
    const k = Math.sqrt(fx.intensity);
    const calm = fx.reduced;
    const lean = fx.rand.range(-0.12, 0.12);
    const size = (u: number) => k * ease.outCubic(clamp01(u / 0.18)) * smooth((0.96 - u) / 0.21);
    const visible = (u: number) => smooth((0.95 - u) / 0.08);
    const trunk = (s: number, u: number): Vec3 => [
      size(u) * (lean * s + 0.075 * Math.sin(6 * s)),
      -1.61 * s * size(u),
      size(u) * 0.14 * Math.sin(4.5 * s),
    ];

    // A tier behind the forked limbs, with a second tier hanging over their ends.
    const spray = (x: number, y: number, radius: number, back: boolean, zOff: number) => {
      const phase = fx.rand.range(0, TAU);
      const r = 1.21 * radius * fx.rand.range(0.94, 1.06);
      const swell = (u: number) => r * size(u) * smooth((u - 0.015) / 0.16);
      fx.shape(pendantFoliage, {
        name: 'canopy', color: back ? 'primary' : 'accent', color2: 'secondary', color3: back ? 'accent' : 'primary', glow: 0,
        size: [u => crown * swell(u), u => 0.79 * swell(u)], rot: -0.22 * x, facing: 'camera',
        pos: u => [(lean + x * crown) * size(u), y * size(u), zOff * crown * size(u)], p: { phase, shade: back ? -0.22 : 0.21 },
      });
    };
    for (let i = -2; i <= 2; i++) spray(i * 0.5, -1.58 + 0.115 * i * i, 0.65 - 0.08 * Math.abs(i), true, -0.58 + 0.16 * Math.abs(i));
    fx.ribbon({ name: 'trunk', alpha: visible, segments: 13, path: trunk, width: u => 1.65 * girth * size(u),
      taper: s => 0.88 - 0.62 * s + 0.44 * Math.exp(-s * 14), color: 'secondary', glow: 0 });
    fx.ribbon({ name: 'trunk', alpha: visible, segments: 13, path: (s, u) => {
      const [x, y, z] = trunk(s, u);
      return [x - girth * (0.34 - 0.24 * s) * size(u), y, z + girth * 0.42 * size(u)];
    }, width: u => girth * 0.43 * size(u), taper: s => 1 - s, color: ['primary', 'accent'], glow: 0 });
    for (const side of [-1, 1]) {
      for (let j = 0; j < 2; j++) {
        const joint = 0.27 + j * 0.24 + fx.rand.range(-0.04, 0.04);
        const zSign = j ? -side : side;
        fx.ribbon({ name: 'trunk', alpha: visible, segments: 9, width: u => girth * 0.78 * size(u), taper: s => 1 - s * 0.92,
          path: (s, u) => {
            const [x, y, z] = trunk(joint, u);
            return [x + size(u) * side * crown * ((1.11 - 0.5 * j) * s + 0.055 * Math.sin(7 * s)),
              y - size(u) * (s * (0.77 + 0.08 * j) + 0.09 * Math.sin(6 * s)),
              z + size(u) * zSign * crown * (0.48 * s + 0.08 * Math.sin(5 * s))];
          }, color: ['secondary', 'primary', 'secondary'], glow: 0 });
      }
    }
    for (const side of [-1, 1]) {
      spray(1.1 * side, -1.32, 0.45, false, 0.26);
      spray(0.56 * side, -1.63, 0.54, false, 0.44);
    }
    spray(0, -1.82, 0.6, false, 0.56);

    // The bend travels out from the shoulder. Branchlets sample the moving parent
    // at their exact junction, so even the drooping forks lift as a single tree.
    for (let i = -n; i <= n; i++) {
      const side = i < 0 ? -1 : 1;
      const lane = Math.abs(i) / n;
      const phase = fx.rand.range(0, TAU);
      const span = spread * lane * fx.rand.range(0.92, 1.02);
      const height = reach * (1 - 0.47 * lane ** 1.6) * fx.rand.range(0.9, 1.04);
      const lag = 0.28 + lane * 0.23 + fx.rand.range(-0.065, 0.065);
      const lift = (s: number, u: number) => {
        const t = smooth((duration * u - lag - 0.21 * s) / turn);
        return calm ? 0.78 + 0.22 * t : t;
      };
      const head = (u: number) => ease.outCubic(clamp01((u * duration - 0.04) / 0.69));
      const zSign = i === 0 ? 1 : (Math.abs(i) % 2 ? 1 : -1) * side;
      const zSpan = (i === 0 ? 0.14 : 0.26 + 0.48 * lane) * spread * zSign;
      const point = (s: number, u: number): Vec3 => {
        const t = lift(s, u);
        const crook = twist * Math.sin(s * 11 + phase) * Math.sin(s * Math.PI);
        const zCrook = twist * Math.cos(s * 9 + phase) * Math.sin(s * Math.PI);
        const out = (0.24 + 0.87 * lane) * spread * s;
        const bent = span * (1 - (1 - s) ** 2.2);
        const x = side * lerp(out, bent, t) + crook + twist * s * Math.sin(6 * s + phase);
        const droop = s * (0.46 - 0.91 * lane) + 0.25 * Math.sin(s * Math.PI);
        const knee = 0.14 * lane * Math.sin(6.4 * s + 0.55 * side) * Math.sin(Math.PI * s);
        const rise = height * s * (1 - 0.58 * lane * (1 - s)) + knee;
        const z = zSpan * lerp(0.55, 1, t) * (1 - (1 - s) ** 1.6) + zCrook;
        return [size(u) * x, size(u) * (lerp(droop, rise, t) + 0.8 * crook - 0.075 * (1 - s)), size(u) * z];
      };
      const taper = (s: number) => (1 - s) ** 0.78 * (1 + 0.14 * Math.sin(19 * s + phase));
      const width = (u: number) => girth * size(u) * (1.18 - 0.23 * lane);
      fx.ribbon({ name: 'roots', path: point, head, segments: 18, taper, width, alpha: visible,
        color: ['secondary', 'primary', 'primary', 'accent', 'core'], glow: 0.08 });
      for (let j = 0; j < 3; j++) {
        const joint = 0.29 + 0.22 * j + fx.rand.range(-0.06, 0.06);
        const dir = j % 2 ? -side : side;
        const forkZ = j % 2 ? -zSign : zSign;
        const clearance = 1 - 0.13 * (n - 2) * (1 - lane * 0.75);
        const length = forks * clearance * fx.rand.range(0.73, 1.16);
        fx.ribbon({ name: 'rootlets', segments: 6, alpha: visible, glow: 0.06,
          width: u => width(u) * (0.52 - 0.075 * j), taper: s => (1 - s) ** 0.68,
          head: u => clamp01((head(u) - joint) / (1 - joint)) * smooth((duration * u - lag - joint * 0.51) / 0.54),
          path: (s, u) => {
            const [x, y, z] = point(joint, u);
            const t = lift(joint, u);
            const r = size(u) * length * s;
            return [x + r * dir * (1.28 - 0.54 * s + 0.18 * Math.sin(7 * s + phase)),
              y + r * (t - 0.63 + 0.56 * s + 0.16 * Math.cos(5 * s + phase)),
              z + r * forkZ * (0.52 + 0.2 * Math.cos(6 * s + phase))];
          }, color: ['primary', 'primary', 'accent'] });
      }
    }
    fx.sound('hit', { at: 0.14, pitch: 0.64, volume: 0.26 });
  },
});
