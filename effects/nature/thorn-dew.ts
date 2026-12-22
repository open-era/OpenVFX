import { defineEffect, keys, type Vec3 } from '../../core/index.ts';
import { thornDrop, thornGlint } from '../../shapes/thorn-dew.ts';

export default defineEffect({
  id: 'nature.thorn-dew',
  title: 'Morning dew flashing on thorns',
  category: 'nature',
  use: 'Place at the centre of a briar to catch the first sunlight on beads hanging from its hooked tips.',
  find: {
    en: ['morning dew flashing on thorns', 'sunlight glinting on a wet briar', 'sparkling droplets on rose thorns', 'dewy bramble at dawn'],
    zh: ['荆棘上的晨露闪光', '玫瑰刺上的露珠', '晨光下闪烁的水滴', '挂在尖刺上的露水'],
  },
  events: ['ambient.fireflies'],
  timing: 'loop', duration: 3, release: 0.48,
  extent: 2.65, extentMax: 3.45,
  elemental: true, kind: 'glints', objects: ['cane', 'thorns'],
  params: {
    count: { default: 4, min: 2, max: 5, about: 'Number of thorn tips carrying dew.' },
    span: { default: 2.4, min: 1.9, max: 3, about: 'Half the horizontal reach of the briar.' },
    arch: { default: 0.46, min: 0.12, max: 0.76, about: 'Height of the bow in the cane.' },
    thickness: { default: 0.22, min: 0.14, max: 0.32, about: 'Width of the cane and the roots of its thorns.' },
    barb: { default: 0.67, min: 0.44, max: 0.94, about: 'Length of the alternating hooked thorns.' },
    radius: { default: 0.31, min: 0.21, max: 0.4, about: 'Size of the water beads clinging to the points.' },
    rays: { default: 0.65, min: 0.37, max: 0.85, about: 'Length of each star of reflected sunlight.' },
    linger: { default: 0.16, min: 0.1, max: 0.26, about: 'Fraction of a cycle each bead catches the sun.' },
  },
  variants: {
    frost: {
      about: 'Small icy drops throw long glints along a fine winter briar.',
      colors: ['#80d9ef', '#345687', '#cefbff', '#ffffff'],
      params: { count: 5, thickness: 0.15, radius: 0.22, rays: 0.83, arch: 0.18 },
    },
    roseGarden: {
      about: 'A warm pair of heavy beads glows on tall red rose thorns at sunrise.',
      colors: ['#ffae65', '#842846', '#f76078', '#fffad3'],
      params: { count: 2, radius: 0.4, arch: 0.7, barb: 0.91, linger: 0.24 },
    },
    hedgerow: {
      about: 'A wide, thick green hedge catches brief points of light after rain.',
      colors: ['#75ead5', '#19574c', '#91c047', '#fff9c9'],
      params: { count: 3, span: 3, thickness: 0.32, barb: 0.52, rays: 0.46, linger: 0.11 },
    },
    sunFocus: {
      about: 'Large amber beads act as lenses and gather the sun into a bright focused spot beneath each drop.',
      colors: ['#ffc94d', '#7a4318', '#ffe27a', '#fffbe6'],
      glow: 1.3,
      speed: 0.8,
      params: { count: 3, radius: 0.4, rays: 0.85, linger: 0.26, arch: 0.34, barb: 0.78 },
      parts: {
        dew: { colors: ['#ffc94d', '#8a4d16', '#fff0a8'], brightness: 1.1, saturation: 1.25 },
        sunlight: { colors: ['#fff2b8', '#ff9a1a'], size: 1.32, offset: [0.06, -0.55], glow: 1.6, brightness: 1.12, saturation: 1.2 },
      },
    },
  },
  build(fx) {
    const { count, span, arch, thickness, barb, radius, rays, linger } = fx.p as Record<
      'count' | 'span' | 'arch' | 'thickness' | 'barb' | 'radius' | 'rays' | 'linger', number>;
    const n = Math.round(count);
    const k = Math.sqrt(fx.intensity);
    const close = { size: keys([0, 1], [0.24, 0.88], [0.78, 0], [1, 0]) };
    const ribbonClose = { ...close, alpha: close.size };
    const bend = (fx.rand.next() - 0.5) * 0.24;
    const zCurve = (fx.rand.next() - 0.5) * 0.28;
    const sway = (s: number, u: number) => (0.025 + 0.14 * s) * Math.sin(2 * Math.PI * u - 1.7 * s);
    const stem = (s: number, u: number): Vec3 => {
      const x = 2 * s - 1;
      const z = (0.72 + zCurve) * Math.sin(x * Math.PI * 0.7) + 0.09 * Math.sin(2 * Math.PI * u - 1.5 * s);
      return [span * x, 0.28 + x * (0.86 + bend) + arch * (0.45 - 1.65 * x * x) + 0.09 * Math.sin(7 * s) + sway(s, u), z];
    };
    const taper = (s: number) => (1.3 - s) * (1 - s ** 12);
    fx.ribbon({ name: 'cane', path: stem, width: thickness, taper, segments: 36,
      color: 'secondary', glow: 0, close: ribbonClose });
    fx.ribbon({ name: 'cane', path: (s, u): Vec3 => {
      const [x, y, z] = stem(s, u);
      return [x, y + thickness * 0.27 * taper(s), z + thickness * 0.14];
    }, width: thickness * 0.28, taper, segments: 36, color: 'accent', glow: 0, close: ribbonClose });

    for (let i = 0; i < 2 * n; i++) {
      const wet = i % 2 === 0;
      const s = 0.19 + i * 0.73 / (2 * n - 1) + (fx.rand.next() - 0.5) * 0.032;
      const reach = barb * (0.8 + 0.36 * fx.rand.next()) * (wet ? 1 : 0.81);
      const hook = wet ? 0.12 + 0.5 * s : 0.54;
      const barbZ = (i % 4 < 2 ? 1 : -1) * reach * (wet ? 0.42 : 0.58);
      const point = (t: number, u: number): Vec3 => {
        const [x, y, z] = stem(s, u);
        return [
          x - reach * (0.06 * t + hook * t * t),
          y + (wet ? -1 : 1) * reach * t * (1.33 - 0.4 * t),
          z + barbZ * t * (1.2 - 0.35 * t),
        ];
      };
      fx.ribbon({ name: 'thorns', path: point, segments: 12, width: thickness * (wet ? 1.62 : 1.32),
        taper: t => wet ? 0.12 + 0.88 * (1 - t) ** 1.36 : (1 - t) ** 1.25,
        color: ['secondary', 'accent', 'accent'], glow: 0, close: ribbonClose });
      if (wet) {
        const r = radius * (0.76 + 0.34 * fx.rand.next());
        const peak = 0.12 + 0.72 * i / (2 * n - 2) + 0.045 * fx.rand.next();
        const shine = (u: number) => {
          const d = Math.abs(u - peak);
          const phase = Math.min(1, Math.min(d, 1 - d) / linger);
          return 0.5 + 0.5 * Math.cos(phase * Math.PI);
        };
        const bead = (u: number, dx: number, dy: number, dz: number): Vec3 => {
          const [tx, ty, tz] = point(1, u);
          return [tx + dx * r, ty + dy * r, tz + dz * r];
        };
        fx.shape(thornDrop, { name: 'dew', facing: 'upright', pos: u => bead(u, 0, -0.77, 0), size: r, close, glow: 0,
          color: 'primary', color2: 'secondary', color3: 'core',
          p: { sun: shine, sweep: u => 0.11 * Math.sin((u - peak) * 2 * Math.PI) } });
        fx.shape(thornGlint, { name: 'sunlight', facing: 'upright', pos: u => bead(u, -0.22, -0.67, 0.08),
          size: u => k * rays * shine(u), rot: u => 0.17 + 0.38 * shine(u),
          color: 'core', color2: 'accent', glow: 0.76, close });
      }
    }
    fx.sound('sparkle', { at: 0.34, pitch: 1.32, volume: 0.15 });
  },
});
