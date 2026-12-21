import { clamp01, defineEffect, ease, TAU } from '../../core/index.ts';

const D = 3.2;
const smooth = (v: number) => ease.smooth(clamp01(v));

export default defineEffect({
  id: 'nature.caterpillar-stripes',
  title: 'Stripes spreading down a caterpillar',
  category: 'nature',
  use: 'Play at the midpoint under a caterpillar as it gains its warning colours from head to tail.',
  find: {
    en: ['stripes spreading down caterpillar', 'bands appearing on successive body segments', 'striped larva', 'caterpillar changing colours'],
    zh: ['毛毛虫身上逐节出现条纹', '幼虫变色', '毛虫警戒色', '从头到尾长出斑纹'],
  },
  events: ['spawn'], timing: 'once', duration: D,
  extent: 1.98, extentMax: 2.44, center: [0, 0.66],
  kind: 'figure', objects: ['feet', 'body', 'head'],
  params: {
    segments: { default: 8, min: 6, max: 10, about: 'Number of abdominal segments to colour in sequence.' },
    length: { default: 2.92, min: 2.35, max: 3.55, about: 'Distance from the head to the last band.' },
    girth: { default: 1, min: 0.86, max: 1.15, about: 'Plumpness of the body and head.' },
    arch: { default: 0.39, min: 0.18, max: 0.68, about: 'Height of the hump along the back.' },
    width: { default: 0.26, min: 0.17, max: 0.37, about: 'Half width of a stripe as a fraction of the body radius.' },
    spread: { default: 1.63, min: 0.85, max: 1.96, about: 'Seconds between the first and last stripe starting to grow.' },
    feelers: { default: 1, min: 0.55, max: 1.38, about: 'Length of the pair of waving antennae.' },
  },
  variants: {
    tiger: { about: 'Bold black and yellow bands on a stout warning-coloured grub.', colors: ['#ffc23e', '#9b3d20', '#26142b', '#fff6be'], params: { segments: 6, width: 0.37, girth: 1.13, arch: 0.25 } },
    mint: { about: 'Fine ivory stripes run quickly down a long leaf-green larva.', colors: ['#64c980', '#145355', '#ffefa5', '#f6ffdb'], params: { segments: 10, length: 3.45, width: 0.18, spread: 1 } },
    inchworm: { about: 'A little high-arching inchworm grows its markings at a leisurely pace.', params: { length: 2.4, segments: 6, arch: 0.68, spread: 1.95, feelers: 1.3 }, hue: 85 },
  },
  build(fx) {
    const { segments, length, girth, arch, width, spread, feelers } = fx.p as Record<'segments' | 'length' | 'girth' | 'arch' | 'width' | 'spread' | 'feelers', number>;
    const n = Math.round(segments);
    const phase = fx.rand.angle();
    const bend = fx.rand.range(0.18, 0.32);
    const scale = Math.sqrt(fx.intensity);
    const radius = girth * (0.135 + 0.455 * length / n);
    const soft = 1 + 0.44 * fx.look.edge;
    const calm = fx.reduced;
    const start = 0.32;
    const wave = (i: number) => start + spread * (i - 1) / (n - 1);
    const parts = ['feet', 'body', 'stripes', 'head'] as const;

    // A contraction travels through the linked lobes; the next joint follows the preceding one.
    for (const name of parts) {
      fx.sim({
        name, space: 'ground',
        init: () => Array<number>(n + 1).fill(0),
        step(joints, dt, t) {
          for (let i = n; i >= 1; --i) joints[i] = joints[i]! + (joints[i - 1]! - joints[i]!) * (1 - Math.exp(-dt * 7));
          joints[0] = calm ? 0 : Math.sin(phase + t * 4.4);
        },
        draw(joints, pen, t, io) {
          const k = scale * smooth(t / 0.24) * smooth((D - 0.06 - t) / 0.46);
          if (k <= 0) return;
          const joint = (i: number) => {
            const s = i / n;
            const flex = joints[i]!;
            const lift = Math.sin(Math.PI * s) ** 2;
            const x = length * (s - 0.48) + 0.04 * flex;
            const y = radius * 1.22 + arch * lift + 0.44 * (1 - s) ** 6 + 0.052 * flex;
            const z = (0.5 - s) * 0.78 + bend * Math.sin(TAU * s + 0.5) + 0.06 * flex;
            const r = radius * (i === 0 ? 1.29 : 1 + 0.045 * flex - 0.22 * s ** 6);
            return { x: k * x, y: k * y, z: k * z, r: k * r };
          };
          const drawSegment = (i: number) => {
            const { x, y, z, r } = joint(i);
            // The footprint carries the top-down view; smaller raised lobes form the back.
            let upright = false;
            const dot = (a: number, b: number, c: number, size: number, color: 'primary' | 'secondary' | 'accent' | 'core', height = 0) => {
              if (size <= 0) return;
              pen.mark({ x: x + a * r, y: y + (upright ? (c * 0.42 - 0.2) * r : b * r + (z + c * r) * 0.28),
                z: (upright ? 1.06 + b : height) * r, size: size * r * soft, sprite: 'disc', color, glow: 0 });
            };
            if (name === 'feet') {
              if (i === n || (i > 2 && i < n - 2)) return;
              for (const side of [-1, 1]) {
                dot(0.22 * side, -0.87, 0.45 * side, 0.29, 'secondary');
                dot(0.22 * side - 0.07, -1.04, 0.54 * side, 0.19, 'accent');
              }
            } else if (name === 'body') {
              dot(0, 0, 0, 1, 'secondary');
              dot(-0.01, 0.105, 0.035, 0.88, 'primary');
              dot(0, 0, 0, 0.87, 'primary', 0.46);
              dot(-0.32, 0.59, 0.075, 0.115, 'core');
            } else if (name === 'stripes') {
              const u = smooth((t - wave(i)) / 0.32);
              if (!u) return;
              // A saddle sweeps over the near flank. Bow the seam around the plump middle.
              const count = Math.ceil(Math.max(6, 15 * io.density) * u);
              for (let j = 0; j <= count; ++j) {
                const a = 0.17 + 2.68 * u * j / count;
                const side = Math.sin(a);
                const w = width * (0.58 + 0.42 * side) * smooth(u * 4);
                const across = (1 - width * 0.55) * Math.cos(a);
                dot(0.22 * side - 0.12, across, 0.74 * side, w, 'accent');
                dot(0.22 * side - 0.12, across, 0.74 * side, w, 'accent', 0.95 * side);
              }
              const tip = 0.17 + 2.68 * u;
              dot(0.22 * Math.sin(tip) - 0.12, (1 - width * 0.55) * Math.cos(tip), 0.74 * Math.sin(tip), width * 0.84 * Math.sin(Math.PI * u), 'core');
            } else for (const raised of [false, true]) {
              upright = raised;
              for (const side of [-1, 1]) {
                for (let j = 0; j <= 10; ++j) {
                  const v = j / 10;
                  const sway = 0.15 * joints[0]! * v;
                  dot(-0.16 + side * (0.29 + 0.4 * v * v) + sway, 0.68 + feelers * v, side * 0.45, j === 10 ? 0.18 : 0.078, j === 10 ? 'accent' : 'secondary');
                }
              }
              dot(0, 0, 0, 1, 'secondary');
              dot(0, 0.06, 0.025, 0.92, 'primary');
              for (const side of [-1, 1]) {
                const a = -0.18 + side * 0.37;
                dot(a, 0.13, 0.12, 0.265, 'core');
                dot(a - 0.035, 0.11, 0.135, 0.17, 'secondary');
                dot(a - 0.08, 0.17, 0.15, 0.063, 'core');
                dot(a + side * 0.1, -0.235, 0.12, 0.106, 'accent');
              }
              for (let j = -3; j <= 3; ++j) dot(-0.18 + 0.065 * j, -0.37 + 0.012 * j * j, 0.13, 0.052, 'secondary');
            }
          };
          if (name === 'head') drawSegment(0);
          else for (let i = n; i >= 1; --i) drawSegment(i);
        },
      });
    }
    fx.sound('sparkle', { at: start, volume: 0.16, pitch: 0.88 });
    fx.sound('sparkle', { at: wave(n) + 0.13, volume: 0.23, pitch: 1.32 });
  },
});
