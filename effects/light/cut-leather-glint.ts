import { defineEffect, keys, type Vec2 } from '../../core/index.ts';
import { cutLeather } from '../../shapes/cut-leather.ts';

function strapOutline(bow: number, depth: number, inset = 1): Vec2[] {
  const h = depth * 0.5;
  const r = h * 0.92;
  const xL = -0.83 + r;
  const xR = 0.83;
  const pts: Vec2[] = [];
  const push = (x: number, yOff: number) => {
    const px = x * inset;
    const py = h + (yOff - h) * inset;
    pts.push([px, bow * px * px + py]);
  };
  for (let i = 0; i <= 6; i++) {
    const a = Math.PI * 0.5 + (i / 6) * Math.PI;
    push(xL + r * Math.cos(a), h + r * Math.sin(a));
  }
  for (let i = 1; i <= 10; i++) push(xL + ((xR - xL) * i) / 10, 0);
  for (let i = 10; i >= 0; i--) push(xL + ((xR - xL) * i) / 10, depth);
  return pts;
}

function cutFaceOutline(bow: number, depth: number, cutW: number): Vec2[] {
  const xL = -0.83 + depth * 0.36;
  const xR = 0.82;
  const h = cutW * 0.86;
  const pts: Vec2[] = [];
  for (let i = 0; i <= 10; i++) {
    const x = xL + ((xR - xL) * i) / 10;
    pts.push([x, bow * x * x + 0.004]);
  }
  for (let i = 10; i >= 0; i--) {
    const x = xL + ((xR - xL) * i) / 10;
    pts.push([x, bow * x * x + h]);
  }
  return pts;
}

export default defineEffect({
  id: 'light.cut-leather-glint',
  title: 'Cut leather glint',
  category: 'light',
  use: 'Play at the middle of a new cut when crafting a strap, with the hide above the cut and the shine running to the right.',
  find: {
    en: ['glint along freshly cut leather', 'raw leather edge sheen', 'skived hide glimmer', 'leatherworking', 'stitched strap shine'],
    zh: ['新裁皮革边缘闪光', '皮革切面反光', '削薄皮边微光', '皮具制作', '缝线皮带亮光'],
  },
  events: ['item.drop'],
  timing: 'once', duration: 1.2, center: [0, 0.85], extent: 2.2, extentMax: 3,
  kind: 'pathpulse', objects: ['hide', 'cutFace'],
  params: {
    size: { default: 2.15, min: 1.3, max: 2.95, about: 'Scale of the strap and the path of the glint in units.' },
    bow: { default: 0.16, min: -0.23, max: 0.31, about: 'Bend of the cutting line from a crown to a hollow.' },
    depth: { default: 0.49, min: 0.35, max: 0.65, about: 'Width of the strip relative to its scale.' },
    bevel: { default: 0.09, min: 0.055, max: 0.15, about: 'Width of the light, fibrous cut face.' },
    stitches: { default: 13, min: 6, max: 19, about: 'Number of saddle stitches on the finished side.' },
    reach: { default: 0.4, min: 0.19, max: 0.65, about: 'Length of the reflection along the cut.' },
    ray: { default: 0.26, min: 0.14, max: 0.39, about: 'Length of the rays crossing the reflection.' },
    crossing: { default: 0.45, min: 0.31, max: 0.61, about: 'Fraction of the play when the glint reaches the centre.' },
  },
  variants: {
    saddle: { about: 'A broad chestnut saddle strap with coarse stitching catches a slow wash of sunlight.',
      colors: ['#ce783c', '#60291b', '#ffcb80', '#fff8d3'], speed: 0.82, params: { depth: 0.63, stitches: 8, reach: 0.61, bevel: 0.14 } },
    patent: { about: 'A sharp silver glint zips across a narrow strip of black patent leather.',
      colors: ['#405073', '#181529', '#9cd3fc', '#ffffff'], speed: 1.32, params: { depth: 0.37, bow: -0.16, ray: 0.38, reach: 0.23 } },
    suede: { about: 'A soft short gleam marks a small cuff of finely sewn suede.',
      colors: ['#cf936b', '#8a4338', '#ffd6ac', '#fff6dd'], params: { size: 1.53, bow: 0.29, ray: 0.15, stitches: 17, crossing: 0.56 } },
  },
  build(fx) {
    const { size, bow, depth, bevel, stitches, reach, ray, crossing } = fx.p as Record<
      'size' | 'bow' | 'depth' | 'bevel' | 'stitches' | 'reach' | 'ray' | 'crossing', number>;
    const k = Math.sqrt(fx.intensity);
    const scale = size * k;
    const strapY = 0.85 * k;
    // Align the extruded strap pivot with the upright artwork in the flat projection, which tilts down 30 degrees.
    const away = (2 - Math.sqrt(3)) * strapY;
    const planeZ = -away;
    const strapDepth = 0.14;
    const cutDepth = 0.165;
    const show = keys([0, 0], [0.09, 0.9], [0.15, 1], [0.76, 1], [0.87, 0.72], [0.96, 0]);
    const motion = keys([0.09, -0.65], [crossing, 0], [0.77, 0.76]);
    const gleam = keys([0.06, 0], [0.18, 0.67], [crossing, 1], [0.7, 0.79], [0.81, 0]);
    const tilt = fx.rand.range(0.12, 0.28);
    const cT = Math.cos(tilt), sT = Math.sin(tilt);
    const cutW = bevel * depth * 1.85;
    const toWorld = (x: number, y: number, z: number, u: number): [number, number, number] => {
      const sc = scale * show(u);
      return [sc * (cT * x - sT * y), strapY + sc * (sT * x + cT * y), planeZ + sc * z];
    };
    const frame = { size: (u: number) => scale * show(u), dur: fx.duration, rot: tilt, facing: 'upright' as const };
    // Preserve the bridge of leather under the punch even on a narrow strap.
    const edge = { bow, depth, bevel: cutW, stitches: Math.round(stitches), grain: fx.rand.range(1, 15) };
    const headAt = (u: number) => motion(u) * (fx.reduced ? 0.12 : 1);
    const light = { ...edge, reach, ray: ray * (fx.reduced ? 0.7 : 1), shine: gleam, head: headAt };
    fx.mesh({
      name: 'hide', dur: fx.duration, pos: [0, away, strapY], tilt: -tilt, variation: 0,
      size: (u: number) => scale * show(u),
      geometry: { kind: 'extrude', outline: strapOutline(bow, depth, 0.95), depth: strapDepth, bevel: 0.012 },
      color: 'secondary', color2: 'primary', color3: 'accent',
      rim: 0.5, emissive: 0.08, fallback: 'none',
    });
    fx.shape(cutLeather, {
      ...frame, name: 'hide', pos: (u) => [0, strapY, planeZ + strapDepth * 0.51 * scale * show(u)],
      color: 'secondary', color2: 'primary', color3: 'accent', p: { ...edge, pass: 0 }, glow: 0,
    });
    fx.mesh({
      name: 'cutFace', dur: fx.duration, pos: [0, away, strapY], tilt: -tilt, variation: 0,
      size: (u: number) => scale * show(u),
      geometry: { kind: 'extrude', outline: cutFaceOutline(bow, depth, cutW), depth: cutDepth },
      color: 'primary', color2: 'accent', color3: 'secondary',
      rim: 0.65, emissive: 0.16, fallback: 'none',
    });
    fx.shape(cutLeather, {
      ...frame, name: 'cutFace', pos: (u) => [0, strapY, planeZ + cutDepth * 0.52 * scale * show(u)],
      color: 'primary', color2: 'accent', color3: 'secondary', p: { ...edge, pass: 1 }, glow: 0,
    });
    fx.shape(cutLeather, {
      ...frame, name: 'sheen', pos: (u) => [0, strapY, planeZ + cutDepth * 0.55 * scale * show(u)],
      color: 'secondary', color2: 'accent', color3: 'core', p: { ...light, pass: 2 }, glow: 0.3,
    });
    fx.ribbon({
      name: 'sheen', dur: fx.duration, segments: 18,
      path: (s, u) => {
        const x = Math.max(-0.82, Math.min(0.82, headAt(u) + (s - 0.5) * reach * 1.65));
        const y = bow * x * x + cutW * 0.83;
        return toWorld(x, y, cutDepth * 0.58, u);
      },
      width: (u) => scale * cutW * 0.85 * gleam(u) * show(u),
      taper: (s) => Math.sin(Math.PI * s) ** 0.7,
      alpha: (u) => (gleam(u) > 0.01 ? 1 : 0),
      color: ['secondary', 'core', 'accent'], glow: 0.45,
    });
    fx.shape(cutLeather, {
      ...frame, name: 'glint', pos: (u) => [0, strapY, planeZ + cutDepth * 0.6 * scale * show(u)],
      color: 'primary', color2: 'core',
      color3: fx.recoloured('glint') ? 'accent' : 'light',
      p: { ...light, pass: 3 }, glow: 0.65,
    });
    fx.ribbon({
      name: 'glint', dur: fx.duration, segments: 10,
      path: (s, u) => {
        const hx = Math.max(-0.82, Math.min(0.82, headAt(u)));
        const hy = bow * hx * hx + cutW * 0.83;
        const flare = (s - 0.5) * ray * 1.5 * gleam(u);
        return toWorld(hx, hy, cutDepth * 0.6 + flare * 0.65, u);
      },
      width: (u) => scale * ray * 0.22 * gleam(u) * show(u),
      taper: (s) => Math.sin(Math.PI * s),
      alpha: (u) => (gleam(u) > 0.01 ? 1 : 0),
      color: ['accent', 'core', fx.recoloured('glint') ? 'accent' : 'light'], glow: 0.72,
    });
    fx.sound('sparkle', { at: crossing * fx.duration, volume: 0.27 });
  },
});
