import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { lampHalo, railTrack, shadowVeil } from '../../shapes/train-taillight.ts';

const DURATION = 2.8;
/** The taillight prop's local anchor: the lamp's base, in prop units (1 is the prop's full height). */
const AX = 0.29;
const AZ = 0.56;
/** Lens height above the lamp base, in prop units. */
const LENS_UP = 0.23;

type Params =
  | 'travel' | 'trackReach' | 'lampSize' | 'glowRadius' | 'dimStart' | 'dimSpan' | 'shadowSpan' | 'motes' | 'flicker';

/** Outline of the pair of lens discs facing the viewer, in the prop's right/up plane. */
const lensOutline = (radius: number): [number, number][] =>
  Array.from({ length: 12 }, (_, i) => {
    const a = (i * Math.PI) / 6;
    return [Math.cos(a) * radius, Math.sin(a) * radius] as [number, number];
  });

/** The end of the last carriage behind the lamp, relative to the lamp base. */
const CARRIAGE_OUTLINE: readonly [number, number][] = [
  [0.11, -0.51], [0.86, -0.51], [0.86, 0.24], [0.72, 0.36], [0.28, 0.36], [0.11, 0.24],
];
const LENS_BACK_OUTLINE = lensOutline(0.155);
const LENS_LIT_OUTLINE = lensOutline(0.14);
const VISOR_OUTLINE: readonly [number, number][] = [
  [-0.22, 0.33], [0.22, 0.33], [0.22, 0.38], [0.12, 0.45], [-0.12, 0.45], [-0.22, 0.38],
];
/** Lamp body: a short turned drum, radius 0.22, standing on its base. */
const BODY_PROFILE: readonly [number, number][] = [
  [0, 0], [0.19, 0], [0.22, 0.05], [0.22, 0.32], [0.19, 0.39], [0.11, 0.44], [0, 0.46],
];
/** Mounting flange under the lamp body. */
const FLANGE_PROFILE: readonly [number, number][] = [[0, 0], [0.27, 0], [0.27, 0.05], [0, 0.05]];

/** Shared builder for the full play and the calmer reduced-motion version. */
function make(fx: Fx<Params>, calm: boolean): void {
  const {
    travel: travelP, trackReach: reachP, lampSize, glowRadius,
    dimStart, dimSpan, shadowSpan, motes, flicker,
  } = fx.p;
  const D = fx.duration;
  const k = Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0;
  const S = lampSize * k * (calm ? 0.94 : 1);
  const travel = travelP * k * (calm ? 0.8 : 1);
  const reach = reachP * k;
  const R0 = glowRadius * k * (calm ? 0.82 : 1);
  const trackCx = travel * 0.5;
  const salt = fx.rand.next();
  const flickPhase = fx.rand.range(0, Math.PI * 2);

  // The lamp enters shadow between dimStart and dimStart + span of the play.
  const dEnd = Math.min(0.93, dimStart + dimSpan);
  const span = Math.max(0.05, dEnd - dimStart);
  const exitAt = (u: number): number => 1 - ease.smooth(clamp01((u - 0.86) / 0.14));
  const moveAt = (u: number): number => {
    const v = clamp01(u);
    return travel * (0.55 * v + 0.45 * v * v);
  };
  fx.motion((age) => [moveAt(age / D), 0]);

  const dimAt = (u: number): number => clamp01((u - dimStart) / span);
  const flickAt = (u: number): number => {
    if (flicker <= 0 || calm) return 1;
    const w = Math.sin(Math.PI * dimAt(u));
    const t = u * D;
    const wob = 0.45 + 0.32 * Math.sin(t * 41 + flickPhase) + 0.23 * Math.sin(t * 67 + flickPhase * 2.3);
    return Math.max(0.05, 1 - flicker * w * wob);
  };
  const litAt = (u: number): number => Math.max(0, (1 - ease.inOut(dimAt(u))) * flickAt(u));
  const lit = (u: number): number => clamp01(litAt(u));

  // Track and shadow are planted in the world while the effect travels; the lamp's place along the track in uv.
  const lampU = (u: number): number => (moveAt(u) - trackCx) / reach;
  const wWorld = Math.max(0.12, moveAt(dimStart + span) - moveAt(dimStart));
  const edgeUv = (moveAt(dimStart + span * 0.5) - trackCx) / reach;
  const widthUv = wWorld / reach;

  const lensX = AX * S;
  const lensY = (AZ + LENS_UP) * S;

  // ---- 1. The track: sleepers, bed and rails on the ground, its steel catching the red lamp near the train.
  fx.shape(railTrack, {
    name: 'track', space: 'ground', dur: D,
    pos: (u) => [trackCx - moveAt(u), 0, 0.012],
    size: [reach, 0.58],
    color: 'secondary', color2: 'primary', color3: 'accent',
    alpha: (u) => exitAt(u),
    glow: 0,
    p: { lampU: (u) => lampU(u), glow: (u) => lit(u), salt },
  });

  // ---- 2. The shadow ahead: a ragged dark band lying across the ground that swallows the track as the train enters it.
  fx.shape(shadowVeil, {
    name: 'shadow', space: 'ground', dur: D,
    pos: (u) => [trackCx - moveAt(u), 0, 0.02],
    size: [reach, shadowSpan * k],
    color: 'dark', color2: 'dark', color3: 'dark',
    alpha: (u) => (flat ? 1 : 0.95) * exitAt(u),
    glow: 0,
    p: { front: edgeUv, width: widthUv, salt },
  });

  // ---- 3. The pool of red light thrown on the track under and behind the lamp.
  fx.shape(lampHalo, {
    name: 'lightPool', space: 'ground', dur: D,
    pos: (u) => [AX * S - 0.26 * S * (0.4 + 0.6 * lit(u)), 0, 0.03],
    size: [
      (u) => R0 * 1.26 * (0.4 + 0.6 * lit(u)),
      (u) => R0 * 0.76 * (0.4 + 0.6 * lit(u)),
    ],
    color: 'primary', color2: 'accent',
    alpha: (u) => Math.min(1, Math.pow(lit(u), 0.95)) * exitAt(u),
    glow: 0.65,
    p: { radius: 0.95, power: 1.6, inner: 0.4, flatScale: 0.7, ring: 0 },
  });

  // ---- 4. Glowing dust motes drifting back off the lamp into the 3D air around it (box volume, 3D launch).
  const moteCount = Math.round(motes * (calm ? 0.5 : 1) * fx.intensity);
  if (moteCount > 0) {
    const mx = lensX;
    const my = lensY;
    fx.field({
      name: 'motes', sprite: 'mote', dur: D,
      count: moteCount, life: [0.45, 1.0], emit: D * 0.5,
      from: { shape: 'box', w: 0.36 * S, h: 0.4 * S, at: [mx, my] },
      from3d: { shape: 'box', w: 0.36 * S, h: 0.4 * S, d: 0.5 * S, at: [mx, my, 0] },
      dir: Math.PI, spread: 0.85,
      speed: [0.18 * k, 0.8 * k],
      drag: 1.1, gravity: 0.35 * k,
      size: [0.028 * S, 0.07 * S],
      sizeOver: keys([0, 0.3], [0.2, 1], [0.72, 0.72], [1, 0.08]),
      alphaOver: keys([0, 0], [0.08, 1], [0.55, 0.7], [1, 0]),
      color: ['accent', 'primary', 'core'],
      glow: 0.9,
      flow: { strength: 0.12, scale: 0.6, scroll: 0.6, z: 0.25 },
    });
  }

  // ---- 5. The taillight prop: the end of the last carriage and the marker lamp mounted on its rear face.
  const anchor: [number, number, number] = [AX * S, 0, AZ * S];
  const meshSize = (u: number): number => (flat ? S * exitAt(u) : S);
  const meshAlpha = (u: number): number => (flat ? 1 : exitAt(u) * exitAt(u));
  const lensScale = (u: number): number => {
    const q = lit(u);
    if (flat) return S * exitAt(u) * clamp01(q * 1.1);
    return S * (0.45 + 0.55 * q);
  };
  const lensAlpha = (u: number): number => (flat ? 1 : exitAt(u) * exitAt(u) * (0.12 + 0.88 * lit(u)));

  fx.mesh({
    name: 'taillight', fallback: 'none', dur: D, pos: anchor,
    geometry: { kind: 'extrude', outline: CARRIAGE_OUTLINE, depth: 0.62, bevel: 0.05 },
    size: meshSize, alpha: meshAlpha,
    color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.42, emissive: 0.05,
  });
  fx.mesh({
    name: 'taillight', fallback: 'none', dur: D, pos: [anchor[0], 0, anchor[2]],
    geometry: { kind: 'lathe', profile: FLANGE_PROFILE, segments: 14 },
    size: meshSize, alpha: meshAlpha,
    color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.35, emissive: 0.04,
  });
  fx.mesh({
    name: 'taillight', fallback: 'none', dur: D, pos: anchor,
    geometry: { kind: 'lathe', profile: BODY_PROFILE, segments: 18 },
    size: meshSize, alpha: meshAlpha,
    color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.5, emissive: 0.12,
  });
  fx.mesh({
    name: 'taillight', fallback: 'none', dur: D,
    pos: [anchor[0], -0.215 * S, anchor[2] + LENS_UP * S],
    geometry: { kind: 'extrude', outline: LENS_BACK_OUTLINE, depth: 0.06, bevel: 0.012 },
    size: meshSize, alpha: meshAlpha,
    color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.3, emissive: 0.02,
  });
  fx.mesh({
    name: 'taillight', fallback: 'none', dur: D,
    pos: [anchor[0], -0.238 * S, anchor[2] + LENS_UP * S],
    geometry: { kind: 'extrude', outline: LENS_LIT_OUTLINE, depth: 0.05, bevel: 0.01 },
    size: lensScale, alpha: lensAlpha,
    color: 'primary', color2: 'core', color3: 'accent', rim: 0.25, emissive: 0.95,
  });
  fx.mesh({
    name: 'taillight', fallback: 'none', dur: D,
    pos: [anchor[0], -0.09 * S, anchor[2]],
    geometry: { kind: 'extrude', outline: VISOR_OUTLINE, depth: 0.34, bevel: 0.02 },
    size: meshSize, alpha: meshAlpha,
    color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.45, emissive: 0.05,
  });

  // ---- 6. The lamp's own glow: a soft halo around the lens and a hot disc over it, both shrinking as it dims.
  fx.shape(lampHalo, {
    name: 'lampGlow', dur: D, pos: [lensX, lensY, 0.44 * S],
    size: (u) => R0 * 1.05 * (0.42 + 0.58 * lit(u)),
    color: 'accent', color2: 'core',
    alpha: (u) => Math.min(1, Math.pow(lit(u), 1.3) * exitAt(u)),
    glow: 0.85,
    p: { radius: 0.95, power: 1.9, inner: 0.34, flatScale: 0.62, ring: 1 },
  });
  fx.shape(disc, {
    name: 'lampGlow', dur: D, pos: [lensX, lensY, 0.46 * S],
    size: (u) => 0.2 * S * (0.45 + 0.55 * lit(u)),
    color: 'accent', color2: 'core',
    alpha: (u) => Math.min(1, Math.pow(lit(u), 1.05) * exitAt(u)),
    glow: 0.9,
    p: { radius: 0.74, hole: -0.1, bloom: 1 },
  });

  // ---- 7. A light the host may map onto its own scene, following the lamp's dimming.
  fx.light({
    name: 'lampGlow', dur: D, color: 'primary',
    intensity: (u) => 1.6 * lit(u) * exitAt(u),
    radius: R0 * 2.6,
    pos: [lensX, lensY],
  });

  fx.sound('hum', { at: 0, volume: 0.3, pitch: 0.72 });
  fx.sound('click', { at: (dimStart + span * 0.86) * D, volume: 0.32, pitch: 1.08 });
}

export default defineEffect({
  id: 'vehicle.train-taillight-dim',
  title: 'Train taillight dimming in shadow',
  category: 'vehicle',
  use: 'Place at the rear of a moving train on its track: the last carriage pulls away, its taillight glows red and dims into the shadow ahead.',
  find: {
    en: [
      'train taillight dimming in shadow',
      'rear lamp fading into darkness on a moving train',
      'tail light going dark as train recedes',
      'railcar rear marker lamp dims into shadow',
      'train tail lamp dim out',
    ],
    zh: ['火车尾灯在阴影中变暗', '列车尾灯逐渐熄灭', '火车尾部红灯隐入阴影', '尾灯消失在隧道黑暗里'],
  },
  events: ['level.complete'],
  timing: 'once',
  duration: DURATION,
  extent: 2.95,
  extentMax: 3.9,
  center: [0, 0.6],
  kind: 'glow',
  objects: ['taillight', 'track'],
  elemental: true,
  params: {
    travel: { default: 1.6, min: 0.9, max: 2.4, about: 'How far along the track the rear of the train pulls away, in units.' },
    trackReach: { default: 2, min: 1.5, max: 2.6, about: 'Half the visible length of the track, in units.' },
    lampSize: { default: 1, min: 0.72, max: 1.32, about: 'Scale of the taillight lamp and carriage end prop.' },
    glowRadius: { default: 0.85, min: 0.5, max: 1.3, about: 'Radius of the lamp halo and the pool of light on the track, in units.' },
    dimStart: { default: 0.45, min: 0.3, max: 0.6, about: 'Share of the play when the shadow edge reaches the lamp and dimming begins.' },
    dimSpan: { default: 0.26, min: 0.14, max: 0.34, about: 'Share of the play the taillight takes to dim once it enters shadow.' },
    shadowSpan: { default: 0.74, min: 0.45, max: 1.0, about: 'Depth of the dark shadow band lying across the track, in units.' },
    motes: { default: 22, min: 0, max: 48, about: 'Glowing dust motes trailing off the lamp, 0 for none.' },
    flicker: { default: 0.32, min: 0, max: 0.9, about: 'How much the lamp flickers while it gives way in shadow, 0 for a smooth dim.' },
  },
  variants: {
    tunnelMouth: {
      about: 'A deep fast swallow: the train runs into a wide black shadow early and its red lamp gutters quickly.',
      colors: ['#ff3b2e', '#7a1418', '#ffb199', '#fff0e0'],
      speed: 1.15,
      params: { travel: 1.9, dimStart: 0.38, dimSpan: 0.2, shadowSpan: 0.9, glowRadius: 1.0, flicker: 0.5 },
    },
    lastCarAway: {
      about: 'A slow long recede: a smaller distant lamp and a long track fading into a wide warm shadow.',
      colors: ['#ffb347', '#6e2a12', '#ffe08a', '#fff7e0'],
      speed: 0.82,
      params: { travel: 2.3, trackReach: 2.5, dimStart: 0.52, dimSpan: 0.32, lampSize: 0.78, glowRadius: 0.62, motes: 40, flicker: 0.12 },
    },
    signalGlow: {
      about: 'A bold bright marker lamp: a large glowing lens and wide halo that snaps out in a small shadow.',
      colors: ['#4df7ff', '#123a7a', '#9fe9ff', '#f2ffff'],
      speed: 1.3,
      params: { travel: 1.1, dimStart: 0.36, dimSpan: 0.18, glowRadius: 1.25, lampSize: 1.28, shadowSpan: 0.5, flicker: 0.55, motes: 12 },
    },
    emberTrail: {
      about: 'A sparking lamp that throws many embers while flickering out into a shallow shadow.',
      colors: ['#ffd166', '#8a3b12', '#fff0b0', '#fffdf2'],
      speed: 0.95,
      params: { travel: 1.7, dimStart: 0.42, dimSpan: 0.34, glowRadius: 0.72, lampSize: 1.1, shadowSpan: 0.55, motes: 48, flicker: 0.65 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
