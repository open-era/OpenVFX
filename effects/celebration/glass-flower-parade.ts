import { defineEffect, ease, fall } from '../../core/index.ts';
import type { Fx, Vec3 } from '../../core/types.ts';
import { glassCorolla, glassHeart, glassSprig } from '../../shapes/glass-flower-parade.ts';

const turn = 2 * Math.PI;

function build(fx: Fx) {
  const { count, span, radius, petals, stem, arch, bob, opening, pearl } = fx.p as Record<
    'count' | 'span' | 'radius' | 'petals' | 'stem' | 'arch' | 'bob' | 'opening' | 'pearl', number>;
  const calm = fx.reduced;
  const n = Math.round(count);
  const size = Math.min(radius, 1.2 * span / n) * Math.pow(fx.intensity, 0.22);
  const close = { size: fall(0.03, ease.inOut) };
  const offset = fx.rand.range(-0.08, 0.08);
  for (let i = 0; i < n; i++) {
    const start = (i + 0.5 + offset) / n;
    const phase = fx.rand.angle();
    const step = i % 2 === 0 ? 1 : -1;
    const scale = size * fx.rand.range(0.9, 1.04) * (step > 0 ? 1 : 0.84);
    const angle = fx.rand.angle();
    // Grow out of a point at the left and fold to a point before wrapping.
    const progress = (u: number) => calm ? start : (start + u) % 1;
    const stride = (u: number) => Math.sin(turn * 3 * u + phase);
    // The parade sweeps through space as it crosses the span: every bloom stands upright
    // in the scene on its own depth along the route, its pendant stem hanging behind the
    // petals and its pearl set in front of the bowl, each with its own slight facing.
    const fan = n > 1 ? (i - (n - 1) / 2) / ((n - 1) / 2) : 0;
    const yaw = 0.1 * fan + 0.06 * Math.sin(angle);
    const lean = 0.1 + 0.04 * Math.cos(angle);
    const orient = (pitch: number): Vec3 => [
      Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch),
    ];
    const pos = (u: number, layerZ: number): Vec3 => {
      const t = progress(u);
      return [span * (2 * t - 1), 0.28 + arch * (Math.sin(Math.PI * t) - 0.56)
        + size * 0.29 * step + bob * (calm ? 0.07 : 1) * stride(u),
        0.9 * (1 - 2 * t) + (calm ? 0 : 0.16 * bob * stride(u)) + layerZ * scale];
    };
    const bloom = (u: number) => {
      const t = progress(u);
      const open = calm ? 1 : ease.inOut(Math.min(1, Math.min(t, 1 - t) / opening));
      return scale * open * (0.9 + 0.14 * Math.sin(Math.PI * t));
    };
    const pulse = (u: number) => 0.5 + 0.5 * Math.cos(turn * (u - start));
    const rot = (u: number) => angle + (calm ? 0 : 0.19 * stride(u));
    const padded = (u: number) => 1.28 * bloom(u);
    fx.shape(glassSprig, {
      name: 'stems', pos: u => pos(u, -0.32), facing: orient(-0.14), close, size: [padded, u => padded(u) * stem],
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.3,
      p: { bend: u => 0.22 + (calm ? 0 : 0.12 * stride(u)), spread: fx.rand.range(0.53, 0.66) },
    });
    // Keep a stable sampling area around the bud as it unfurls. Only the
    // glass inside grows; the first facets need room for antialiasing.
    const face = (u: number) => Math.max(0.55 * scale, bloom(u));
    fx.shape(glassCorolla, {
      name: 'petals', pos: u => pos(u, 0), facing: orient(lean), close, size: u => 1.28 * face(u), rot,
      color: step > 0 ? 'primary' : 'accent', color2: 'secondary', color3: 'core', glow: 0.44,
      p: { petals: Math.round(petals), depth: 0.55, unfold: u => bloom(u) / face(u),
        sheen: u => calm ? 0.26 + 0.15 * pulse(u) : 0.96 * Math.sin(turn * 2 * u + phase) },
    });
    fx.shape(glassHeart, {
      name: 'hearts', pos: u => pos(u, 0.22), facing: orient(lean), close, rot, size: u => bloom(u) * pearl * (0.84 + 0.28 * pulse(u)),
      color: step > 0 ? 'accent' : 'primary', color2: 'core', color3: 'core', glow: 0.82,
      p: { petals: Math.round(petals), power: u => 0.45 + 0.55 * pulse(u) },
    });
  }
  fx.sound('sparkle', { volume: 0.32, pitch: 1.14 });
}

export default defineEffect({
  id: 'celebration.glass-flower-parade',
  title: 'Parade of glowing glass flowers',
  category: 'celebration',
  use: 'Place at the centre of a festival route or victory banner to send a procession of illuminated glass blooms across it.',
  find: {
    en: ['parade of glowing glass flowers', 'crystal flower procession', 'floating flower lanterns', 'marching translucent blossoms'],
    zh: ['发光玻璃花巡游', '水晶花游行', '漂浮的花灯队伍', '透明花朵列队飘过'],
  },
  events: ['ambient.fireflies'],
  timing: 'loop', duration: 6, release: 0.6, attack: 0.24,
  extent: 4.2, extentMax: 5.4, elemental: true,
  kind: 'flock', objects: ['stems', 'petals'],
  params: {
    count: { default: 5, min: 3, max: 5, about: 'Number of flowers in the procession.' },
    span: { default: 3.65, min: 2.8, max: 4.65, about: 'Half the distance travelled across the route.' },
    radius: { default: 0.86, min: 0.54, max: 1.15, about: 'Bloom radius before fitting to the gap between neighbours.' },
    petals: { default: 6, min: 4, max: 8, about: 'Number of glass lobes around each pearl.' },
    stem: { default: 1.86, min: 1.45, max: 2.34, about: 'Length of the pendant stem in flower radii.' },
    arch: { default: 0.84, min: 0.1, max: 1.65, about: 'Height of the arc traced by the parade.' },
    bob: { default: 0.17, min: 0.03, max: 0.4, about: 'Rise and dip of each marching step.' },
    opening: { default: 0.14, min: 0.08, max: 0.24, about: 'Fraction of the route spent opening and again closing the petals.' },
    pearl: { default: 0.53, min: 0.37, max: 0.72, about: 'Size of the luminous heart relative to the bloom.' },
  },
  variants: {
    roseCourt: { about: 'Three large rose glass flowers glide slowly through a royal entrance.',
      colors: ['#fa649d', '#a0266c', '#ffbf69'], speed: 0.74, params: { count: 3, petals: 5, radius: 1.15, stem: 1.55 } },
    frostFair: { about: 'A close file of tiny cut ice flowers marches along a shallow path.',
      colors: ['#67e9ff', '#4743bf', '#a5ffeb'], params: { count: 5, span: 2.85, petals: 8, arch: 0.25, radius: 0.57, bob: 0.07 } },
    sunDance: { about: 'Golden four-petal lanterns dance high over the crest of the route.',
      colors: ['#ffaf23', '#dc451b', '#ffed81'], speed: 1.24, params: { petals: 4, bob: 0.38, arch: 1.6, pearl: 0.71 } },
  },
  build,
  reduced: build,
});
