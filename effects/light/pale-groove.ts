import { defineEffect } from '../../core/index.ts';

const smooth = (t: number) => {
  const x = Math.max(0, Math.min(1, t));
  return x * x * (3 - 2 * x);
};

export default defineEffect({
  id: 'light.pale-groove',
  title: 'Thin pale groove catching light',
  category: 'light',
  use: 'Center on a scored surface to reveal a fine recessed line as light passes over its bevel.',
  find: {
    en: ['thin pale groove catching light', 'glint in an etched line', 'hairline score', 'sunlit incised mark', 'bevel reflection'],
    zh: ['细浅刻痕反光', '凹槽边缘泛光', '细刻线', '划痕掠光'],
  },
  kind: 'sweep', objects: [], events: ['hit.light'],
  timing: 'once', duration: 1.5, extent: 1.95, extentMax: 2.65,
  params: {
    length: { default: 3.5, min: 2.3, max: 4.8, about: 'Distance between the tapered ends of the score.' },
    width: { default: 0.22, min: 0.15, max: 0.28, about: 'Width across the two bevels.' },
    bow: { default: 0.12, min: -0.34, max: 0.44, about: 'Signed displacement of the ends from the middle of the line.' },
    slant: { default: 0.3, min: -0.55, max: 0.72, about: 'Angle of the score on the surface in radians.' },
    sweep: { default: 0.76, min: 0.46, max: 1.03, about: 'Seconds for the reflection to pass along the lip.' },
    sheen: { default: 0.24, min: 0.12, max: 0.4, about: 'Fraction of the bevel in direct light at once.' },
    facets: { default: 6, min: 3, max: 11, about: 'Number of small polished planes along the opposite wall.' },
  },
  variants: {
    hairline: { about: 'A straight silver nick with a quick pinpoint reflection.', colors: ['#bfd4e1', '#687590', '#e9faff'], params: { length: 3.6, width: 0.19, bow: 0, slant: -0.35, sweep: 0.48, sheen: 0.14, facets: 3 } },
    gilded: { about: 'A deep gold engraving with a broad, slow gleam.', colors: ['#edb958', '#774226', '#fff2bc'], params: { width: 0.25, slant: 0.06, sweep: 1, sheen: 0.38, facets: 10 } },
    crescent: { about: 'A pronounced curved incision that catches a cool reflection.', colors: ['#acd6ed', '#37536d', '#f3ffff'], params: { length: 3, slant: 0.58, bow: -0.34, facets: 4 } },
  },
  build(fx) {
    const { length, width, bow, slant, sweep, sheen, facets } = fx.p as Record<
      'length' | 'width' | 'bow' | 'slant' | 'sweep' | 'sheen' | 'facets', number>;
    const angle = slant + fx.rand.range(-0.036, 0.036);
    const c = Math.cos(angle), s = Math.sin(angle);
    const w = width * Math.sqrt(fx.intensity) * (1 + 0.14 * fx.look.solid + 0.12 * Math.min(1, fx.look.theme.pixel));
    const phase = fx.rand.range(0, Math.PI * 2);
    const taper = (t: number) => Math.sin(Math.PI * t) ** 0.54;
    const life = (u: number) => smooth(u / 0.13) * smooth((0.97 - u) / 0.29);
    // The cross section runs from the shaded far wall to the near lip on the ground plane.
    const point = (t: number, offset: number): [number, number] => {
      const x = length * (t - 0.5);
      const away = bow * (2 * t - 1) ** 2 + w * taper(t) * (offset + 0.038 * Math.sin(19 * t + phase));
      return [x * c - away * s, x * s + away * c];
    };
    const surface = { space: 'ground', dur: 1.4, segments: 48, taper, glow: 0 } as const;
    fx.ribbon({ ...surface, name: 'recess', path: t => point(t, 0), color: 'secondary', width: u => 1.15 * w * life(u) });
    fx.ribbon({ ...surface, name: 'farWall', path: (t, u) => point(t, 0.29 * life(u)),
      color: ['secondary', 'primary', 'primary', 'secondary'], width: u => 0.43 * w * life(u) });
    fx.ribbon({ ...surface, name: 'lip', path: (t, u) => point(t, -0.29 * life(u)),
      color: ['primary', 'core', 'core', 'primary'], width: u => 0.43 * w * life(u) });

    const count = Math.round(facets);
    for (let i = 0; i < count; i++) {
      const middle = 0.08 + 0.84 * (i + fx.rand.range(0.28, 0.72)) / count;
      const span = fx.rand.range(0.17, 0.36) / count;
      const tilt = fx.rand.range(0.05, 0.17);
      fx.ribbon({ ...surface, name: 'facets', segments: 8,
        path: (t, u) => point(middle + (2 * t - 1) * span, (0.33 + tilt * (t - 0.5)) * life(u)),
        width: u => 0.18 * w * taper(middle) * life(u), color: ['primary', 'core', 'primary'] });
    }

    // Translate a narrow patch of reflected light, not the groove itself.
    const center = (u: number) => fx.reduced ? 0.51 : sheen * 0.5 + (1 - sheen) * (0.6 * u + 0.4 * smooth(u));
    const patch = (t: number, u: number) => center(u) + (t - 0.5) * sheen;
    const shine = (u: number) => smooth(u / 0.22) * smooth((1 - u) / 0.24);
    const reflection = { ...surface, name: 'sheen', at: 0.16, dur: sweep, segments: 24 };
    fx.ribbon({ ...reflection, path: (t, u) => point(patch(t, u), -0.35),
      width: u => w * 0.92 * shine(u), color: ['primary', 'core', 'core', 'primary'], glow: 0.6 });
    fx.ribbon({ ...reflection, path: (t, u) => point(patch(t, u), -0.33),
      width: u => w * 0.46 * shine(u), color: fx.recoloured('sheen') ? 'core' : 'light', glow: 0 });
    const catchAt = fx.rand.range(0.36, 0.62);
    const flash = (u: number) => smooth(1 - Math.abs(u - catchAt) / 0.24);
    fx.ribbon({ ...reflection, name: 'glint', segments: 12,
      path: (t, u) => {
        const [x, y] = point(center(u), -0.33);
        const ray = (t - 0.5) * w * (fx.reduced ? 1.35 : 3.2) * flash(u);
        return [x - s * ray, y + c * ray];
      },
      taper: t => (1 - Math.abs(2 * t - 1)) ** 2,
      width: u => w * 0.68 * flash(u), color: ['primary', fx.recoloured('glint') ? 'core' : 'light', 'primary'], glow: 0.15 });
    fx.sound('hit', { at: 0.16 + sweep * catchAt, pitch: 1.8, volume: 0.09 });
  },
});
