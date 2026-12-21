import { clamp01, defineEffect, ease } from '../../core/index.ts';
import { lensStrip } from '../../shapes/glass-lens-strip.ts';

export default defineEffect({
  id: 'light.glass-lens-strip',
  title: 'Glass lens strip color shift',
  category: 'light',
  use: 'Center on a visor or scanner as its narrow glass filter changes tint to signal a new mode.',
  find: {
    en: ['glass lens strip color shift', 'iridescent visor', 'dichroic glass band', 'tinted lens sweep', 'optical filter changing hue'],
    zh: ['玻璃镜片条变色', '虹彩护目镜', '镀膜玻璃变色', '镜片反光扫过', '滤光片色彩渐变'],
  },
  events: ['pickup.powerup', 'checkpoint'],
  timing: 'once', duration: 1.5, extent: 2.55, extentMax: 3.35,
  kind: 'sweep', objects: ['glass'], elemental: true,
  params: {
    span: { default: 2.4, min: 1.65, max: 3.2, about: 'Half length of the glass strip in world units.' },
    depth: { default: 0.21, min: 0.135, max: 0.29, about: 'Height of the lens relative to its length before cutting the bevel.' },
    bow: { default: 0.15, min: 0, max: 0.29, about: 'Curvature of the glass, from straight to a curved visor.' },
    bevel: { default: 0.16, min: 0.09, max: 0.24, about: 'Width of the polished facets around the lens face.' },
    shift: { default: 0.94, min: 0.46, max: 1.48, about: 'Number of palette cycles the coating travels through.' },
    band: { default: 0.072, min: 0.035, max: 0.13, about: 'Breadth of the paired reflections relative to the span.' },
    tilt: { default: 0.09, min: -0.36, max: 0.36, about: 'Angle of the strip in radians from horizontal.' },
  },
  variants: {
    visor: { about: 'A deep curved face shield with a heavy cut rim.', params: { bow: 0.29, depth: 0.29, bevel: 0.23, tilt: 0 } },
    scanner: { about: 'A fine, fast stripe of light across a straight scanner window.', speed: 1.4, params: { bow: 0, depth: 0.14, span: 3, tilt: 0, band: 0.04 } },
    polarizer: { about: 'A short sloping filter with a slow, broad reflection.', params: { span: 1.8, tilt: -0.32, shift: 0.55, band: 0.12 }, speed: 0.78 },
  },
  build(fx) {
    const { span, depth, bow, bevel, shift, band, tilt } = fx.p as Record<
      'span' | 'depth' | 'bow' | 'bevel' | 'shift' | 'band' | 'tilt', number>;
    const start = fx.rand.range(-0.11, 0.17);
    const slant = fx.rand.range(0.085, 0.19);
    const power = span * Math.sqrt(fx.intensity);
    const open = (u: number) => ease.outCubic(clamp01(u / 0.18)) * ease.smooth(clamp01((0.94-u) / 0.21));
    const width = (u: number) => power * open(u);
    const height = (u: number) => power * depth * Math.pow(open(u), 0.78);
    const travel = (u: number) => clamp01((u - 0.1) / 0.7);
    const phase = (u: number) => start + shift * (fx.reduced ? 0.28 : 1) * (0.35*u + 0.65*ease.smooth(travel(u)));
    const front = (u: number) => (travel(u) - 0.5) * (fx.reduced ? 0.36 : 2.65);
    const slab = (u: number) => 0.115 * (power / 2.4) * open(u);
    const ct = Math.cos(tilt);
    const st = Math.sin(tilt);
    const edgePoint = (xNorm: number, yNorm: number, u: number, z: number): [number, number, number] => {
      const lx = xNorm * width(u);
      const ly = yNorm * height(u);
      return [lx * ct - ly * st, lx * st + ly * ct, z];
    };
    const rimY = (xNorm: number, side: number) => side * (0.61 - 0.105 * xNorm * xNorm) - bow * (2 * xNorm * xNorm - 0.88);
    const body = { size: [width, height] as const, rot: tilt, dur: fx.duration, facing: 'upright' as const };
    const optics = { ratio: 1/depth, bow, bevel, phase, front, band, slant };
    // Layered glass faces and perimeter walls seal the upright strip into a solid prism.
    fx.shape(lensStrip, {
      ...body, pos: (u) => [0, 0, -2.0 * slab(u)], name: 'glass',
      color: 'secondary', color2: 'primary', color3: 'core', glow: 0, p: { ...optics, layer: 0 },
    });
    fx.shape(lensStrip, {
      ...body, pos: (u) => [0, 0, -1.05 * slab(u)], name: 'glass',
      color: 'secondary', color2: 'primary', color3: 'core', glow: 0, p: { ...optics, layer: 0 },
    });
    for (const side of [-1, 1] as const) {
      fx.ribbon({
        name: 'glass', dur: fx.duration, segments: 18, color: ['secondary', 'primary', 'secondary'], glow: 0.08,
        alpha: (u) => 0.9 * open(u),
        width: (u) => 0.15 * height(u),
        path: (s, u) => {
          const xn = (s * 2 - 1) * 0.86;
          return edgePoint(xn, rimY(xn, side), u, -slab(u));
        },
      });
      fx.ribbon({
        name: 'glass', dur: fx.duration, segments: 4, color: 'secondary', glow: 0.06,
        alpha: (u) => 0.9 * open(u),
        width: (u) => 0.22 * height(u),
        path: (s, u) => {
          const xn = side * 0.88;
          const yBot = rimY(xn, -1) + 0.06;
          const yTop = rimY(xn, 1) - 0.06;
          return edgePoint(xn, yBot + s * (yTop - yBot), u, -slab(u));
        },
      });
    }
    fx.shape(lensStrip, {
      ...body, pos: (u) => [0, 0, -0.15 * slab(u)], name: 'glass',
      color: 'secondary', color2: 'primary', color3: 'core', glow: 0, p: { ...optics, layer: 0 },
    });
    fx.shape(lensStrip, {
      ...body, pos: (u) => [0, 0, 0.2 * slab(u)], name: 'coating',
      color: 'primary', color2: 'accent', color3: 'secondary', glow: 0.06, p: { ...optics, layer: 1 },
    });
    fx.shape(lensStrip, {
      ...body, pos: (u) => [0, 0, 0.62 * slab(u)], name: 'reflection',
      color: 'core', color2: 'accent', color3: 'primary', glow: 0.28, p: { ...optics, layer: 2 },
    });
    fx.sound('sweep', { at: 0.1 * fx.duration, volume: 0.25, pitch: 1.18 });
    fx.sound('sparkle', { at: 0.45 * fx.duration, volume: 0.3, pitch: 1.27 });
  },
});
