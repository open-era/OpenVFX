import { clamp01, defineEffect, ease, fade, TAU } from '../../core/index.ts';
import type { Fx, Vec3 } from '../../core/index.ts';
import { contactShadow, filmFrame, filmReel, floorPool, lensFlare } from '../../shapes/film-frames-projector.ts';

type Params =
  | 'frames'
  | 'orbitRadius'
  | 'turns'
  | 'frameSize'
  | 'lean'
  | 'beamWidth'
  | 'beamReach'
  | 'flicker'
  | 'motes'
  | 'poolSize';

// Two seconds: exact whole drawings at 15 fps toon (30) and 12 fps pixel (24).
const PERIOD = 2;
const RELEASE = 0.6;

/** View-space anchor of the projector's lens mouth: right, height, toward the viewer. */
const LENS: Vec3 = [-0.18, 0.86, 0.24];
/** Beam angle above horizontal in the view plane, radians. */
const BEAM_ANGLE = 0.24;
/** How far the beam end drifts toward the viewer per unit of reach, so the cone has depth. */
const BEAM_Z_GAIN = 0.26;
/** Ground-space anchors of the projector stand and body: right, away, height. */
const STAND_X = -0.62;
const BODY_X = -0.67;
const BODY_Y = 0.86;
/** View-space anchors (right, height, toward the viewer) of the two film reels mounted on the body. */
const BIG_REEL = { x: -0.82, y: 1.33, z: 0.25 };
const SMALL_REEL = { x: -0.36, y: 1.14, z: 0.27 };
const BIG_REEL_R = 0.3;
const SMALL_REEL_R = 0.22;
/** Centre of the ring the film frames circle in, view axes, a little way out along the beam. */
const RING_CX = 0.42;
const RING_CY = 1.02;
const RING_CZ = 0.26;
/** Ground-space centre of the light pool thrown across the floor below the beam. */
const POOL_X = 0.6;

/** Turned pedestal: flared foot, slim column and a top plate that carries the body. */
const STAND_PROFILE: [number, number][] = [
  [0, 0], [0.3, 0], [0.32, 0.035], [0.275, 0.08], [0.13, 0.12], [0.085, 0.19], [0.072, 0.5], [0.125, 0.57], [0.15, 0.62], [0, 0.62],
];
/** Boxy projector head with a stepped top and a lens nose on the right, extruded in depth. */
const BODY_OUTLINE: [number, number][] = [
  [-0.34, -0.24], [0.22, -0.24], [0.28, -0.2], [0.28, -0.1], [0.46, -0.075], [0.49, -0.02], [0.49, 0.045],
  [0.46, 0.075], [0.28, 0.1], [0.28, 0.16], [0.08, 0.16], [0.04, 0.26], [-0.26, 0.26], [-0.34, 0.18],
];
const BODY_SOLID = { kind: 'extrude' as const, outline: BODY_OUTLINE, depth: 0.46, bevel: 0.02 };
/** A film reel drum: outer flange, flat face and raised centre hub. */
const REEL_PROFILE: [number, number][] = [
  [0, 0], [0.285, 0], [0.3, 0.015], [0.3, 0.085], [0.275, 0.105], [0.265, 0.11], [0.115, 0.11], [0.105, 0.145], [0.055, 0.165],
  [0, 0.165],
];

/** Closes by size everywhere, reaching nothing well before the release ends. */
const closeShut = (e: number): number => 1 - ease.in(clamp01(e / 0.36));
/** Ribbons also close their coverage so no zero-width band lingers to the last frame. */
const closeShutAlpha = (e: number): number => 1 - ease.in(clamp01(e / 0.26));

/** Shared by the full play and its calm reduced-motion build so parts, colours and sounds never drift apart. */
function make(fx: Fx<Params>, calm: boolean): void {
  const p = fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;

  const frameN = Math.max(3, Math.min(6, Math.round(p.frames)));
  const turnCount = Math.max(1, Math.round(p.turns));
  const laps = calm ? 0 : turnCount;
  const R = p.orbitRadius * k;
  const fSize = p.frameSize * k;
  const lean = p.lean;
  const cosLean = Math.cos(lean);
  const sinLean = Math.sin(lean);
  // Keep the lowest film cell above the floor however wide and flat the ring gets.
  const ringY = Math.max(RING_CY * k, R * cosLean + 0.6 * fSize + 0.03 * k);
  const ringX = RING_CX * k;
  const ringZ = RING_CZ * k;

  const flickAmp = p.flicker * (calm ? 0.25 : 1) * 0.5;
  const phA = fx.rand.range(0, TAU);
  const phB = fx.rand.range(0, TAU);
  const breathe = (u: number): number =>
    1 + flickAmp * (0.62 * Math.sin(TAU * u + phA) + 0.28 * Math.sin(TAU * 3 * u + phB) + 0.1 * Math.sin(TAU * 2 * u + 0.9));

  // ---- 1. The projector (object): pedestal, body and two film reels standing on the floor.
  fx.mesh({
    name: 'projector',
    geometry: { kind: 'lathe', profile: STAND_PROFILE, segments: 16 },
    size: k,
    pos: [STAND_X * k, 0, 0],
    variation: 0,
    color: 'secondary',
    color2: 'secondary',
    color3: 'accent',
    rim: 0.45,
    emissive: soft ? 0.18 : 0.08,
    close: { size: closeShut },
    fallback: 'none',
  });
  fx.mesh({
    name: 'projector',
    geometry: BODY_SOLID,
    size: k,
    pos: [BODY_X * k, 0, BODY_Y * k],
    variation: 0,
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    rim: 0.6,
    emissive: soft ? 0.26 : 0.12,
    close: { size: closeShut },
    fallback: 'none',
  });
  for (const reel of [
    { x: BIG_REEL.x, y: BIG_REEL.y, z: BIG_REEL.z, r: BIG_REEL_R },
    { x: SMALL_REEL.x, y: SMALL_REEL.y, z: SMALL_REEL.z, r: SMALL_REEL_R },
  ]) {
    fx.mesh({
      name: 'projector',
      space: 'view',
      geometry: { kind: 'lathe', profile: REEL_PROFILE, segments: 18 },
      size: (reel.r / BIG_REEL_R) * k,
      pos: [reel.x * k, reel.y * k, reel.z * k],
      variation: 0,
      color: 'primary',
      color2: 'primary',
      color3: 'accent',
      rim: 0.7,
      emissive: soft ? 0.28 : 0.12,
      close: { size: closeShut },
      fallback: {
        shape: filmReel,
        spec: {
          pos: [reel.x * k, reel.y * k, reel.z * k],
          size: (reel.r / 0.88) * k,
          color: 'primary',
          color2: 'accent',
          color3: 'secondary',
          glow: soft ? 0.25 : 0.06,
          close: { size: closeShut },
          p: { spokes: 6, coil: 0.62 },
        },
      },
    });
  }

  // ---- 2. Contact shadow under the stand on the floor.
  fx.shape(contactShadow, {
    name: 'projector',
    space: 'ground',
    pos: [STAND_X * k, 0, 0.01 * k],
    size: [0.42 * k, 0.25 * k],
    color: 'dark',
    glow: 0,
    close: { size: closeShut },
    p: { radius: 0.8, strength: 0.55 },
  });

  // ---- 3. The projector light: a cone widening along the beam, a hot core, and the lens flare at the mouth.
  const lensTip: Vec3 = [LENS[0] * k, LENS[1] * k, LENS[2] * k];
  const reach = p.beamReach * k;
  const beamEnd: Vec3 = [
    lensTip[0] + Math.cos(BEAM_ANGLE) * reach,
    lensTip[1] + Math.sin(BEAM_ANGLE) * reach,
    lensTip[2] + BEAM_Z_GAIN * reach,
  ];
  const beamPath = (s: number): Vec3 => [
    lensTip[0] + (beamEnd[0] - lensTip[0]) * s,
    lensTip[1] + (beamEnd[1] - lensTip[1]) * s,
    lensTip[2] + (beamEnd[2] - lensTip[2]) * s,
  ];
  const beamFull = 2 * p.beamWidth * k;
  const taperOuter = (s: number): number => 0.07 + 0.93 * Math.pow(s, 1.1);
  const taperCore = (s: number): number => 0.06 + 0.7 * s - 0.35 * s * s;
  fx.ribbon({
    name: 'beam',
    path: beamPath,
    segments: 14,
    width: (u: number) => beamFull * (0.9 + 0.2 * breathe(u)),
    taper: taperOuter,
    color: ['primary', 'accent', 'secondary'],
    alpha: 1,
    glow: soft ? 0.72 : 0.15,
    close: { size: closeShut, alpha: closeShutAlpha },
  });
  fx.ribbon({
    name: 'beam',
    path: beamPath,
    segments: 14,
    width: (u: number) => beamFull * 0.38 * (0.92 + 0.18 * breathe(u)),
    taper: taperCore,
    color: ['core', 'primary', 'accent'],
    alpha: 1,
    glow: soft ? 0.78 : 0.26,
    close: { size: closeShut, alpha: closeShutAlpha },
  });
  fx.shape(lensFlare, {
    name: 'lensFlare',
    pos: lensTip,
    size: (u: number) => 0.36 * k * (0.86 + 0.2 * breathe(u)),
    color: 'core',
    color2: 'accent',
    color3: 'primary',
    glow: soft ? 0.65 : 0.18,
    close: { size: closeShut },
    p: { core: 0.3, arm: 0.92, thin: 0.075, bloom: soft ? 1 : 0.4 },
  });

  // ---- 4. Film frames circling the projector light: each one rides a tilted 3D ring around the beam.
  const phase0 = fx.rand.next() * TAU;
  for (let i = 0; i < frameN; i += 1) {
    const phase = phase0 + (i / frameN) * TAU;
    const roll = fx.rand.range(-0.16, 0.16);
    const still = fx.rand.next();
    const twinkle = fx.rand.range(0, TAU);
    const sizeJit = fx.rand.range(0.92, 1.05);
    const angleAt = (u: number): number => phase + TAU * laps * u;
    const posAt = (u: number): Vec3 => {
      const a = angleAt(u);
      return [ringX + R * Math.cos(a), ringY + R * Math.sin(a) * cosLean, ringZ + R * Math.sin(a) * sinLean];
    };
    fx.shape(filmFrame, {
      name: 'frames',
      pos: posAt,
      size: (u: number) => fSize * sizeJit * (calm ? 1 : 0.96 + 0.04 * Math.sin(TAU * 2 * u + twinkle)),
      rot: (u: number) =>
        calm ? roll : roll + 0.16 * Math.cos(angleAt(u) + 0.6) + 0.05 * Math.sin(TAU * u + twinkle),
      color: 'primary',
      color2: 'core',
      color3: 'accent',
      glow: soft ? 0.62 : 0.16,
      close: { size: closeShut },
      p: { frame: still, lit: (u: number) => 0.78 + 0.22 * breathe(u) },
    });
  }

  // ---- 5. Light pool thrown on the floor below the beam, with a projected film strip sliding across it.
  fx.shape(floorPool, {
    name: 'pool',
    space: 'ground',
    pos: [POOL_X * k, 0.02 * k, 0.012 * k],
    size: [p.poolSize * k, p.poolSize * 0.42 * k],
    color: 'primary',
    color2: 'accent',
    color3: 'secondary',
    glow: soft ? 0.55 : 0.12,
    close: { size: closeShut },
    p: {
      radius: 0.84,
      scroll: (u: number) => (calm ? 0 : u),
      glow: soft ? (u: number) => 0.82 + 0.18 * breathe(u) : 1,
    },
  });

  // ---- 6. Dust motes drifting inside the beam cone, emitted in 3D from the lens mouth.
  const bx = beamEnd[0] - lensTip[0];
  const by = beamEnd[1] - lensTip[1];
  const bz = beamEnd[2] - lensTip[2];
  const beamLen = Math.hypot(bx, by, bz) || 0.2;
  fx.field({
    name: 'motes',
    sprite: 'mote',
    rate: (p.motes * fx.intensity) / 0.75,
    life: [0.5, 1],
    from3d: { shape: 'cone', at: lensTip, r: p.beamWidth * 0.92 * k, h: beamLen },
    dir: Math.atan2(by, bx),
    tilt: Math.asin(Math.max(-1, Math.min(1, bz / beamLen))),
    spread: 0.16,
    speed: [0.06, 0.34],
    gravity: 0.35,
    drag: 0.55,
    flow: { strength: 0.12, scale: 0.45, scroll: 0.8, z: 0.04 },
    size: [0.022 * k, 0.048 * k],
    rot: [0, TAU],
    spin: [-1.4, 1.4],
    color: ['core', 'primary', 'accent'],
    alphaOver: fade(0.12, 0.32),
    glow: 0.78,
    close: { size: closeShut },
  });

  fx.sound('hum', { loop: true, volume: 0.32, pitch: 1.06 });
  fx.sound('shimmer', { loop: true, volume: 0.14, pitch: 1.2 });
}

export default defineEffect({
  id: 'light.film-frames-circling-projector',
  title: 'Film frames circling projector light',
  category: 'light',
  kind: 'orbit',
  objects: ['projector'],
  use: 'Place on the floor where a film projector stands to wrap its light beam with glowing film frames circling the projector light, dust in the beam and a light pool on the floor.',
  find: {
    en: [
      'film frames circling projector light',
      'film frames circling projector',
      'circling film frames projector beam',
      'projector light film frame orbit',
      'spinning film frames around projector light',
      'cinema projector film loop',
    ],
    zh: ['胶片画格围绕放映机灯光', '胶片画格环绕投影灯', '围绕投影机的胶片画格', '旋转胶片画格与放映机光束'],
  },
  events: ['ambient.dust'],
  timing: 'loop',
  duration: PERIOD,
  attack: 0,
  release: RELEASE,
  extent: 1.62,
  extentMax: 2.0,
  center: [0.22, 0.74],
  params: {
    frames: { default: 5, min: 3, max: 6, about: 'Number of glowing film frames circling the projector light; rounded to a whole number.' },
    orbitRadius: { default: 0.7, min: 0.52, max: 0.9, about: 'Radius of the ring the film frames circle in, in effect units.' },
    turns: { default: 1, min: 1, max: 3, about: 'Whole turns the film frames make around the projector light each loop.' },
    frameSize: { default: 0.3, min: 0.22, max: 0.4, about: 'Half-size of each film frame quad in effect units.' },
    lean: { default: 0.55, min: 0.25, max: 0.95, about: 'Tilt of the frame ring into depth toward the viewer, in radians.' },
    beamWidth: { default: 0.46, min: 0.26, max: 0.66, about: 'Half-width of the projector light beam where it reaches its far end.' },
    beamReach: { default: 1.65, min: 1.15, max: 2.05, about: 'How far the projector beam throws across the scene, in effect units.' },
    flicker: { default: 0.3, min: 0.05, max: 0.7, about: 'How strongly the beam, lens flare and film frames flicker each loop.' },
    motes: { default: 70, min: 20, max: 180, about: 'Dust motes drifting inside the projector beam.' },
    poolSize: { default: 0.86, min: 0.55, max: 1.2, about: 'Half-width of the light pool thrown across the floor.' },
  },
  variants: {
    silentFilm: {
      about: 'Warm sepia frames spin quickly in a narrow flickering beam with a busy bed of dust.',
      colors: ['#ffd27a', '#9a5a24', '#fff2cc'],
      params: { frames: 4, frameSize: 0.34, turns: 2, flicker: 0.58, motes: 130, beamWidth: 0.34 },
    },
    wideBeam: {
      about: 'A wide cool blue beam floods the floor while a small tight ring of frames circles slowly.',
      colors: ['#8fe8ff', '#1f5fa8', '#e8fdff'],
      params: { beamWidth: 0.62, beamReach: 1.95, poolSize: 1.08, orbitRadius: 0.6, frameSize: 0.25, turns: 1 },
    },
    midnight: {
      about: 'A violet midnight projector spins six small frames fast in a deep pulsing glow with thick dust.',
      colors: ['#b48cff', '#3b2a8a', '#e9d8ff'],
      speed: 0.8,
      params: { frames: 6, frameSize: 0.25, turns: 3, flicker: 0.66, motes: 160, orbitRadius: 0.84, poolSize: 0.95 },
    },
    mini: {
      about: 'A small compact desk projector with three close frames and a short tight beam.',
      scale: 0.62,
      params: { frames: 3, orbitRadius: 0.55, frameSize: 0.22, beamWidth: 0.28, beamReach: 1.3, poolSize: 0.62, motes: 26 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
