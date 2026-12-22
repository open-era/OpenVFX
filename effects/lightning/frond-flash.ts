import { defineEffect, ease, fall, keys } from '../../core/index.ts';
import type { Vec3 } from '../../core/index.ts';
import { burst } from '../../shapes/basic.ts';

export default defineEffect({
  id: 'lightning.frond-flash',
  title: 'Electric frond flash',
  category: 'lightning',
  use: 'Place at the base of a fern when a shock lights up the edges of its fronds.',
  find: {
    en: ['white electric flash outlining fronds', 'fern leaves rimmed in lightning', 'electric leaf outline', 'palm fronds lit by a flash'],
    zh: ['白色电光勾勒蕨叶轮廓', '叶缘闪电', '电光照亮棕榈叶'],
  },
  events: ['strike.lightning', 'weather.thunder'],
  timing: 'once', duration: 0.58, center: [0, 1.55], extent: 3.25, extentMax: 4.45,
  kind: 'glow', objects: ['blades'], elemental: true,
  params: {
    fronds: { default: 3, min: 2, max: 4, about: 'Number of separate stems in the fan.' },
    height: { default: 3.65, min: 2.7, max: 4.3, about: 'Length of the tallest spine.' },
    spread: { default: 0.88, min: 0.31, max: 1.16, about: 'Angle from vertical to the outer stem in radians.' },
    pairs: { default: 5, min: 0, max: 6, about: 'Leaflet pairs per frond; 0 leaves bare pointed spikes.' },
    reach: { default: 0.73, min: 0.48, max: 0.92, about: 'Length of the longest side leaf relative to the default fan.' },
    breadth: { default: 0.18, min: 0.12, max: 0.25, about: 'Width of the blades at their broadest point.' },
    width: { default: 0.071, min: 0.04, max: 0.096, about: 'Thickness of the live white edge.' },
    linger: { default: 0.41, min: 0.29, max: 0.51, about: 'Seconds of charge before the outlines die away.' },
  },
  variants: {
    twinSpikes: {
      about: 'Two bare spikes flash white together when a trap goes live.',
      params: { fronds: 2, pairs: 0, spread: 0.31, breadth: 0.25, width: 0.074, linger: 0.33 },
      colors: ['#e6faff', '#6397e5', '#c6faff', '#ffffff'],
    },
    frostFern: {
      about: 'A tight pair of long silver-blue fronds holds the discharge in cold air.',
      params: { fronds: 2, height: 4.2, spread: 0.48, pairs: 6, linger: 0.5 },
      colors: ['#71d6ff', '#3048ae', '#87ffff', '#f4ffff'], speed: 0.79,
    },
    stormPalm: {
      about: 'Four low, wide palm fronds catch a brief violet lightning strike.',
      params: { fronds: 4, height: 3, spread: 1.15, pairs: 3, reach: 0.62, breadth: 0.22, linger: 0.3 },
      colors: ['#bb65ff', '#512599', '#ffaaf2', '#fff7ff'],
    },
  },
  build(fx) {
    const { fronds, height, spread, pairs, reach, breadth, width, linger } = fx.p as Record<
      'fronds' | 'height' | 'spread' | 'pairs' | 'reach' | 'breadth' | 'width' | 'linger', number>;
    const count = Math.round(fronds), rows = Math.round(pairs);
    const calm = fx.reduced, flat = fx.look.solid > 0;
    const k = Math.sqrt(fx.intensity), span = height / 3.65;
    const line = width * k * (flat ? 1.18 : 1);
    const charge = calm ? keys([0, 0.12], [0.29, 0.75], [0.52, 0.65], [1, 0])
      : keys([0, 0.25], [0.11, 1.22], [0.27, 1], [0.43, 0.43], [0.55, 0.65], [0.86, 0.12], [1, 0]);
    const cooling = fall(0.27, ease.out);
    for (let f = 0; f < count; f++) {
      const side = 2 * f / (count - 1) - 1;
      const angle = side * spread + fx.rand.range(-0.047, 0.047);
      const a = Math.sin(angle), b = Math.cos(angle);
      const len = height * (rows ? 1 - 0.16 * Math.abs(side) : 1) * fx.rand.range(0.95, 1.04);
      const curl = rows ? side * 0.17 + fx.rand.range(-0.1, 0.1) : 0;
      const base = side * (rows ? 0.09 : 0.37);
      // Fan fronds forward and backward in depth like a real crown; x and y stay unchanged for the 2D view.
      const depthDir = f % 2 === 0 ? -1 : 1;
      const zLean = depthDir * (rows ? 0.36 : 0.28) * (count === 2 ? 1 : 0.85 + 0.25 * (1 - Math.abs(side))) + fx.rand.range(-0.06, 0.06);
      const twist = side * 0.38 + fx.rand.range(-0.08, 0.08);
      const point = (t: number, x: number): Vec3 => {
        const offset = x - curl * len * t * (1 - t);
        const z = zLean * len * t * (0.35 + 0.65 * t) + offset * twist;
        return [k * (base + a * len * t + b * offset), k * (b * len * t - a * offset), k * z];
      };
      // The final unpaired leaflet shares the same spine as the stem. With no pinnae it runs to the foot.
      const tipStart = rows ? 0.82 : 0;
      const spine = (s: number) => point(s, 0);
      fx.ribbon({ name: 'blades', path: spine, dur: linger, segments: 5, color: ['secondary', 'primary'],
        width: u => k * (rows ? 0.108 : breadth * 1.65) * cooling(u), taper: s => 1 - 0.9 * s });
      fx.ribbon({ name: 'veins', path: spine, dur: linger, segments: 5, color: ['core', 'accent', 'core'],
        glow: 0.75, width: u => line * (rows ? 1.65 : 2.65) * charge(u), taper: s => 1 - 0.48 * s });

      for (let i = -1; i < rows * 2; i++) {
        const terminal = i < 0, sign = i % 2 ? -1 : 1;
        const j = Math.floor(i / 2);
        const t = terminal ? tipStart : 0.21 + (j + (sign < 0 ? 0.2 : 0)) * 0.61 / rows;
        const crowded = (sign > 0 ? f < count - 1 : f > 0) && j < 2;
        const length = reach * span * (1.16 - 0.67 * t) * fx.rand.range(0.92, 1.08) * (crowded ? 0.64 + 0.21 * j : 1);
        const breadthHere = breadth * span * (terminal ? (rows ? 0.78 : 2.25) : 1.22 - 0.52 * t);
        const at = calm ? 0 : 0.045 * t;
        const dur = linger * fx.rand.range(0.86, 1);
        const profile = (s: number) => rows ? Math.pow(Math.sin(Math.PI * s), 0.75) * (1.33 - 0.72 * s) : (1 - s) * (0.92 + 0.3 * s);
        const leaf = (s: number, edge: number): Vec3 => {
          const w = edge * breadthHere * 0.5 * profile(s);
          if (terminal) return point(t + (1 - t) * s, w);
          const along = length * (0.75 * s - 0.36 * s * s) + w * 0.79;
          return point(t + along / len, sign * (length * (0.67 * s + 0.23 * s * s) - w * 0.45));
        };
        // In a dense fan the bright margins cover most of the fill; a single central rib suffices there.
        fx.ribbon({ name: 'blades', dur, at, path: s => leaf(s, 0), segments: count === 4 ? 2 : 3,
          width: u => k * breadthHere * cooling(u), taper: profile, color: ['primary', 'secondary', 'primary'], glow: 0.06 });
        // One continuous wire goes out on one margin and comes home along the other.
        fx.ribbon({ name: 'rim', dur, at, path: (s, u) => {
          const margin = rows ? 1 : cooling(u);
          return s < 0.5 ? leaf(s * 2, margin) : leaf(2 - 2 * s, -margin);
        }, segments: count === 4 && t > 0.6 && !terminal ? 4 : 6,
          width: u => line * charge(u), taper: s => 0.92 + 0.22 * Math.sin(Math.PI * s),
          color: ['accent', 'core', 'core', 'core', 'core', 'core', 'primary'], glow: 0.9 });
      }

      const tip = point(1, 0);
      const start = calm ? 0.03 : 0.064;
      const radius = fx.rand.range(0.26, 0.39) * k * width / 0.048;
      fx.shape(burst, { name: 'tips', facing: 'camera', at: start, dur: linger * 0.57, pos: tip, color: 'accent', color2: 'core',
        size: u => radius * (calm ? 0.6 : 1) * fall(0.08, ease.out)(u), p: { spikes: 4, inner: 0.14, sharp: 2.6, jitter: 0.18 }, glow: 0.94 });
      const phase = fx.rand.range(0, 6.28);
      fx.ribbon({ name: 'arcs', at: start, dur: linger * 0.68, segments: 10, color: ['primary', 'core', 'accent'],
        path: (s, u) => point(1 - s * 0.38, (side < 0 ? -1 : 1) * Math.sin(Math.PI * s) * (0.36 + 0.18 * Math.sin(phase + 29 * s + (calm ? 0 : u * 6)))),
        width: u => line * 1.05 * cooling(u), taper: s => 1 - s * 0.48, glow: 0.88 });
    }
    fx.sound('hit', { volume: 0.46 });
  },
});
