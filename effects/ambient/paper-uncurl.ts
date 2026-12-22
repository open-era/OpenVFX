import { defineEffect, ease, TAU } from '../../core/index.ts';
import type { Fx, Vec2, Vec3 } from '../../core/index.ts';
import { uncurl } from '../../shapes/paper-uncurl.ts';

type Controls = Record<'size' | 'span' | 'roll' | 'unwind' | 'lines' | 'nib' | 'bleach', number>;

const LIFT = 1.56;
const AWAY = (2 - Math.sqrt(3)) * LIFT;

const sheetPt = (x: number, y: number): Vec2 => [x + 0.065 * y, y + 0.075 * x];

function panelOutline(hw: number, y0: number, y1: number, midY: number): readonly Vec2[] {
  const c0 = sheetPt(-hw, y0);
  const c1 = sheetPt(hw, y0);
  const c2 = sheetPt(hw, y1);
  const c3 = sheetPt(-hw, y1);
  return [[c0[0], c0[1] - midY], [c1[0], c1[1] - midY], [c2[0], c2[1] - midY], [c3[0], c3[1] - midY]];
}

function emitScroll(fx: Fx<keyof Controls>, calm: boolean): void {
  const { size, span, roll, unwind, lines, nib, bleach } = fx.p;
  const lean = fx.rand.range(-0.16, 0.04);
  const smooth = (t: number) => ease.smooth(Math.min(1, Math.max(0, t)));
  const open = (u: number) => (calm ? 0.64 : 0) + (calm ? 0.36 : 1) * smooth(u / unwind);
  const radius = (u: number) => roll * Math.sqrt(Math.max(0, 1 - open(u)));
  const fade = (u: number) => smooth((u - bleach) / (0.79 - bleach));
  const fullScale = size * Math.pow(fx.intensity, 0.28);
  const intro = (u: number) => 0.78 + 0.22 * smooth(u / 0.12);
  const outro = (u: number) => 1 - smooth((u - 0.68 - 0.14 * bleach) / 0.215);
  const sc = (u: number) => fullScale * intro(u) * outro(u);
  const rot = (u: number) => lean + (calm ? 0 : 0.12 * (1 - open(u)));
  const dur = fx.duration;
  const planeZ = -AWAY;

  const place3d = (lx: number, ly: number, lz: number, u: number): Vec3 => {
    const [sx, sy] = sheetPt(lx, ly);
    const a = rot(u), c = Math.cos(a), sn = Math.sin(a), s = sc(u);
    return [(sx * c - sy * sn) * s, LIFT + (sx * sn + sy * c) * s, planeZ + lz * s];
  };
  const footAt = (lx: number, u: number) => {
    const op = open(u), t = lx / span;
    return 0.02 - 0.8 * op + 0.024 * t * t - 0.055 * t * (1 - op);
  };
  const timeForOpen = (target: number) => {
    if (open(0) >= target) return 0;
    let lo = 0, hi = unwind;
    for (let i = 0; i < 14; i++) {
      const mid = (lo + hi) * 0.5;
      if (open(mid) < target) lo = mid; else hi = mid;
    }
    return hi * dur;
  };

  const p = { span, open, radius, lines: Math.round(lines), nib, fade };
  const paperFallback = {
    shape: uncurl,
    spec: { size: sc, rot, glow: 0, color: 'primary' as const, color2: 'core' as const, color3: 'secondary' as const, p: { ...p, pass: 0 } },
  };

  // 1. Thick beveled 3D parchment backing panels growing as the scroll unrolls, handing off to one full sheet.
  const hw = span * 0.94;
  const unwindAt = unwind * dur;
  const stages: readonly [number, number, number][] = [
    [0.04, 0.24, 0],
    [-0.22, 0.44, 0.35],
    [-0.42, 0.58, 0.58],
    [-0.6, 0.69, 0.79],
  ];
  for (const [y0, y1, opNeed] of stages) {
    const at = Math.min(unwindAt - 0.04, timeForOpen(opNeed));
    const spanDur = Math.max(0.04, unwindAt - at);
    const midY = (y0 + y1) * 0.5;
    fx.mesh({
      name: 'paper', at, dur: spanDur,
      geometry: { kind: 'extrude' as const, depth: 0.072, bevel: 0.012, outline: panelOutline(hw, y0, y1, midY) },
      pos: [-midY * Math.sin(lean) * fullScale, AWAY, LIFT + midY * Math.cos(lean) * fullScale],
      size: u => sc((at + u * spanDur) / dur),
      tilt: u => -rot((at + u * spanDur) / dur),
      variation: 0, rot: 0, color: 'primary', color2: 'secondary', color3: 'core',
      emissive: 0, rim: 0.2,
      fallback: paperFallback,
    });
  }
  const fullDur = Math.max(0.1, dur - unwindAt);
  fx.mesh({
    name: 'paper', at: unwindAt, dur: fullDur,
    geometry: { kind: 'extrude' as const, depth: 0.072, bevel: 0.012, outline: panelOutline(hw, -0.75, 0.75, 0) },
    pos: [0, AWAY, LIFT],
    size: u => sc((unwindAt + u * fullDur) / dur),
    tilt: u => -rot((unwindAt + u * fullDur) / dur),
    variation: 0, rot: 0, color: 'primary', color2: 'secondary', color3: 'core',
    emissive: 0, rim: 0.2,
    fallback: paperFallback,
  });

  // 2. Depth-layered upright parchment face, embossed border and disappearing handwriting.
  const layer = (front: number) => ({
    pos: (u: number): Vec3 => [0, LIFT, planeZ + front * sc(u)], facing: 'upright' as const,
    size: sc, rot, glow: 0,
  });
  fx.shape(uncurl, { ...layer(0.042), name: 'paper', color: 'primary', color2: 'core', color3: 'secondary', p: { ...p, pass: 0 } });
  fx.shape(uncurl, { ...layer(0.052), name: 'border', color: 'accent', color2: 'secondary', p: { ...p, pass: 3 } });
  fx.shape(uncurl, { ...layer(0.062), name: 'writing', color: 'secondary', color2: 'accent', p: { ...p, pass: 1 } });

  // 3. True 3D rolled scroll cylinder (8 strips) and wound parchment spiral end caps on both ends.
  const drumStrips = 8;
  const rollW = span * 0.96;
  for (let k = 0; k < drumStrips; k++) {
    const theta = (k / drumStrips) * TAU;
    fx.ribbon({
      name: 'curl', dur, segments: 1,
      path: (s, u) => {
        const r = radius(u) * 0.72;
        const lx = -rollW + 2 * rollW * s;
        const ly = footAt(lx, u) + r * Math.sin(theta);
        const lz = radius(u) * 0.82 + r * Math.cos(theta) + 0.046;
        return place3d(lx, ly, lz, u);
      },
      width: u => 2 * radius(u) * 0.72 * Math.sin(Math.PI / drumStrips) * 1.18 * sc(u),
      taper: () => 1,
      color: 'accent', glow: 0,
      alpha: u => smooth(radius(u) / 0.03) * outro(u),
    });
  }
  for (const side of [-1, 1]) {
    const lx = side * rollW;
    fx.ribbon({
      name: 'curl', dur, segments: 20,
      path: (s, u) => {
        const r = radius(u) * 0.84;
        const theta = s * 3.8 * Math.PI + (1 - open(u)) * 3;
        const rad = r * (1 - 0.8 * s);
        const ly = footAt(lx, u) + rad * Math.sin(theta);
        const lz = radius(u) * 0.92 + rad * Math.cos(theta) + 0.046;
        return place3d(lx, ly, lz, u);
      },
      width: u => Math.max(0.008, radius(u) * 0.14) * sc(u),
      taper: () => 1,
      color: 'core', glow: 0,
      alpha: u => smooth(radius(u) / 0.03) * outro(u),
    });
  }
  fx.shape(uncurl, {
    pos: (u: number): Vec3 => [0, LIFT, planeZ + Math.max(0.068, radius(u) * 0.92 + 0.046) * sc(u)], facing: 'upright' as const,
    size: sc, rot, glow: 0, name: 'curl', color: 'accent', color2: 'secondary', color3: 'core', p: { ...p, pass: 2 },
  });
}

export default defineEffect({
  id: 'ambient.paper-uncurl',
  title: 'Paper uncurling with fading ink',
  category: 'ambient',
  use: 'Place over a completed objective to unroll a handwritten note whose ink vanishes line by line.',
  find: {
    en: ['paper uncurling with fading ink', 'scroll unrolling', 'disappearing handwriting', 'parchment unfurling', 'vanishing message'],
    zh: ['纸张展开墨迹渐隐', '卷轴展开', '字迹消失', '褪色的信纸', '羊皮纸展开'],
  },
  events: ['level.complete'],
  timing: 'once', duration: 2.4,
  center: [0, LIFT],
  extent: 2.15, extentMax: 2.85,
  kind: 'peel', objects: ['paper', 'border', 'curl'],
  params: {
    size: { default: 2, min: 1.25, max: 2.65, about: 'Half-size of the frame around the open note in units.' },
    span: { default: 0.64, min: 0.44, max: 0.78, about: 'Half-width of the sheet relative to its frame.' },
    roll: { default: 0.18, min: 0.1, max: 0.24, about: 'Initial radius of the rolled lip relative to the frame.' },
    unwind: { default: 0.55, min: 0.32, max: 0.67, about: 'Fraction of the play until the last curl lies flat.' },
    lines: { default: 5, min: 3, max: 7, about: 'Number of lines of handwriting across the sheet.' },
    nib: { default: 1, min: 0.65, max: 1.55, about: 'Thickness of the pen strokes.' },
    bleach: { default: 0.38, min: 0.23, max: 0.57, about: 'Fraction of the play before the ink begins to fade.' },
  },
  variants: {
    parchment: {
      about: 'A broad amber scroll unrolls slowly to reveal dense brown script.',
      colors: { primary: '#dda34a', secondary: '#753821', core: '#ffefba', accent: '#bd611c' },
      params: { span: 0.76, roll: 0.23, lines: 7, unwind: 0.65, bleach: 0.55 }, speed: 0.84,
    },
    slip: {
      about: 'A narrow slip opens quickly and loses its three bold lines almost at once.',
      params: { size: 1.52, span: 0.45, lines: 3, nib: 1.48, unwind: 0.33, bleach: 0.25 }, speed: 1.35,
    },
    blueprint: {
      about: 'A wide blue plan flattens early and holds its delicate lettering until the last moment.',
      colors: { primary: '#5aaeff', secondary: '#142858', core: '#b6e9ff', accent: '#3676ce' },
      params: { span: 0.77, roll: 0.12, nib: 0.78, unwind: 0.39, bleach: 0.57 },
    },
  },
  build(fx) {
    emitScroll(fx as Fx<keyof Controls>, false);
    fx.sound('sweep', { volume: 0.23, pitch: 1.24 });
  },
  reduced(fx) {
    emitScroll(fx as Fx<keyof Controls>, true);
    fx.sound('sweep', { volume: 0.23, pitch: 1.24 });
  },
});
