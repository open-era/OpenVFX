import { defineEffect } from '../../core/index.ts';
import { rakingBeam, rakingPool } from '../../shapes/raking-light.ts';

const clamp = (x: number) => Math.max(0, Math.min(1, x));
const smooth = (x: number) => clamp(x) ** 2 * (3 - 2 * clamp(x));

export default defineEffect({
  id: 'light.floor-scratch-reveal',
  title: 'Floor scratches in a passing light',
  category: 'light',
  use: 'Place over a clue on the floor to pick out fine drag marks as a low beam sweeps past.',
  find: {
    en: ['projected light reveals floor scratches', 'flashlight catches scuff marks', 'raking light on scratched flooring', 'inspect drag marks', 'grazing beam reveals fine grooves'],
    zh: ['投射光照出地板划痕', '手电筒扫过地面', '侧光显出刮痕', '检查拖拽痕迹', '斜光下的磨痕'],
  },
  events: ['level.start'],
  timing: 'once', duration: 2, extent: 3.1, extentMax: 4.2,
  kind: 'sweep', objects: [], elemental: true,
  params: {
    radius: { default: 1.55, min: 1.15, max: 1.95, about: 'Half-width of the projected patch in floor units.' },
    depth: { default: 0.55, min: 0.39, max: 0.76, about: 'Depth of the patch relative to its width.' },
    travel: { default: 1.17, min: 0.48, max: 1.7, about: 'Distance from the center to either end of the sweep.' },
    focus: { default: 0.49, min: 0.32, max: 0.68, about: 'Fraction of the pass when the beam crosses the clue.' },
    height: { default: 2.12, min: 1.25, max: 2.65, about: 'Visible height of the shaft above the floor.' },
    count: { default: 16, min: 8, max: 23, about: 'Number of scratches across the worn area.' },
    length: { default: 0.96, min: 0.55, max: 1.36, about: 'Length of the longest scrape in patch radii.' },
    width: { default: 0.058, min: 0.036, max: 0.082, about: 'Width of a lit bevel in floor units.' },
    grain: { default: 1, min: 0.25, max: 1.8, about: 'Contrast of the brushed surface in the pool of light.' },
  },
  variants: {
    torch: { about: 'A narrow amber flashlight searches quickly across scattered scuffs.', speed: 1.32, colors: ['#ffad43', '#a54927', '#ffe894'], params: { radius: 1.16, travel: 1.6, depth: 0.46, count: 10 } },
    dragMarks: { about: 'A long slow pass picks out a few deep gouges left by something heavy.', speed: 0.79, params: { count: 8, length: 1.35, width: 0.062, height: 1.4, focus: 0.63 } },
    wornMetal: { about: 'A broad cold reflection shows many short hairline scratches without a visible shaft.', colors: ['#69aed6', '#324583', '#a2f5fc'], params: { count: 23, radius: 1.85, length: 0.62, grain: 1.7, depth: 0.69 }, parts: { beam: { off: true } } },
  },
  build(fx) {
    const { radius, depth, travel, focus, height, count, length, width, grain } = fx.p as Record<'radius' | 'depth' | 'travel' | 'focus' | 'height' | 'count' | 'length' | 'width' | 'grain', number>;
    const dur = 1.91;
    const flat = fx.look.solid > 0;
    const power = Math.sqrt(fx.intensity);
    const reach = fx.reduced ? 0.1 : travel;
    const aperture = (u: number) => smooth(u / 0.17) * smooth((1 - u) / 0.22);
    const center = (u: number) => reach * (2 * smooth(u / (u + (1 - u) * focus / (1 - focus))) - 1);
    const span = (u: number) => radius * aperture(u) / 0.8;
    const lean = fx.rand.range(0.58, 0.85);
    fx.shape(rakingBeam, {
      name: 'beam', dur, color: 'primary', color2: 'secondary', glow: 0.36,
      pos: u => [center(u) - lean * span(u) * 0.5, height * aperture(u) * 0.5],
      size: [span, u => height * aperture(u) * 0.5],
      alpha: u => flat ? 1 : aperture(u) * Math.min(1, 0.82 * power),
      p: { lean, foot: 0.52 },
    });
    fx.shape(rakingPool, {
      name: 'pool', dur, space: 'ground', pos: u => [center(u), 0], size: [span, u => span(u) * depth],
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.38,
      alpha: u => flat ? 1 : aperture(u) * Math.min(1, 0.91 * power),
      p: { offset: center, span, depth: u => span(u) * depth, grain },
    });

    // The cuts stay on the floor. In unforeshortened floor coordinates the pool is a circle;
    // intersect each line with its chord so the light uncovers one end before the other.
    const n = Math.round(count * Math.min(1.4, power));
    const field = travel * 0.65 + radius * 0.62;
    const direction = fx.rand.range(0.32, 0.64);
    for (let i = 0; i < n; i++) {
      const x = field * ((i + fx.rand.range(0.1, 0.9)) * 2 / n - 1);
      const y = radius * fx.rand.range(-0.63, 0.63);
      const angle = (i % 4 === 1 ? -0.86 : direction) + fx.rand.range(-0.26, 0.26);
      const dx = Math.cos(angle), dy = Math.sin(angle);
      const len = radius * length * fx.rand.range(0.24, 1);
      const weight = width * power * fx.rand.range(0.54, 1.28);
      const middle = (u: number) => (center(u) - x) * dx - y * dy;
      const chord = (u: number) => Math.sqrt(Math.max(0, (radius * aperture(u) * 0.91) ** 2 - ((center(u) - x) * dy + y * dx) ** 2));
      const tail = (u: number) => clamp(0.5 + (middle(u) - chord(u)) / len);
      const head = (u: number) => clamp(0.5 + (middle(u) + chord(u)) / len);
      const lit = (u: number) => smooth((head(u) - tail(u)) * 4) * aperture(u);
      const path = (s: number): [number, number] => [x + (s - 0.5) * len * dx, depth * (y + (s - 0.5) * len * dy)];
      const cut = { dur, space: 'ground' as const, segments: 7, head, tail, taper: (s: number) => Math.sin(Math.PI * s) ** 0.6 };
      fx.ribbon({ ...cut, name: 'grooves', path, color: 'secondary', width: u => 1.85 * weight * lit(u), glow: 0 });
      fx.ribbon({ ...cut, name: 'bevels', path: s => {
        const [px, py] = path(s);
        return [px, py + weight * 0.65];
      }, color: ['accent', 'core', 'core', 'accent'], width: u => weight * lit(u) * (flat ? 1.28 : 1), glow: 0.84 });
    }
    fx.sound('sweep', { at: 0.04, pitch: 0.78, volume: 0.24 });
  },
});
