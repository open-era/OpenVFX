import { clamp01, defineEffect, ease, fade, fall, ramp, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { disc, glow, ring } from '../../shapes/basic.ts';

type Params = 'size' | 'open' | 'swingTime' | 'core' | 'gear' | 'ribs' | 'sparks' | 'reach';
type Pt = readonly [number, number];
type Prism = { kind: 'custom'; positions: number[]; indices: number[]; normals?: number[] };

const DURATION = 1.95;
/** Half-width of one cuirass plate in local units; the two plates meet at the centre seam. */
const W = 0.86;
const HALF_W = W / 2;
const THICK = 0.17;
const BEVEL = 0.045;
/** Seconds before the shell starts turning. */
const SWING_AT = 0.2;
/** Seconds over which the whole chest packs up and leaves at the end. */
const OUTRO = 0.38;
/** Share of the swing at which the halves pass edge-on and the core snaps alight. */
const SNAP_FRAC = 0.5;

/** Half a breastplate traced counterclockwise: x runs 0 on the outer hinge edge to W on the centre seam, z up the plate. */
const HALF_OUTLINE: readonly Pt[] = [
  [0.86, 0.00], [0.86, 0.34], [0.86, 0.70], [0.86, 1.04], [0.86, 1.36],
  [0.86, 1.62], [0.86, 1.84], [0.82, 1.90], [0.74, 1.93], [0.62, 1.95],
  [0.48, 1.95], [0.34, 1.93], [0.23, 1.89], [0.15, 1.83], [0.20, 1.74],
  [0.21, 1.60], [0.17, 1.46], [0.10, 1.34], [0.03, 1.22], [0.00, 1.10],
  [0.01, 0.96], [0.04, 0.82], [0.08, 0.68], [0.13, 0.54], [0.16, 0.42],
  [0.16, 0.30], [0.13, 0.20], [0.12, 0.11], [0.22, 0.04], [0.40, 0.01],
  [0.62, 0.00],
];

/** The lining panel: the plate curve pulled in and centred inside the shell. */
const LINING_OUTLINE: readonly Pt[] = HALF_OUTLINE.map(
  ([x, z]): Pt => [0.46 + (x - 0.46) * 0.78, 0.99 + (z - 0.99) * 0.78],
);

/** Centre an outline on the plate's pivot; mirrored plates turn back to counterclockwise order. */
function centred(outline: readonly Pt[], mirror: boolean): Pt[] {
  const pts = outline.map(([x, z]): Pt => [mirror ? HALF_W - x : x - HALF_W, z]);
  return mirror ? pts.reverse() : pts;
}

/** A closed prism from a counterclockwise right/up outline, between local away depths y0 and y1. */
function prism(outline: readonly Pt[], y0: number, y1: number): Prism {
  const n = outline.length;
  let cx = 0;
  let cz = 0;
  for (const [x, z] of outline) { cx += x; cz += z; }
  cx /= n; cz /= n;
  const positions: number[] = [];
  const indices: number[] = [];
  const add = (x: number, y: number, z: number): number => {
    positions.push(x, y, z);
    return positions.length / 3 - 1;
  };
  const capTop = add(cx, y1, cz);
  const capBottom = add(cx, y0, cz);
  const top: number[] = [];
  const bottom: number[] = [];
  for (const [x, z] of outline) {
    top.push(add(x, y1, z));
    bottom.push(add(x, y0, z));
  }
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    indices.push(capTop, top[j]!, top[i]!);
    indices.push(capBottom, bottom[i]!, bottom[j]!);
    indices.push(top[i]!, top[j]!, bottom[j]!);
    indices.push(top[i]!, bottom[j]!, bottom[i]!);
  }
  return { kind: 'custom', positions, indices };
}

/** A toothed disc outline in the local right/up plane. */
function gearOutline(teeth: number, rTip: number, rRoot: number): Pt[] {
  const pts: Pt[] = [];
  const step = TAU / teeth;
  for (let i = 0; i < teeth; i++) {
    const base = i * step;
    for (const [f, r] of [[0.0, rRoot], [0.16, rTip], [0.42, rTip], [0.58, rRoot]] as const) {
      const a = base + f * step;
      pts.push([Math.cos(a) * r, Math.sin(a) * r]);
    }
  }
  return pts;
}

/** A smooth ellipsoid orb: wide and tall as rz/rx, shallow in depth as ry. */
function orb(segments: number, rings: number, rx: number, ry: number, rz: number): Prism {
  const positions: number[] = [];
  const normals: number[] = [];
  const indices: number[] = [];
  const add = (x: number, y: number, z: number, nx: number, ny: number, nz: number): number => {
    positions.push(x, y, z);
    const d = Math.hypot(nx, ny, nz) || 1;
    normals.push(nx / d, ny / d, nz / d);
    return positions.length / 3 - 1;
  };
  const band: number[][] = [];
  for (let j = 1; j < rings; j++) {
    const phi = -Math.PI / 2 + (j / rings) * Math.PI;
    const cp = Math.cos(phi);
    const sp = Math.sin(phi);
    const row: number[] = [];
    for (let i = 0; i < segments; i++) {
      const th = (i / segments) * TAU;
      row.push(add(Math.cos(th) * cp * rx, Math.sin(th) * cp * ry, sp * rz,
        Math.cos(th) * cp / rx, Math.sin(th) * cp / ry, sp / rz));
    }
    band.push(row);
  }
  const bottom = add(0, 0, -rz, 0, 0, -1);
  const top = add(0, 0, rz, 0, 0, 1);
  const first = band[0]!;
  const last = band[band.length - 1]!;
  for (let i = 0; i < segments; i++) {
    const k = (i + 1) % segments;
    indices.push(bottom, first[k]!, first[i]!);
    indices.push(top, last[i]!, last[k]!);
  }
  for (let j = 0; j < band.length - 1; j++) {
    const a = band[j]!;
    const b = band[j + 1]!;
    for (let i = 0; i < segments; i++) {
      const k = (i + 1) % segments;
      indices.push(a[i]!, a[k]!, b[k]!);
      indices.push(a[i]!, b[k]!, b[i]!);
    }
  }
  return { kind: 'custom', positions, indices, normals };
}

const SHELL_LEFT_GEOM = { kind: 'extrude', outline: centred(HALF_OUTLINE, false), depth: THICK, bevel: BEVEL } as const;
const SHELL_RIGHT_GEOM = { kind: 'extrude', outline: centred(HALF_OUTLINE, true), depth: THICK, bevel: BEVEL } as const;
const LINING_LEFT_GEOM = prism(centred(LINING_OUTLINE, false), 0.07, 0.102);
const LINING_RIGHT_GEOM = prism(centred(LINING_OUTLINE, true), 0.07, 0.102);
const GEAR_GEOM = prism(gearOutline(8, 0.5, 0.365), -0.034, 0.034);
const ORB_GEOM = orb(12, 6, 0.5, 0.21, 0.5);

/** Shared builder for the plain play and the calm (reduced-motion) one. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { size, open, swingTime, core, gear, ribs, sparks, reach } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const S = size * k;
  const T = (u: number): number => u * DURATION;
  const swing = Math.max(0.22, swingTime * (calm ? 1.25 : 1));
  const swingAt = (u: number): number => clamp01((T(u) - SWING_AT) / swing);
  const turn = (u: number): number => ease.inOut(swingAt(u));
  // Both halves hinge on their outer edge (radius offsets the pivot from the hinge) and fold out toward the viewer.
  const hingeR = HALF_W * S;
  const turnL = (u: number): number => -Math.PI * open * turn(u);
  const turnR = (u: number): number => Math.PI * open * turn(u);
  const snapT = SWING_AT + swing * SNAP_FRAC;
  const outroAt = (u: number): number => 1 - ease.smooth(clamp01((T(u) - (DURATION - OUTRO)) / OUTRO));
  const lifeSize = (u: number): number => S * outroAt(u);
  const coreH = 0.95 * S;
  const spinSpan = calm ? 0.55 : 1;
  const spinAt = (u: number): number => ease.smooth(clamp01((T(u) - 0.12) / (DURATION - 0.12)));

  // ---- contact shadow on the floor under the chest, widening as the shell opens
  fx.shape(disc, {
    name: 'shadow', space: 'ground', pos: [0, 0, 0.002], dur: DURATION,
    size: (u: number): number => S * (0.86 + 0.26 * ease.outCubic(swingAt(u))) * outroAt(u),
    color: 'secondary', color2: 'secondary', glow: 0, alpha: 0.3,
    p: { radius: 0.9, hole: -0.1, bloom: 0 },
  });

  // ---- shock ring spreading on the floor as the halves snap open, sweeping out past the opened plates
  const ringDur = Math.min(0.72, DURATION - snapT - 0.05);
  fx.shape(ring, {
    name: 'ring', space: 'ground', at: snapT, dur: ringDur, pos: [0, 0, 0.012],
    size: S * 1.8 * reach, color: 'accent', color2: 'core', glow: 0.9,
    alpha: (u: number): number => clamp01(u / 0.05) * (1 - ease.smooth(clamp01((u - 0.72) / 0.28))),
    p: { radius: ramp(0.13, 0.82, ease.outCubic), width: ramp(0.12, 0.02, ease.out), bloom: 0.8 },
  });

  // ---- two meshing gears spinning in their own plane behind the core
  const gearIn = (u: number): number => 0.18 + 0.82 * ease.outCubic(clamp01((T(u) - 0.1) / 0.34));
  fx.mesh({
    name: 'gear', geometry: GEAR_GEOM,
    size: (u: number): number => 1.12 * S * gear * gearIn(u) * outroAt(u),
    pos: [0, 0.3 * S, coreH], tilt: (u: number): number => 0.35 + TAU * 1.35 * spinSpan * spinAt(u),
    color: 'secondary', color2: 'primary', color3: 'accent',
    rim: 0.55, emissive: 0.2, variation: 0, fallback: 'none',
  });
  fx.mesh({
    name: 'gear', geometry: GEAR_GEOM,
    size: (u: number): number => 0.66 * S * gear * gearIn(u) * outroAt(u),
    pos: [0.18 * S, 0.34 * S, coreH + 0.28 * S], tilt: (u: number): number => -0.6 - TAU * 2.1 * spinSpan * spinAt(u),
    color: 'secondary', color2: 'primary', color3: 'accent',
    rim: 0.55, emissive: 0.2, variation: 0, fallback: 'none',
  });

  // ---- piston ribs rising in a ring around the core base
  const ribRise = (u: number): number => ease.outCubic(clamp01((T(u) - 0.24) / 0.38));
  fx.mesh({
    name: 'ribs', geometry: 'column', count: Math.max(2, Math.round(ribs)),
    size: (u: number): number => S * 0.45 * (0.3 + 0.7 * ribRise(u)) * outroAt(u),
    pos: [0, 0.22 * S, 0], radius: (u: number): number => S * (0.14 + 0.14 * ribRise(u)),
    rot: (u: number): number => 0.32 * spinSpan * spinAt(u),
    color: 'secondary', color2: 'accent', color3: 'primary',
    rim: 0.5, emissive: 0.24, variation: 0, fallback: 'none',
  });

  // ---- glowing core orb revealed in the middle of the opened chest (shallow solid ellipsoid)
  const coreGrow = (u: number): number => {
    const t = T(u);
    const rise = 0.26 + 0.74 * ease.outCubic(clamp01((t - 0.13) / 0.34));
    const breathe = 1 + (calm ? 0.02 : 0.05) * Math.sin(TAU * 1.25 * Math.max(0, t - 0.4));
    return rise * breathe;
  };
  fx.mesh({
    name: 'core', geometry: ORB_GEOM, size: (u: number): number => 0.78 * S * core * coreGrow(u) * outroAt(u),
    pos: [0, 0.14 * S, coreH], rot: 0,
    color: 'core', color2: 'accent', color3: 'primary',
    rim: 0.8, emissive: 0.55, variation: 0, fallback: 'none',
  });
  const glowIn = (u: number): number => ease.outCubic(clamp01((T(u) - 0.1) / 0.36));
  const glowPulse = (u: number): number => 1 + (calm ? 0.05 : 0.16) * Math.sin(TAU * 1.25 * Math.max(0, T(u) - 0.4));
  fx.shape(glow, {
    name: 'core', dur: DURATION, pos: [0, coreH, 0.12],
    size: (u: number): number => S * core * 0.95 * coreGrow(u) * outroAt(u),
    color: 'accent', color2: 'core', glow: 0.75,
    alpha: (u: number): number => clamp01(0.55 * glowPulse(u) * glowIn(u)) * outroAt(u),
    p: { radius: 0.95, power: 1.9 },
  });

  // ---- the two solid breastplate halves, hinged at the outer edges (solid extrusion, beveled rim)
  fx.mesh({
    name: 'shell', geometry: SHELL_LEFT_GEOM, size: lifeSize, pos: [-W * S, 0, 0], radius: hingeR, rot: turnL,
    color: 'primary', color2: 'secondary', color3: 'accent',
    rim: 0.6, emissive: 0.1, variation: 0, fallback: 'none',
  });
  fx.mesh({
    name: 'shell', geometry: SHELL_RIGHT_GEOM, size: lifeSize, pos: [W * S, 0, 0], radius: -hingeR, rot: turnR,
    color: 'primary', color2: 'secondary', color3: 'accent',
    rim: 0.6, emissive: 0.1, variation: 0, fallback: 'none',
  });

  // ---- inner lining panels riding the inner face of each half: hidden inside, shown as each half turns out
  const liningSize = (u: number): number => S * outroAt(u) * ease.outCubic(clamp01((swingAt(u) - 0.08) / 0.42));
  fx.mesh({
    name: 'lining', geometry: LINING_LEFT_GEOM, size: liningSize, pos: [-W * S, 0, 0], radius: hingeR, rot: turnL,
    color: 'accent', color2: 'primary', color3: 'core',
    rim: 0.5, emissive: 0.28, variation: 0, fallback: 'none',
  });
  fx.mesh({
    name: 'lining', geometry: LINING_RIGHT_GEOM, size: liningSize, pos: [W * S, 0, 0], radius: -hingeR, rot: turnR,
    color: 'accent', color2: 'primary', color3: 'core',
    rim: 0.5, emissive: 0.28, variation: 0, fallback: 'none',
  });

  // ---- sparks flung out of the opened core through space, falling back under gravity
  fx.field({
    name: 'sparks', sprite: 'spark', at: snapT, emit: 0.26, dur: Math.max(0.3, DURATION - snapT - 0.02),
    count: Math.round(sparks * 12 * fx.intensity * (calm ? 0.4 : 1)),
    life: [0.3, 0.72],
    from3d: { shape: 'box', w: 0.4 * S, h: 0.54 * S, d: 0.16 * S, at: [0, coreH, -0.14 * S] },
    speed: [1.1 * S, 3.2 * S],
    gravity: 2.2, gravityZ: 0, drag: 1.8, dragZ: 1.6,
    size: [0.028 * S, 0.066 * S],
    sizeOver: fall(0.35),
    aspect: [1.8, 3.6],
    rot: [0, TAU], spin: [-10, 10],
    alphaOver: fade(0.05, 0.45),
    color: ['core', 'accent', 'primary'], glow: 0.9,
  });

  if (!calm) fx.feel({ at: snapT, shake: 0.1 });
  fx.sound('whoosh', { at: SWING_AT, volume: 0.42, pitch: 0.9 });
  fx.sound('heavy', { at: snapT, volume: 0.5, pitch: 1.2 });
  fx.sound('sparkle', { at: snapT + 0.06, volume: 0.22, pitch: 1.3 });
}

export default defineEffect({
  id: 'tech.mech-chest-inside-out',
  title: 'Mech chest turns inside out',
  category: 'tech',
  use: 'Play when a mechanical breastplate or armor chest splits down the middle and turns inside out to expose its glowing inner core and gears, standing on the floor.',
  find: {
    en: ['mechanical breastplate turns inside out', 'mech chest opens inside out', 'armor chest folds open revealing core', 'cuirass turns inside out', 'mechanical chest exposes inner parts'],
    zh: ['机械胸甲翻面露出内部', '机甲胸甲向外翻开', '胸甲里外翻转', '机械胸甲打开露出内芯', '装甲胸膛翻开'],
  },
  events: ['chest.open', 'pickup.item'],
  timing: 'once',
  duration: DURATION,
  extent: 2.18,
  center: [0, 0.72],
  extentMax: 3.6,
  kind: 'peel',
  objects: ['shell', 'lining', 'core', 'gear', 'ribs'],
  params: {
    size: { default: 1, min: 0.78, max: 1.22, about: 'Half-size of the breastplate in effect units.' },
    open: { default: 1, min: 0.62, max: 1.15, about: 'How far the two shell halves swing open, as a share of a half turn.' },
    swingTime: { default: 0.56, min: 0.34, max: 0.82, about: 'Seconds the shell halves take to turn inside out.' },
    core: { default: 1, min: 0.5, max: 1.5, about: 'Size of the glowing core and its halo.' },
    gear: { default: 1, min: 0.5, max: 1.5, about: 'Size of the two spinning inner gears.' },
    ribs: { default: 4, min: 2, max: 6, about: 'Number of piston ribs standing around the core.' },
    sparks: { default: 16, min: 0, max: 32, about: 'Sparks flung from the opened core; 0 for none.' },
    reach: { default: 1, min: 0.7, max: 1.6, about: 'Reach of the shock ring on the floor.' },
  },
  variants: {
    heavyPlate: {
      about: 'Thick dark steel plates swing open slowly with few sparks and large gears.',
      colors: ['#7087a0', '#26303e', '#f2c15c', '#eaf4ff'],
      params: { size: 1.12, swingTime: 0.78, open: 1.06, sparks: 6, gear: 1.25, ribs: 6 },
    },
    reactor: {
      about: 'A bright reactor core snaps open fast, spinning the gears and throwing many sparks.',
      colors: ['#ff9d3c', '#5a1f0a', '#ffd36b', '#fff8e0'],
      speed: 1.05,
      params: { core: 1.45, swingTime: 0.38, sparks: 30, gear: 1.3, reach: 1.35 },
    },
    compact: {
      about: 'A small quick chest with compact plates, two ribs and a tight ring.',
      scale: 0.78,
      speed: 1.12,
      params: { ribs: 2, swingTime: 0.42, sparks: 10, reach: 0.85 },
    },
    bronzed: {
      about: 'A worn bronze cuirass turns slowly with warm lining and a few loose sparks.',
      colors: ['#c98a4b', '#4a2c14', '#ffe1a8', '#fff6e0'],
      speed: 0.92,
      params: { swingTime: 0.74, open: 0.72, sparks: 12, gear: 0.8 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
