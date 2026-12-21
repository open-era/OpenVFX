import { clamp01, defineEffect, ease, fade, TAU } from '../../core/index.ts';
import type { Fx, Vec3 } from '../../core/index.ts';
import { bulbLit, causticPool, glassCatch, lensFlare } from '../../shapes/spot-bulb.ts';

type Params = 'bulbSize' | 'reach' | 'swing' | 'spotSize' | 'beamWidth' | 'motes' | 'poolSize' | 'pulse';

// Two seconds: exact whole steps in toon (30 at 15 fps) and pixel (24 at 12 fps), so the loop closes cleanly.
const PERIOD = 2;
const RELEASE = 0.6;
// Bulb local coordinates, before size: neck at the socket, pear-shaped glass globe centred at GLOBE_H.
const GLOBE_H = 1.02;
const GLOBE_R = 0.52;
// Projector head pivot height and barrel length, before scale.
const HEAD_LEN = 0.62;
const HEAD_H = 0.88;
// How far the projector stands in front of the bulb (toward the viewer); negative away = in front.
const PROJ_AWAY = -0.48;

const GLASS_PROFILE: [number, number][] = [
  [0.16, 0.28], [0.19, 0.36], [0.32, 0.46], [0.44, 0.60], [0.51, 0.80], [0.52, 1.02],
  [0.49, 1.18], [0.41, 1.32], [0.29, 1.43], [0.15, 1.50], [0, 1.52],
];
const SOCKET_PROFILE: [number, number][] = [
  [0.27, 0], [0.28, 0.04], [0.26, 0.08], [0.23, 0.10], [0.23, 0.24], [0.20, 0.30], [0.16, 0.33], [0, 0.33],
];
const HEAD_PROFILE: [number, number][] = [
  [0, 0], [0.15, 0], [0.21, 0.05], [0.24, 0.14], [0.24, 0.34], [0.29, 0.41], [0.32, 0.46], [0.32, 0.56],
  [0.25, 0.60], [0, 0.60],
];
const STAND_PROFILE: [number, number][] = [
  [0.30, 0], [0.32, 0.04], [0.30, 0.07], [0.12, 0.09], [0.065, 0.11], [0.058, 0.80], [0.13, 0.86], [0.14, 0.88],
  [0, 0.88],
];

/** Clean closing by size, reaching nothing well before the release ends (no flat-theme ghost). */
const closeShut = (e: number): number => 1 - ease.in(clamp01(e / 0.36));
/** The ribbons also fade their coverage shut so no zero-width band lingers to the last frame. */
const closeShutAlpha = (e: number): number => 1 - ease.in(clamp01(e / 0.26));

/** View coordinates from ground-local [right, away, height]: [right, height, toward the viewer]. */
const toView = (g: readonly [number, number, number]): [number, number, number] => [g[0], g[2], -g[1]];

function make(fx: Fx<Params>, calm: boolean): void {
  const p = fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const swing = calm ? p.swing * 0.3 : p.swing;
  const pulseDepth = calm ? p.pulse * 0.4 : p.pulse;

  const S = p.bulbSize * k;
  const R = GLOBE_R * S;
  const C: [number, number, number] = [0, GLOBE_H * S, 0];
  const Pg: [number, number, number] = [-p.reach * k, PROJ_AWAY * p.reach * k, HEAD_H * k];
  const Pv = toView(Pg);
  const Cg: [number, number, number] = [0, 0, GLOBE_H * S];

  const phase0 = fx.rand.range(0, TAU);
  const phasePool = fx.rand.range(0, TAU);
  const beat = (u: number): number => 1 - pulseDepth * (0.5 - 0.5 * Math.cos(TAU * u + phase0));

  // Base aim direction from the projector pivot to the bulb centre, in ground and view axes.
  const bx = Cg[0] - Pg[0], by = Cg[1] - Pg[1], bz = Cg[2] - Pg[2];
  const blen = Math.hypot(bx, by, bz) || 1;
  const baseG: [number, number, number] = [bx / blen, by / blen, bz / blen];
  const baseV: [number, number, number] = [baseG[0], baseG[2], -baseG[1]];

  // Aim at layer time u: the head yaws about the vertical axis by the swing, sweeping the spot across the glass.
  const aim = (u: number) => {
    const turn = swing * Math.sin(TAU * u + phase0);
    const c = Math.cos(turn), s = Math.sin(turn);
    const gx = baseG[0] * c - baseG[1] * s;
    const gy = baseG[0] * s + baseG[1] * c;
    const gz = baseG[2];
    return {
      v: [gx, gz, -gy] as [number, number, number],
      rot: Math.atan2(gy, gx),
      tilt: Math.acos(Math.max(-1, Math.min(1, gz))),
    };
  };
  const lensAt = (u: number): Vec3 => {
    const d = aim(u).v;
    return [Pv[0] + d[0] * HEAD_LEN * k, Pv[1] + d[1] * HEAD_LEN * k, Pv[2] + d[2] * HEAD_LEN * k];
  };
  const hitAt = (u: number, out: number): Vec3 => {
    const d = aim(u).v;
    return [C[0] - d[0] * (R + out), C[1] - d[1] * (R + out), C[2] - d[2] * (R + out)];
  };

  // ---- 1. The glass bulb (object): solid lathe envelope and its screw socket, standing on the floor at origin.
  fx.mesh({
    name: 'bulb', geometry: { kind: 'lathe', profile: GLASS_PROFILE, segments: 20 }, size: S, pos: [0, 0, 0],
    color: 'primary', color2: 'secondary', color3: 'core',
    rim: 0.62, emissive: soft ? 0.42 : 0.22, fallback: 'none', close: { size: closeShut },
  });
  fx.mesh({
    name: 'bulb', geometry: { kind: 'lathe', profile: SOCKET_PROFILE, segments: 14 }, size: S, pos: [0, 0, 0],
    color: 'secondary', color2: 'accent', color3: 'core',
    rim: 0.55, emissive: soft ? 0.18 : 0.1, fallback: 'none', close: { size: closeShut },
  });

  // ---- 2. The projector (object): floor stand and the tilted head that yaws to sweep the beam.
  fx.mesh({
    name: 'projector', geometry: { kind: 'lathe', profile: STAND_PROFILE, segments: 14 }, size: k,
    pos: [-p.reach * k, PROJ_AWAY * p.reach * k, 0],
    color: 'secondary', color2: 'primary', color3: 'accent',
    rim: 0.5, emissive: soft ? 0.2 : 0.1, fallback: 'none', close: { size: closeShut },
  });
  fx.mesh({
    name: 'projector', geometry: { kind: 'lathe', profile: HEAD_PROFILE, segments: 16 }, size: k,
    pos: [-p.reach * k, PROJ_AWAY * p.reach * k, HEAD_H * k],
    rot: (u) => aim(u).rot, tilt: (u) => aim(u).tilt,
    color: 'secondary', color2: 'primary', color3: 'accent',
    rim: 0.68, emissive: soft ? 0.32 : 0.16, fallback: 'none', close: { size: closeShut },
  });
  fx.shape(lensFlare, {
    name: 'projector', pos: (u) => lensAt(u),
    size: (u) => 0.36 * k * (0.82 + 0.26 * beat(u)),
    color: 'core', color2: 'primary', color3: 'accent',
    glow: soft ? 0.62 : 0.18,
    p: {
      radius: 0.46, arm: 0.9, thin: 0.085, bloom: soft ? 1 : 0.35,
      gain: soft ? (u: number) => 0.62 + 0.38 * beat(u) : 1,
    },
    close: { size: closeShut },
  });

  // ---- 3. The beam shaft: a wide outer cone and a hot inner core from the lens to the glass, in space.
  const beamFull = 2 * p.beamWidth * k;
  const beamPath = (s: number, u: number): Vec3 => {
    const a = lensAt(u);
    const b = hitAt(u, -0.02 * R);
    return [a[0] + (b[0] - a[0]) * s, a[1] + (b[1] - a[1]) * s, a[2] + (b[2] - a[2]) * s];
  };
  fx.ribbon({
    name: 'beam', path: beamPath, segments: 10,
    width: (u) => beamFull * (0.90 + 0.20 * beat(u)),
    taper: (s) => 0.14 + 0.86 * s,
    color: ['primary', 'accent', 'secondary'], alpha: 1, glow: soft ? 0.72 : 0.15,
    close: { size: closeShut, alpha: closeShutAlpha },
  });
  fx.ribbon({
    name: 'beam', path: beamPath, segments: 10,
    width: (u) => beamFull * 0.42 * (0.92 + 0.16 * beat(u)),
    taper: (s) => 0.10 + 0.70 * s,
    color: ['core', 'primary', 'accent'], alpha: 1, glow: soft ? 0.9 : 0.35,
    close: { size: closeShut, alpha: closeShutAlpha },
  });

  // ---- 4. The caught light on the glass: hot patch on the projector-facing side and a lit rim and ring
  // wrapped around the bulb, both moving with the swing of the beam.
  fx.shape(glassCatch, {
    name: 'catch', pos: (u) => hitAt(u, 0.018),
    facing: [-baseV[0], -baseV[1], -baseV[2]] as Vec3,
    size: R * 1.05,
    color: 'core', color2: 'primary', color3: 'secondary',
    glow: soft ? 0.78 : 0.16,
    p: {
      core: 0.42 * p.spotSize, glow: 0.18, bloom: soft ? 1 : 0.35,
      gain: soft ? (u: number) => 0.72 + 0.28 * beat(u) : 1,
    },
    close: { size: closeShut },
  });
  const litTurn = Math.atan2(Pv[1] - C[1], Pv[0] - C[0]);
  fx.shape(bulbLit, {
    name: 'catch', pos: [0, GLOBE_H * S, 0],
    size: R * 1.1,
    color: 'core', color2: 'primary', color3: 'accent',
    glow: soft ? 0.72 : 0.15,
    p: {
      turn: litTurn, span: 0.25, glass: 0.8, band: 0.085, ring: 0.52, rband: 0.06,
      gain: soft ? (u: number) => 0.72 + 0.28 * beat(u) : 1,
    },
    close: { size: closeShut },
  });

  // ---- 5. Caustic light pool thrown on the floor to the right of the bulb.
  const poolW = p.poolSize * 0.95 * k;
  fx.shape(causticPool, {
    name: 'floorPool', space: 'ground', pos: [0.16 * k, 0.02 * k, 0.008 * k],
    size: [(u) => poolW * (0.93 + 0.10 * beat(u)), (u) => poolW * 0.70 * (0.93 + 0.10 * beat(u))],
    color: 'primary', color2: 'accent', color3: 'secondary',
    glow: soft ? 0.55 : 0.12,
    p: {
      pool: 0.86, ripple: 0.5, phase: (u) => phasePool + TAU * u,
      bloom: soft ? 1 : 0.35,
      gain: soft ? (u: number) => 0.72 + 0.28 * beat(u) : 1,
    },
    close: { size: closeShut },
  });

  // ---- 6. Dust motes hanging in the beam, emitted in a 3D cone from the lens and slowly settling.
  const lens0: Vec3 = [Pv[0] + baseV[0] * HEAD_LEN * k, Pv[1] + baseV[1] * HEAD_LEN * k, Pv[2] + baseV[2] * HEAD_LEN * k];
  const beamLen = Math.max(0.16, blen - HEAD_LEN * k - R * 0.92);
  fx.field({
    name: 'motes', sprite: 'mote', rate: (p.motes * fx.intensity) / 0.75,
    life: [0.5, 1.0],
    from3d: { shape: 'cone', at: lens0, r: p.beamWidth * 1.05 * k, h: beamLen },
    dir: Math.atan2(baseV[1], baseV[0]), tilt: Math.asin(Math.max(-1, Math.min(1, baseV[2]))), spread: 0.14,
    speed: [0.08, 0.42], gravity: 0.8, drag: 0.5,
    flow: { strength: 0.14, scale: 0.45, scroll: 0.8, z: 0.05 },
    size: [0.024 * k, 0.05 * k], rot: [0, TAU], spin: [-1.5, 1.5],
    color: ['core', 'primary', 'accent'],
    alphaOver: fade(0.12, 0.32), glow: 0.78,
    close: { size: closeShut },
  });

  fx.sound('hum', { loop: true, volume: 0.34, pitch: 1.08 });
}

export default defineEffect({
  id: 'light.projector-bulb',
  title: 'Spotlight on a glass bulb',
  category: 'light',
  use: 'Place the glass bulb on the floor at the play point so a projector spotlight from the left sweeps its beam across the glass, catching the bulb and throwing a caustic pool.',
  find: {
    en: ['projector spotlight on glass bulb', 'spotlight catching glass bulb', 'projector beam on bulb', 'stage spotlight glass bulb', 'screen projector spot on bulb'],
    zh: ['投影仪聚光灯照在玻璃灯泡上', '聚光灯照玻璃灯泡', '投影光束打在灯泡上', '舞台聚光灯玻璃灯泡'],
  },
  events: ['ambient.dust'],
  kind: 'lightcast',
  objects: ['bulb', 'projector'],
  timing: 'loop',
  duration: PERIOD,
  attack: 0,
  release: RELEASE,
  extent: 1.74,
  extentMax: 2.1,
  center: [-0.62, 0.78],
  params: {
    bulbSize: { default: 1, min: 0.82, max: 1.22, about: 'Scale of the glass bulb and its socket.' },
    reach: { default: 1.95, min: 1.55, max: 2.35, about: 'Distance of the projector stand from the bulb.' },
    swing: { default: 0.085, min: 0.02, max: 0.17, about: 'How far the beam sweeps across the glass each cycle, in radians.' },
    spotSize: { default: 0.85, min: 0.55, max: 1.05, about: 'Size of the caught spotlight patch and ring on the glass.' },
    beamWidth: { default: 0.26, min: 0.14, max: 0.44, about: 'Half-width of the beam shaft where it reaches the bulb.' },
    motes: { default: 80, min: 24, max: 220, about: 'How many dust motes hang in the beam.' },
    poolSize: { default: 1, min: 0.68, max: 1.32, about: 'Half-width of the caustic light pool on the floor.' },
    pulse: { default: 0.32, min: 0.05, max: 0.6, about: 'How much the beam, lens and light pool breathe each cycle.' },
  },
  variants: {
    stage: {
      about: 'A big warm theatre spot pours a wide beam onto a full-size bulb with thick dust.',
      colors: ['#ffd27a', '#ff8a3d', '#fff3d6', '#ffffff'],
      params: { bulbSize: 1.14, reach: 2.15, beamWidth: 0.4, spotSize: 0.98, motes: 210, poolSize: 1.22, swing: 0.12, pulse: 0.45 },
    },
    desk: {
      about: 'A small close desk projector catches a compact bulb with a tight, steady spot.',
      colors: ['#9fe6c8', '#2d8c78', '#f2fff4', '#ffffff'],
      params: { bulbSize: 0.84, reach: 1.6, beamWidth: 0.16, spotSize: 0.66, motes: 34, poolSize: 0.72, swing: 0.035, pulse: 0.1 },
    },
    sweep: {
      about: 'A cool blue beam swings far across the glass while bright dust streams through it.',
      colors: ['#7fd8ff', '#2b6dff', '#e8fbff', '#ffffff'],
      params: { swing: 0.165, motes: 220, beamWidth: 0.38, spotSize: 0.92, reach: 2.3, pulse: 0.52 }, speed: 1.3,
    },
    quiet: {
      about: 'A dim, almost still beam with a soft glow and only a few drifting motes.',
      colors: ['#f4c9ff', '#7a52b3', '#fff0ff', '#ffffff'],
      params: { pulse: 0.08, swing: 0.03, motes: 30, beamWidth: 0.2, spotSize: 0.7, poolSize: 0.85 }, speed: 0.7,
    },
  },
  build: (fx) => make(fx, false),
  reduced: (fx) => make(fx, true),
});
