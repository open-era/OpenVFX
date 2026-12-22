import { defineEffect } from '../../core/index.ts';
import { fabricLabel, twistedLine, wovenHitch } from '../../shapes/knotted-cloth-tags.ts';

export default defineEffect({
  id: 'ambient.knotted-cloth-tags',
  title: 'Cloth tags snagged in a knot',
  category: 'ambient',
  use: 'Place at a hitch in a clothesline or pack cord to show a cluster of embroidered cloth tags caught in the knot.',
  find: {
    en: ['cloth tags snagged in knot', 'fabric labels caught in a rope knot', 'fluttering woven tags', 'rag strips tied to cord'],
    zh: ['绳结里勾住的布签', '挂在绳结上的布条', '飘动的织标', '打结的布签'],
  },
  events: ['ambient.dust'],
  timing: 'loop', duration: 3, release: 0.56,
  extent: 2.04, extentMax: 2.39, center: [0, -0.45],
  kind: 'strips', objects: ['cord', 'knot'],
  params: {
    count: { default: 3, min: 2, max: 5, about: 'Number of fabric tags caught under the hitch.' },
    length: { default: 1, min: 0.7, max: 1.13, about: 'Length of the longest label relative to the line span.' },
    width: { default: 0.15, min: 0.1, max: 0.19, about: 'Half width of a spread tag relative to the drawing radius.' },
    spread: { default: 0.62, min: 0.34, max: 0.74, about: 'Angle in radians from the centre tag to the outer tags.' },
    flutter: { default: 0.12, min: 0.03, max: 0.19, about: 'Sideways travel of the folds at the loose ends.' },
    gusts: { default: 2, min: 1, max: 4, about: 'Number of gusts passing through the tags per loop.' },
    knotSize: { default: 0.25, min: 0.18, max: 0.32, about: 'Diameter of the hitch relative to the span of the cord.' },
    sag: { default: 0.24, min: 0.08, max: 0.44, about: 'Depth of the bow in the loaded line.' },
    wear: { default: 0.07, min: 0.01, max: 0.11, about: 'Length of the frayed fibres at each hem.' },
  },
  variants: {
    twins: { about: 'Two broad blue luggage labels hang together on a heavy knot.', colors: ['#3578be', '#163655', '#81dccc'], params: { count: 2, width: 0.19, knotSize: 0.31, spread: 0.36, wear: 0.015 } },
    festival: { about: 'Five short bright strips fan out from a deep dip in the line.', colors: ['#ef4252', '#752345', '#ffbe39'], params: { count: 5, length: 0.8, width: 0.11, spread: 0.74, sag: 0.43 } },
    weathered: { about: 'Long narrow scraps whip in gusts on a taut cord.', colors: ['#cb8450', '#684740', '#dee4b7'], params: { length: 1.1, width: 0.105, flutter: 0.19, gusts: 4, wear: 0.11, sag: 0.09 } },
  },
  build(fx) {
    const { count, length, width, spread, flutter, gusts, knotSize, sag, wear } = fx.p as Record<
      'count' | 'length' | 'width' | 'spread' | 'flutter' | 'gusts' | 'knotSize' | 'sag' | 'wear', number>;
    const seed = fx.rand.angle();
    const motion = fx.reduced ? 0.12 : Math.min(1.25, Math.sqrt(fx.intensity));
    const clock = (u: number) => seed + u * Math.PI * 2 * (fx.reduced ? 1 : Math.round(gusts));
    const size = 1.75;
    const frame = {
      size, glow: 0,
      close: { size: (u: number) => Math.max(0, 1 - u * 1.18) ** 2 },
    };
    const cordSag = (u: number) => sag * (1 + 0.06 * motion * Math.sin(clock(u)));
    for (const slice of [-2, -1, 0] as const) {
      fx.shape(twistedLine, {
        ...frame, name: 'cord', facing: 'upright',
        pos: [0, 0, (0.03 + slice * 0.032) * size],
        color: 'primary', color2: 'secondary', color3: 'core',
        p: { gauge: knotSize * 0.17, sag: cordSag },
      });
    }
    const n = Math.round(count);
    for (let i = 0; i < n; i++) {
      const offset = i * 2 / (n - 1) - 1;
      const tilt = offset * spread + fx.rand.range(-0.035, 0.035);
      const lag = offset * 0.84 + fx.rand.range(-0.25, 0.25);
      const reach = length * (1 - 0.23 * Math.abs(offset)) * fx.rand.range(0.94, 1.01);
      const hue = (['accent', 'primary', 'secondary'] as const)[i % 3]!;
      // Bound a rotated tag by the diagonal to its furthest possible loose fibre.
      const breadth = width * Math.min(1, 3.6 / n);
      const span = Math.hypot(reach + 1.2 * wear, breadth + flutter * motion) + 0.02;
      const zTag = (offset === 0 ? 0.025 : (i % 2 === 0 ? 0.05 : -0.05)) * size;
      fx.shape(fabricLabel, {
        ...frame, size: size * span, name: 'tags',
        facing: [offset * 0.42, 0.26, 0.87],
        pos: [0, 0, zTag],
        color: hue, color2: hue === 'secondary' ? 'primary' : 'secondary', color3: 'core',
        p: {
          angle: u => tilt + motion * flutter * (0.8 * Math.sin(clock(u) + lag) + 0.25 * Math.sin(clock(u) * 2)),
          reach, breadth, wear, span,
          bend: flutter * motion, phase: u => clock(u) + lag + 0.8,
        },
      });
    }
    for (let slice = -4; slice <= 0; slice += 1) {
      const t = slice / 4;
      const kScale = Math.sqrt(1 - 0.36 * t * t);
      fx.shape(wovenHitch, {
        ...frame, name: 'knot', facing: 'upright',
        pos: [0, 0, (0.095 + slice * 0.035) * size],
        size: size * kScale,
        color: 'primary', color2: 'accent', color3: 'core',
        p: { radius: knotSize, gauge: knotSize * 0.235 },
      });
    }
    fx.sound('sweep', { pitch: 1.45, volume: 0.14 });
  },
});
