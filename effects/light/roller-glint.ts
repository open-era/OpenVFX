import { defineEffect, fall, TAU } from '../../core/index.ts';
import { buildRollerGlintMesh, buildRollerMesh, buildRollerSheenMesh, turnedRoller, rollerSheen, rollerFlare } from '../../shapes/roller-glint.ts';

export default defineEffect({
  id: 'light.roller-glint',
  title: 'Glint on a rotating cylinder',
  category: 'light', kind: 'sweep', objects: ['roller'],
  use: 'Centre on a selected machine roller until deselection, hiding the roller to sweep the glint over existing art.',
  find: {
    en: ['glint moving across rotating cylinder', 'metal roller shine', 'specular sweep on a spinning drum', 'turning shaft reflection'],
    zh: ['旋转圆柱上的移动高光', '金属滚筒反光', '转轴扫光', '滚轮闪光'],
  },
  events: ['ui.target'], timing: 'loop', duration: 2, release: 0.4, extent: 1.95, extentMax: 2.5,
  params: {
    length: { default: 1.28, min: 0.96, max: 1.6, about: 'Half the axial length of the polished drum.' },
    radius: { default: 0.72, min: 0.46, max: 0.94, about: 'Radius of the rotating cylinder.' },
    depth: { default: 0.45, min: 0.25, max: 0.55, about: 'Visible width of the end cap relative to its diameter.' },
    grooves: { default: 6, min: 3, max: 10, about: 'Number of engraved lines around the turning surface.' },
    spread: { default: 0.13, min: 0.065, max: 0.26, about: 'Angular half-width of the reflected stripe in radians.' },
    skew: { default: 0.39, min: -0.63, max: 0.64, about: 'Slope of the reflected stripe across the shaft.' },
    travel: { default: 0.78, min: 0.54, max: 0.96, about: 'Fraction of each revolution occupied by the passing reflection.' },
    flare: { default: 0.55, min: 0.28, max: 0.79, about: 'Reach of the glint rays at their brightest.' },
  },
  variants: {
    chrome: {
      about: 'A fine silver edge moves over a long, narrow chrome shaft.',
      colors: ['#a2c4db', '#31486c', '#e2f6ff', '#ffffff'],
      params: { length: 1.56, radius: 0.48, grooves: 4, spread: 0.07, skew: -0.45 },
    },
    brass: {
      about: 'A broad warm reflection rolls slowly over a short brass drum.',
      colors: ['#efaa47', '#803612', '#ffdf86', '#fffde2'], speed: 0.68,
      params: { length: 1.02, radius: 0.92, spread: 0.22, depth: 0.54, travel: 0.94 },
    },
    quickPass: {
      about: 'A bright pinpoint races over a finely grooved high-speed roller.',
      speed: 1.48, params: { grooves: 9, skew: 0.12, travel: 0.56, flare: 0.76, spread: 0.09 },
    },
    cloudDrum: {
      about: 'A pale blue-white cloud drum rolls slowly under broad, shimmering highlights.',
      colors: ['#d6e7ff', '#7b93cc', '#ffb9d6', '#ffffff'],
      saturation: 1.15, glow: 1.45, speed: 0.58,
      parts: { glint: { colors: '#fff4d6', glow: 1.5 } },
      params: { length: 1.26, radius: 0.9, depth: 0.52, grooves: 3, spread: 0.21, skew: 0.16, travel: 0.9, flare: 0.42 },
    },
    ratchet: {
      about: 'A brushed steel roller clicks forward in visible steps, holding each turn before the next advance.',
      colors: ['#9aa8b8', '#3f4c5e', '#d8e6f2', '#ffffff'],
      speed: 0.5, fps: 4, brightness: 1.05,
      params: { length: 1.18, radius: 0.82, depth: 0.48, grooves: 5, spread: 0.15, skew: 0.24, travel: 0.64, flare: 0.48 },
    },
  },
  build(fx) {
    const { length, radius, depth, grooves, spread, skew, travel, flare } = fx.p as Record<
      'length' | 'radius' | 'depth' | 'grooves' | 'spread' | 'skew' | 'travel' | 'flare', number>;
    const calm = fx.reduced;
    const phase = fx.rand.range(0, TAU);
    const offset = fx.rand.range(-0.08, 0.08);
    const k = Math.sqrt(fx.intensity);
    const w = length / 0.67;
    const cap = radius * depth / w;
    const close = { size: fall(0.03) };
    const size = [w * 1.08, radius / 0.82] as const;
    const pass = (u: number) => calm ? 0.12*Math.sin(TAU*u) : Math.max(-1, Math.min(1, (2*u-1)/travel));
    // Accelerate through the hidden half so even the trailing line clears the seam.
    const angle = (u: number) => 1.46*pass(u) + 1.72*pass(u)**5;
    const along = (u: number) => offset + 0.51*pass(u);
    const latitude = (u: number) => angle(u) + skew*along(u);
    const glintSize = (u: number) => flare * k * Math.max(0, 1 - Math.pow(pass(u) / 0.76, 2)) ** 2 * (calm ? 0.57 : 1);
    const sheenAlpha = (u: number) => {
      const a = angle(u);
      return Math.abs(a) < 1.55 ? Math.max(0, Math.cos(a * 0.95)) ** 0.45 : 0;
    };
    const glintRec = fx.recoloured('glint');
    fx.mesh({
      name: 'roller', size: 1, close, variation: 0,
      geometry: buildRollerMesh(length, radius, Math.round(grooves)),
      color: 'primary', color2: 'secondary', color3: 'accent', emissive: 0.05, rim: 0.48,
      fallback: {
        shape: turnedRoller,
        spec: { name: 'roller', size, close, color: 'primary', color2: 'secondary', color3: 'accent',
          p: { cap, grooves: Math.round(grooves), spin: u => phase + (calm ? 0 : TAU * u) } },
      },
    });
    fx.mesh({
      name: 'sheen', size: 1, close, variation: 0,
      geometry: buildRollerSheenMesh(length, radius, skew, spread * k),
      pos: u => [0, -radius * 1.05 * Math.cos(angle(u)), radius * 1.05 * Math.sin(angle(u))],
      color: 'core', color2: 'primary', color3: 'accent', emissive: 0.72, rim: 0.28, alpha: sheenAlpha,
      fallback: {
        shape: rollerSheen,
        spec: { name: 'sheen', size, close, color: 'core', color2: 'primary', color3: 'accent', glow: 0.37,
          p: { cap, angle, skew, spread: spread * k } },
      },
    });
    fx.mesh({
      name: 'glint', size: glintSize, close, variation: 0, tilt: u => 0.48 - 0.42 * pass(u),
      geometry: buildRollerGlintMesh(),
      pos: u => {
        const lat = latitude(u);
        return [along(u) * w - radius * depth * Math.cos(lat) * 0.28, -radius * 1.12 * Math.cos(lat), radius * 1.12 * Math.sin(lat)];
      },
      color: 'core', color2: 'accent', color3: glintRec ? 'primary' : 'light', emissive: 0.92, rim: 0.28,
      fallback: {
        shape: rollerFlare,
        spec: {
          name: 'glint', color: 'core', color2: 'accent', color3: glintRec ? 'primary' : 'light', glow: 0.65,
          // Offset in the shape's frame so a mid-pass stop shrinks the entire assembly together.
          size: w * 1.08, close,
          p: {
            waist: 0.29, turn: u => -0.48 + 0.42 * pass(u),
            x: u => (along(u) - cap * Math.cos(latitude(u))) / 1.08,
            y: u => radius * Math.sin(latitude(u)) / (w * 1.08),
            radius: u => glintSize(u) / (w * 1.08),
          },
        },
      },
    });
    fx.sound('sparkle', { at: 0.94, volume: 0.14, pitch: 1.13 });
  },
});
