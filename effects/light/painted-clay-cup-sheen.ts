import { defineEffect, keys } from '../../core/index.ts';
import type { Fx, Vec3 } from '../../core/index.ts';
import { burst } from '../../shapes/basic.ts';

const TAU = Math.PI * 2;
const cupRadius = (h: number, taper: number): number => 0.65 - taper * h * h + 0.017 * Math.sin(TAU * h);

/** Solid hollow ceramic mug body with a rolled lip (`right, away, up`). */
function makeCupMesh(taper: number) {
  const nSeg = 20;
  const rFoot = 0.622 - taper;
  const profile: readonly [number, number][] = [
    [rFoot - 0.04, -0.52],
    [rFoot, -0.46],
    [cupRadius(0.75, taper), -0.26],
    [cupRadius(0.5, taper), -0.02],
    [cupRadius(0.25, taper), 0.22],
    [0.67, 0.45],
    [0.625, 0.485],
    [0.56, 0.445],
    [Math.max(0.28, rFoot - 0.09), -0.38],
  ];
  const positions: number[] = [];
  const indices: number[] = [];
  const rings: number[][] = profile.map(([r, z]) => {
    const row: number[] = [];
    for (let i = 0; i < nSeg; i++) {
      const a = (i / nSeg) * TAU;
      row.push(positions.length / 3);
      positions.push(r * Math.cos(a), r * Math.sin(a), z);
    }
    return row;
  });
  for (let j = 0; j < rings.length - 1; j++) {
    const a = rings[j]!;
    const b = rings[j + 1]!;
    for (let i = 0; i < nSeg; i++) {
      const k = (i + 1) % nSeg;
      indices.push(a[i]!, a[k]!, b[k]!, a[i]!, b[k]!, b[i]!);
    }
  }
  const botCenter = positions.length / 3;
  positions.push(0, 0, -0.52);
  const inCenter = positions.length / 3;
  positions.push(0, 0, -0.38);
  const botRing = rings[0]!;
  const inRing = rings[rings.length - 1]!;
  for (let i = 0; i < nSeg; i++) {
    const k = (i + 1) % nSeg;
    indices.push(botCenter, botRing[k]!, botRing[i]!);
    indices.push(inCenter, inRing[i]!, inRing[k]!);
  }
  return { kind: 'custom' as const, positions, indices };
}

const paint = (calm: boolean) => function build(fx: Fx) {
  const { radius, taper, handle, band, repeats, beam, sweep, glint } = fx.p as Record<
    'radius' | 'taper' | 'handle' | 'band' | 'repeats' | 'beam' | 'sweep' | 'glint', number>;
  const phase = (fx.rand.next() - 0.5) * 0.64;
  const scale = radius * Math.sqrt(fx.intensity);
  const appear = keys([0, 0.04], [0.08, 0.81], [0.17, 1], [0.74, 1], [0.83, 0.89], [0.95, 0]);
  const size = (u: number) => scale * appear(u);
  const lift = 0.56 * scale;
  const cx = -0.14 * scale;
  const rot = (u: number) => calm ? 0 : (0.04 + phase * 0.075) * Math.sin((u - 0.44) * 5.7);
  const t = (u: number) => Math.min(1, Math.max(0, (u - 0.44) / sweep + 0.5));
  const travel = (u: number) => calm ? -0.34 + 0.32 * t(u) : (t(u) - 0.5) * 3.1;
  const gleam = (u: number) => glint * Math.sin(Math.PI * t(u)) ** 2 * (calm ? 0.55 : 1);
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const fadeOut = (u: number) => (u >= 0.94 ? 0 : Math.min(1, appear(u) * 1.4));

  // Point on the cup's outer curved wall at angle `ang` (0 = front +z) and vertical height `y` (-0.46..0.46).
  const wallPt = (ang: number, y: number, pad: number, sc: number): Vec3 => {
    const h = Math.max(0, Math.min(1, (0.46 - y) / 0.97));
    const r = cupRadius(h, taper) * pad * sc;
    return [cx + r * Math.sin(ang), lift + y * sc, r * Math.cos(ang)];
  };

  // Solid hollow 3D mug body standing cleanly on the floor, paired with an open ribbon loop handle and rim lip.
  fx.mesh({
    name: 'cup', geometry: makeCupMesh(taper), variation: 0,
    pos: [cx, 0, lift], tilt: (u) => -rot(u), size,
    color: 'primary', color2: 'secondary', color3: 'accent',
    rim: 0.45, emissive: soft ? 0.1 : 0, fallback: 'none',
  });
  fx.ribbon({
    name: 'cup', segments: 14,
    path: (s, u): Vec3 => {
      const sc = size(u);
      const ang = -1.48 + 2.96 * s;
      const hx = 0.56 + 0.14 * (0.3 * Math.sin(ang)) + handle * 1.15 * Math.cos(ang);
      const hy = 0.02 + 0.3 * Math.sin(ang);
      return [cx + hx * sc, lift + hy * sc, 0];
    },
    width: (u) => 0.14 * size(u),
    taper: (s) => 0.85 + 0.15 * Math.sin(Math.PI * s),
    color: ['secondary', 'primary', 'accent'],
    alpha: fadeOut, glow: soft ? 0.12 : 0,
  });

  // Painted slip belt and crossing diamond brush motif wrapped cleanly across the front curved belly.
  const nRep = Math.round(repeats);
  const arcA = (s: number) => -1.44 + 2.88 * s;
  const edgeTap = (s: number) => Math.min(1, Math.sin(Math.PI * s) * 6);
  fx.ribbon({
    name: 'paint', segments: 24,
    path: (s, u) => wallPt(arcA(s), -0.025, 1.028, size(u)),
    width: (u) => band * 1.85 * size(u),
    taper: edgeTap,
    color: ['secondary', 'secondary', 'secondary'],
    alpha: fadeOut, glow: 0,
  });
  for (const dir of [-1, 1] as const) {
    fx.ribbon({
      name: 'paint', segments: 44,
      path: (s, u) => {
        const a = arcA(s);
        const zig = dir * Math.sin(a * nRep * 2 + phase) * band * 0.44;
        return wallPt(a, -0.025 + zig, 1.042, size(u));
      },
      width: (u) => band * 0.36 * size(u),
      taper: edgeTap,
      color: ['accent', 'primary', 'accent'],
      alpha: fadeOut, glow: 0.08,
    });
  }

  // Curved window reflection sweeping across the front glaze wall.
  const sheenAng = (u: number) => Math.max(-1.35, Math.min(1.35, travel(u)));
  fx.ribbon({
    name: 'sheen', segments: 12,
    path: (s, u) => {
      const sc = size(u);
      const y = -0.34 + 0.72 * s;
      const slant = 0.24 * (y - 0.08);
      return wallPt(sheenAng(u) - slant, y, 1.055, sc);
    },
    width: (u) => beam * 1.25 * size(u),
    taper: (s) => 0.55 + 0.45 * Math.sin(Math.PI * s),
    color: ['core', 'accent', 'primary'],
    alpha: (u) => fadeOut(u) * (flat ? 0.92 : 0.72) * Math.sin(Math.PI * t(u)),
    glow: soft ? 0.6 : 0,
  });

  // Crisp four-point rim glint riding along the rolled front lip.
  fx.shape(burst, {
    name: 'rimGlint', facing: 'camera',
    pos: (u) => {
      const ang = Math.max(-1.42, Math.min(1.42, travel(u) - 0.1));
      return wallPt(ang, 0.44, 1.05, size(u));
    },
    size: (u) => 0.22 * size(u) * gleam(u) * (flat ? 1.2 : 1),
    rot: (u) => (calm ? 0 : 0.18 * Math.sin(u * TAU)),
    color: 'core', color2: 'accent', glow: soft ? 0.78 : 0,
    p: { spikes: 4, sharp: 2.1, inner: 0.22, jitter: 0 },
  });
  fx.sound('hit', { at: 0.22, pitch: 1.6, volume: 0.16 });
};

export default defineEffect({
  id: 'light.painted-clay-cup-sheen',
  title: 'Painted clay cup sheen',
  category: 'light',
  use: 'Center on a pottery pickup to catch a window reflection across the painted glaze and the rolled lip.',
  find: {
    en: ['painted clay cup sheen', 'glazed pottery shine', 'hand painted ceramic mug', 'earthenware cup glint', 'light across a patterned teacup'],
    zh: ['彩绘陶杯光泽', '陶瓷杯釉面反光', '手绘陶杯', '茶杯边缘闪光', '花纹杯扫光'],
  },
  events: ['pickup.item', 'item.drop'],
  timing: 'once',
  duration: 1.65,
  center: [0, 0.87],
  extent: 1.55,
  extentMax: 2.35,
  kind: 'sweep',
  objects: ['cup', 'paint'],
  params: {
    radius: { default: 1.55, min: 1.05, max: 2, about: 'Sets the size of the cup and its reflection together.' },
    taper: { default: 0.21, min: 0.08, max: 0.32, about: 'Narrows the clay wall towards the foot.' },
    handle: { default: 0.25, min: 0.17, max: 0.34, about: 'Sets the reach of the loop handle.' },
    band: { default: 0.19, min: 0.12, max: 0.27, about: 'Changes the depth of the painted belt around the belly.' },
    repeats: { default: 5, min: 3, max: 8, about: 'Counts the diamond brush motifs around the visible half of the cup.' },
    beam: { default: 0.16, min: 0.075, max: 0.31, about: 'Sets the width of the reflected window in the glaze.' },
    sweep: { default: 0.59, min: 0.34, max: 0.79, about: 'Fraction of the play spent crossing the cup.' },
    glint: { default: 1, min: 0.55, max: 1.55, about: 'Sets the length of the four rays on the lip.' },
  },
  variants: {
    terracotta: { about: 'A squat red earthenware mug with a broad cream slip pattern and a soft reflection.',
      colors: ['#d46f3e', '#763319', '#ffe3a0', '#fff5d9'], stretch: [1, 0.84], params: { band: 0.25, repeats: 4, beam: 0.24, taper: 0.12 } },
    cobalt: { about: 'A slender white cup with fine cobalt diamonds and a quick, sharp glint.',
      colors: ['#e4f3ff', '#203e93', '#6cbef7', '#ffffff'], params: { repeats: 8, band: 0.15, beam: 0.09, sweep: 0.37, handle: 0.18 }, stretch: [0.83, 1] },
    celadon: { about: 'A small jade tea bowl with a slow sheen on a plain translucent-looking glaze.',
      colors: ['#8bcbb0', '#265954', '#99e8ce', '#ffffdf'], params: { taper: 0.315, radius: 1.22, sweep: 0.78, glint: 0.68 }, parts: { paint: { off: true } } },
    warmPorcelain: { about: 'A plain white ceramic mug with a broad warm amber window reflection sliding across its glaze.',
      colors: ['#f8f5ef', '#c4b8a6', '#e07010', '#ffae40'], params: { radius: 1.38, taper: 0.16, handle: 0.28, beam: 0.26, sweep: 0.63, glint: 0.85 }, stretch: [1.04, 0.96], parts: { paint: { off: true } } },
  },
  build: paint(false),
  reduced: paint(true),
});
