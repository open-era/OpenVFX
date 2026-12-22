import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx, Role, Vec2 } from '../../core/index.ts';
import { disc, ring } from '../../shapes/basic.ts';

type Param = 'sofaSize' | 'bulk' | 'flyTime' | 'stagger' | 'arc' | 'tumble' | 'dust' | 'gleam';

// Total play in seconds: the panels fly in and lock, the sofa holds for a beat, then folds away cleanly.
const D = 2.5;
// Closing shrink window at the end, kept inside the play so the last frame is empty.
const OUT = 0.44;
// Time of the very first panel launch, in seconds.
const FIRST = 0.02;

interface PanelPlan {
  name: 'base' | 'seat' | 'back' | 'arms';
  geometry: { kind: 'extrude'; outline: Vec2[]; depth: number; bevel: number };
  fin: readonly [number, number, number];
  off: readonly [number, number, number];
  order: number;
  tiltK: number;
  yawK: number;
  arcK: number;
  color: Role;
  color2: Role;
  color3: Role;
  rim: number;
  emissive: number;
}

/** A closed rounded-rectangle outline centred on the origin, [right, up], with `segs` steps per corner. */
function roundedOutline(w: number, h: number, r: number, segs: number): Vec2[] {
  const hw = w / 2;
  const hh = h / 2;
  const rr = Math.min(r, hw, hh);
  const pts: Vec2[] = [];
  const corners: readonly (readonly [number, number, number])[] = [
    [hw - rr, hh - rr, 0],
    [-(hw - rr), hh - rr, Math.PI / 2],
    [-(hw - rr), -(hh - rr), Math.PI],
    [hw - rr, -(hh - rr), Math.PI * 1.5],
  ];
  for (const [cx, cy, a0] of corners) {
    for (let i = 0; i <= segs; i += 1) {
      const a = a0 + (i / segs) * (Math.PI / 2);
      pts.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]);
    }
  }
  return pts;
}

/** Shared body of the normal and the reduced-motion builds; `calm` softens the flight arcs and tumble. */
function make(fx: Fx<Param>, calm: boolean): void {
  const { sofaSize, bulk, flyTime, stagger, arc, tumble, dust, gleam } = fx.p;
  const soft = fx.look.edge > 0.2;
  const n = fx.intensity;
  const S = sofaSize;
  const B = bulk;
  const motion = calm ? 0.35 : 1;

  // ---- Sofa dimensions in effect units at scale 1: a wide three-seat modular sofa built from seven panels.
  const T = 0.34 * B; // seat cushion thickness (height)
  const HB = 1.12; // back panel height, standing from the floor
  const DB = 0.24 * B; // back panel thickness (away)
  const WA = 0.28 * B; // arm panel thickness (right)
  const HA = 0.74; // arm panel height
  const BASE_H = 0.16; // plinth height
  const BASE_W = 2.06; // plinth spans between the arms
  const BASE_D = 0.88; // plinth and arm depth (away)
  const Z0 = -0.58; // front edge of the sofa in away
  const SEAT_W = 1.0; // one seat or back cushion width
  const SEAT_D = 0.86; // seat cushion depth
  const GAP = 0.06; // gap between the two seat cushions
  const HALF = (SEAT_W + GAP) / 2; // seat column centre, 0.53
  const OUTER = HALF + SEAT_W / 2; // inner face of the arms, 1.03
  const MID_Z = Z0 + BASE_D / 2; // centre of the plinth and arms in away
  const SEAT_Z = Z0 + SEAT_D / 2;
  const BACK_Z = Z0 + BASE_D + DB / 2;
  const SEAT_Y = BASE_H + T / 2;

  // ---- Geometry of the seven panels, each an extruded rounded cushion.
  const baseGeo = { kind: 'extrude' as const, outline: roundedOutline(BASE_W, BASE_H, 0.055, 2), depth: BASE_D, bevel: 0.02 };
  const seatGeo = {
    kind: 'extrude' as const,
    outline: roundedOutline(SEAT_W, T, Math.min(0.13, T * 0.42), 2),
    depth: SEAT_D,
    bevel: Math.min(0.055, T * 0.16),
  };
  const backGeo = {
    kind: 'extrude' as const,
    outline: roundedOutline(SEAT_W, HB, 0.15, 2),
    depth: DB,
    bevel: Math.min(0.06, DB * 0.23),
  };
  const armGeo = {
    kind: 'extrude' as const,
    outline: roundedOutline(WA, HA, Math.min(0.11, WA * 0.4), 2),
    depth: BASE_D,
    bevel: Math.min(0.055, WA * 0.18),
  };

  const panels: PanelPlan[] = [
    // Back panels stand behind the plinth, arms close the sides, the plinth lands first, the cushions settle last.
    { name: 'back', geometry: backGeo, fin: [-HALF, BACK_Z, HB / 2], off: [-0.52, 0.22, 0.62], order: 5, tiltK: 0.75, yawK: -0.5, arcK: 0.8, color: 'secondary', color2: 'primary', color3: 'core', rim: 0.62, emissive: soft ? 0.1 : 0.02 },
    { name: 'back', geometry: backGeo, fin: [HALF, BACK_Z, HB / 2], off: [0.52, 0.22, 0.62], order: 6, tiltK: -0.75, yawK: 0.5, arcK: 0.8, color: 'secondary', color2: 'primary', color3: 'core', rim: 0.62, emissive: soft ? 0.1 : 0.02 },
    { name: 'arms', geometry: armGeo, fin: [-(OUTER + WA / 2), MID_Z, HA / 2], off: [-0.55, -0.1, 0.7], order: 1, tiltK: 1.0, yawK: 0.7, arcK: 0.85, color: 'accent', color2: 'primary', color3: 'core', rim: 0.55, emissive: soft ? 0.09 : 0.02 },
    { name: 'arms', geometry: armGeo, fin: [OUTER + WA / 2, MID_Z, HA / 2], off: [0.55, -0.1, 0.7], order: 2, tiltK: -1.0, yawK: -0.7, arcK: 0.85, color: 'accent', color2: 'primary', color3: 'core', rim: 0.55, emissive: soft ? 0.09 : 0.02 },
    { name: 'base', geometry: baseGeo, fin: [0, MID_Z, BASE_H / 2], off: [0, -0.55, 0.22], order: 0, tiltK: 0.45, yawK: 0.6, arcK: 0.25, color: 'accent', color2: 'secondary', color3: 'core', rim: 0.5, emissive: soft ? 0.08 : 0.02 },
    { name: 'seat', geometry: seatGeo, fin: [-HALF, SEAT_Z, SEAT_Y], off: [-0.62, -0.38, 0.55], order: 3, tiltK: -0.9, yawK: 0.55, arcK: 0.85, color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.6, emissive: soft ? 0.09 : 0.02 },
    { name: 'seat', geometry: seatGeo, fin: [HALF, SEAT_Z, SEAT_Y], off: [0.62, -0.38, 0.55], order: 4, tiltK: 0.9, yawK: -0.55, arcK: 0.85, color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.6, emissive: soft ? 0.09 : 0.02 },
  ];

  // Seeds vary the launch scatter, tilt and yaw a little from play to play without disturbing the finished sofa.
  const jit = panels.map(() => ({
    dx: fx.rand.range(-0.09, 0.09),
    dz: fx.rand.range(-0.07, 0.07),
    dy: fx.rand.range(-0.08, 0.1),
    dt: fx.rand.range(-0.14, 0.14),
    dw: fx.rand.range(-0.18, 0.18),
  }));

  const tOf = (u: number): number => u * D;
  const outAt = D - OUT;
  // Assembly shrink at the end: every panel and its marks vanish in place before the play ends.
  const out = (u: number): number => 1 - ease.in(clamp01((tOf(u) - outAt) / (OUT - 0.06)));
  const firstLock = FIRST + flyTime;
  const lastLock = FIRST + 6 * stagger + flyTime;
  const lockAt = (order: number): number => FIRST + order * stagger + flyTime;
  const uOut = outAt / D;
  const uEnd = Math.min(0.995, (outAt + 0.34) / D);

  // ---- Contact shadow on the floor: a soft foot mark that grows as more panels lock into place.
  fx.shape(disc, {
    name: 'shadow',
    space: 'ground',
    pos: [0, -0.02 * S, 0.004],
    size: [
      (u) => 1.78 * S * (0.5 + 0.5 * ease.outCubic(clamp01(tOf(u) / Math.max(0.25, lastLock)))),
      (u) => 0.95 * S * (0.5 + 0.5 * ease.outCubic(clamp01(tOf(u) / Math.max(0.25, lastLock)))),
    ],
    color: 'dark',
    color2: 'dark',
    glow: 0,
    alpha: keys([0, 0], [0.06, 0.22], [firstLock / D, 0.3], [lastLock / D, 0.52], [uOut, 0.52], [uEnd, 0]),
    p: { radius: 0.85, hole: -1, bloom: 0 },
  });

  // ---- Completion ring rolling out across the floor as the last panel locks.
  fx.shape(ring, {
    name: 'ring',
    space: 'ground',
    at: lastLock,
    dur: 0.55,
    pos: [0, -0.02 * S, 0.012],
    size: [(u) => S * (1.3 + 0.85 * ease.outCubic(u)), (u) => S * (0.78 + 0.52 * ease.outCubic(u))],
    color: 'core',
    color2: 'accent',
    color3: 'primary',
    glow: soft ? 0.7 : 0.2,
    alpha: (u) => (soft ? keys([0, 0], [0.12, 1], [1, 0])(u) : keys([0, 0.25], [0.12, 1], [0.8, 0.55], [1, 0])(u)),
    p: { radius: 0.66, width: (u) => 0.13 * (1 - u) + 0.005, bloom: soft ? 0.9 : 0.15 },
  });

  // ---- The seven solid panels: each one flies in on an arc, tumbling, and locks into its seat in the sofa.
  panels.forEach((panel, i) => {
    const j = jit[i]!;
    const launch = FIRST + panel.order * stagger;
    const lockT = launch + flyTime;
    const fin = panel.fin;
    const off = panel.off;
    const tilt0 = tumble * panel.tiltK + j.dt;
    const yaw0 = tumble * panel.yawK + j.dw;
    const arcK = panel.arcK;
    const snapK = calm ? 0.5 : 1;
    fx.mesh({
      name: panel.name,
      geometry: panel.geometry,
      variation: 0,
      pos: (u) => {
        const t = tOf(u);
        const p = clamp01((t - launch) / flyTime);
        const k = 1 - ease.out(p);
        const hop = arc * arcK * Math.sin(Math.PI * p);
        return [
          (fin[0] + (off[0] + j.dx) * k) * S,
          (fin[1] + (off[1] + j.dz) * k) * S,
          (fin[2] + (off[2] + j.dy) * k + hop) * S,
        ] as const;
      },
      rot: (u) => {
        const p = clamp01((tOf(u) - launch) / (flyTime * 0.88));
        return (yaw0 + (calm ? 0 : 0.12 * Math.sin(p * Math.PI * 2))) * (1 - ease.outCubic(p)) * motion;
      },
      tilt: (u) => {
        const p = clamp01((tOf(u) - launch) / (flyTime * 0.88));
        return tilt0 * (1 - ease.outCubic(p)) * motion;
      },
      size: (u) => {
        const t = tOf(u);
        const dt = t - lockT;
        const snap = dt > 0 && dt < 0.16 ? Math.sin((dt / 0.16) * Math.PI) * 0.045 * snapK : 0;
        return S * out(u) * (1 + snap);
      },
      color: panel.color,
      color2: panel.color2,
      color3: panel.color3,
      rim: panel.rim,
      emissive: panel.emissive,
      fallback: 'none',
    });
  });

  // ---- Dust puffs kicked outward along the floor as the panels lock.
  const dustCount = Math.max(0, Math.round(dust * n));
  if (dustCount >= 1) {
    fx.field({
      name: 'dust',
      sprite: 'puff',
      space: 'ground',
      at: firstLock,
      emit: Math.max(0.1, lastLock - firstLock),
      count: dustCount,
      life: [0.34, 0.6],
      from: { shape: 'ring', r: 1.15 * S },
      speed: [0.35, 1.0],
      drag: 2.4,
      size: [0.075 * S, 0.165 * S],
      sizeOver: keys([0, 0.45], [0.28, 1], [1, 0]),
      alpha: soft ? 0.85 : 1,
      alphaOver: soft ? keys([0, 0], [0.1, 0.85], [1, 0]) : keys([0, 0.2], [0.1, 1], [0.7, 1], [1, 0]),
      color: ['secondary', 'primary'],
      glow: soft ? 0.12 : 0.02,
    });
  }

  // ---- Bright glints sparkle at the joints as each panel snaps home.
  const gleamCount = Math.max(0, Math.round(gleam * n));
  if (gleamCount >= 1) {
    fx.field({
      name: 'gleam',
      sprite: 'spark',
      at: firstLock,
      emit: Math.max(0.06, lastLock - firstLock),
      count: gleamCount,
      life: [0.26, 0.48],
      from3d: { shape: 'box', at: [0, 0.56 * S, -0.02 * S], w: 2.4 * S, h: 1.05 * S, d: 1.0 * S },
      speed: [0.12, 0.55],
      drag: 2.8,
      size: [0.032 * S, 0.075 * S],
      aspect: [1.3, 2.4],
      sizeOver: keys([0, 0.4], [0.22, 1], [1, 0.2]),
      alphaOver: keys([0, 0], [0.15, 0.95], [0.7, 0.8], [1, 0]),
      spin: calm ? 0 : [-2.2, 2.2],
      color: ['core', 'accent', 'primary'],
      glow: soft ? 0.95 : 0.4,
    });
  }

  fx.feel({ at: lastLock, shake: calm ? 0 : 0.05, zoom: calm ? 0 : 0.02 });
  fx.signal('locked', lastLock);
  fx.sound('whoosh', { at: FIRST, volume: 0.5, pitch: 0.9 });
  for (let order = 0; order < 7; order += 1) {
    fx.sound('click', { at: lockAt(order), volume: 0.2 + 0.02 * order, pitch: 0.92 + 0.035 * order });
  }
  fx.sound('sparkle', { at: lastLock + 0.04, volume: 0.45, pitch: 1.1 });
}

export default defineEffect({
  id: 'ambient.couch-panels-fly-in',
  title: 'Couch panels fly into place',
  category: 'ambient',
  use: 'Place on the floor where a modular sofa assembles itself: seven flat panels fly in from around the spot and lock together into the seat, back and arms.',
  find: {
    en: ['couch panels flying into place', 'sofa panels assemble', 'modular couch assembling', 'couch panels snap together', 'sofa builds itself', 'flat pack sofa flying in'],
    zh: ['沙发面板飞入就位', '模块沙发拼装', '沙发面板飞合', '沙发组装飞入', '面板飞成沙发'],
  },
  events: ['spawn', 'item.drop'],
  timing: 'once',
  duration: D,
  extent: 2.3,
  extentMax: 2.9,
  center: [0, 1.05],
  kind: 'debris',
  objects: [],
  params: {
    sofaSize: { default: 1, min: 0.85, max: 1.2, about: 'Overall size of the sofa and its flying panels.' },
    bulk: { default: 1, min: 0.72, max: 1.4, about: 'Thickness and chunkiness of the cushions relative to the frame.' },
    flyTime: { default: 0.85, min: 0.5, max: 0.95, about: 'Seconds each panel takes to fly into place.' },
    stagger: { default: 0.09, min: 0, max: 0.14, about: 'Seconds between consecutive panels launching: 0 sends them all at once.' },
    arc: { default: 0.55, min: 0.1, max: 1.05, about: 'Height in units each panel arcs up while flying in.' },
    tumble: { default: 0.9, min: 0.25, max: 1.65, about: 'How far each panel tilts and turns while in flight.' },
    dust: { default: 22, min: 0, max: 44, about: 'Number of floor dust puffs kicked out as the panels lock: 0 for none.' },
    gleam: { default: 12, min: 0, max: 24, about: 'Number of bright glints sparkling as each panel locks: 0 for none.' },
  },
  variants: {
    quick: {
      about: 'A fast, brisk delivery with short hops and little tumbling.',
      params: { flyTime: 0.52, stagger: 0.04, arc: 0.22, tumble: 0.35, dust: 12, gleam: 8 },
    },
    acrobatic: {
      about: 'Panels arc high and tumble wildly through the air before locking together.',
      params: { arc: 1.0, tumble: 1.6, flyTime: 0.9, stagger: 0.1, dust: 34, gleam: 20 },
    },
    plush: {
      about: 'A deep, chunky sofa in warm terracotta with a low gentle landing and plenty of dust.',
      colors: ['#c8643c', '#6e2f24', '#ffd27a', '#fff3dc'],
      params: { bulk: 1.38, arc: 0.3, tumble: 0.45, flyTime: 0.85, dust: 30, gleam: 18 },
    },
    mini: {
      about: 'A compact loveseat-sized delivery that barely lifts off the floor.',
      params: { sofaSize: 0.86, arc: 0.18, tumble: 0.4, flyTime: 0.62, stagger: 0.05, dust: 10, gleam: 6 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
