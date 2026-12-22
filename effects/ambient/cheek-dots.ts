import { defineEffect, ease } from '../../core/index.ts';
import { cheekDot } from '../../shapes/cheek-dots.ts';

// Each row is a place on one cheek, going from the apple towards the edges.
// Keep the larger dots apart and tuck the last small freckles into the gaps.
const spots = [
  [0, 0.04, 1], [-0.55, -0.03, 0.77], [0.55, 0.12, 0.84],
  [-0.21, 0.54, 0.6], [0.22, -0.48, 0.68], [-0.92, 0.19, 0.58],
  [0.93, 0.36, 0.64], [-0.32, -0.43, 0.5],
] as const;

export default defineEffect({
  id: 'ambient.cheek-dots',
  title: 'Spreading blush dots',
  category: 'ambient',
  use: 'Place between the cheeks of a surprised or bashful face to spread two patches of rosy dots out from the cheekbones.',
  find: {
    en: ['pink cheek dots spreading', 'blushing cheeks', 'shy freckles', 'flustered face', 'rosy cheek spots', 'dotted blush'],
    zh: ['粉色脸颊圆点扩散', '害羞脸红', '腮红斑点', '双颊泛红', '可爱雀斑'],
  },
  events: ['ui.confirm', 'achievement'],
  timing: 'once',
  duration: 1.65,
  extent: 0.97,
  extentMax: 1.31,
  kind: 'motes',
  objects: [],
  params: {
    spacing: { default: 0.53, min: 0.38, max: 0.72, about: 'Distance from the nose to the centre of each cheek.' },
    spread: { default: 0.36, min: 0.27, max: 0.49, about: 'Reach of the outer freckles from each cheek centre.' },
    radius: { default: 0.092, min: 0.061, max: 0.119, about: 'Radius of the first and largest dot on each cheek.' },
    count: { default: 7, min: 4, max: 8, about: 'Number of dots in each cheek patch at normal intensity.' },
    rise: { default: 0.13, min: -0.18, max: 0.46, about: 'Slope of the dotted band towards the ears.' },
    bloom: { default: 0.48, min: 0.21, max: 0.79, about: 'Seconds for the flush to reach its last pair of dots.' },
    depth: { default: 0.94, min: 0.65, max: 1.38, about: 'Vertical spread of the little freckles above and below the band.' },
  },
  variants: {
    pink: { about: 'A bright candy pink blush with a quick wave of plump round spots.', colors: ['#ff78ac', '#d92e72', '#ffd6e3'], params: { radius: 0.108, bloom: 0.29, count: 7 } },
    bashful: { about: 'A few pale peach dots gather slowly close to the nose.', colors: ['#ffa78c', '#f06162', '#ffe5ca'], params: { count: 5, spacing: 0.41, spread: 0.3, bloom: 0.74, radius: 0.073 } },
    freckles: { about: 'A wide dusting of small cinnamon freckles stays on the cheeks a little longer.', colors: ['#bb6948', '#803643', '#f3ae7e'], speed: 0.72, params: { count: 8, spread: 0.47, depth: 1.28, radius: 0.066, rise: 0.29 } },
  },
  build(fx) {
    const { spacing, spread, radius, count, rise, bloom, depth } = fx.p as Record<'spacing' | 'spread' | 'radius' | 'count' | 'rise' | 'bloom' | 'depth', number>;
    const strength = Math.sqrt(fx.intensity);
    const n = Math.min(spots.length, Math.max(4, Math.round(count * strength)));
    const reach = Math.min(spread, spacing * 0.77);
    const domeR = spacing + reach;
    const r = Math.min(radius, reach * 0.3) * (0.68 + 0.32 * strength);
    const flat = fx.look.solid > 0;
    for (const side of [-1, 1]) {
      const lag = fx.rand.range(0, 0.045);
      for (let i = 0; i < n; i++) {
        const [x, y, weight] = spots[i]!;
        const name = i === 0 ? 'apples' : i < 3 ? 'flanks' : 'freckles';
        const tinted = fx.recoloured(name);
        const dx = (x + fx.rand.range(-0.025, 0.025)) * reach;
        const dy = reach * (y * depth + rise * x + fx.rand.range(-0.06, 0.06));
        const size = r * weight * fx.rand.range(0.94, 1.06);
        const wave = i / (n - 1);
        const at = lag + bloom * wave;
        const dur = fx.duration - at - 0.25 * wave - 0.04;
        const open = (u: number) => ease.outCubic(Math.min(1, u * dur / (0.22 + 0.35 * bloom)));
        const close = (u: number) => Math.min(1, (1 - u) * dur / 0.44);
        fx.shape(cheekDot, {
          name, at, dur,
          pos: u => {
            const f = 0.48 + 0.52 * open(u);
            const px = side * (spacing + dx * f);
            const py = dy * f;
            const nx = px / Math.max(domeR, 0.1);
            const ny = py / Math.max(domeR, 0.1);
            // Wrap the dots around a rounded cheek dome so outer freckles curve back toward the ears.
            const pz = domeR * (Math.sqrt(Math.max(0.12, 1 - 0.85 * (nx * nx + ny * ny))) - 0.72) + (i === 0 ? 0.06 : 0);
            return [px, py, pz];
          },
          size: u => size * 1.18 * open(u) * close(u) ** 1.6,
          color: tinted ? (name === 'flanks' ? 'accent' : 'primary') : 'bad',
          color2: tinted ? 'secondary' : 'bad', color3: tinted ? (name === 'flanks' ? 'primary' : 'accent') : 'core',
          alpha: flat ? 1 : u => close(u), glow: 0.08,
          p: { tint: tinted ? 0.24 : 0.42, gleam: i < 3 ? 1 : 0.55 },
        });
      }
    }
    fx.sound('pop', { volume: 0.23, pitch: 1.23 });
    fx.sound('sparkle', { at: bloom * 0.65, volume: 0.16 });
  },
});
