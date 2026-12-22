import { defineEffect, keys } from '../../core/index.ts';
import { reactorDistrict } from '../../shapes/skyscraper-cores.ts';

const fract = (x: number): number => x - Math.floor(x);
function hash21(px: number, py: number): number {
  let x = fract(px * 123.34);
  let y = fract(py * 456.21);
  const d = x * (x + 45.32) + y * (y + 45.32);
  x += d; y += d;
  return fract(x * y);
}

/** Builds a watertight 12-triangle box mesh spanning x in [x0, x1], y (away) in [y0, y1], z (up) in [z0, z1]. */
function towerBox(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number) {
  const positions = [
    x0, y0, z0,  x1, y0, z0,  x1, y0, z1,  x0, y0, z1,
    x0, y1, z0,  x1, y1, z0,  x1, y1, z1,  x0, y1, z1,
  ];
  // Outward CCW winding (x=right, y=away, z=up).
  const indices = [
    0, 1, 2, 0, 2, 3, // front (-y)
    4, 6, 5, 4, 7, 6, // back (+y)
    4, 0, 3, 4, 3, 7, // left (-x)
    1, 5, 6, 1, 6, 2, // right (+x)
    3, 2, 6, 3, 6, 7, // roof (+z)
    4, 5, 1, 4, 1, 0, // base (-z)
  ];
  return { kind: 'custom' as const, positions, indices };
}

export default defineEffect({
  id: 'tech.skyscraper-cores',
  title: 'Dark skyscrapers with pulsing cores',
  category: 'tech',
  use: 'Place at the centre of a futuristic skyline to show a bank of reactors powering the city at night.',
  find: {
    en: ['dark skyscrapers with pulsing cores', 'reactor towers', 'breathing lights inside high rises', 'cyberpunk city skyline', 'pulsating tower hearts'],
    zh: ['核心脉动的暗色摩天大楼', '赛博朋克城市天际线', '高楼内部能量脉冲', '反应堆塔群'],
  },
  events: ['charge.gather'],
  timing: 'loop', duration: 4, release: 0.6,
  extent: 3.5, center: [0, 2.66], extentMax: 5.2,
  kind: 'glow', objects: ['towers', 'windows'], elemental: true,
  params: {
    span: { default: 3.5, min: 2.25, max: 4.4, about: 'Half-width of the district in effect units.' },
    height: { default: 1, min: 0.72, max: 1.18, about: 'Vertical stretch of the towers and their shafts.' },
    count: { default: 5, min: 3, max: 7, about: 'Number of skyscrapers with working reactors.' },
    windows: { default: 0.52, min: 0.15, max: 0.95, about: 'Fraction of occupied offices lit along the outer walls.' },
    radius: { default: 0.58, min: 0.38, max: 0.8, about: 'Reactor radius as a share of the facade half-width.' },
    beats: { default: 3, min: 1, max: 5, about: 'Pulses in each tower over four seconds.' },
    lag: { default: 0.16, min: 0, max: 0.45, about: 'Delay between neighbours in beats, 0 for a simultaneous pulse.' },
    depth: { default: 0.95, min: 0.32, max: 1, about: 'Contrast between resting light and peak charge.' },
  },
  variants: {
    blackout: { about: 'Three nearly deserted towers run on slow amber backup power.',
      colors: ['#ff823b', '#683661', '#ffd37e'], params: { count: 3, windows: 0.15, beats: 1, radius: 0.45 } },
    overload: { about: 'Large pink reactors surge together at the brink of failure.',
      colors: ['#ff3271', '#612680', '#ff964c'], params: { lag: 0, beats: 5, radius: 0.8, height: 1.16 } },
    financialDistrict: { about: 'A dense row of blue office towers sends a ripple down the avenue.',
      colors: ['#40ceff', '#3847ba', '#83ffcb'], params: { count: 7, windows: 0.86, lag: 0.32, height: 0.8 } },
  },
  build(fx) {
    const { span, height, count, windows, radius, beats, lag, depth } = fx.p as Record<
      'span' | 'height' | 'count' | 'windows' | 'radius' | 'beats' | 'lag' | 'depth', number>;
    const size = span * Math.sqrt(fx.intensity);
    const n = Math.round(count);
    const flat = fx.look.solid > 0;
    const baseY = 0.76 * size * height;
    const skyInset = baseY * (2 - Math.sqrt(3));
    const rowZ = [0.68, 0, -0.68] as const;
    const close = { size: keys([0, 1], [0.18, 0.94], [0.7, 0], [1, 0]) };
    const plan = fx.rand.range(1, 45);
    const start = fx.rand.next();
    const p = {
      plan, count: n, windows, radius, lag,
      depth: fx.reduced ? depth * 0.18 : depth,
      phase: (u: number) => start + u * (fx.reduced ? 1 : Math.round(beats)),
    };
    const pitch = 1.88 / n;
    // Solid 3D stepped-depth tower blocks standing on the ground floor directly behind each lit facade.
    for (let i = 0; i < n; i++) {
      const a = hash21(i, plan);
      const b = hash21(plan, i + 3);
      const centre = Math.abs(i - 0.5 * (n - 1));
      const hUnit = 1.33 - 0.48 * centre / (0.5 * n) + 0.23 * (a - 0.5) + 0.12 * Math.cos(centre * 3.14);
      const wUnit = pitch * (0.36 + 0.085 * b);
      const xCenter = (-0.94 + (i + 0.5) * pitch) * size;
      const hw = wUnit * size * 0.94;
      const hWorld = Math.max(0.2, hUnit * 0.8 * size * height);
      const dWorld = Math.max(0.55, hw * 1.35);
      const zFront = rowZ[i % 3]!;
      const y0 = -skyInset - zFront + 0.04;
      fx.mesh({
        name: 'towers', pos: [0, skyInset, baseY], rot: 0, tilt: 0, variation: 0,
        size: 1, close, color: 'secondary', color2: 'secondary', color3: 'primary',
        rim: 0.42, emissive: flat ? 0.02 : 0.06,
        geometry: towerBox(xCenter - hw, xCenter + hw, y0, y0 + dWorld, -baseY, hWorld - baseY), fallback: 'none',
      });
    }
    // Split the lit facades, windows, and pulsing reactor cores onto the three matching depth rows.
    for (let g = 0; g < 3; g++) {
      const zFront = rowZ[g]!;
      const frame = { pos: [0, baseY, zFront] as const, facing: 'upright' as const, size: [size, size * height] as const, close };
      fx.shape(reactorDistrict, { ...frame, name: 'towers', color: 'secondary', color2: 'primary', color3: 'accent',
        glow: 0, p: { ...p, pass: 0, group: g, painted: fx.recoloured('towers') ? 1 : 0 } });
      fx.shape(reactorDistrict, { ...frame, name: 'windows', color: 'accent', color2: 'primary', color3: 'secondary',
        glow: 0.22, p: { ...p, pass: 1, group: g } });
      fx.shape(reactorDistrict, { ...frame, name: 'cores', color: 'primary', color2: 'accent', color3: 'core',
        glow: 0.55, p: { ...p, pass: 2, group: g } });
    }
    fx.sound('rise', { volume: 0.12 });
  },
});
