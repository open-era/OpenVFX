import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx, Role, Vec2, Vec3 } from '../../core/index.ts';
import { poleContacts, poleStick } from '../../shapes/wind-bending-poles-leaves.ts';

type Params = 'poles' | 'spread' | 'height' | 'thickness' | 'bend' | 'gusts' | 'leaves' | 'leafSize' | 'flutter' | 'fall';

const PERIOD = 4;
const RELEASE = 0.65;
/** Longest leaf life divides the 4 s period, so the stream loops without a seam. */
const LEAF_LIFE: readonly [number, number] = [1.6, 2];
/** Screen pitch of the floor in a flat view: cos(30 degrees). */
const PITCH = Math.sqrt(0.75);
/** Height fractions of the three segments of each bending pole. */
const SEG_H: readonly number[] = [0.35, 0.33, 0.32];
/** Radius profiles [radius, height] of the three segments, before thickness scaling. */
const SEG_PROFILE: readonly (readonly (readonly [number, number])[])[] = [
  [[0.136, 0], [0.124, 0.07], [0.115, 0.5], [0.108, 1]],
  [[0.107, 0], [0.099, 0.5], [0.092, 1]],
  [[0.092, 0], [0.085, 0.5], [0.064, 0.86], [0.032, 0.97], [0, 1]],
];
/** Shrinks everything shut well before the release ends, so flat themes leave no ghost. */
const FALL_CLOSE = keys([0, 1], [0.25, 0.82], [0.62, 0], [1, 0]);

function make(fx: Fx<Params>, calm: boolean): void {
  const { poles, spread, height, thickness, bend, gusts, leaves, leafSize, flutter, fall } = fx.p as Record<Params, number>;
  const k = Math.sqrt(Math.max(0.25, fx.intensity));
  const soft = fx.look.edge > 0.2;
  const thin = Math.min(1.35, Math.max(0.62, thickness));
  const n = Math.max(2, Math.min(4, Math.round(poles)));
  const gustN = Math.max(1, Math.round(gusts));
  const force = (calm ? 0.3 : 1) * k;
  const phase = fx.rand.angle();
  const slide = fx.rand.range(-0.35, 0.35);

  // Pole feet spread across the row and staggered in depth, so the row turns in space.
  const xs: number[] = [];
  const aways: number[] = [];
  const hs: number[] = [];
  for (let i = 0; i < n; i++) {
    const f = i / (n - 1);
    xs.push((f - 0.5) * 2 * spread + fx.rand.range(-0.07, 0.07));
    aways.push((i % 2 === 0 ? 1 : -1) * (0.28 - 0.05 * i) + fx.rand.range(-0.08, 0.08));
    hs.push(height * (0.88 + 0.12 * Math.sin(Math.PI * f)) * fx.rand.range(0.95, 1.03));
  }

  // A gust front crosses the row from left to right; every pole bows downwind and springs back.
  const bendAt = (u: number, i: number): number => {
    const t = TAU * (u * gustN + i * 0.17) + phase - i * 1.02 + slide * i;
    const a = 0.5 + 0.5 * Math.sin(t);
    const b = 0.5 + 0.5 * Math.sin(2 * t + 0.9);
    const w = Math.pow(a, 1.4) * 0.74 + b * 0.26;
    const shiver = calm ? 0 : 0.07 * Math.sin(3 * t + 0.5 + i * 1.3);
    return bend * force * (0.22 + 0.78 * w * (1 + shiver));
  };
  const segAngle = (u: number, i: number, j: number): number => {
    const total = bendAt(u, i);
    return total * (j === 0 ? 0.27 : j === 1 ? 0.63 : 1);
  };
  const joint = (u: number, i: number, j: number): Vec3 => {
    let x = xs[i]!;
    let h = 0;
    const H = hs[i]!;
    for (let s = 0; s < j; s++) {
      const L = SEG_H[s]! * H;
      const a = segAngle(u, i, s);
      x += L * Math.sin(a);
      h += L * Math.cos(a);
    }
    return [x, aways[i]!, h];
  };
  const segTop = (u: number, i: number, j: number): Vec3 => {
    const p = joint(u, i, j);
    const L = SEG_H[j]! * hs[i]!;
    const a = segAngle(u, i, j);
    return [p[0] + L * Math.sin(a), p[1], p[2] + L * Math.cos(a)];
  };
  // Projection of a ground-space point [right, away, height] onto a flat view.
  const project = (p: Vec3): Vec2 => [p[0], PITCH * p[2] + 0.5 * p[1]];

  // 1. Contact shadows under the feet of the poles, on the floor only.
  const halfW = spread + 0.85;
  const halfH = 0.95;
  fx.shape(poleContacts, {
    name: 'poles', space: 'ground', at: 0, dur: PERIOD,
    pos: [0, 0], size: [halfW, halfH],
    color: 'secondary', color2: 'secondary', color3: 'accent', glow: 0,
    close: { size: FALL_CLOSE, alpha: FALL_CLOSE },
    p: {
      x0: xs[0]! / halfW, y0: aways[0]! / halfH,
      x1: (xs[1] ?? xs[0]!) / halfW, y1: (aways[1] ?? aways[0]!) / halfH,
      x2: (xs[2] ?? 0) / halfW, y2: (aways[2] ?? 0) / halfH,
      x3: (xs[3] ?? 0) / halfW, y3: (aways[3] ?? 0) / halfH,
      rx: 0.28 / halfW, ry: 0.32 / halfH, count: n,
      sway: (u: number): number => 0.03 * Math.pow(0.5 + 0.5 * Math.sin(TAU * (u * gustN) + phase), 1.5),
    },
  });

  // 2. Poles: each stands as three solid lathe segments stacked along a bending spine, at its own depth.
  for (let i = 0; i < n; i++) {
    const H = hs[i]!;
    for (let j = 0; j < 3; j++) {
      const L = SEG_H[j]! * H;
      const raw = SEG_PROFILE[j]!;
      const profile: (readonly [number, number])[] = raw.map(([r, h]): readonly [number, number] => [r * thin, h]);
      const geo = { kind: 'lathe' as const, profile, segments: 9 };
      const Rbase = raw[0]![0] * thin * L;
      const Rtop = raw[raw.length - 1]![0] * thin * L;
      const quadW = Math.max(Rbase * 1.7, 0.08);
      const poleClose = { size: FALL_CLOSE };
      fx.mesh({
        name: 'poles', at: 0, dur: PERIOD,
        geometry: geo, count: 1, variation: 0,
        pos: (u: number): Vec3 => joint(u, i, j),
        tilt: (u: number): number => segAngle(u, i, j),
        size: L,
        color: 'secondary', color2: 'primary', color3: 'accent',
        rim: 0.5, emissive: 0.06, close: poleClose,
        fallback: {
          shape: poleStick,
          spec: {
            name: 'poles', at: 0, dur: PERIOD,
            pos: (u: number): Vec2 => {
              const b = project(joint(u, i, j));
              const t = project(segTop(u, i, j));
              return [(b[0] + t[0]) * 0.5, (b[1] + t[1]) * 0.5];
            },
            size: [quadW, (u: number): number => {
              const b = project(joint(u, i, j));
              const t = project(segTop(u, i, j));
              return Math.hypot(t[0] - b[0], t[1] - b[1]) * 0.5;
            }],
            rot: (u: number): number => {
              const b = project(joint(u, i, j));
              const t = project(segTop(u, i, j));
              return Math.atan2(-(t[0] - b[0]), t[1] - b[1]);
            },
            color: 'secondary', color2: 'primary', color3: 'accent',
            glow: soft ? 0.12 : 0, alpha: 1, close: poleClose,
            p: { r0: Rbase / quadW, r1: Rtop / quadW, node: 0.35 },
          },
        },
      });
    }
  }

  // 3. Leaves torn from the bending tops: born in a 3D cloud, curling downwind and falling under gravity.
  const cloudY = height * 0.78;
  const leafRate = (leaves * k) / LEAF_LIFE[1];
  const leafClose = { size: FALL_CLOSE, alpha: FALL_CLOSE };
  fx.field({
    name: 'leaves', sprite: 'petal', at: 0, dur: PERIOD,
    rate: leafRate, life: LEAF_LIFE,
    from: { shape: 'box', w: 2 * spread + 0.5, h: height * 0.14, at: [0, cloudY] },
    from3d: { shape: 'box', w: 2 * spread + 0.55, h: height * 0.16, d: 0.95, at: [0, cloudY, 0] },
    dir: 0.12, spread: 0.65, tilt: 0.4,
    speed: [0.18, 0.8], gravity: fall, drag: 1.25,
    flow: { strength: flutter * 0.5, scale: 0.75, scroll: 0.9, z: flutter * 0.3 },
    rot: [0, TAU], spin: [-3.4, 3.4],
    size: [leafSize * 0.72, leafSize * 1.12],
    aspect: [1.45, 2.0],
    sizeOver: 1,
    alphaOver: keys([0, 0], [0.06, 1], [0.68, 1], [0.88, 0], [1, 0]),
    color: ['primary', 'accent', 'secondary'],
    glow: soft ? 0.5 : 0.12,
    close: leafClose,
  });

  // 4. Gusts streaming through the poles: bands that travel across the row and undulate in depth.
  const gustSet = [
    { off: 0, depth: 0.18, y: 1.34, amp: 0.19, width: 0.15, colors: ['secondary', 'primary', 'accent'] as readonly Role[] },
    { off: 0.5, depth: -0.32, y: 0.98, amp: 0.15, width: 0.09, colors: ['secondary', 'accent', 'core'] as readonly Role[] },
  ];
  for (const g of gustSet) {
    fx.ribbon({
      name: 'gusts', at: 0, dur: PERIOD, segments: 30,
      path: (s, u): Vec3 => {
        const raw = u * gustN + g.off;
        const t = raw - Math.floor(raw);
        const cx = (-spread - 1.15) + (2 * spread + 2.3) * t;
        const len = 1.45 + 0.4 * spread;
        const x = cx + (s - 0.5) * len;
        const y = g.y * (0.72 + 0.28 * height / 2.6)
          + g.amp * Math.sin(TAU * (s * 1.35 + t * 1.2) + g.off * 3 + 0.6)
          + 0.5 * g.amp * Math.sin(TAU * (s * 2.4 - t * 0.9) + g.off * 1.7);
        const z = g.depth + 0.45 * Math.sin(TAU * (s * 0.75 - t) + g.off * 2.1);
        return [x, y, z];
      },
      width: (u: number): number => {
        const raw = u * gustN + g.off;
        const t = raw - Math.floor(raw);
        return g.width * (0.7 + 0.3 * Math.min(1.6, bend / 0.6)) * Math.pow(Math.sin(Math.PI * t), 1.15);
      },
      taper: (s: number): number => Math.pow(Math.sin(Math.PI * s), 0.72),
      color: g.colors, glow: 0.45, alpha: 1,
      close: { size: keys([0, 1], [0.3, 0]), alpha: keys([0, 1], [0.3, 0]) },
    });
  }
  fx.sound('whoosh', { loop: true, volume: 0.22 });
}

export default defineEffect({
  id: 'wind.bending-poles-leaves',
  title: 'Poles bending with falling leaves',
  category: 'wind',
  use: 'Place at ground level in the middle of a row of poles or posts when a gust of wind bends them over and strips leaves downwind.',
  find: {
    en: ['poles bending in wind with falling leaves', 'wind bending poles', 'posts swaying in the gust', 'leaves falling from bending poles', 'windblown row of poles'],
    zh: ['大风吹弯柱子落叶纷飞', '狂风折弯电线杆', '风中弯曲的柱子', '柱子摇晃树叶飘落'],
  },
  events: ['weather.storm'],
  timing: 'loop', duration: PERIOD, release: RELEASE,
  extent: 3.2, extentMax: 4.5, center: [0, 1.2],
  kind: 'strips', objects: ['poles'], elemental: true,
  params: {
    poles: { default: 3, min: 2, max: 4, about: 'Number of poles standing across the row.' },
    spread: { default: 1.45, min: 0.95, max: 2, about: 'Half the distance from the left pole to the right pole.' },
    height: { default: 2.6, min: 2, max: 3.2, about: 'Height of the tallest pole in units.' },
    thickness: { default: 1, min: 0.65, max: 1.35, about: 'Radius of the poles relative to their default girth.' },
    bend: { default: 0.62, min: 0.25, max: 0.95, about: 'How far a pole tip bends over at the peak of a gust, in radians.' },
    gusts: { default: 2, min: 1, max: 3, about: 'Whole number of gusts that cross the row in one cycle.' },
    leaves: { default: 58, min: 16, max: 110, about: 'Leaves drifting through the air.' },
    leafSize: { default: 0.15, min: 0.09, max: 0.2, about: 'Half-width of a leaf in units.' },
    flutter: { default: 1, min: 0.4, max: 1.6, about: 'Strength of the curling air that makes leaves flutter and loop.' },
    fall: { default: 2.6, min: 1.5, max: 4, about: 'Downward pull on the falling leaves in units per second squared.' },
  },
  variants: {
    autumn: {
      about: 'A brisk golden gust strips a thick flurry of amber leaves from the bending poles.',
      colors: ['#ef8a2e', '#84341f', '#ffdd6e'], params: { leaves: 92, bend: 0.78, gusts: 3, leafSize: 0.17 },
    },
    gale: {
      about: 'Hard cold gusts bow tall poles right over with only a few stray leaves.',
      colors: ['#c8d8e2', '#5d7686', '#f4fbff'], speed: 1.3, params: { bend: 0.9, gusts: 3, leaves: 18, height: 2.85 },
    },
    still: {
      about: 'A slow breeze rocks short poles gently while many leaves drift down softly.',
      speed: 0.85, params: { bend: 0.34, gusts: 1, leaves: 78, fall: 1.8, flutter: 0.75, leafSize: 0.16 },
    },
    bare: {
      about: 'Only the bending poles and a few leaves: the wind bands are switched off.',
      parts: { gusts: { off: true } }, params: { leaves: 26, bend: 0.55, leafSize: 0.14 },
    },
  },
  build(fx) { make(fx, false); },
  reduced(fx) { make(fx, true); },
});
