import { defineEffect, fade, keys, TAU } from '../../core/index.ts';
import type { Vec2, Vec3 } from '../../core/index.ts';

// Walk from the crown down the outside of one sleeve, back up its seam,
// then around the boot to the inside of the leg. The other half mirrors it.
const profile: Vec2[] = [
  [0, 1.72], [0.17, 1.68], [0.28, 1.54], [0.29, 1.35], [0.25, 1.2],
  [0.17, 1.08], [0.19, 0.98], [0.34, 0.91], [0.54, 0.84], [0.62, 0.68],
  [0.68, 0.39], [0.74, 0.14], [0.81, -0.11], [0.8, -0.26], [0.72, -0.32],
  [0.65, -0.23], [0.61, -0.06], [0.53, 0.13], [0.44, 0.4], [0.4, 0.18],
  [0.4, -0.09], [0.43, -0.38], [0.45, -0.75], [0.46, -1.04], [0.47, -1.43],
  [0.56, -1.56], [0.58, -1.65], [0.43, -1.68], [0.24, -1.66], [0.21, -1.48],
  [0.16, -1.11], [0.12, -0.86], [0.07, -0.58], [0, -0.42],
];

function contour(s: number, breadth: number, height: number): Vec2 {
  const t = s * (profile.length - 1);
  const i = Math.min(profile.length - 2, Math.floor(t));
  const f = t - i;
  const a = profile[Math.max(0, i - 1)]!;
  const b = profile[i]!;
  const c = profile[i + 1]!;
  const d = profile[Math.min(profile.length - 1, i + 2)]!;
  const axis = (k: 0 | 1) => b[k] + 0.5 * f * (c[k] - a[k] + f *
    (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k] + f * (3 * (b[k] - c[k]) + d[k] - a[k])));
  return [axis(0) * breadth, axis(1) * height];
}

export default defineEffect({
  id: 'weather.snow-silhouette', title: 'Snow outlining a silhouette', category: 'weather',
  use: 'Place at waist height to reveal an invisible figure as snow collects on its head and shoulders.',
  find: {
    en: ['falling snow outlining a silhouette', 'invisible person revealed by snow', 'snowfall around a human outline', 'snow collecting on shoulders'],
    zh: ['落雪勾勒人形', '雪中隐身显形', '飘雪描边', '肩头积雪'],
  },
  events: ['weather.snow'], timing: 'loop', duration: 3, release: 0.75,
  kind: 'motes', objects: [], elemental: true, extent: 2.55, extentMax: 3.1,
  params: {
    count: { default: 52, min: 24, max: 85, about: 'Number of flakes arriving each second.' },
    size: { default: 0.064, min: 0.045, max: 0.092, about: 'Radius of the larger snowflakes.' },
    spread: { default: 2.04, min: 1.45, max: 2.55, about: 'Half-width of the curtain of snow.' },
    drift: { default: 0.14, min: 0.035, max: 0.29, about: 'Sideways flutter of falling crystals.' },
    fall: { default: 1.16, min: 0.93, max: 1.55, about: 'Downward acceleration of the snow.' },
    breadth: { default: 1, min: 0.82, max: 1.28, about: 'Width of the hidden figure relative to its height.' },
    height: { default: 1, min: 0.76, max: 1.14, about: 'Height of the figure relative to the snow curtain.' },
    depth: { default: 0.09, min: 0.056, max: 0.135, about: 'Thickness of the snow caught along the outline.' },
  },
  variants: {
    whiteout: { about: 'Heavy tumbling flakes build a thick crust on a broad figure.', params: { count: 84, depth: 0.13, size: 0.082, breadth: 1.2, fall: 1.5 } },
    dusting: { about: 'A fine, sparse dusting leaves a narrow trace of frost.', params: { count: 27, depth: 0.058, size: 0.05, drift: 0.05 }, speed: 0.8 },
    wisp: { about: 'A small violet apparition stands in a narrow swirling flurry.', colors: ['#b296ff', '#615fae', '#d5faff'], params: { height: 0.78, breadth: 0.83, spread: 1.48, drift: 0.27 } },
    dew: { about: 'Clinging beads of dew trace the hidden figure in a cool, slow morning drizzle.', colors: ['#74ecd8', '#1f7480', '#b9fff2'], params: { count: 34, size: 0.092, spread: 1.48, drift: 0.035, fall: 0.94, depth: 0.135, breadth: 0.98, height: 1.02 }, glow: 0.55, speed: 0.75, parts: { crystals: { off: true }, snowCaps: { off: true } } },
    sleepingGiant: { about: 'Windblown snow sweeps sideways across a giant sleeping on its side, tracing a vast reclining figure in pale frost.', colors: ['#dcecff', '#5f7fb8', '#ffffff'], scale: 1.4, glow: 0.8, speed: 0.84, params: { count: 72, size: 0.074, spread: 1.72, drift: 0.29, fall: 1.36, breadth: 1.14, height: 0.98, depth: 0.116 }, parts: { snowfall: { rotation: Math.PI / 2 }, crystals: { rotation: Math.PI / 2 }, frost: { rotation: Math.PI / 2 }, snowCaps: { rotation: Math.PI / 2 }, powder: { rotation: Math.PI / 2 } } },
    chalkDust: { about: 'A pale chalk dust spreads across the hidden figure in a broad matte powder coat, with no falling flakes.', colors: ['#ebe6d8', '#a8a294', '#f7f3e6'], glow: 0.1, speed: 0.72, params: { depth: 0.135, breadth: 1.04, height: 1.02 }, parts: { snowfall: { off: true }, crystals: { off: true }, frost: { size: 2.3 }, snowCaps: { size: 2 }, powder: { size: 2.1 } } },
  },
  build(fx) {
    const { count, size, spread, drift, fall, breadth, height, depth } = fx.p as Record<
      'count' | 'size' | 'spread' | 'drift' | 'fall' | 'breadth' | 'height' | 'depth', number>;
    const phase = fx.rand.next() * TAU;
    const flat = fx.look.solid > 0;
    const calm = fx.reduced;
    const close = { size: keys([0, 1], [0.18, 0.62], [0.36, 0]) };
    const grain = size * (flat ? 0.82 : 1.48);
    const thickness = depth * Math.sqrt(fx.intensity) * (flat ? 1.53 : 1.28);
    // Cache the intersections of horizontal scan lines with the snowy contour.
    // A flake can show through between sleeve and coat, or between the legs.
    const rows: number[][] = Array.from({ length: 401 }, () => []);
    let prev = contour(0, breadth, height);
    for (let i = 1; i <= 165; i++) {
      const next = contour(i / 165, breadth, height);
      const lo = Math.ceil(Math.min(prev[1], next[1]) * 100);
      const hi = Math.ceil(Math.max(prev[1], next[1]) * 100);
      for (let j = lo; j < hi; j++) {
        const f = (j / 100 - prev[1]) / (next[1] - prev[1]);
        rows[j + 200]!.push(prev[0] + (next[0] - prev[0]) * f);
      }
      prev = next;
    }
    const halfDepth = (s: number) => {
      if (s < 0.14) return 0.16 + 0.06 * Math.sin((s / 0.14) * Math.PI);
      if (s < 0.26) return 0.16 + 0.11 * ((s - 0.14) / 0.12);
      if (s < 0.45) return 0.27 - 0.13 * ((s - 0.26) / 0.19);
      if (s < 0.56) return 0.14 + 0.09 * ((s - 0.45) / 0.11);
      if (s < 0.75) return 0.23 - 0.04 * ((s - 0.56) / 0.19);
      if (s < 0.85) return 0.25;
      return 0.16;
    };
    const bodyZ = (s: number, sign: 1 | -1) => sign * halfDepth(s) * breadth * 0.6;
    for (const near of [false, true]) {
      fx.sprites({
        name: near ? 'crystals' : 'snowfall', sprite: near ? 'star' : 'mote',
        rate: count * (near ? 0.24 : 0.76) * fx.intensity, life: 3,
        from: { shape: 'line', from: [-spread, 2.29], to: [spread, 2.29] },
        depthOffset: (p) => (p.r[1] * 2 - 1) * spread * (near ? 0.72 : 0.82),
        gravity: fall * (near ? 3.7 : 3.2) * (calm ? 0.76 : 1), drag: 1.9,
        wobble: { amp: drift * (calm ? 0.22 : 1), freq: near ? 1.35 : 0.83 },
        size: near ? [grain * 0.98, grain * 1.48] : [grain * 0.48, grain],
        rot: [0, TAU], spin: calm ? 0 : [-1.5, 1.5], alphaOver: fade(0.17, 0.09),
        color: near ? ['core', 'accent', 'core'] : ['primary', 'core', 'accent', 'core'],
        glow: 0.28, close,
        each(p) {
          const xs = rows[Math.round(p.y * 100) + 200];
          let hidden = false;
          if (xs) for (const x of xs) if (Math.abs(p.x) < x) hidden = !hidden;
          const edge = 2.32 - 0.33 * p.r[2];
          if (hidden || p.y < -edge) p.alpha = 0;
          else p.alpha *= Math.min(1, (p.y + edge) * 2.4);
        },
      });
    }
    for (const side of [-1, 1]) {
      const seed = phase + side * 2.1;
      const frontPath = (s: number): Vec3 => {
        const [x, y] = contour(s, breadth, height);
        return [side * x, y, bodyZ(s, 1)];
      };
      const backPath = (s: number): Vec3 => {
        const [x, y] = contour(s, breadth, height);
        return [side * x, y, bodyZ(s, -1)];
      };
      const ridge = (s: number) => 0.55 + 0.24 * Math.sin(117 * s + seed) + 0.2 * Math.sin(231 * s - seed);
      const closeSpec = {
        size: keys([0, 1], [0.32, 0.76], [0.64, 0]),
        alpha: keys([0, 1], [0.54, 1], [0.68, 0]),
      };
      const crust = { path: frontPath, segments: 66, head: 1, tail: 0, close: closeSpec };
      fx.ribbon({ ...crust, name: 'frost',
        width: u => thickness * (calm ? 1.42 : 1.42 + 0.22 * Math.sin(TAU * u - seed)),
        taper: s => 0.24 + 0.63 * ridge(s),
        color: ['primary', 'secondary', 'primary', 'secondary'], glow: 0.12 });
      fx.ribbon({ path: backPath, segments: 46, head: 1, tail: 0, close: closeSpec, name: 'frost',
        alpha: 0.48,
        width: u => thickness * (calm ? 1.05 : 1.05 + 0.16 * Math.sin(TAU * u + seed * 0.7)),
        taper: s => 0.22 + 0.52 * ridge(s),
        color: ['secondary', 'primary', 'secondary'], glow: 0.1 });
      for (const [start, end] of [[0, 0.053], [0.184, 0.259]] as const) {
        fx.ribbon({ name: 'snowCaps', segments: 14, head: 1, tail: 0, close: closeSpec,
          path: s => {
            const [x, y, z] = frontPath(start + (end - start) * s);
            return [x, y + thickness * 0.38, z];
          },
          width: u => thickness * (calm ? 0.88 : 0.94 + 0.23 * Math.sin(TAU * u + seed + start * 12)),
          taper: s => (1 - s ** 3) * (1 + 0.16 * Math.sin(18 * s + seed)) * (start ? Math.min(1, 5 * s) : 1),
          color: ['core', 'core', 'primary'], glow: 0.28 });
      }
      fx.ribbon({ name: 'snowCaps', segments: 10, head: 1, tail: 0, close: closeSpec,
        alpha: 0.82,
        path: s => {
          const v = s * 2 - 1;
          const arch = 1 - v * v;
          return [side * (0.29 + 0.14 * s) * breadth, 0.89 * height + 0.04 * height * arch + thickness * 0.2, v * 0.16 * breadth];
        },
        width: u => thickness * (calm ? 0.82 : 0.82 + 0.16 * Math.sin(TAU * u - seed)),
        taper: s => 0.3 + 0.7 * Math.sin(Math.PI * s) ** 0.5,
        color: ['core', 'primary'], glow: 0.26 });
      fx.ribbon({ ...crust, name: 'powder', width: u => thickness * (calm ? 1 : 1 + 0.11 * Math.sin(TAU * u + seed)),
        taper: s => ridge(s) * (s < 0.065 || (s > 0.175 && s < 0.255) ? 1.76 : 0.78),
        color: ['core', 'accent', 'core', 'primary'], glow: 0.47 });
    }
    fx.ribbon({ name: 'snowCaps', segments: 18, head: 1, tail: 0,
      close: { size: keys([0, 1], [0.32, 0.76], [0.64, 0]), alpha: keys([0, 1], [0.54, 1], [0.68, 0]) },
      alpha: 0.88,
      path: s => {
        const a = s * TAU;
        const sn = Math.sin(a);
        return [0.19 * breadth * Math.cos(a), (1.66 + 0.03 * sn) * height + thickness * 0.16, 0.17 * breadth * sn];
      },
      width: u => thickness * (calm ? 0.86 : 0.86 + 0.14 * Math.sin(TAU * u + phase)),
      taper: () => 0.9,
      color: ['core', 'primary', 'core'], glow: 0.28 });
    fx.sound('sparkle', { volume: 0.13, pitch: 1.18 });
  },
});
