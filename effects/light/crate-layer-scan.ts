import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import type { Vec3 } from '../../core/index.ts';
import { burst } from '../../shapes/basic.ts';
import { freightCase } from '../../shapes/crate-layer-scan.ts';

/** tan(15°): keeps the 3D crate aligned with the upright scan bands under the 30° flat host camera. */
const TAN15 = 0.2679491924311227;
const CRATE_HALF = 0.61 / Math.SQRT2;
const CRATE_HEIGHT = 0.82;

/** Builds a solid 3D wooden cargo crate pre-rotated by yaw (inner box, posts, rims and 8 diagonal X-battens; 252 triangles). */
function crateGeometry(brace: number, yaw: number): { kind: 'custom'; positions: number[]; indices: number[] } {
  const cs = Math.cos(yaw), sn = Math.sin(yaw);
  const rotZ = (p: Vec3): Vec3 => [p[0] * cs - p[1] * sn, p[0] * sn + p[1] * cs, p[2]];
  const positions: number[] = [];
  const indices: number[] = [];
  const emit = (raw: Vec3[], rawN: Vec3): void => {
    const c = raw.map(rotZ);
    const n = rotZ(rawN);
    const b = positions.length / 3;
    const ux = c[1]![0] - c[0]![0], uy = c[1]![1] - c[0]![1], uz = c[1]![2] - c[0]![2];
    const vx = c[2]![0] - c[0]![0], vy = c[2]![1] - c[0]![1], vz = c[2]![2] - c[0]![2];
    const dot = (uy * vz - uz * vy) * n[0] + (uz * vx - ux * vz) * n[1] + (ux * vy - uy * vx) * n[2];
    for (const p of c) positions.push(p[0], p[1], p[2]);
    if (dot >= 0) indices.push(b, b + 1, b + 2, b, b + 2, b + 3);
    else indices.push(b, b + 2, b + 1, b, b + 3, b + 2);
  };
  const addBox = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): void => {
    const p: Vec3[] = [
      [x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0],
      [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1],
    ];
    emit([p[0]!, p[1]!, p[5]!, p[4]!], [0, -1, 0]);
    emit([p[2]!, p[3]!, p[7]!, p[6]!], [0, 1, 0]);
    emit([p[1]!, p[2]!, p[6]!, p[5]!], [1, 0, 0]);
    emit([p[3]!, p[0]!, p[4]!, p[7]!], [-1, 0, 0]);
    emit([p[4]!, p[5]!, p[6]!, p[7]!], [0, 0, 1]);
    emit([p[3]!, p[2]!, p[1]!, p[0]!], [0, 0, -1]);
  };
  const addDiag = (a: Vec3, b: Vec3, n: Vec3, hw: number, depth: number): void => {
    const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2];
    const len = Math.hypot(dx, dy, dz);
    const tx = dx / len, ty = dy / len, tz = dz / len;
    const px = (n[1] * tz - n[2] * ty) * hw;
    const py = (n[2] * tx - n[0] * tz) * hw;
    const pz = (n[0] * ty - n[1] * tx) * hw;
    const ox = n[0] * depth, oy = n[1] * depth, oz = n[2] * depth;
    const v: Vec3[] = [
      [a[0] - px, a[1] - py, a[2] - pz], [a[0] + px, a[1] + py, a[2] + pz],
      [b[0] + px, b[1] + py, b[2] + pz], [b[0] - px, b[1] - py, b[2] - pz],
      [a[0] - px + ox, a[1] - py + oy, a[2] - pz + oz], [a[0] + px + ox, a[1] + py + oy, a[2] + pz + oz],
      [b[0] + px + ox, b[1] + py + oy, b[2] + pz + oz], [b[0] - px + ox, b[1] - py + oy, b[2] - pz + oz],
    ];
    emit([v[4]!, v[5]!, v[6]!, v[7]!], n);
    emit([v[3]!, v[2]!, v[1]!, v[0]!], [-n[0], -n[1], -n[2]]);
    emit([v[0]!, v[1]!, v[5]!, v[4]!], [-tx, -ty, -tz]);
    emit([v[2]!, v[3]!, v[7]!, v[6]!], [tx, ty, tz]);
    emit([v[1]!, v[2]!, v[6]!, v[5]!], [px, py, pz]);
    emit([v[3]!, v[0]!, v[4]!, v[7]!], [-px, -py, -pz]);
  };
  const c = CRATE_HALF;
  const h = CRATE_HEIGHT;
  const rail = 0.025 + brace * 0.52;
  const out = 0.02 + brace * 0.14;
  // Recessed inner crate box.
  addBox(-c, c, -c, c, 0, h);
  // Corner posts and top/bottom edge rails scaling with brace for reinforced variants.
  for (const sx of [-1, 1]) {
    for (const sy of [-1, 1]) {
      const x0 = sx < 0 ? -c - out : c - rail + out;
      const y0 = sy < 0 ? -c - out : c - rail + out;
      addBox(x0, x0 + rail, y0, y0 + rail, 0, h + out * 0.5);
    }
  }
  for (const z0 of [0, h - rail + out * 0.5]) {
    addBox(-c - out, c + out, -c - out, -c + rail - out, z0, z0 + rail);
    addBox(-c - out, c + out, c - rail + out, c + out, z0, z0 + rail);
    addBox(-c - out, -c + rail - out, -c - out, c + out, z0, z0 + rail);
    addBox(c - rail + out, c + out, -c - out, c + out, z0, z0 + rail);
  }
  // Crossed diagonal X-battens across all four vertical faces.
  const hw = brace * 0.48;
  const faces: [Vec3, Vec3, Vec3, Vec3, Vec3][] = [
    [[-c, -c, 0], [c, -c, 0], [c, -c, h], [-c, -c, h], [0, -1, 0]],
    [[c, c, 0], [-c, c, 0], [-c, c, h], [c, c, h], [0, 1, 0]],
    [[c, -c, 0], [c, c, 0], [c, c, h], [c, -c, h], [1, 0, 0]],
    [[-c, c, 0], [-c, -c, 0], [-c, -c, h], [-c, c, h], [-1, 0, 0]],
  ];
  for (const [bl, br, tr, tl, n] of faces) {
    addDiag(bl, tr, n, hw, out * 0.85);
    addDiag(br, tl, n, hw, out * 0.85);
  }
  return { kind: 'custom', positions, indices };
}

/** Sample a closed horizontal square perimeter around the rotated crate at height y. */
function squareRing(s: number, half: number, y: number, zOff: number, yaw: number): Vec3 {
  const seg = Math.min(3.9999, s * 4);
  const edge = Math.floor(seg);
  const t = seg - edge;
  const lx = edge === 0 ? -half + 2 * half * t : edge === 1 ? half : edge === 2 ? half - 2 * half * t : -half;
  const lz = edge === 0 ? half : edge === 1 ? half - 2 * half * t : edge === 2 ? -half : -half + 2 * half * t;
  const cs = Math.cos(yaw), sn = Math.sin(yaw);
  return [lx * cs - lz * sn, y, -(lx * sn + lz * cs) + zOff];
}

export default defineEffect({
  id: 'light.crate-layer-scan',
  title: 'Crate scanned in layers',
  category: 'light',
  use: 'Play at the centre of a cargo crate when a scanner checks its contents one layer at a time.',
  find: {
    en: ['crate scanned in layers', 'cargo x-ray scan', 'box scanner', 'layer by layer inspection', 'shipping crate scan beam'],
    zh: ['分层扫描货箱', '木箱逐层扫描', '货物安检', '箱子扫描光束'],
  },
  events: ['ui.confirm'],
  timing: 'once', duration: 1.8, extent: 1.8, center: [0, 0.74], extentMax: 2.4,
  kind: 'sweep', objects: ['crate'],
  params: {
    radius: { default: 1.8, min: 1.25, max: 2.4, about: 'Half-size of the inspection field in game units.' },
    layers: { default: 5, min: 3, max: 8, about: 'Number of cross sections registered on the gauges.' },
    width: { default: 0.052, min: 0.039, max: 0.078, about: 'Thickness of the scanning blade relative to the field.' },
    overhang: { default: 0.115, min: 0.065, max: 0.18, about: 'Distance the two reader heads stand out from the crate.' },
    brace: { default: 0.075, min: 0.04, max: 0.125, about: 'Width of the crossed battens on each panel.' },
    sweep: { default: 1.08, min: 0.72, max: 1.25, about: 'Seconds for the reader to reach the lowest layer.' },
  },
  variants: {
    express: { about: 'Check a small parcel with three broad passes.', params: { radius: 1.35, layers: 3, width: 0.073, sweep: 0.74 }, speed: 1.3 },
    fine: { about: 'Resolve a dense stack of fine slices for detailed inspection.', params: { layers: 8, width: 0.039, sweep: 1.23, overhang: 0.08 }, colors: ['#42dabd', '#18517e', '#ffe58e'] },
    quarantine: { about: 'Flag suspect freight with a wide amber scan and reinforced panels.', params: { brace: 0.12, overhang: 0.17, width: 0.07 }, colors: ['#ff8a32', '#692947', '#ffdb58'] },
  },
  build(fx) {
    const { radius, layers, width, overhang, brace, sweep } = fx.p as Record<'radius' | 'layers' | 'width' | 'overhang' | 'brace' | 'sweep', number>;
    const count = Math.round(layers);
    const grain = fx.rand.range(0.1, 8);
    const yaw = Math.PI / 4 + fx.rand.range(-0.08, 0.08);
    const reach = radius * Math.sqrt(fx.intensity);
    const start = 0.17;
    const dur = fx.duration;
    const flat = fx.look.solid > 0;
    const size = (u: number) => reach * ease.outCubic(clamp01(u / 0.12)) * ease.smooth(clamp01((0.94 - u) / 0.15));
    const ribFade = (u: number) => (flat ? (u < 0.92 ? 1 : 0) : ease.smooth(clamp01((0.94 - u) / 0.15)));
    const zOff = (u: number) => -0.41 * TAN15 * size(u);
    const bandTop = 0.78;
    const bandBot = 0.04;
    // Dwell briefly at each plane, then move to the next without jumping.
    const progress = (u: number) => {
      const t = clamp01((u * dur - start) / sweep);
      return fx.reduced ? t : t + 0.105 * Math.sin(t * count * 2 * Math.PI) / count;
    };
    const readerY = (u: number) => (bandTop - (bandTop - bandBot) * progress(u)) * size(u);
    const sliceGeo = crateGeometry(brace, yaw);
    const panelGeo = (() => {
      const c = CRATE_HALF * 0.74;
      const z0 = CRATE_HEIGHT * 0.14;
      const z1 = CRATE_HEIGHT * 0.86;
      const cs = Math.cos(yaw), sn = Math.sin(yaw);
      const r = (x: number, y: number, z: number): Vec3 => [x * cs - y * sn, x * sn + y * cs, z];
      const corners = [
        r(-c, -c, z0), r(c, -c, z0), r(c, c, z0), r(-c, c, z0),
        r(-c, -c, z1), r(c, -c, z1), r(c, c, z1), r(-c, c, z1),
      ];
      return {
        kind: 'custom' as const,
        positions: corners.flat(),
        indices: [
          0, 1, 5, 0, 5, 4,  2, 3, 7, 2, 7, 6,
          1, 2, 6, 1, 6, 5,  3, 0, 4, 3, 4, 7,
          4, 5, 6, 4, 6, 7,  3, 2, 1, 3, 1, 0,
        ],
      };
    })();

    // 1. Solid 3D wooden crate with raised frame rails and diagonal X-battens; Canvas 2D keeps freightCase.
    fx.mesh({
      name: 'crate', dur, pos: [0, 0.41 * TAN15 * reach, 0], size, rot: 0, variation: 0,
      geometry: sliceGeo, color: 'primary', color2: 'secondary', color3: 'accent',
      rim: flat ? 0.15 : 0.36, emissive: flat ? 0.06 : 0.14,
      fallback: {
        shape: freightCase,
        spec: {
          name: 'crate', size, dur, color: 'primary', color2: 'secondary', color3: 'accent',
          p: { brace, grain, scan: progress },
        },
      },
    });
    // Recessed secondary panel core gives both 3D and GL2 a strong two-tone framed crate.
    fx.mesh({
      name: 'crate', dur, pos: [0, 0.41 * TAN15 * reach, 0], size, rot: 0, variation: 0,
      geometry: panelGeo, color: 'secondary', color2: 'primary', color3: 'accent',
      rim: flat ? 0.1 : 0.25, emissive: flat ? 0.04 : 0.08,
      fallback: 'none',
    });

    // 2. Horizontal scan slice frames wrapping all four crate faces + twin vertical progress gauges.
    const ribDur = dur * 0.94;
    const ribU = (u: number) => u * 0.94;
    const sliceHalf = CRATE_HALF + 0.042 + brace * 0.14;
    for (let i = 0; i < count; i += 1) {
      const frac = (i + 0.5) / count;
      const sliceH = bandTop - (bandTop - bandBot) * frac;
      fx.ribbon({
        name: 'slices', dur: ribDur, segments: 16,
        path: (s, u) => squareRing(s, sliceHalf * size(ribU(u)), sliceH * size(ribU(u)), zOff(ribU(u)), yaw),
        width: (u) => {
          const fu = ribU(u);
          const lit = clamp01((progress(fu) - frac + 0.04) / 0.05);
          return width * 0.7 * size(fu) * (flat ? (lit > 0.5 ? 1 : 0) : lit) * (u > 0.95 ? 0 : 1);
        },
        taper: () => 1,
        alpha: (u) => {
          const fu = ribU(u);
          return (flat ? (u < 0.95 ? 1 : 0) : clamp01((progress(fu) - frac + 0.04) / 0.05) * 0.92 * ribFade(fu));
        },
        color: ['secondary', 'accent', 'core'],
        glow: fx.reduced ? 0.08 : 0.42,
      });
    }
    const gaugeX = 0.61 + overhang + 0.07;
    for (const side of [-1, 1]) {
      fx.ribbon({
        name: 'slices', dur: ribDur, segments: 8,
        path: (s, u) => {
          const fu = ribU(u);
          return [side * gaugeX * size(fu), (bandTop - (bandTop - bandBot) * clamp01(progress(fu)) * s) * size(fu), zOff(fu)];
        },
        width: (u) => 0.042 * size(ribU(u)) * (u > 0.95 ? 0 : 1),
        taper: () => 1,
        alpha: (u) => (flat ? (u < 0.95 ? 1 : 0) : 0.85 * keys([0, 0], [0.1, 1], [0.85, 1], [0.96, 0], [1, 0])(u)),
        color: ['secondary', 'accent'],
        glow: 0.25,
      });
    }

    // 3. Travelling horizontal laser reader frame and paired diamond sensor beacons locked to its corners.
    const readerHalf = CRATE_HALF + overhang * 0.72 + 0.025;
    fx.ribbon({
      name: 'reader', dur: ribDur, segments: 16,
      path: (s, u) => squareRing(s, readerHalf * size(ribU(u)), readerY(ribU(u)), zOff(ribU(u)), yaw),
      width: (u) => width * 1.15 * size(ribU(u)) * (u > 0.95 ? 0 : 1),
      taper: () => 1,
      alpha: (u) => (flat ? (u < 0.95 ? 1 : 0) : ribFade(ribU(u))),
      color: ['primary', 'core', 'accent'],
      glow: fx.reduced ? 0.1 : 0.55,
    });
    for (const corner of [0, 0.5]) {
      fx.shape(burst, {
        name: 'reader', dur, facing: 'camera', rot: 0,
        pos: (u) => squareRing(corner, readerHalf * size(u), readerY(u), zOff(u), yaw),
        size: (u) => (0.095 + width * 0.9) * size(u),
        color: 'core', color2: 'accent', glow: fx.reduced ? 0.12 : 0.72,
        p: { spikes: 4, sharp: 2.2, inner: 0.34, jitter: 0 },
      });
    }
    fx.sound('sweep', { at: start, volume: 0.38 });
    fx.sound('hit', { at: start + sweep, volume: 0.16 });
  },
});
