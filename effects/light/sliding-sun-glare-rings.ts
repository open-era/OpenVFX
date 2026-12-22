import { clamp01, defineEffect, ease, type Fx } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { glareRing, sunGlint } from '../../shapes/sliding-sun-glare-rings.ts';

type Controls = 'travel' | 'height' | 'count' | 'radius' | 'width' | 'sunSize' | 'rays' | 'streak' | 'linger';

function pan(calm: boolean) {
  return function build(fx: Fx<Controls>) {
    const { travel, height, count, radius, width, sunSize, rays, streak, linger } = fx.p as Record<Controls, number>;
    const k = Math.sqrt(fx.intensity);
    const flat = fx.look.solid > 0;
    const roll = fx.rand.range(-0.22, 0.22);
    const drift = fx.rand.range(-0.09, 0.09);
    const sweep = (u: number) => calm ? -0.45 + 0.12 * u : 2 * ease.smooth(u) - 1;
    const x = (u: number) => k * travel * sweep(u);
    const y = (u: number) => k * (height + drift * sweep(u) + 0.12 * (1 - sweep(u) ** 2));
    const source = (u: number): [number, number, number] => [x(u), y(u), -0.34 * k];
    const axis = (u: number) => Math.atan2(y(u), x(u));
    const end = fx.look.theme.pixel > 0 ? 0.92 : 0.96;
    const envelope = (u: number, lag: number) => ease.smooth(clamp01(Math.min(
      (u - lag) / 0.17, (end - lag * 0.6 - u) / (1 - linger),
    )));
    const flare = (u: number) => (calm ? 0.89 : 1 - 0.21 * sweep(u) ** 2) * envelope(u, 0);

    // Every image lies on the source-to-lens axis. Successive reflections step forward
    // along depth, change magnification, and cross the frame at different speeds.
    const n = Math.round(count);
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1);
      const m = 0.42 - 1.5 * t + fx.rand.range(-0.034, 0.034);
      const last = i === n - 1;
      const size = k * radius * (last ? 1 : i % 2 === 0 ? 0.57 : 0.3) * fx.rand.range(0.93, 1.06);
      const lag = 0.025 + t * 0.08;
      fx.shape(glareRing, {
        name: 'rings', pos: u => [m * x(u), m * y(u), (-0.14 + 0.62 * t) * k], facing: 'upright', rot: axis,
        size: u => size * envelope(u, lag) * (1 + 0.1 * Math.sin(Math.PI * (u + t))),
        color: i % 2 === 0 ? 'primary' : 'accent', color2: 'secondary', color3: 'accent',
        alpha: flat ? 1 : u => envelope(u, lag) * (last ? 0.93 : 0.81), glow: 0.56,
        p: { width: width * (last ? 1 : 1.42), echo: last || i === 0 ? 1 : 0 },
      });
    }
    fx.ribbon({
      name: 'streak', path: (s, u): [number, number, number] => [x(u) + (2 * s - 1) * k * streak * flare(u), y(u), -0.3 * k],
      width: u => k * sunSize * 0.085 * flare(u), taper: s => Math.sin(Math.PI * s),
      color: ['secondary', 'accent', 'core', 'accent', 'secondary'], glow: 0.77, alpha: u => envelope(u, 0),
    });
    fx.shape(sunGlint, {
      name: 'rays', pos: u => [x(u), y(u), -0.32 * k], size: u => sunSize * k * flare(u), rot: u => roll + 0.16 * sweep(u),
      color: 'primary', color2: 'accent', color3: 'core', glow: 0.73,
      p: { pairs: Math.round(rays), radius: 0.22 },
    });
    fx.shape(disc, {
      name: 'sun', pos: source, size: u => k * sunSize * 0.37 * envelope(u, 0),
      color: 'primary', color2: 'core', glow: 0.86, p: { radius: 0.57, hole: -0.36, bloom: 0.4 },
    });
    fx.sound('sparkle', { volume: 0.16, pitch: 1.16 });
  };
}

export default defineEffect({
  id: 'light.sliding-sun-glare-rings',
  title: 'Sliding sun glare rings',
  category: 'light', kind: 'rings', objects: ['sun'],
  use: 'Place at the optical centre of a camera pan to sweep the sun across the upper field and slide lens rings back beneath it.',
  find: {
    en: ['sliding sun glare rings', 'sunlight across the lens', 'moving lens flare rings', 'camera pan solar glare', 'travelling halo reflections'],
    zh: ['滑动的太阳眩光环', '镜头光圈滑过', '阳光炫光', '摇镜头光晕', '移动的镜头光斑'],
  },
  events: ['victory'], timing: 'once', duration: 1.65, extent: 2.85, extentMax: 3.85, elemental: true,
  params: {
    travel: { default: 1.65, min: 0.95, max: 2.2, about: 'Horizontal distance from the lens centre to either end of the pan.' },
    height: { default: 0.95, min: 0.62, max: 1.46, about: 'Height of the solar track above the optical centre.' },
    count: { default: 4, min: 2, max: 6, about: 'Number of reflected rings, rounded to a whole number.' },
    radius: { default: 0.94, min: 0.65, max: 1.25, about: 'Half-size of the largest reflection in world units.' },
    width: { default: 0.12, min: 0.07, max: 0.19, about: 'Thickness of the refracted lip relative to the reflection size.' },
    sunSize: { default: 1.14, min: 0.8, max: 1.5, about: 'Half-size of the solar disc and its diffraction rays together.' },
    rays: { default: 6, min: 3, max: 9, about: 'Number of opposing pairs of rays, rounded to a whole number.' },
    streak: { default: 1.36, min: 0.72, max: 1.92, about: 'Half-length of the horizontal streak through the sun.' },
    linger: { default: 0.74, min: 0.55, max: 0.86, about: 'Fraction of the pass held before the reflections start to recede.' },
  },
  variants: {
    sunset: {
      about: 'Broad copper rings glide below a low sun for a slow evening pan.',
      colors: ['#ffac47', '#e44522', '#ffe28a', '#fff8dc'], speed: 0.72,
      params: { height: 0.72, count: 3, radius: 1.22, width: 0.17, rays: 4 },
    },
    alpine: {
      about: 'A high winter sun casts a string of small icy reflections across the lens.',
      colors: ['#84e8ff', '#5281ef', '#cebbff', '#f5ffff'],
      params: { height: 1.42, count: 6, radius: 0.68, sunSize: 0.85, streak: 0.82 },
    },
    widescreen: {
      about: 'A long horizontal glint races over two thin violet rings for a fast reveal.',
      colors: ['#d896ff', '#6046df', '#ff8eb5', '#fff0fb'], speed: 1.48,
      params: { count: 2, width: 0.08, streak: 1.92, travel: 2.1, rays: 3, linger: 0.82 },
    },
  },
  build: pan(false), reduced: pan(true),
});
