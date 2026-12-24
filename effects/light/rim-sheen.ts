import { defineEffect, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';

const duration = 1.6;
type Control = 'radius' | 'tilt' | 'width' | 'span' | 'travel' | 'glide' | 'bevel' | 'facets';

function build(motion: number) {
  return function build(fx: Fx<Control>) {
    const { radius, tilt, width, span, travel, glide, bevel, facets } = fx.p;
    const scale = Math.sqrt(fx.intensity);
    const flat = fx.look.solid > 0;
    const bias = (fx.rand.next() - 0.5) * 0.26;
    const open = keys([0, 0], [0.18, 0.92], [0.42, 1], [0.68, 0.94], [0.95, 0]);
    const gleam = keys([0, 0], [0.09, 0], [0.32, 0.88], [0.46, 1], [0.62, 0.75], [0.86, 0]);
    const position = (u: number) => {
      const t = Math.max(0, Math.min(1, 0.5 + (u - 0.46) / glide));
      return bias + travel * motion * (t * t * (3 - 2 * t) - 0.5);
    };
    // The light moves, not the lip: lift the projected oval back into a tilted 3D circle; 2D ignores z.
    const zTilt = Math.max(0.28, Math.sqrt(Math.max(0, 1 - tilt * tilt)));
    const arc = (offset: number, length: number, inset: number, drift: number) =>
      (s: number, u: number): [number, number, number] => {
        const a = offset + drift * position(u) + (s - 0.5) * length * (flat ? open(u) : Math.sqrt(open(u)));
        const r = (radius - inset * bevel) * scale;
        return [r * Math.sin(a), r * tilt * Math.cos(a), -r * zTilt * Math.cos(a) - inset * bevel * 0.14 * scale];
      };
    const taper = (s: number) => Math.pow(4 * s * (1 - s), 0.8);
    const band = (amount: number) => (u: number) => scale * width * amount * open(u) * (fx.look.theme.pixel > 0 ? 1.22 : 1);
    const opacity = (level: number) => (u: number) => flat ? Math.min(1, open(u) * 4) : level * open(u);
    const common = { dur: duration, taper, segments: 40, alpha: opacity(1) };
    fx.ribbon({
      ...common, name: 'rim', path: arc(0, 3.4, 0, 0.12), width: band(0.72),
      color: ['secondary', 'primary', 'secondary'], alpha: opacity(0.52), glow: 0.18,
    });
    fx.ribbon({
      ...common, name: 'returnLight', path: arc(Math.PI + 0.18, span * 1.26, 0, 0.66),
      width: band(0.72), color: ['secondary', 'accent', 'primary'], alpha: opacity(0.64), glow: 0.24,
    });
    fx.ribbon({
      ...common, name: 'sheen', path: arc(-0.07, span * 1.46, 0.55, 1),
      width: band(1.48), color: ['secondary', 'primary', 'accent', 'primary'],
      alpha: opacity(0.57), glow: 0.35,
    });
    fx.ribbon({
      ...common, name: 'innerLip', path: arc(-0.17, span, 1.55, 0.9),
      width: band(0.48), color: ['primary', 'accent', 'secondary'], alpha: opacity(0.72), glow: 0.24,
    });
    fx.ribbon({
      ...common, name: 'highlight', path: arc(0.04, span * 0.8, 0, 1),
      width: u => width * scale * 0.83 * gleam(u), color: ['primary', 'core', 'core', 'accent'],
      alpha: opacity(0.88), glow: 0.56,
    });
    for (let i = 0; i < Math.round(facets); i++) {
      const angle = span * 0.46 + 0.12 + i * 0.235 + fx.rand.next() * 0.035;
      fx.ribbon({
        ...common, name: 'flecks', segments: 8, path: arc(angle, 0.19 - i * 0.021, -0.34, 0.87),
        width: u => width * scale * (0.88 - 0.09 * i) * gleam(u + i * 0.034),
        color: ['accent', 'core', 'primary'], glow: 0.44,
      });
    }
    fx.sound('sparkle', { at: duration * 0.35, volume: 0.16, pitch: 1.14 });
  };
}

export default defineEffect({
  id: 'light.rim-sheen',
  title: 'Shifting rim sheen',
  category: 'light',
  use: 'Center on a round or oval edge to let a faint reflection slide along its lip without filling the surface.',
  find: {
    en: ['faint sheen shifts on rim', 'subtle rim light', 'curved edge glint', 'sliding specular highlight', 'polished lip reflection'],
    zh: ['边缘微光流转', '圆沿反光', '弧形高光滑过', '轮廓光泽', '抛光边缘闪光'],
  },
  events: ['ui.select'], timing: 'once', duration, extent: 1.68, extentMax: 2.32,
  kind: 'rim', objects: [],
  params: {
    radius: { default: 1.48, min: 0.9, max: 2.08, about: 'Outer radius of the rim in world units.' },
    tilt: { default: 0.7, min: 0.38, max: 1, about: 'Projected height relative to width, with 1 for a circle.' },
    width: { default: 0.115, min: 0.075, max: 0.18, about: 'Thickness of the reflected band in world units.' },
    span: { default: 1.23, min: 0.68, max: 1.72, about: 'Angular length of the reflection in radians.' },
    travel: { default: 1.94, min: 0.64, max: 2.64, about: 'Angle the light crosses in radians.' },
    glide: { default: 0.85, min: 0.48, max: 1, about: 'Fraction of the play spent sliding along the edge.' },
    bevel: { default: 0.13, min: 0.075, max: 0.21, about: 'Inset of the secondary reflection on the inner lip.' },
    facets: { default: 2, min: 1, max: 4, about: 'Number of small glints ahead of the main highlight.' },
  },
  variants: {
    silver: {
      about: 'A narrow cool glint follows the edge of a polished circular fitting.',
      colors: ['#9eaccb', '#626482', '#c6ebff', '#f6fcff'], params: { tilt: 1, span: 0.78, facets: 1, width: 0.096 },
    },
    gilt: {
      about: 'A broad golden reflection drifts slowly over a deep bevel.',
      colors: ['#efaa48', '#ac512a', '#ffda72', '#fff7c9'], speed: 0.75, params: { span: 1.61, bevel: 0.2, width: 0.16, travel: 1.22 },
    },
    glass: {
      about: 'A low oval catches a quick string of highlights along its near edge.',
      colors: ['#56bec7', '#306baa', '#a3f6de', '#e8ffff'], speed: 1.28, params: { tilt: 0.41, facets: 4, glide: 0.62, travel: 2.46 },
    },
    glassRing: {
      about: 'A bright highlight sweeps most of the way round a round glass ring with small glints trailing it.',
      colors: ['#60d8d4', '#2b7fb8', '#b6fff0', '#f4ffff'], speed: 1.05, glow: 1.7, intensity: 1.1, brightness: 1.12, saturation: 1.2,
      params: { radius: 1.52, tilt: 1, width: 0.122, span: 1.72, travel: 2.64, glide: 0.9, bevel: 0.11, facets: 4 },
    },
    candy: {
      about: 'A glossy strawberry sweet gleams in pink and cream as bright sugar glints roll round its unwrapped edge.',
      colors: ['#ff4f9e', '#d13e82', '#ffd9c4', '#ffffff'], speed: 1.15, glow: 1.7, intensity: 1.15, brightness: 1.08, saturation: 1.22,
      params: { radius: 1.42, tilt: 0.96, width: 0.18, span: 1.6, travel: 2.4, glide: 0.62, bevel: 0.2, facets: 4 },
    },
    gardenSteel: {
      about: 'Sunlight slides in warm shifting streaks across a weathered steel tool head in the garden.',
      colors: ['#8496a3', '#3f4d44', '#ffd98a', '#fff4d6'], speed: 1.45, glow: 1.6, intensity: 1.08, saturation: 1.1,
      params: { radius: 1.55, tilt: 0.56, width: 0.135, span: 1.18, travel: 2.64, glide: 0.64, bevel: 0.18, facets: 3 },
    },
    sunlitNest: {
      about: 'Warm sun slips across the woven straw lip of a bird nest, catching small dry gold glints along the rim.',
      colors: ['#a87a42', '#6f5130', '#ffe09a', '#fff8e3'], speed: 1.08, glow: 1.25, intensity: 1.03, brightness: 1, saturation: 1.08,
      params: { radius: 1.4, tilt: 0.58, width: 0.15, span: 1.46, travel: 1.95, glide: 0.66, bevel: 0.09, facets: 4 },
    },
    faceRim: {
      about: 'A warm half-moon crescent of light curves down one side of an upright oval like a profile rim light on a face.',
      colors: ['#ffbf8f', '#8a4b57', '#ffe4b8', '#fffaf0'], speed: 0.86, glow: 1.55, intensity: 1.05, brightness: 1.04, saturation: 1.06,
      stretch: [1, 1.18],
      params: { radius: 1.38, tilt: 0.94, width: 0.165, span: 1.34, travel: 1.24, glide: 0.58, bevel: 0.2, facets: 1 },
      parts: {
        rim: { off: true }, returnLight: { off: true }, flecks: { off: true },
        sheen: { rotation: -Math.PI / 2 }, innerLip: { rotation: -Math.PI / 2 }, highlight: { rotation: -Math.PI / 2 },
      },
    },
  },
  build: build(1),
  reduced: build(0.09),
});
