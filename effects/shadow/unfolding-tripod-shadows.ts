import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx, Role, ShapeSpec } from '../../core/index.ts';
import { solidRing } from '../../shapes/solid.ts';
import { tripodCast, tripodPainted } from '../../shapes/tripod-long-shadows.ts';

type Keys = 'spread' | 'reach' | 'slant' | 'weight' | 'softness' | 'rigScale' | 'openTime' | 'snap' | 'glints' | 'dust';

const DUR = 2.6;
const T_OPEN = 0.06;
const END_MARGIN = 0.06;
const RETRACT = 0.46;
// The three legs splay symmetrically around the stand: one toward the viewer, two behind it.
const AZ0 = -Math.PI / 2;

// One tripod leg in its own units: hinge at the origin, foot at local up 1, a clamp collar at the middle and a
// rounded foot pad that plants on the ground. Outline is [right, up]; depth gives the strut its thickness.
const LEG_OUTLINE: readonly (readonly [number, number])[] = [
  [-0.038, 0.0], [0.038, 0.0],
  [0.046, 0.30], [0.052, 0.68],
  [0.072, 0.725], [0.072, 0.795], [0.052, 0.83],
  [0.058, 0.875],
  [0.10, 0.92], [0.112, 0.962], [0.10, 0.995], [0.075, 1.0],
  [-0.075, 1.0], [-0.10, 0.995], [-0.112, 0.962], [-0.10, 0.92],
  [-0.058, 0.875],
  [-0.052, 0.83], [-0.072, 0.795], [-0.072, 0.725], [-0.052, 0.68], [-0.046, 0.30],
];
const LEG_SOLID = { kind: 'extrude', outline: LEG_OUTLINE, depth: 0.075 } as const;

// The crown hub turned on a lathe: a flared foot flange, a slim column, a knurled locking collar, a wider head
// and a short stem on top. Local profile is [radius, height] from the bottom to the top.
const HUB_PROFILE: readonly (readonly [number, number])[] = [
  [0.15, 0.0], [0.15, 0.055], [0.085, 0.08], [0.075, 0.36],
  [0.105, 0.40], [0.14, 0.44], [0.15, 0.50], [0.125, 0.56],
  [0.062, 0.585], [0.062, 0.65],
];
const HUB_SOLID = { kind: 'lathe', profile: HUB_PROFILE, segments: 12 } as const;

// The hinge sits this far up the hub profile, so the legs pivot out of the column while the crown rises above.
const HINGE_LOCAL = 0.38;

function rig(fx: Fx<Keys>, calm: boolean): void {
  const { spread, reach, slant, weight, softness, rigScale, openTime, snap, glints, dust } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;

  // Per-play variation: the whole stand sits a little turned and the low sun sits a little shifted, so two plays
  // never throw the same shadows.
  const az = AZ0 + (calm ? 0 : fx.rand.range(-0.085, 0.085));
  const a0 = slant + (calm ? 0 : fx.rand.range(-0.035, 0.035));
  const dirX = Math.cos(a0);
  const dirY = -Math.sin(a0);

  const openEnd = T_OPEN + openTime;
  const lockAt = openEnd - 0.02;
  const retractStart = DUR - END_MARGIN - RETRACT;
  const endAt = DUR - END_MARGIN;
  const tOf = (u: number) => u * DUR;

  // Clean collapse to nothing at the end: sizes, positions and shadow widths all scale by `close`, which reaches 0
  // before the final frame in every theme.
  const close = (u: number) => 1 - ease.smooth(clamp01((tOf(u) - retractStart) / (endAt - retractStart)));

  // The legs swing out from nearly closed, overshoot a little when the clamp locks and settle.
  const open = (u: number): number => {
    const p = clamp01((tOf(u) - T_OPEN) / openTime);
    if (p < 1) return calm ? ease.smooth(p) : ease.inOut(p);
    if (calm) return 1;
    const after = clamp01((tOf(u) - openEnd) / 0.26);
    return 1 + Math.sin(after * Math.PI * 2) * (1 - after) * 0.08 * snap;
  };
  const spreadNow = (u: number) => 0.055 + spread * open(u) * close(u);

  // Hub scale and leg length in effect units.
  const S = rigScale * k;
  const L0 = 1.16 * rigScale * k;
  const grow = (u: number) => close(u);
  // The hinge height puts the lowest edge of the foot pads on the ground at every splay.
  const hubZ = (u: number) => L0 * grow(u) * (Math.cos(spreadNow(u)) + 0.085 * Math.sin(spreadNow(u)));
  const rFootNow = (u: number) => L0 * grow(u) * Math.max(0, Math.sin(spreadNow(u)) - 0.045 * Math.cos(spreadNow(u)));

  // ---- 1. The long cast shadows on the floor: they stretch out as the legs spread and retract with the stand.
  const reachG = reach * k;
  // Each shadow lengthens and fans out with the legs: it is short while the stand is folded and stretches to its
  // full reach as the three feet swing apart and lock.
  const spreadFrac = (u: number) => clamp01((spreadNow(u) - 0.055) / Math.max(spread, 1e-3));
  const stretch = (u: number) => 0.2 + 0.8 * ease.smooth(spreadFrac(u));
  const wHubG = 0.22 * weight * k;
  const wLegG = 0.105 * weight * k;
  const wFootG = 0.16 * weight * k;
  const wTipG = 0.19 * weight * k;
  const softBaseG = softness * 0.14 * weight * k;

  // One square quad around the whole shadow at its farthest, widest layout, so the shader can work in its own
  // normalised world coordinates and scale with the play.
  const spreadPeak = 0.055 + spread * (1 + (calm ? 0 : 0.08 * snap));
  const rFootPeak = L0 * Math.max(0, Math.sin(spreadPeak) - 0.045 * Math.cos(spreadPeak));
  const pad = Math.max(wHubG, wFootG, wTipG) + softBaseG * 1.55 + 0.08 * k;
  const tipX = dirX * reachG;
  const tipY = dirY * reachG;
  const xmin = Math.min(-pad, tipX - pad, -rFootPeak - pad);
  const xmax = Math.max(pad, tipX + pad, rFootPeak + pad);
  const ymin = Math.min(-pad, tipY - pad, -rFootPeak - pad);
  const ymax = Math.max(pad, tipY + pad, rFootPeak + pad);
  const R = Math.max(xmax - xmin, ymax - ymin) * 0.515;
  const Cx = (xmin + xmax) * 0.5;
  const Cy = (ymin + ymax) * 0.5;
  const castRole = fx.recoloured('shadow');
  const shadowColor: Role = castRole ? 'primary' : 'dark';

  // The whole shadow quad scales about the tripod base with the collapse, so every band shrinks into the feet
  // and the frame data itself empties cleanly at the end.
  const rFootBase = (u: number) => L0 * Math.max(0, Math.sin(spreadNow(u)) - 0.045 * Math.cos(spreadNow(u)));
  fx.shape(tripodCast, {
    name: 'shadow', space: 'ground', dur: DUR,
    pos: (u: number) => [Cx * close(u), Cy * close(u)],
    size: (u: number) => R * close(u),
    color: shadowColor, color2: 'secondary', color3: 'accent', glow: 0,
    p: {
      hubX: -Cx / R, hubY: -Cy / R, dirX, dirY,
      reach: (u: number) => reachG * stretch(u) / R,
      foot: (u: number) => rFootBase(u) / R,
      az,
      wHub: wHubG / R, wLeg: wLegG / R, wFoot: wFootG / R, wTip: wTipG / R,
      soft: softBaseG / R,
    },
  });

  // ---- 2. The planted stance ring that snaps out on the ground as the three feet lock in place.
  const lockU = clamp01(lockAt / DUR);
  const footLock = rFootNow(lockU);
  const ringSize = Math.max(0.34 * k, footLock * 1.62);
  fx.shape(solidRing, {
    name: 'stance', space: 'ground', at: lockAt, dur: 0.56, pos: [0, 0],
    size: (u: number) => ringSize * (0.72 + 0.34 * ease.outCubic(u)),
    color: 'accent', color2: 'secondary', glow: soft ? 0.4 : 0,
    p: { radius: 0.86, width: keys([0, 0.17], [0.45, 0.12], [1, 0]) },
  });

  // ---- 3. The unfolding tripod in space: three hinged legs (one batched mesh) and the crown hub (a lathe).
  // Flat hosts draw the painted projection instead of the solids, so the three legs read at every camera.
  const rig2d = (u: number) => {
    const g = grow(u);
    const rf = rFootNow(u);
    const hz = hubZ(u);
    const maxX = rf + 0.16 * L0 * g;
    const yLo = Math.min(-rf - 0.14 * L0 * g, hz - (HINGE_LOCAL + 0.06) * S * g);
    const yHi = Math.max(rf + 0.14 * L0 * g, hz + 0.29 * S * g);
    const radius = Math.max(maxX, -yLo, yHi) * 1.05;
    return { g, rf, hz, radius };
  };
  const paintedSpec: ShapeSpec = {
    dur: DUR, pos: [0, 0],
    size: (u: number) => rig2d(u).radius,
    color: 'primary', color2: 'secondary', color3: 'accent', glow: soft ? 0.3 : 0,
    p: {
      hubY: (u: number) => { const d = rig2d(u); return d.hz / Math.max(1e-5, d.radius); },
      foot: (u: number) => { const d = rig2d(u); return d.rf / Math.max(1e-5, d.radius); },
      az,
      topY: (u: number) => { const d = rig2d(u); return (d.hz + (0.65 - HINGE_LOCAL) * S * d.g) / Math.max(1e-5, d.radius); },
      botY: (u: number) => { const d = rig2d(u); return (d.hz - HINGE_LOCAL * S * d.g) / Math.max(1e-5, d.radius); },
      legW: (u: number) => { const d = rig2d(u); return 0.072 * L0 * d.g / Math.max(1e-5, d.radius); },
      footR: (u: number) => { const d = rig2d(u); return 0.1 * L0 * d.g / Math.max(1e-5, d.radius); },
      crownW: (u: number) => { const d = rig2d(u); return 0.15 * S * d.g / Math.max(1e-5, d.radius); },
    },
  };
  fx.mesh({
    name: 'tripod', geometry: LEG_SOLID, count: 3, variation: 0, dur: DUR,
    size: (u: number) => L0 * grow(u),
    pos: (u: number) => [0, 0, hubZ(u)],
    rot: az, tilt: (u: number) => Math.PI - spreadNow(u),
    color: 'primary', color2: 'secondary', color3: 'accent',
    rim: 0.62, emissive: 0.1,
    fallback: { shape: tripodPainted, spec: paintedSpec },
  });
  fx.mesh({
    name: 'tripod', geometry: HUB_SOLID, dur: DUR,
    size: (u: number) => S * grow(u),
    pos: (u: number) => [0, 0, hubZ(u) - HINGE_LOCAL * S * grow(u)],
    rot: az,
    color: 'secondary', color2: 'primary', color3: 'accent',
    rim: 0.7, emissive: 0.12,
    fallback: { shape: tripodPainted, spec: paintedSpec },
  });

  // ---- 4. Metallic click sparks snapping out of the hinge when the clamps lock, in space around the hub.
  const hubLock = hubZ(lockU);
  const snapGain = 0.7 + 0.3 * Math.min(2, snap);
  const glintN = Math.round(glints * fx.intensity);
  if (glintN > 0) {
    fx.field({
      name: 'glints', sprite: 'spark', at: lockAt, emit: 0.05, count: glintN,
      life: [0.18, 0.4],
      from: { shape: 'ring', r: 0.1 * S, at: [0, hubLock] },
      from3d: { shape: 'sphere', at: [0, hubLock, 0], r: 0.1 * S },
      speed: [1.3 * S * snapGain, 3.0 * S * snapGain], gravity: 5.2, drag: 2.6,
      size: [0.05 * k, 0.09 * k], aspect: [1.8, 3.2], rot: 'velocity',
      sizeOver: keys([0, 0.5], [0.18, 1], [1, 0]),
      alphaOver: flat ? keys([0, 1], [0.66, 0.85], [1, 0]) : keys([0, 0.15], [0.1, 0.95], [0.6, 0.7], [1, 0]),
      color: ['core', 'accent', 'primary'], glow: flat ? 0 : 1,
    });
    fx.light({
      name: 'glints', at: lockAt, dur: 0.32, pos: [0, hubLock], color: 'primary',
      intensity: keys([0, 0], [0.14, 1.1 * snapGain], [1, 0]),
      radius: 2.2 * S + 0.4,
    });
  }

  // ---- 5. Foot dust kicked outward along the ground where the three feet plant.
  const dustN = Math.round(dust * fx.intensity);
  if (dustN > 0) {
    const rf = Math.max(0.12 * k, footLock);
    fx.field({
      name: 'dust', space: 'ground', sprite: 'puff', at: lockAt, emit: 0.07,
      count: dustN, life: [0.46, 0.86],
      from: { shape: 'ring', r: rf, at: [0, 0] },
      from3d: { shape: 'box', at: [0, 0, 0.05], w: rf * 2, h: rf * 2, d: 0.1 },
      speed: [0.5 * k, 1.45 * k], drag: 2.6, dragZ: 2.6,
      tilt: 0.5, gravityZ: -0.3,
      size: [0.1 * k * rigScale, 0.19 * k * rigScale],
      sizeOver: keys([0, 0.45], [0.22, 1], [0.78, 1.05], [1, 0]),
      alphaOver: flat ? keys([0, 1], [0.66, 0.85], [1, 0]) : keys([0, 0.2], [0.1, 0.9], [0.65, 0.55], [1, 0]),
      color: ['secondary', 'accent', 'primary'], glow: flat ? 0 : 0.25,
    });
  }

  fx.feel({ at: lockAt, shake: 0.1 * Math.min(1.5, snap), zoom: 0.016 });
  fx.sound('whoosh', { at: T_OPEN, volume: 0.4 });
  fx.sound('click', { at: lockAt, volume: 0.55 });
  fx.sound('sparkle', { at: lockAt + 0.04, volume: 0.4 });
}

export default defineEffect({
  id: 'shadow.unfolding-tripod-shadows',
  title: 'Unfolding Tripod Casts Long Shadows',
  category: 'shadow',
  use: 'Play where a folded three-legged tripod or field stand swings its legs open and throws three long cast shadows across the ground.',
  find: {
    en: ['unfolding tripod casts long shadows', 'tripod long shadow', 'unfolding tripod shadow', 'three legs spread long shadows', 'deploying stand cast shadow'],
    zh: ['展开的三脚架投下长影', '三脚架长影', '三脚架展开投影', '三条腿的长影子'],
  },
  events: ['spawn', 'land'],
  timing: 'once',
  duration: DUR,
  center: [1.3, 0.1],
  extent: 2.4,
  extentMax: 3.8,
  kind: 'shadow',
  objects: ['tripod'],
  params: {
    spread: { default: 0.58, min: 0.34, max: 0.86, about: 'How wide the three tripod legs splay apart, in radians.' },
    reach: { default: 3.1, min: 1.9, max: 4.1, about: 'How far the long cast shadows stretch across the ground from the tripod base, in units.' },
    slant: { default: 0.24, min: 0.04, max: 0.5, about: 'Angle the shadows slant toward the viewer, in radians.' },
    weight: { default: 1, min: 0.6, max: 1.55, about: 'Thickness of the dark shadow bands relative to the tripod legs.' },
    softness: { default: 0.56, min: 0.15, max: 0.95, about: 'Width of the soft penumbra around each shadow band.' },
    rigScale: { default: 1, min: 0.72, max: 1.28, about: 'Overall height and spread of the tripod and its shadows.' },
    openTime: { default: 0.62, min: 0.36, max: 0.95, about: 'Seconds the three legs take to swing open into their locked stance.' },
    snap: { default: 1, min: 0.25, max: 2, about: 'Strength of the overshoot bounce and click glints when the legs lock.' },
    glints: { default: 16, min: 0, max: 40, about: 'Metallic click sparks at the lock; 0 for none.' },
    dust: { default: 20, min: 0, max: 40, about: 'Dust puffs kicked up around the three feet as they plant; 0 for none.' },
  },
  variants: {
    sunset: {
      about: 'A low warm sun throws copper shadows far across the ground as the tripod opens slowly.',
      colors: ['#ff9a4d', '#7a2f1e', '#ffd27a'], speed: 0.9,
      params: { reach: 3.9, slant: 0.3, softness: 0.62, openTime: 0.82, spread: 0.66 },
    },
    antiqueBrass: {
      about: 'A wide antique brass surveyor tripod opens over dusty ground with broad, soft shadows.',
      colors: ['#f0b846', '#7a4b1a', '#fff0a8'],
      params: { spread: 0.82, reach: 3.3, weight: 1.25, dust: 34, openTime: 0.7 },
    },
    moonlit: {
      about: 'A pale blue night tripod opens quickly over long thin moon shadows with cool glints.',
      colors: ['#9fb8dc', '#39477a', '#e6f2ff'], speed: 1.1,
      params: { reach: 3.8, weight: 0.72, softness: 0.34, rigScale: 0.86, glints: 26, dust: 8 },
    },
    heavyDeploy: {
      about: 'A heavy tactical stand snaps open hard with a wide splay, big sparks and a bold shadow fan.',
      colors: ['#ff5a2a', '#6e2214', '#ffe066'],
      params: { rigScale: 1.22, spread: 0.8, snap: 1.8, glints: 38, dust: 30, reach: 3.4, weight: 1.3 },
    },
  },
  build(fx) { rig(fx, false); },
  reduced(fx) { rig(fx, true); },
});
