import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx, MeshSpec } from '../../core/index.ts';
import { glow, ring } from '../../shapes/basic.ts';
import { breachHole, moltenPool } from '../../shapes/sunken-barge-molten-iron.ts';

type Params = 'leaks' | 'flow' | 'droplets' | 'fall' | 'pool' | 'steam' | 'tilt' | 'sink' | 'warmth' | 'sway';

/** Seconds: the hull wakes, leaks molten iron into a growing pool, steams and cools, then is gone. */
const DUR = 4;
const TAU = Math.PI * 2;
const UP = Math.PI / 2;
/** Full beam of the hull along depth; its front face sits at half that toward the viewer. */
const HULL_BEAM = 0.95;
const HULL_FRONT = HULL_BEAM / 2;
/** Shoreline radius of the pool shader as a share of its quad half-size. */
const POOL_RIM = 0.78;
/** Where the funnel stands on the cabin roof, in hull local coords. */
const FUNNEL_X = -0.92;
const FUNNEL_Z = 1.0;
/** Local leak mouths along the hull's front side: right along the hull, up from the keel, relative width, landing offset. */
const LEAKS: readonly { lx: number; lz: number; w: number; dr: number; dv: number }[] = [
  { lx: -0.22, lz: 0.44, w: 1, dr: 0.04, dv: 0.84 },
  { lx: 0.34, lz: 0.44, w: 0.62, dr: 0.14, dv: 0.92 },
  { lx: -0.82, lz: 0.5, w: 0.52, dr: -0.04, dv: 0.86 },
  { lx: 0.72, lz: 0.44, w: 0.45, dr: 0.18, dv: 0.96 },
];

// The barge stands on the floor at the origin: a hull cut from its side profile and extruded across the beam,
// with a cabin and a funnel on the stern deck.
const hullGeometry: MeshSpec['geometry'] = {
  kind: 'extrude',
  outline: [
    [-1.42, 0], [0.98, 0], [1.52, 0.36], [1.58, 0.66], [1.36, 0.72], [1.05, 0.6],
    [-0.92, 0.58], [-1.18, 0.66], [-1.46, 0.8], [-1.6, 0.56], [-1.54, 0.2],
  ],
  depth: HULL_BEAM,
  bevel: 0.035,
};
const cabinGeometry: MeshSpec['geometry'] = {
  kind: 'extrude',
  outline: [[-1.14, 0.56], [-0.7, 0.56], [-0.7, 0.92], [-0.88, 1.04], [-1.14, 1.0]],
  depth: 0.68,
  bevel: 0.025,
};
const funnelGeometry: MeshSpec['geometry'] = {
  kind: 'lathe',
  profile: [[0.125, 0], [0.105, 0.3], [0.135, 0.36]],
  segments: 12,
};

function make(fx: Fx<Params>, calm: boolean): void {
  const p = fx.p as Record<Params, number>;
  const leaks = Math.max(2, Math.min(4, Math.round(p.leaks)));
  const flow = p.flow;
  const flowS = 0.72 + 0.28 * flow;
  const poolK = p.pool;
  const tilt = p.tilt;
  const sink = p.sink;
  const fall = p.fall;
  const sway = p.sway * (calm ? 0.35 : 1);
  const warm = p.warmth;
  const n = fx.intensity;
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const sz = soft ? 1.12 : 1;
  const ct = Math.cos(tilt);
  const st = Math.sin(tilt);

  // A point on the hull's side plane at local (right, up) after the hull's list and sink.
  const hullAt = (lx: number, lz: number): [number, number] => [lx * ct + lz * st, -lx * st + lz * ct - sink];

  // ---- Timing over the whole play (u = t / DUR)
  const wakeCurve = keys([0, 0], [0.06, 0.6], [0.16, 1], [0.7, 1], [0.84, 0.55], [0.93, 0.12], [0.965, 0], [1, 0]);
  const streamCurve = keys([0, 0], [0.03, 0.32], [0.105, 0.9], [0.16, 1], [0.7, 1], [0.795, 0.66], [0.875, 0.24], [0.94, 0], [1, 0]);
  const headCurve = keys([0, 0], [0.03, 0.22], [0.085, 0.78], [0.135, 1], [1, 1]);
  const tailCurve = keys([0, 0], [0.68, 0], [0.84, 0.18], [0.94, 1], [1, 1]);
  const holeCurve = keys([0, 0], [0.03, 0.55], [0.09, 1], [0.72, 1], [0.83, 0.5], [0.9, 0.12], [0.935, 0], [1, 0]);
  const poolCurve = keys([0, 0], [0.135, 0], [0.19, 0.26], [0.32, 0.62], [0.48, 0.87], [0.6, 1], [0.8, 1], [0.885, 0.62], [0.95, 0.2], [0.985, 0], [1, 0]);
  const heatCurve = keys([0, 0.75], [0.28, 0.95], [0.5, 1.12], [0.68, 1], [0.82, 0.68], [0.92, 0.28], [0.965, 0.08], [1, 0]);
  const crustCurve = keys([0, 0.35], [0.35, 0.6], [0.62, 0.95], [0.8, 1.25], [0.94, 1.35], [1, 1.35]);
  const glowCurve = keys([0, 0], [0.07, 0.45], [0.2, 1], [0.66, 0.95], [0.82, 0.5], [0.93, 0], [1, 0]);
  const endAlpha = keys([0, 1], [0.885, 1], [0.975, 0], [1, 0]);
  const endSize = keys([0, 1], [0.885, 1], [0.975, 0], [1, 0]);
  const rippleSize = keys([0, 0], [0.14, 0.15], [0.26, 1], [0.84, 1], [0.94, 0], [1, 0]);
  const rippleWidth = keys([0, 0], [0.14, 0.35], [0.24, 1], [0.68, 0.78], [0.86, 0.3], [0.94, 0], [1, 0]);
  const rippleAlpha = keys([0, 1], [0.82, 0.92], [0.93, 0], [1, 0]);

  // ---- Active leak streams on the hull side (right, up, depth toward viewer)
  const active = LEAKS.slice(0, leaks).map((lk, i) => {
    const [r0, h0] = hullAt(lk.lx, lk.lz);
    return { ...lk, i, r0, h0, r1: r0 + lk.dr, v1: lk.dv, phase: fx.rand.range(0, TAU), pulse: fx.rand.range(0.86, 1.14) };
  });
  const main = active[0]!;
  const avgR = active.reduce((sum, l) => sum + l.r1, 0) / active.length;
  const poolR = avgR + 0.02;
  // The pool center sits just in front of the hull and its back half runs under the hull, so in the 2D
  // projection it laps at the hull base where the streams end.
  const poolV = 0.64;
  const halfW = (0.88 + 0.17 * leaks) * poolK;
  const halfD = (0.44 + 0.08 * leaks) * poolK;
  const poolSeed = fx.rand.range(0.2, 4.2);
  const minR = Math.min(...active.map((l) => l.r0));
  const maxR = Math.max(...active.map((l) => l.r0));
  const minH = Math.min(...active.map((l) => l.h0));
  const maxH = Math.max(...active.map((l) => l.h0));
  const dropX = (minR + maxR) / 2;
  const dropY = (minH + maxH) / 2;
  const dropW = maxR - minR + 0.28;
  const dropH = maxH - minH + 0.18;

  // ---- 1. Soft warm glow behind the breach (soft styles only)
  if (soft) {
    fx.shape(glow, {
      name: 'glow',
      pos: [main.r0 + 0.06, main.h0 * 0.82, 0.3],
      size: [0.95 * flowS, 0.8 * flowS],
      color: 'accent',
      color2: 'core',
      glow: 0.85,
      alpha: (u) => clamp01(0.4 * warm * wakeCurve(u)),
      p: { radius: 1, power: 2 },
    });
  }

  // ---- 2. Warm light for hosts that light the scene
  fx.light({
    name: 'glow',
    pos: [poolR * 0.5 + main.r0 * 0.5, 0.44],
    color: 'primary',
    radius: 2.5 + 0.3 * poolK,
    intensity: (u) => warm * 0.9 * glowCurve(u) * (0.88 + 0.12 * Math.min(1.6, n)),
  });

  // ---- 3. The molten iron pool spreading on the water in front of the hull (on the floor, behind the streams)
  fx.shape(moltenPool, {
    name: 'pool',
    space: 'ground',
    dur: DUR,
    pos: [poolR, -poolV],
    size: [(u) => (halfW / POOL_RIM) * poolCurve(u), (u) => (halfD / POOL_RIM) * poolCurve(u)],
    color: 'primary',
    color2: 'accent',
    color3: 'core',
    glow: soft ? 0.36 : 0,
    alpha: (u) => (soft ? clamp01(poolCurve(u) * 3) * clamp01(endAlpha(u)) : 1),
    p: { radius: 1, irregular: 0.55, seed: poolSeed, heat: (u) => warm * heatCurve(u), crust: crustCurve },
  });

  // ---- 4. A hot water ripple ring spreading with the pool edge
  const ringK = 1.26;
  fx.shape(ring, {
    name: 'pool',
    space: 'ground',
    dur: DUR,
    pos: [poolR, -poolV],
    size: [(u) => halfW * ringK * rippleSize(u), (u) => halfD * ringK * rippleSize(u)],
    color: 'accent',
    color2: 'core',
    glow: soft ? 0.5 : 0,
    alpha: (u) => (soft ? clamp01(rippleAlpha(u)) : 1),
    p: { radius: 0.86, width: (u) => 0.048 * rippleWidth(u), bloom: 0.8 },
  });

  // ---- 5. The sunken barge hull, cabin and funnel, listing into the water
  const hullAlpha = (u: number): number => (flat ? 1 : endAlpha(u));
  const hullSize = (u: number): number => (flat ? endSize(u) : 1);
  const [fxR, fxH] = hullAt(FUNNEL_X, FUNNEL_Z);
  fx.mesh({
    name: 'barge', geometry: hullGeometry, dur: DUR, size: hullSize, pos: [0, 0, -sink], tilt,
    color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.55, emissive: 0.1, alpha: hullAlpha, fallback: 'none',
  });
  fx.mesh({
    name: 'barge', geometry: cabinGeometry, dur: DUR, size: hullSize, pos: [0, 0, -sink], tilt,
    color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.5, emissive: 0.08, alpha: hullAlpha, fallback: 'none',
  });
  fx.mesh({
    name: 'barge', geometry: funnelGeometry, dur: DUR, size: hullSize, pos: [fxR, 0, fxH], tilt,
    color: 'secondary', color2: 'primary', color3: 'core', rim: 0.6, emissive: 0.06, alpha: hullAlpha, fallback: 'none',
  });

  // ---- 6. The hot breach mouth on the hull side
  fx.shape(breachHole, {
    name: 'molten',
    pos: [main.r0, main.h0, HULL_FRONT + 0.015],
    facing: 'upright',
    size: [(u) => 0.4 * flow * holeCurve(u), (u) => 0.26 * flow * holeCurve(u)],
    color: 'primary',
    color2: 'accent',
    color3: 'core',
    glow: soft ? 0.55 : 0,
    alpha: 1,
    p: {
      radius: 0.8,
      seed: fx.rand.range(0, TAU),
      heat: (u) => warm * keys([0, 0.75], [0.2, 1.05], [0.6, 1.2], [0.82, 0.75], [0.92, 0.3], [1, 0])(u),
      wobble: 0.45,
    },
  });

  // ---- 7. Molten iron streams pouring from each leak down into the pool
  active.forEach((l) => {
    const wBase = (l.i === 0 ? 0.52 : 0.30) * l.w * flow;
    const swing = 0.045 * flowS * sway * l.pulse;
    const depthSwing = 0.075 * sway * l.pulse;
    const swayRate = 2.1 + 0.35 * l.i;
    fx.ribbon({
      name: 'molten',
      dur: DUR,
      segments: 20,
      head: headCurve,
      tail: tailCurve,
      width: (u) => wBase * streamCurve(u) * (0.88 + 0.12 * Math.sin(u * 24 + l.phase * 1.7)),
      taper: (s) => 0.76 + 0.5 * Math.pow(1 - s, 1.5) + 0.07 * Math.sin(s * 8.5 + l.phase),
      color: ['core', 'primary', 'accent', 'secondary'],
      alpha: 1,
      glow: soft ? 0.62 : 0,
      path: (s, u) => {
        const t = u * DUR;
        const bend = Math.sin(Math.PI * s);
        const r = l.r0 + (l.r1 - l.r0) * s + swing * bend * Math.sin(l.phase + t * swayRate);
        const h = l.h0 + (0.035 - l.h0) * Math.pow(s, 1.45) + 0.012 * bend * Math.sin(t * 5 + l.phase);
        const v = HULL_FRONT + (l.v1 - HULL_FRONT) * Math.pow(s, 0.85) + depthSwing * bend * Math.cos(l.phase * 0.7 + t * swayRate * 0.82);
        return [r, h, v];
      },
    });
  });

  // ---- 8. Falling molten droplets dripping from the leaks into the pool
  const fallT = 1 / Math.sqrt(Math.max(0.3, fall));
  const dropCount = Math.max(8, Math.round(p.droplets * n));
  fx.field({
    name: 'drops',
    sprite: 'drop',
    at: 0.34,
    count: dropCount,
    emit: 2.3,
    from3d: { shape: 'box', at: [dropX, dropY, HULL_FRONT + 0.055], w: dropW, h: dropH, d: 0.09 },
    from: { shape: 'box', at: [dropX, dropY], w: dropW, h: dropH },
    dir: -UP,
    spread: 0.22,
    tilt: 0.32,
    speed: [0.18 * fall, 0.62 * fall],
    gravity: 7.4 * fall,
    gravityZ: 0.4,
    drag: 0.28,
    dragZ: 0.3,
    life: [0.29 * fallT, 0.45 * fallT],
    size: [0.048 * flow * sz, 0.095 * flow * sz],
    aspect: [1.5, 2.3],
    rot: -UP,
    sizeOver: keys([0, 0.18], [0.22, 1], [0.82, 0.88], [1, 0]),
    alphaOver: flat ? undefined : keys([0, 0.08], [0.1, 1], [0.78, 0.9], [1, 0]),
    color: ['core', 'primary', 'accent', 'secondary'],
    alpha: flat ? 1 : 0.96,
    glow: flat ? 0 : 0.85,
    flow: { strength: 0.06 + 0.05 * sway, scale: 0.6, scroll: 0.8, z: 0.05 + 0.06 * sway },
  });

  // ---- 9. Embers popping off the hot pool surface
  const emberCount = Math.max(8, Math.round(p.droplets * 0.65 * n));
  fx.field({
    name: 'embers',
    sprite: 'spark',
    at: 0.5,
    count: emberCount,
    emit: 2.1,
    from3d: { shape: 'box', at: [poolR + 0.02, 0.035, poolV + 0.02], w: halfW * 1.2, h: 0.03, d: halfD * 0.95 },
    from: { shape: 'box', at: [poolR + 0.02, 0.1], w: halfW * 1.2, h: 0.16 },
    dir: UP,
    spread: calm ? 0.7 : 1.05,
    tilt: 0.3,
    speed: [0.5, 1.9 * (calm ? 0.7 : 1)],
    gravity: 5.4,
    gravityZ: 0.6,
    drag: 0.45,
    dragZ: 0.5,
    life: [0.28, 0.6],
    size: [0.032 * flow * sz, 0.07 * flow * sz],
    aspect: [1.5, 2.4],
    rot: 'velocity',
    sizeOver: keys([0, 0.14], [0.2, 1], [0.72, 0.85], [1, 0]),
    alphaOver: flat ? undefined : keys([0, 0.08], [0.12, 1], [0.68, 0.85], [1, 0]),
    color: ['core', 'primary', 'accent'],
    alpha: flat ? 1 : 0.95,
    glow: flat ? 0 : 0.9,
    flow: { strength: 0.08 + 0.05 * sway, scale: 0.55, scroll: 1.1, z: 0.06 + 0.06 * sway },
  });

  // ---- 10. Steam rising where the hot iron meets the water
  const steamCount = Math.round(p.steam * n);
  if (steamCount > 0) {
    fx.field({
      name: 'steam',
      sprite: 'puff',
      at: 0.55,
      count: steamCount,
      emit: 2.0,
      from3d: { shape: 'box', at: [poolR + 0.03, 0.07, poolV + 0.04], w: halfW * 1.3, h: 0.1, d: halfD * 1.0 },
      from: { shape: 'box', at: [poolR + 0.03, 0.16], w: halfW * 1.25, h: 0.2 },
      dir: UP,
      spread: 0.55,
      tilt: 0.32,
      speed: [0.34, 0.78],
      gravity: -0.5,
      gravityZ: 0.25,
      drag: 0.45,
      dragZ: 0.5,
      life: [0.82, 1.4],
      size: flat ? [0.12 * flowS, 0.22 * flowS] : [0.24 * flowS, 0.42 * flowS],
      rot: [0, TAU],
      spin: calm ? [0, 0] : [-0.32, 0.32],
      sizeOver: keys([0, 0.2], [0.24, 1], [0.68, 0.9], [1, 0]),
      alphaOver: flat ? undefined : keys([0, 0.14], [0.16, 0.72], [0.62, 0.45], [1, 0]),
      color: ['primary', 'accent', 'secondary'],
      alpha: flat ? 1 : 0.78,
      glow: flat ? 0 : 0.26,
      flow: { strength: 0.15, scale: 0.85, scroll: 0.7, z: 0.2 },
    });
  }

  // ---- Sound: the pour wakes, hot iron hits the water and hisses, a drip pops, steam rolls on
  fx.sound('fire', { at: 0.14, volume: 0.24, pitch: 0.68 });
  fx.sound('hiss', { at: 0.42, volume: 0.28, pitch: 1.05 });
  fx.sound('drip', { at: 0.85, volume: 0.16, pitch: 1.1 });
  fx.sound('hiss', { at: 1.5, volume: 0.16, pitch: 1.22 });
}

export default defineEffect({
  id: 'liquid.sunken-barge-molten-iron',
  title: 'Sunken barge dripping molten iron',
  category: 'liquid',
  use: 'Place at the wreck of a sunken barge when its hull leaks molten iron into the water around it.',
  find: {
    en: [
      'sunken barge dripping molten iron', 'molten iron leaking from a wreck', 'submerged hull leaking molten metal',
      'sunken ship bleeding molten iron', 'dripping molten metal wreck', 'molten iron drip into water',
    ],
    zh: ['沉船滴落铁水', '水下船体漏出铁水', '沉没驳船滴落熔铁', '铁水滴入水中'],
  },
  events: ['water.splash'],
  timing: 'once',
  duration: DUR,
  center: [0, 0.55],
  extent: 2.15,
  extentMax: 2.7,
  kind: 'liquid',
  objects: ['barge'],
  params: {
    leaks: { default: 3, min: 2, max: 4, about: 'How many places the hull leaks molten iron; 2 is the main breach and one seam, 4 adds two more leaks.' },
    flow: { default: 1, min: 0.6, max: 1.5, about: 'Thickness of the molten streams, the breach mouth and the falling droplets.' },
    droplets: { default: 100, min: 36, max: 200, about: 'How many molten droplets drip from the leaks into the pool.' },
    fall: { default: 1, min: 0.6, max: 1.6, about: 'How quickly the droplets fall toward the water.' },
    pool: { default: 1, min: 0.6, max: 1.4, about: 'Spread of the molten iron pool on the water in front of the hull.' },
    steam: { default: 16, min: 0, max: 30, about: 'Steam puffs rising where the hot iron meets the water; 0 for none.' },
    tilt: { default: 0.1, min: 0, max: 0.22, about: 'List of the sunken barge in radians; 0 sits level and 0.22 heels the bow deep.' },
    sink: { default: 0.08, min: 0, max: 0.22, about: 'How deep the hull sits in the water; 0 rests on the floor.' },
    warmth: { default: 1, min: 0.4, max: 1.6, about: 'Brightness of the hot glow and the warm light on the barge.' },
    sway: { default: 1, min: 0, max: 2, about: 'How much the falling streams bend and sway sideways and in depth; 0 pours straight.' },
  },
  variants: {
    gusher: {
      about: 'A violent wide breach: four fat molten streams, heavy droplets and a huge pool under a heeling hull.',
      colors: ['#ff5a1e', '#6f1f0e', '#ffcf7a', '#fff6dc'],
      params: { leaks: 4, flow: 1.45, droplets: 180, fall: 1.25, pool: 1.3, steam: 26, warmth: 1.35, sway: 1.3 },
    },
    seep: {
      about: 'A slow thin seep: two narrow drips, a small spreading stain and only a few quiet steam puffs.',
      colors: ['#ffb347', '#4c2a1d', '#e0702c', '#fff0c2'],
      params: { leaks: 2, flow: 0.62, droplets: 40, fall: 0.75, pool: 0.68, steam: 4, tilt: 0.03, warmth: 0.7, sway: 0.4 },
    },
    deepHull: {
      about: 'A deeply sunken high-sided wreck: the hull is nearly under the water with thick steam and a broad pool.',
      colors: ['#ff7a2a', '#3a2018', '#ffb066', '#fff3cc'],
      params: { leaks: 3, flow: 1.1, droplets: 90, fall: 0.85, pool: 1.22, steam: 30, tilt: 0.21, sink: 0.2, warmth: 0.95, sway: 1.6 },
    },
    whiteHot: {
      about: 'A white-hot furnace leak with pale blue iron, quick bright drips and heavy rolling steam.',
      colors: ['#bfe9ff', '#2b4a8c', '#7cc8ff', '#fffbe6'],
      params: { leaks: 3, flow: 1.2, droplets: 120, fall: 1.45, pool: 1, steam: 22, warmth: 1.5, sway: 1.8 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
