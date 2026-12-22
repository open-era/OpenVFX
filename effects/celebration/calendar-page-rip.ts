import { clamp01, defineEffect, ease } from '../../core/index.ts';
import type { Fx, Role, ShapeSpec, Vec2, Vec3 } from '../../core/index.ts';
import { calendarBinding, calendarBoard, calendarDigits, calendarHeader, calendarNext, calendarPaper } from '../../shapes/calendar-page-rip.ts';
import { disc, ring } from '../../shapes/basic.ts';

type Param = 'size' | 'pause' | 'ripTime' | 'dropTime' | 'settle' | 'jag' | 'flutter' | 'sweep' | 'scraps';

const DURATION = 1.8;
const FACE = 0.78;

/** Continuous triangle wave used for the tear edge, in effect units of the page face. */
const zig = (v: number): number => 2 * Math.abs(v - Math.floor(v) - 0.5) - 1;

type V2 = readonly [number, number];

/** Counter-clockwise rounded rectangle outline in local [right, up]. */
function roundedRect(x0: number, x1: number, y0: number, y1: number, r: number, steps = 4): V2[] {
  const pts: V2[] = [];
  const corner = (cx: number, cy: number, a0: number, a1: number): void => {
    for (let i = 0; i <= steps; i += 1) {
      const a = a0 + (a1 - a0) * (i / steps);
      pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
    }
  };
  corner(x1 - r, y0 + r, -Math.PI / 2, 0);
  corner(x1 - r, y1 - r, 0, Math.PI / 2);
  corner(x0 + r, y1 - r, Math.PI / 2, Math.PI);
  corner(x0 + r, y0 + r, Math.PI, Math.PI * 1.5);
  return pts;
}

/** The standing pad: a thick rounded slab standing on the floor, plate 2.0 units tall at size 1. */
const BOARD_SOLID = { kind: 'extrude' as const, outline: roundedRect(-0.72, 0.72, 0, 2.0, 0.06), depth: 0.10, bevel: 0.02 };

/** Top rail with seven hanging wire loops that hide the torn edge while the page is still bound. */
function bindingOutline(): V2[] {
  const pts: V2[] = [[-0.70, 2.0], [0.70, 2.0], [0.70, 1.88]];
  for (let i = 6; i >= 0; i -= 1) {
    const cx = -0.60 + 0.20 * i;
    const half = 0.07;
    pts.push([cx + half, 1.88]);
    pts.push([cx + half, 1.815]);
    for (let k = 1; k < 4; k += 1) {
      const a = (k / 4) * Math.PI;
      pts.push([cx + half * Math.cos(a), 1.815 - half * Math.sin(a)]);
    }
    pts.push([cx - half, 1.815]);
    pts.push([cx - half, 1.88]);
  }
  pts.push([-0.70, 1.88]);
  return pts;
}
const BINDING_SOLID = { kind: 'extrude' as const, outline: bindingOutline(), depth: 0.07, bevel: 0.006 };

/** The sheet that tears away: a paper rectangle with a ragged top edge, centred on the page. */
function sheetOutline(): V2[] {
  const pts: V2[] = [[-0.58, -0.72], [0.58, -0.72]];
  const n = 26;
  for (let i = 0; i <= n; i += 1) {
    const t = i / n;
    const x = 0.58 - 1.16 * t;
    const slice = 0.5 + 0.5 * (x / 0.58);
    const y = 0.657 + 0.026 * zig(slice * 6.5 + 0.35);
    pts.push([x, y]);
  }
  return pts;
}
const SHEET_SOLID = { kind: 'extrude' as const, outline: sheetOutline(), depth: 0.024, bevel: 0.004 };

// Printed parts sit a hair in front of the sheet, in the same page-local coordinates so they turn with it.
const A0 = -0.020;
const A1 = -0.014;
const PRINT_NORMALS: [number, number, number][] = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];

function addBox(pos: number[], nrm: number[], idx: number[], x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): void {
  const corners: [number, number, number][] = [
    [x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0],
    [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1],
  ];
  const faces: [number[], number][] = [
    [[1, 2, 6, 5], 0], [[0, 4, 7, 3], 1], [[3, 7, 6, 2], 2], [[0, 1, 5, 4], 3], [[4, 5, 6, 7], 4], [[0, 3, 2, 1], 5],
  ];
  for (const [ids, ni] of faces) {
    const n = PRINT_NORMALS[ni]!;
    const p: number[][] = [corners[ids[0]!]!, corners[ids[1]!]!, corners[ids[2]!]!, corners[ids[3]!]!];
    // Ensure the two triangles wind counter-clockwise as seen from outside along n.
    const e1 = [p[1]![0]! - p[0]![0]!, p[1]![1]! - p[0]![1]!, p[1]![2]! - p[0]![2]!];
    const e2 = [p[2]![0]! - p[0]![0]!, p[2]![1]! - p[0]![1]!, p[2]![2]! - p[0]![2]!];
    const cross = [e1[1]! * e2[2]! - e1[2]! * e2[1]!, e1[2]! * e2[0]! - e1[0]! * e2[2]!, e1[0]! * e2[1]! - e1[1]! * e2[0]!];
    if (cross[0]! * n[0]! + cross[1]! * n[1]! + cross[2]! * n[2]! < 0) {
      const t = p[1]!; p[1] = p[3]!; p[3] = t;
    }
    for (const tri of [[0, 1, 2], [0, 2, 3]]) {
      for (const i of tri) {
        const v = p[i]!;
        idx.push(pos.length / 3);
        pos.push(v[0]!, v[1]!, v[2]!);
        nrm.push(n[0]!, n[1]!, n[2]!);
      }
    }
  }
}

function boxSolid(boxes: readonly (readonly [number, number, number, number])[]): { kind: 'custom'; positions: number[]; indices: number[]; normals: number[] } {
  const pos: number[] = [];
  const nrm: number[] = [];
  const idx: number[] = [];
  for (const b of boxes) addBox(pos, nrm, idx, b[0], b[1], A0, A1, b[2], b[3]);
  return { kind: 'custom', positions: pos, indices: idx, normals: nrm };
}

// Page-local layout shared by the solid print and the 2D artwork: x is right, up is height.
const CY = -0.075 * FACE;
const B = 0.395 * FACE;
const T = 0.038 * FACE;
const A3 = 0.235 * FACE;
const A1W = 0.190 * FACE;
const CX3 = -0.305 * FACE;
const CX1 = 0.305 * FACE;

const HEADER_SOLID = boxSolid([[-0.50, 0.50, 0.420, 0.551]]);

function digitBoxes(): [number, number, number, number][] {
  const out: [number, number, number, number][] = [];
  const bar = (cx: number, cy: number, hx: number, hy: number): void => {
    out.push([cx - hx, cx + hx, cy - hy, cy + hy]);
  };
  // 3: top, middle and bottom bars with the two right-hand uprights
  bar(CX3, CY + B, A3, T);
  bar(CX3, CY, A3, T);
  bar(CX3, CY - B, A3, T);
  bar(CX3 + A3 - T, CY + B * 0.5, T, B * 0.5 - T * 0.15);
  bar(CX3 + A3 - T, CY - B * 0.5, T, B * 0.5 - T * 0.15);
  // 1: upright stem, a flag at the top and a serif foot
  bar(CX1, CY, T, B);
  bar(CX1, CY - B + T * 0.4, A1W, T);
  bar(CX1 - A1W * 0.52, CY + B - T * 0.5, A1W * 0.52, T * 0.85);
  return out;
}
const DIGITS_SOLID = boxSolid(digitBoxes());

/** Fallback shape spec for a printed page part: the 2D projection of the same sheet and the same clock. */
function fallbackOf(color: Role, color2: Role, color3: Role, motion: Omit<ShapeSpec, 'color' | 'color2' | 'color3'>): ShapeSpec {
  return { ...motion, color, color2, color3, glow: 0 };
}

function build(fx: Fx<Param>) {
  const { size, pause, ripTime, dropTime, settle, jag, flutter, sweep, scraps } = fx.p as Record<Param, number>;
  const calm = fx.reduced === true;
  const S = size * Math.sqrt(fx.intensity);
  const D = DURATION;
  const ripStart = pause;
  const ripEnd = pause + ripTime;
  const landAt = ripEnd + dropTime;
  const exitStart = D - 0.34;
  const exitEnd = D - 0.08;
  const exitOf = (u: number): number => 1 - ease.inCubic(clamp01((u * D - exitStart) / (exitEnd - exitStart)));

  // ---- Page motion shared by the solid meshes (3D) and the painted fallbacks (2D projection).
  const phase = fx.rand.angle();
  const rollFreq = fx.rand.range(1.05, 1.75);
  const peelX = 0.02 * S;
  const sheetAway0 = -0.072 * S;
  const peelAway = 0.045 * S;
  const startHeight0 = 1.14 * S;
  const peelDrop = 0.02 * S;
  const startFallHeight = startHeight0 - peelDrop;
  const landHeight = 0.76 * S;
  const dropDist = startFallHeight - landHeight;
  const fallAway0 = sheetAway0 - peelAway;
  const drift = (0.35 + 0.90 * sweep) * S * (calm ? 0.28 : 1);
  const swayAmp = (calm ? 0.10 : 0.32) * flutter * S;
  const yawSweep = (0.48 + 0.38 * flutter) * (calm ? 0.25 : 1);
  const yawWob = (0.16 + 0.12 * flutter) * (calm ? 0.3 : 1);
  const rollAmp = -(0.85 + 0.60 * flutter) * (calm ? 0.22 : 1);
  const xLand = peelX + drift;
  const gravSpec = (2 * dropDist) / (dropTime * dropTime);

  const peelAt = (t: number): number => ease.inOut(clamp01((t - pause) / ripTime));
  const attached = (u: number) => {
    const p = peelAt(u * ripEnd);
    return {
      x: peelX * p,
      away: sheetAway0 - peelAway * p,
      height: startHeight0 - peelDrop * p,
      yaw: 0.16 * p,
      roll: -0.10 * p,
    };
  };
  const falling = (u: number) => {
    const e = ease.outCubic(u);
    const x = peelX + drift * e + swayAmp * Math.sin(Math.PI * 2 * 1.35 * u + phase) * Math.sin(Math.PI * u);
    const y = startFallHeight - dropDist * u * u;
    const away = fallAway0 - 0.02 * S * e;
    const yaw = 0.16 + yawSweep * e + yawWob * Math.sin(Math.PI * 2 * 1.1 * u + phase * 0.7) * Math.sin(Math.PI * u);
    const wave = Math.sin(Math.PI * 2 * rollFreq * u + phase) * Math.sin(Math.PI * u);
    const wave2 = Math.sin(Math.PI * 2 * (rollFreq + 0.75) * u + phase * 1.4) * Math.sin(Math.PI * u);
    const roll = -0.10 * (1 - u) + rollAmp * (wave + 0.28 * wave2);
    const fade = ease.inCubic(clamp01((u - 0.86) / 0.14));
    return { x, y, away, yaw, roll, fade };
  };

  const attachedMesh = {
    pos: (u: number): Vec3 => { const a = attached(u); return [a.x, a.away, a.height]; },
    rot: (u: number): number => attached(u).yaw,
    tilt: (u: number): number => -attached(u).roll,
    size: S,
  };
  const fallingMesh = {
    pos: (u: number): Vec3 => { const f = falling(u); return [f.x, f.away, startFallHeight]; },
    rot: (u: number): number => falling(u).yaw,
    tilt: (u: number): number => -falling(u).roll,
    size: S,
    gravity: gravSpec,
    erode: (u: number): number => falling(u).fade,
  };
  const attachedFlat = (u: number): Vec2 => { const a = attached(u); return [a.x, a.height]; };
  const fallingFlat = (u: number): Vec2 => { const f = falling(u); return [f.x, f.y]; };
  const fallingFlatW = (u: number): number => {
    const f = falling(u);
    return FACE * S * Math.max(0.28, Math.cos(f.yaw));
  };
  const attachedSpec = { at: 0, dur: ripEnd, pos: attachedFlat, size: FACE * S, rot: (u: number): number => attached(u).roll };
  const fallingSpec = {
    at: ripEnd, dur: dropTime, pos: fallingFlat, size: [fallingFlatW, FACE * S] as const,
    rot: (u: number): number => falling(u).roll,
    alpha: (u: number): number => 1 - falling(u).fade,
  };
  const paperP = { fold: calm ? 0.10 : 0.28 + 0.30 * flutter, phase };

  // ---- 1. Contact shadow under the standing calendar (part of the calendar object).
  fx.shape(disc, {
    name: 'calendar', space: 'ground', pos: [0, -0.02 * S, 0.006],
    size: [(u: number): number => 0.93 * S * exitOf(u), (u: number): number => 0.34 * S * exitOf(u)],
    color: 'dark', color2: 'dark', alpha: 0.42, glow: 0,
    p: { radius: 0.86, hole: -0.1, bloom: 0.5 },
  });

  // ---- 2. Soft contact shadow that follows the falling sheet across the floor.
  fx.shape(disc, {
    name: 'dust', space: 'ground', at: ripEnd, dur: dropTime,
    pos: (u: number): Vec3 => [falling(u).x, -0.06 * S, 0.004],
    size: [(u: number): number => (0.26 + 0.32 * u) * S, (u: number): number => (0.14 + 0.18 * u) * S],
    color: 'dark', color2: 'dark', alpha: (u: number) => 0.34 * (0.35 + 0.65 * u) * (1 - 0.6 * ease.inCubic(clamp01((u - 0.8) / 0.2))), glow: 0,
    p: { radius: 0.86, hole: -0.1, bloom: 0.45 },
  });

  // ---- 3. The calendar pad / board (solid slab in 3D, painted pad in 2D).
  fx.mesh({
    name: 'calendar', geometry: BOARD_SOLID, size: (u: number): number => S * exitOf(u), pos: [0, 0, 0],
    color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.55, emissive: 0.14,
    fallback: {
      shape: calendarBoard,
      spec: { color: 'secondary', color2: 'primary', color3: 'accent', size: (u: number): number => 1.02 * S * exitOf(u), pos: (u: number): Vec2 => [0, S * exitOf(u)], glow: 0.06 },
    },
  });

  // ---- 4. The next calendar leaf revealed beneath the torn page.
  const revealFrom = ripStart + ripTime * 0.30;
  const revealTo = ripEnd + 0.16;
  fx.shape(calendarNext, {
    name: 'nextPage', pos: (u: number): Vec3 => [0, 1.14 * S * exitOf(u), 0.056 * S * exitOf(u)],
    size: (u: number): number => 0.72 * S * exitOf(u), facing: 'upright',
    color: 'core', color2: 'accent', color3: 'primary', glow: 0.06,
    p: { reveal: (u: number): number => ease.smooth(clamp01((u * D - revealFrom) / (revealTo - revealFrom))) },
  });

  // ---- 5. The page: paper, header band and bold date, bound and then falling away.
  fx.mesh({
    name: 'page', geometry: SHEET_SOLID, ...attachedMesh, at: 0, dur: ripEnd,
    color: 'core', color2: 'secondary', color3: 'accent', rim: 0.32, emissive: 0.10,
    fallback: { shape: calendarPaper, spec: fallbackOf('core', 'secondary', 'accent', { ...attachedSpec, p: paperP }) },
  });
  fx.mesh({
    name: 'page', geometry: HEADER_SOLID, ...attachedMesh, at: 0, dur: ripEnd,
    color: 'accent', color2: 'primary', color3: 'core', rim: 0.45, emissive: 0.20,
    fallback: { shape: calendarHeader, spec: fallbackOf('accent', 'primary', 'core', attachedSpec) },
  });
  fx.mesh({
    name: 'page', geometry: DIGITS_SOLID, ...attachedMesh, at: 0, dur: ripEnd,
    color: 'primary', color2: 'secondary', color3: 'core', rim: 0.40, emissive: 0.16,
    fallback: { shape: calendarDigits, spec: fallbackOf('primary', 'secondary', 'core', attachedSpec) },
  });
  fx.mesh({
    name: 'page', geometry: SHEET_SOLID, ...fallingMesh, at: ripEnd, dur: dropTime,
    color: 'core', color2: 'secondary', color3: 'accent', rim: 0.32, emissive: 0.10,
    fallback: { shape: calendarPaper, spec: fallbackOf('core', 'secondary', 'accent', { ...fallingSpec, p: paperP }) },
  });
  fx.mesh({
    name: 'page', geometry: HEADER_SOLID, ...fallingMesh, at: ripEnd, dur: dropTime,
    color: 'accent', color2: 'primary', color3: 'core', rim: 0.45, emissive: 0.20,
    fallback: { shape: calendarHeader, spec: fallbackOf('accent', 'primary', 'core', fallingSpec) },
  });
  fx.mesh({
    name: 'page', geometry: DIGITS_SOLID, ...fallingMesh, at: ripEnd, dur: dropTime,
    color: 'primary', color2: 'secondary', color3: 'core', rim: 0.40, emissive: 0.16,
    fallback: { shape: calendarDigits, spec: fallbackOf('primary', 'secondary', 'core', fallingSpec) },
  });

  // ---- 6. Binding rail and loops, in front of the page's top edge.
  fx.mesh({
    name: 'binding', geometry: BINDING_SOLID, size: (u: number): number => S * exitOf(u), pos: [0, -0.123 * S, 0],
    color: 'accent', color2: 'primary', color3: 'core', rim: 0.75, emissive: 0.24,
    fallback: {
      shape: calendarBinding,
      spec: { color: 'accent', color2: 'primary', color3: 'core', size: (u: number): number => FACE * S * exitOf(u), pos: (u: number): Vec2 => [0, 1.88 * S * exitOf(u)], glow: 0.12 },
    },
  });

  // ---- 7. The rip line sweeping across the tear edge in space.
  const tearAmp = (0.026 + 0.022 * jag) * S;
  fx.ribbon({
    name: 'rip', at: ripStart, dur: ripTime, segments: 28,
    head: (u: number): number => ease.inOut(clamp01(u)),
    tail: 0,
    width: (u: number): number => 0.072 * S * (0.65 + 0.35 * Math.sin(Math.PI * clamp01(u))) * (1 - ease.inCubic(clamp01((u - 0.80) / 0.20))),
    taper: (s: number): number => 0.55 + 0.45 * Math.sin(Math.PI * s),
    color: ['primary', 'core', 'accent'], glow: 1,
    path: (s: number, u: number): Vec3 => {
      const p = peelAt(u * ripTime);
      const x = 0.58 * S - s * 1.16 * S;
      const slice = s;
      const y = (1.14 + 0.657 - 0.02 * p) * S + tearAmp * zig(slice * 6.5 + 0.35);
      const z = (0.172 + 0.020 * p) * S + 0.006 * S * Math.sin(Math.PI * s);
      return [x, y, z];
    },
  });

  // ---- 8. Landing ring on the floor where the sheet hits.
  fx.shape(ring, {
    name: 'dust', space: 'ground', at: landAt, dur: settle, pos: [xLand, -0.06 * S, 0.008],
    size: (u: number): number => (0.45 + 0.85 * ease.outCubic(u)) * S,
    color: 'primary', color2: 'secondary', alpha: (u: number): number => (1 - u) * (1 - u), glow: 0.35,
    p: { radius: 0.56, width: (u: number): number => 0.16 * (1 - u), bloom: 0.5 },
  });
  // ---- 9. Paper scraps torn loose: a shower off the tear line and a burst at the landing.
  const tearEmit = ripTime * 0.88;
  const tearCount = Math.max(2, Math.round(scraps * 0.70 * fx.intensity * (calm ? 0.5 : 1)));
  fx.field({
    name: 'scraps', at: pause, emit: tearEmit, dur: tearEmit + 0.80, count: tearCount, life: [0.42, 0.78],
    from3d: { shape: 'box', at: [0, 1.795 * S, 0.088 * S], w: 1.12 * S, h: 0.07 * S, d: 0.06 * S },
    sprite: 'square', size: [0.022 * S, 0.050 * S], aspect: [1.25, 2.4],
    spin: [-9, 9], tilt: 0.5, speed: [0.32 * S, 1.15 * S], gravity: 2.8, drag: 1.5,
    sizeOver: (u: number): number => 1 - u * u, color: ['core', 'accent', 'primary'], glow: 0.12,
  });
  const landEmit = settle * 0.20;
  const landCount = Math.max(2, Math.round(scraps * 0.90 * fx.intensity * (calm ? 0.5 : 1)));
  fx.field({
    name: 'scraps', at: landAt, emit: landEmit, dur: settle, count: landCount, life: [0.16, settle * 0.80],
    from3d: { shape: 'box', at: [xLand, 0.16 * S, 0.08 * S], w: 0.44 * S, h: 0.14 * S, d: 0.16 * S },
    sprite: 'square', size: [0.026 * S, 0.062 * S], aspect: [1.2, 2.2],
    spin: [-10, 10], tilt: 0.4, speed: [0.60 * S, 2.00 * S], gravity: 3.6, drag: 1.7,
    sizeOver: (u: number): number => 1 - u * u, color: ['core', 'primary', 'accent'], glow: 0.10,
  });

  // ---- 10. Puff of dust kicked up at the landing.
  const puffEmit = settle * 0.28;
  const puffCount = Math.max(3, Math.round((11 + 8 * flutter) * fx.intensity * (calm ? 0.5 : 1)));
  fx.field({
    name: 'dust', at: landAt, emit: puffEmit, dur: settle, count: puffCount, life: [0.14, settle * 0.72],
    from3d: { shape: 'box', at: [xLand, 0.20 * S, 0.07 * S], w: 0.52 * S, h: 0.08 * S, d: 0.24 * S },
    sprite: 'puff', size: [0.08 * S, 0.16 * S], aspect: [0.95, 1.15],
    tilt: 0.25, speed: [0.50 * S, 1.40 * S], gravity: 0.7, drag: 2.4,
    sizeOver: (u: number): number => 0.65 + 0.85 * u, alphaOver: (u: number): number => (1 - u) * (1 - u),
    color: ['secondary', 'primary', 'accent'], glow: 0.15,
  });

  // ---- Timing cues.
  fx.feel({ at: landAt, shake: 0.05 });
  fx.sound('whoosh', { at: pause, volume: 0.22, pitch: 1.45 });
  fx.sound('pop', { at: ripEnd, volume: 0.26, pitch: 1.7 });
  fx.sound('hit', { at: landAt, volume: 0.15, pitch: 0.9 });
}

export default defineEffect({
  id: 'celebration.calendar-page-rip',
  category: 'celebration',
  title: 'Calendar page rip',
  use: 'Play over a standing calendar when the old sheet tears loose from the binding and flutters away at New Year.',
  find: {
    en: ['calendar page rips away', 'rip calendar page off', 'tear off calendar sheet', 'calendar page flutters down', 'old year page tears loose'],
    zh: ['日历撕页', '撕下日历页', '旧页飘落', '跨年撕日历'],
  },
  events: ['scene.change', 'level.start'],
  timing: 'once', duration: DURATION, extent: 1.7, extentMax: 2.6, center: [0.45, 0.65],
  kind: 'peel', objects: ['calendar', 'binding', 'nextPage'],
  params: {
    size: { default: 1, min: 0.72, max: 1.32, about: 'Scale of the standing calendar and its page.' },
    pause: { default: 0.16, min: 0, max: 0.24, about: 'Seconds the page hangs still before the tear starts; 0 starts at once.' },
    ripTime: { default: 0.46, min: 0.32, max: 0.56, about: 'Seconds the rip line takes to run across the binding.' },
    dropTime: { default: 0.6, min: 0.42, max: 0.66, about: 'Seconds the loose page takes to flutter to the floor.' },
    settle: { default: 0.28, min: 0.2, max: 0.34, about: 'Seconds the landing dust and scraps linger.' },
    jag: { default: 0.6, min: 0.15, max: 1, about: 'Jaggedness of the torn edge and the rip line.' },
    flutter: { default: 0.65, min: 0.2, max: 1, about: 'How wildly the page rolls, sways and yaws as it falls.' },
    sweep: { default: 0.85, min: 0.4, max: 1.25, about: 'Distance the loose page drifts sideways from the calendar.' },
    scraps: { default: 20, min: 6, max: 36, about: 'How many paper scraps tear loose and scatter.' },
  },
  variants: {
    quick: { about: 'A fast, snappy tear with a short drop and only a few scraps.', params: { pause: 0.02, ripTime: 0.32, dropTime: 0.44, settle: 0.2, flutter: 0.35, sweep: 0.55, scraps: 8 } },
    slow: { about: 'A long lazy tear and a wide fluttering drift with a shower of scraps.', params: { pause: 0.12, ripTime: 0.56, dropTime: 0.66, settle: 0.34, flutter: 1, sweep: 1.15, scraps: 34, jag: 0.9 } },
    pocket: { about: 'A small pocket calendar with a cool blue palette and a neat quick flick.', colors: ['#2b4c7e', '#6aaed6', '#f2f6f0', '#fff0c2'], params: { size: 0.74, pause: 0.08, ripTime: 0.4, dropTime: 0.52, settle: 0.24, flutter: 0.45, sweep: 0.45, scraps: 9 } },
  },
  build,
});
