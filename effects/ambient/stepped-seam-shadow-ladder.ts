import { defineEffect, ease, type Fx } from '../../core/index.ts';

type Param = 'count' | 'height' | 'span' | 'offset' | 'weight' | 'cast' | 'climb';

const unit = (x: number) => Math.min(1, Math.max(0, x));

// Each joint has a vertical riser and a short return. The returns sit at the
// half-pitch, between the bars, so the two edges never cut through a rung.
function ladder(calm: boolean) {
  return (fx: Fx<Param>) => {
    const { count, height, span, offset, weight, cast, climb } = fx.p as Record<Param, number>;
    const n = Math.round(count);
    const k = Math.sqrt(fx.intensity);
    const pitch = height * k / n;
    const step = offset * k / (n - 1);
    const half = span * k / 2;
    const rail = Math.min(pitch * 0.33, k * 0.115);
    const shade = pitch * weight;
    const drift = fx.rand.range(0.87, 1.09);
    const travel = calm ? 0.04 : climb;
    const umbra = fx.recoloured('shadows') ? 'secondary' : 'dark';
    const depth = Math.min(pitch * 0.54, rail * 2.2);
    const face = (y: number) => (Math.sqrt(3) - 2) * y;
    // Draw the solids together so the lip, shadow and seam ribbons can batch across all steps.
    const bars = Array.from({ length: n }, (_, i) => {
      const t = i / (n - 1);
      const x = (t - 0.5) * offset * k;
      const y = (i + 0.5) * pitch;
      const at = travel * t;
      // Even the slowest climb gets a beat at full height before the foot closes.
      const dur = 1.66 - at - (1 - t) * Math.min(travel * 0.8, 0.19);
      const reach = cast * k * drift * fx.rand.range(0.88, 1.12) * (1 - t * 0.32);
      const open = (u: number) => ease.outCubic(unit(u * dur / 0.26)) * ease.smooth(unit((1 - u) * dur / 0.34));
      const throwAt = (u: number) => calm ? 1 : ease.out(unit((u * dur - 0.045) / 0.4)) * (1 - 0.17 * u);
      const h = shade * 0.34;
      fx.mesh({ name: 'rungs', at, dur, pos: [x, -face(y), y], size: open,
        geometry: { kind: 'extrude', depth, bevel: h * 0.24,
          outline: [[-half, -h], [half, -h], [half, h], [-half, h]] },
        color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.12, emissive: 0, fallback: 'none' });
      return { i, x, y, reach, open, throwAt, timing: { at, dur, segments: 6 } };
    });
    for (const { i, x, y, reach, open, throwAt, timing } of bars) {
      const flat = () => 1;
      const near = (u: number) => face(y) + depth * 0.51 * open(u);

      // The projected umbra reaches past the far lip. A narrow band of
      // reflected light picks out the underside even against a dark scene.
      fx.ribbon({ ...timing, name: 'shadows', color: ['secondary', umbra, 'secondary', umbra],
        width: u => shade * open(u), taper: s => 1 - 0.25 * s, glow: 0,
        path: (s, u) => [x + ((2 * s - 1) * half + s * reach * throwAt(u)) * open(u),
          y - shade * (0.28 + s * 0.58 * throwAt(u)) * open(u), face(y) - depth * (0.55 + 0.5 * s) * open(u)] });
      fx.ribbon({ ...timing, name: 'rungs', color: ['primary', 'secondary', 'secondary'],
        width: u => shade * 0.68 * open(u), taper: flat, glow: 0,
        path: (s, u) => [x + (2 * s - 1) * half * open(u), y, near(u)] });
      fx.ribbon({ ...timing, name: 'lips', color: ['accent', 'core', 'accent'],
        width: u => shade * 0.28 * open(u), taper: flat, glow: 0.26,
        path: (s, u) => [x + (2 * s - 1) * half * open(u), y + shade * 0.29 * open(u), near(u)] });

      for (const side of [-1, 1]) {
        const edge = (u: number) => x + side * half * open(u);
        const color = side < 0 ? 'primary' : 'accent';
        fx.ribbon({ ...timing, name: 'seam', color, glow: 0.08, taper: flat,
          width: u => rail * open(u),
          path: (s, u) => [edge(u), y + (s - 0.5) * (pitch + rail) * open(u),
            near(u) + face((s - 0.5) * (pitch + rail) * open(u))] });
        if (i + 1 < n) {
          fx.ribbon({ ...timing, name: 'seam', color, glow: 0.08, taper: flat,
            width: u => rail * open(u),
            path: (s, u) => [edge(u) + s * step * open(u), y + pitch / 2 * open(u), near(u) + face(pitch / 2 * open(u))] });
        }
      }
    }
    fx.sound('hit', { pitch: 0.64, volume: 0.28 });
    fx.sound('hit', { at: climb, pitch: 0.92, volume: 0.17 });
  };
}

export default defineEffect({
  id: 'ambient.stepped-seam-shadow-ladder',
  title: 'Stepped seam shadow ladder',
  category: 'ambient',
  use: 'Place at the centre of a hidden wall joint when a key reveals a climbing ladder of cast shadows.',
  find: {
    en: ['stepped seam shadow ladder', 'stair step seam', 'ladder of shadows', 'rungs of light', 'secret wall joint', 'staggered shadow bars'],
    zh: ['阶梯状接缝阴影', '阴影阶梯', '梯形投影', '墙缝光影', '暗门显现'],
  },
  events: ['pickup.key'],
  timing: 'once',
  duration: 1.8,
  center: [0, 1.6],
  extent: 1.85,
  extentMax: 2.55,
  kind: 'sweep',
  objects: [],
  elemental: true,
  params: {
    count: { default: 7, min: 4, max: 10, about: 'Number of shadow bars between the stepped edges.' },
    height: { default: 3.2, min: 2.3, max: 4.2, about: 'Height of the complete seam in effect units.' },
    span: { default: 1.22, min: 0.72, max: 1.85, about: 'Distance across the opening between the two lips.' },
    offset: { default: 1.08, min: 0.35, max: 1.8, about: 'Horizontal shift from the lowest joint to the highest.' },
    weight: { default: 0.44, min: 0.27, max: 0.62, about: 'Share of a step occupied by its shadow.' },
    cast: { default: 0.68, min: 0.18, max: 1.05, about: 'How far the bottom shadow projects beyond the right edge.' },
    climb: { default: 0.56, min: 0.26, max: 0.85, about: 'Seconds for the opening to reach the last rung.' },
  },
  variants: {
    hatch: { about: 'Four broad bars open quickly across a squat hatch.', params: { count: 4, height: 2.3, span: 1.85, weight: 0.58, climb: 0.28 } },
    slit: { about: 'A narrow vertical joint casts long fine shadows in a high passage.', params: { count: 10, height: 4, span: 0.75, offset: 0.38, cast: 1, weight: 0.32 } },
    sundial: { about: 'A slow sweep of amber light climbs a deeply staggered seam.', colors: ['#ea9647', '#522843', '#ffdb74'], params: { offset: 1.8, climb: 0.83, count: 5, cast: 0.9 }, speed: 0.8 },
  },
  build: ladder(false),
  reduced: ladder(true),
});
