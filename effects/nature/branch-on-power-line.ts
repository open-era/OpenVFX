import { defineEffect, ease, fall, keys } from '../../core/index.ts';

type Point = [number, number, number];
type Tone = 'primary' | 'secondary' | 'accent' | 'core';

export default defineEffect({
  id: 'nature.branch-on-power-line',
  title: 'Branch weighing down a power line',
  category: 'nature',
  use: 'Place at the unloaded midpoint of an overhead wire when a broken tree limb catches on it during a storm.',
  find: {
    en: ['branch weighing down power line', 'tree limb caught on overhead wire', 'branch pulling a cable down', 'sagging power line between poles', 'storm damage to electric lines'],
    zh: ['树枝压弯电线', '折断的树枝挂在架空线上', '电线受重下垂', '风暴压垮电力线'],
  },
  events: ['hit.heavy'],
  timing: 'once', duration: 2.4, extent: 2.95, extentMax: 3.6,
  kind: 'cord', objects: ['poles'],
  params: {
    span: { default: 4.8, min: 4, max: 6, about: 'Distance between the two wire supports.' },
    sag: { default: 1.26, min: 0.62, max: 1.68, about: 'Extra dip under the weight of the limb.' },
    gauge: { default: 0.095, min: 0.06, max: 0.16, about: 'Thickness of the suspended cable.' },
    length: { default: 1, min: 0.76, max: 1.18, about: 'Length of the forked bough relative to its usual size.' },
    girth: { default: 0.27, min: 0.17, max: 0.39, about: 'Thickness of wood at the break.' },
    foliage: { default: 0.42, min: 0.23, max: 0.56, about: 'Length of the leaves at each twig tip.' },
    settle: { default: 0.48, min: 0.32, max: 0.72, about: 'Seconds between successive dips as the wire settles.' },
    shed: { default: 6, min: 2, max: 12, about: 'Number of leaves shaken loose at contact.' },
  },
  variants: {
    deadwood: { about: 'A thick bare snag hauls a long span almost to the ground.', colors: ['#c78248', '#624351', '#f3c892'], params: { girth: 0.39, span: 5.8, sag: 1.65, settle: 0.68 }, parts: { leaves: { off: true }, litter: { off: true } } },
    spring: { about: 'A leafy green cutting gives a short wire a quick, shallow tug.', colors: ['#9a6034', '#40526e', '#7ad54c'], params: { length: 0.79, span: 4.1, sag: 0.7, girth: 0.19, foliage: 0.5, settle: 0.34 }, speed: 1.15 },
    autumn: { about: 'A long copper bough sheds a flurry of orange leaves over a thick cable.', colors: ['#c4522e', '#553151', '#ffb42f'], params: { length: 1.16, gauge: 0.15, shed: 12, foliage: 0.32 }, speed: 0.88 },
  },
  build(fx) {
    const { span, sag, gauge, length, girth, foliage, settle, shed } = fx.p as Record<
      'span' | 'sag' | 'gauge' | 'length' | 'girth' | 'foliage' | 'settle' | 'shed', number>;
    const k = Math.sqrt(fx.intensity);
    const calm = fx.reduced;
    const duration = fx.duration;
    const hit = 0.39;
    const tilt = fx.rand.range(0.31, 0.45);
    const open = keys([0, 0.22], [0.07, 1], [0.75, 1], [0.87, 0.72], [0.96, 0]);
    const depth = (u: number) => {
      const t = Math.max(0, u * duration - hit);
      if (calm) return sag * (0.57 + 0.43 * ease.out(Math.min(1, t / settle)));
      const phase = 2 * Math.PI * t / settle;
      return sag * (1 - Math.exp(-2.65 * t / settle) * (Math.cos(phase) + 0.15 * Math.sin(phase)));
    };
    const angle = (u: number) => {
      const t = u * duration - hit;
      if (calm) return tilt;
      return tilt + (t < 0 ? 0.24 * t / hit : 0.2 * Math.sin(5 * t / settle) * Math.exp(-2.1 * t));
    };
    const poleZ = 0.52;
    const swayZ = (u: number) => {
      const t = Math.max(0, u * duration - hit);
      return calm ? 0 : 0.24 * Math.sin(2.4 * t / settle) * Math.exp(-1.9 * t);
    };
    const wood = (x: number, y: number, u: number, z = 0): Point => {
      const a = angle(u);
      const gap = calm ? 0 : 0.66 * (1 - ease.in(Math.min(1, u * duration / hit)));
      return [k * length * (x * Math.cos(a) - y * Math.sin(a)),
        k * (gap - depth(u) + girth * 0.31 + length * (x * Math.sin(a) + y * Math.cos(a))),
        k * (swayZ(u) + length * z)];
    };
    const even = () => 1;
    const stroke = (name: string, color: Tone, width: number, path: (s: number, u: number) => Point,
      taper: (s: number) => number = even, segments = 4) => {
      fx.ribbon({ name, color, path, segments, taper, width: u => k * width * open(u),
        alpha: keys([0, 1], [0.88, 1], [0.95, 0], [1, 0]), glow: 0 });
    };

    // Crossarms with diagonal struts and a ribbed insulator placed at opposing ends in depth.
    for (const side of [-1, 1]) {
      const pz = side * poleZ;
      const pole = (x: number, y: number, dx: number, dy: number, width: number, color: Tone, dz = 0) =>
        stroke('poles', color, width, s => [side * k * (span / 2 + x + dx * s), k * (y + dy * s), k * (pz + dz)], even, 2);
      pole(0.13, -1.76, 0, 2.35, 0.17, 'secondary');
      pole(0.08, -1.72, 0, 2.29, 0.034, 'primary', 0.03);
      pole(0.13, -0.41, -0.41, 0.48, 0.065, 'secondary');
      pole(-0.35, 0.08, 0.81, 0, 0.125, 'primary');
      pole(0, 0.13, 0, 0.29, 0.11, 'secondary');
      for (const y of [0.2, 0.31]) pole(-0.11, y, 0.22, 0, 0.062, 'core', 0.02);
    }
    const cable = (s: number, u: number, rim: number): Point => {
      const x = s * 2 - 1;
      const r = Math.abs(x);
      const t = Math.max(0, u * duration - hit);
      const ripple = calm ? 0 : 0.09 * Math.sin(r * Math.PI) * Math.sin(15 * t - 7 * r) * Math.min(1, t * 7) * Math.exp(-3 * t);
      return [k * span * x / 2, k * (0.4 * x * x - depth(u) * (1 - r) + ripple + rim * gauge * open(u)),
        k * (poleZ * x + swayZ(u) * (1 - r) + (rim > 0 ? gauge * 0.25 : 0))];
    };
    stroke('wire', 'secondary', gauge * 1.38, (s, u) => cable(s, u, 0), even, 36);
    stroke('wire', 'core', gauge * 0.48, (s, u) => cable(s, u, 0.19), even, 36);

    // The broken butt and forked bough fan through 3D depth while pivoting around the cable catch point.
    const twig = (a: Point, b: Point, width: number, tip: number, color: Tone = 'primary') => {
      const weight = color === 'primary' && width < 0.5 ? 1.26 : 1;
      stroke('branch', color, girth * width * weight,
        (s, u) => wood(a[0] + s * (b[0] - a[0]), a[1] + s * (b[1] - a[1]), u, a[2] + s * (b[2] - a[2])),
        s => 1 + ((color === 'primary' ? Math.max(tip, 0.15) : tip) / width - 1) * s);
    };
    twig([-1.39, 0.72, 0.38], [-0.75, 0.46, 0.18], 1, 0.83);
    twig([-0.82, 0.5, 0.2], [0, 0, 0], 0.86, 0.69);
    twig([-0.06, 0.02, 0.01], [0.64, 0.34, -0.14], 0.71, 0.5);
    twig([0.59, 0.33, -0.13], [1.58, 0.52, -0.42], 0.51, 0.08);
    twig([-1.41, 0.73, 0.39], [-1.32, 0.69, 0.36], 1.01, 0.98, 'accent');
    twig([-1.26, 0.76, 0.34], [-0.77, 0.55, 0.19], 0.13, 0.03, 'core');
    twig([-0.86, 0.49, 0.21], [-1.03, 1.05, 0.58], 0.43, 0.11);
    twig([-0.33, 0.19, 0.08], [-0.27, 0.77, -0.22], 0.46, 0.33);
    twig([-0.27, 0.74, -0.21], [-0.56, 1.34, -0.56], 0.34, 0.07);
    twig([-0.29, 0.75, -0.21], [0.15, 1.19, 0.24], 0.27, 0.07);
    twig([0.6, 0.31, -0.13], [0.92, 0.94, 0.28], 0.39, 0.24);
    twig([0.91, 0.92, 0.27], [0.86, 1.41, 0.62], 0.24, 0.07);
    twig([0.9, 0.91, 0.27], [1.36, 1.13, -0.08], 0.24, 0.06);
    twig([1.11, 0.43, -0.28], [1.42, 0.18, -0.62], 0.24, 0.06);

    const buds: [number, number, number, number][] = [[-1.03, 1.05, 2.1, 0.58], [-0.56, 1.34, 2, -0.56], [0.15, 1.19, 0.84, 0.24],
      [0.86, 1.41, 1.5, 0.62], [1.36, 1.13, 0.44, -0.08], [1.58, 0.52, 0.2, -0.42], [1.42, 0.18, -0.68, -0.62]];
    for (const [x, y, dir, z] of buds) {
      for (const side of [-1, 1]) {
        const size = foliage * fx.rand.range(0.72, 1.1);
        const a = dir + side * fx.rand.range(0.42, 0.8);
        stroke('leaves', side === 1 ? 'accent' : 'primary', size * 0.51, (s, u) => {
          const curl = calm ? 0 : 0.18 * Math.sin(12 * u + x * 3) * s;
          return wood(x + s * size * Math.cos(a + curl), y + s * size * Math.sin(a + curl), u, z + side * 0.24 * size * s);
        }, s => Math.sin(Math.PI * s) ** 0.76, 8);
      }
    }
    for (const index of [1, 4]) {
      const [x, y, , z] = buds[index]!;
      const [bx, by, bz] = wood(x, y, hit / duration, z);
      fx.sprites({ name: 'litter', at: hit, count: shed * fx.intensity / 2, life: [0.75, 1.2],
        from: { shape: 'disc', r: foliage * k * 0.72, at: [bx, by] },
        depthOffset: p => bz + (p.r[3] - 0.5) * 0.9 * k,
        sprite: 'petal', size: [0.17 * foliage * k, 0.25 * foliage * k], aspect: 1.55,
        gravity: 4.5 * k, dir: -1.57, spread: 3, speed: [0.38 * k, 1.14 * k], spin: [-6, 6],
        color: ['accent', 'accent', 'primary'], sizeOver: fall(0.56, ease.inOut), glow: 0 });
    }
    fx.sound('hit', { at: hit, volume: 0.52, pitch: 0.72 });
    fx.feel({ at: hit, shake: 0.07 });
  },
});
