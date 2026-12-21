import { clamp01, defineEffect, ease, TAU } from '../../core/index.ts';
import type { Fx, Vec2, Vec3 } from '../../core/index.ts';
import { rockGritMouth, rockGritSpill } from '../../shapes/rock-grit.ts';

type Param = 'count' | 'grainSize' | 'spread' | 'fall' | 'crack' | 'boulder' | 'spill' | 'glow';

// Boulder profile: radius against height in local units before the boulder scale, from the flat base to the crown.
const PROFILE: readonly Vec2[] = [
  [0.54, 0], [0.74, 0.12], [0.84, 0.42], [0.80, 0.78], [0.66, 1.10], [0.44, 1.38], [0.20, 1.56], [0, 1.62],
];
const ROCK_HEIGHT = 1.62;
// Bearing of the glowing crack across the front-right face, measured from +z toward +x.
const CRACK_BEARING = 0.78;
// The grain stream leaves the crack mouth downward, a little to the right and out from the rock face.
const POUR_DIR = -Math.PI / 2 + 0.3;
const POUR_TILT = 0.14;
const POUR_SPEED = 0.5;
// Cut outlines of the loose stones around the boulder: [right, up] in local units before `size` scales them.
const FOOT_OUTLINE: readonly Vec2[] = [[-0.5, 0], [0.32, -0.04], [0.55, 0.3], [0.28, 0.72], [-0.24, 0.78], [-0.58, 0.36]];
const SHOULDER_OUTLINE: readonly Vec2[] = [[-0.46, 0], [0.24, -0.06], [0.52, 0.26], [0.34, 0.7], [-0.2, 0.8], [-0.54, 0.42]];
// Positions of the loose stones as [right, away, height, size, turn, tilt] before the boulder scale.
const STONES: readonly (readonly [number, number, number, number, number, number])[] = [
  [-0.52, -0.52, 0.02, 0.62, 0.5, 0],
  [0.8, 0.12, 0.02, 0.56, 2, 0],
  [-0.78, 0.32, 0.02, 0.58, 3.2, 0],
  [-0.5, 0.22, 1.02, 0.42, 0.4, 0.35],
  [-0.28, -0.42, 0.62, 0.4, 0.9, -0.3],
];

/** Radius of the boulder at a local height, interpolated from the lathe profile. */
function rockRadius(localY: number): number {
  for (let i = 1; i < PROFILE.length; i++) {
    const a = PROFILE[i - 1]!;
    const b = PROFILE[i]!;
    if (localY <= b[1]) return a[0] + (b[0] - a[0]) * clamp01((localY - a[1]) / Math.max(1e-4, b[1] - a[1]));
  }
  return 0;
}

function buildGritSpill(fx: Fx<Param>, calm: boolean): void {
  const { count, grainSize, spread, fall, crack, boulder, spill: pool, glow: glowAmt } = fx.p as Record<Param, number>;
  const k = Math.sqrt(fx.intensity);
  const rock = boulder * k;
  const rockH = ROCK_HEIGHT * rock;
  const phase = fx.rand.range(0, TAU);
  const rockTurn = fx.rand.angle();
  const tail = (u: number): number => 1 - ease.smooth(clamp01(u / 0.86));

  // ---- The boulder: a lathe solid with cut stones around its foot and shoulders, so it turns as a real rock.
  fx.mesh({
    name: 'rock', geometry: { kind: 'lathe', profile: PROFILE, segments: 10 },
    size: rock, rot: rockTurn,
    color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.42, emissive: 0.07,
    fallback: 'none', close: { size: tail },
  });
  for (let i = 0; i < STONES.length; i++) {
    const [sx, sy, sz, ss, turn, tilt] = STONES[i]!;
    fx.mesh({
      name: 'rock', geometry: { kind: 'extrude', outline: i < 3 ? FOOT_OUTLINE : SHOULDER_OUTLINE, depth: 0.55, bevel: 0.09 },
      pos: [sx * rock, sy * rock, sz * rock], size: ss * rock, rot: rockTurn + turn, tilt,
      color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.34, emissive: 0.05,
      fallback: 'none', close: { size: tail },
    });
  }

  // ---- The crack: a jagged seam of light lying on the rock surface, hottest at the mouth where the grit leaves.
  const mouthY = crack * rockH;
  const span = Math.max(0.1 * rock, Math.min(0.46 * rock, mouthY - 0.05 * rock, rockH - 0.04 * rock - mouthY));
  const seamBearing = (s: number): number =>
    CRACK_BEARING + 0.2 * (s - 0.5) + 0.1 * Math.sin((s - 0.5) * 7.2 + phase) + 0.035 * Math.sin(s * 29 + phase * 2);
  const surface = (s: number): Vec3 => {
    const y = mouthY + (0.5 - s) * 2 * span;
    const r = Math.max(0.05 * rock, rockRadius(clamp01(y / rock))) * rock * 1.02;
    const turn = seamBearing(s);
    return [r * Math.sin(turn), y, r * Math.cos(turn)];
  };
  const [mouthX, , mouthZ] = surface(0.5);
  const turnMouth = seamBearing(0.5);
  const mouthNormal: Vec3 = [Math.sin(turnMouth), 0.16, Math.cos(turnMouth)];
  const glowScale = 0.72 + 0.28 * glowAmt;
  const crackW = 0.078 * rock * glowScale;
  fx.ribbon({
    name: 'crack', segments: 34,
    path: (s: number) => surface(s),
    width: (u: number) => crackW * (0.84 + 0.16 * Math.sin(TAU * u + phase)),
    taper: (s: number) => Math.pow(Math.max(0, Math.sin(Math.PI * s)), 0.42) * (0.66 + 0.34 * Math.abs(Math.sin(s * 16 + phase * 3))),
    color: ['primary', 'accent', 'core', 'accent', 'primary'],
    glow: 0.9,
    close: { size: tail, alpha: tail },
  });
  fx.shape(rockGritMouth, {
    name: 'crack', pos: [mouthX, mouthY, mouthZ + 0.02 * rock], facing: mouthNormal,
    size: (u: number) => 0.15 * rock * glowScale * (0.94 + 0.06 * Math.sin(TAU * u + phase)),
    color: 'core', color2: 'accent', glow: 0.6,
    p: { width: 0.62, phase, brim: 0.5 + 0.3 * glowAmt },
    close: { size: tail },
  });

  // ---- The stream: glowing grains pour from the crack mouth under real gravity down to the foot of the rock.
  const fallT = (-POUR_SPEED + Math.sqrt(POUR_SPEED * POUR_SPEED + 2 * fall * mouthY)) / fall;
  const grain = grainSize * k * Math.sqrt(boulder);
  fx.field({
    name: 'grit', sprite: 'mote',
    count: count * fx.duration * fx.intensity * (calm ? 0.55 : 1),
    emit: fx.duration,
    life: [fallT * 0.8, fallT],
    from: { shape: 'disc', r: 0.075 * rock, at: [mouthX, mouthY] },
    from3d: { shape: 'box', at: [mouthX, mouthY, mouthZ], w: 0.16 * rock, h: 0.05 * rock, d: 0.08 * rock },
    dir: POUR_DIR, spread: spread * (calm ? 0.6 : 1), tilt: POUR_TILT,
    speed: [0.18, 0.9],
    gravity: fall,
    drag: 0.1,
    size: [grain * 0.72, grain * 1.12],
    aspect: [0.85, 1.3],
    spin: [-5, 5],
    color: ['accent', 'accent', 'primary', 'primary'],
    sizeOver: (u: number) => Math.min(1, u * 10) * Math.pow(Math.sin(Math.PI * u), 0.34),
    alphaOver: (u: number) => Math.min(1, u * 9) * (1 - Math.pow(u, 3)),
    glow: Math.min(1, 0.42 + 0.26 * glowAmt),
  });

  // ---- Where the stream reaches the floor: a glowing mound of spilled grit, a small heap of hot crumbs and
  // embers lifting off the hot spill.
  const landX = mouthX + Math.cos(POUR_DIR) * POUR_SPEED * fallT;
  const landZ = mouthZ + Math.sin(POUR_TILT) * POUR_SPEED * fallT;
  const groundY = -landZ;
  const spillSize = 0.64 * pool * Math.sqrt(rock) * (0.86 + 0.14 * glowAmt);
  fx.shape(rockGritSpill, {
    name: 'spill', space: 'ground', pos: [landX, groundY], rot: Math.atan2(groundY, landX),
    size: (u: number) => spillSize * (0.96 + 0.04 * Math.sin(TAU * u + phase)),
    color: 'accent', color2: 'primary', color3: 'core',
    glow: 0.55,
    p: { width: 0.66, phase, grains: 9 },
    close: { size: tail },
  });
  fx.mesh({
    name: 'spill', geometry: 'dome', pos: [landX, groundY, 0], size: 0.24 * spillSize,
    color: 'primary', color2: 'core', color3: 'accent', rim: 0.7,
    emissive: Math.min(1, 0.5 + 0.35 * glowAmt),
    fallback: 'none', close: { size: tail },
  });
  fx.field({
    name: 'spill', sprite: 'flare',
    count: 46 * fx.intensity * (calm ? 0.45 : 1) * (0.5 + 0.5 * glowAmt),
    emit: fx.duration,
    life: [0.6, 1.0],
    from: { shape: 'disc', r: 0.3 * spillSize, at: [landX, groundY * 0.45 + 0.06] },
    from3d: { shape: 'box', at: [landX, 0.12, -groundY], w: 0.72 * spillSize, h: 0.14, d: 0.6 * spillSize },
    speed: [0.04, 0.24],
    gravity: -0.5,
    drag: 0.9,
    size: [0.028 * k, 0.058 * k],
    aspect: [1, 1.3],
    spin: [-1.5, 1.5],
    color: ['core', 'accent', 'accent', 'primary'],
    sizeOver: (u: number) => Math.pow(Math.sin(Math.PI * u), 1.1),
    alphaOver: (u: number) => Math.min(1, u * 8) * Math.pow(1 - u, 1.15),
    glow: 0.95,
  });

  // ---- Warm light pouring from the crack mouth.
  fx.light({
    name: 'crack', color: 'primary', pos: [mouthX, mouthY], radius: 2.2 * rock,
    intensity: (u: number) => (0.45 + 1.5 * glowAmt) * (0.86 + 0.14 * Math.sin(TAU * u + phase)) * (calm ? 0.65 : 1),
  });

  fx.sound('hiss', { loop: true, volume: calm ? 0.18 : 0.26, pitch: 1.32 });
  fx.sound('sparkle', { loop: true, volume: calm ? 0.08 : 0.12, pitch: 0.82 });
}

export default defineEffect({
  id: 'earth.glowing-grit-spill',
  title: 'Glowing grit spilling from rock',
  category: 'earth',
  use: 'Place at a cracked boulder on the ground while it leaks a stream of glowing grit from the glowing crack down to a pile at its foot.',
  find: {
    en: ['glowing grit spilling from rock', 'hot sand pouring from boulder crack', 'luminous gravel leak', 'cracked rock spilling embers', 'glowing gravel stream'],
    zh: ['发光砂砾从岩石裂缝溢出', '岩缝漏出炽热砂砾', '岩石裂缝发光颗粒', '矿石裂缝流出火星'],
  },
  events: ['fire.burn'],
  timing: 'sustained', duration: 2, attack: 0, release: 0.7,
  extent: 1.45, extentMax: 2.8, center: [0.12, 0.32],
  kind: 'grains', objects: ['rock'],
  params: {
    count: { default: 260, min: 90, max: 460, about: 'Glowing grains that spill out of the crack each second.' },
    grainSize: { default: 0.085, min: 0.06, max: 0.125, about: 'Half-width of a typical grain in units.' },
    spread: { default: 0.46, min: 0.14, max: 1.05, about: 'Angle in radians that the falling stream fans out through.' },
    fall: { default: 9.2, min: 6.5, max: 12.5, about: 'Downward acceleration of the grains in units per second squared.' },
    crack: { default: 0.62, min: 0.34, max: 0.84, about: 'Height of the crack mouth as a fraction of the rock height.' },
    boulder: { default: 1, min: 0.8, max: 1.25, about: 'Scale of the boulder and its stones.' },
    spill: { default: 1, min: 0.55, max: 1.5, about: 'Size of the glowing spill and its pile on the ground.' },
    glow: { default: 1, min: 0.35, max: 1.7, about: 'Strength of the glowing crack, the light and the embers.' },
  },
  variants: {
    goldVein: {
      about: 'Molten golden grit spills in a narrow stream from a wide crack and leaves a bright pile.',
      colors: ['#ffb62e', '#7a2f0d', '#ffe28b', '#fffbe6'], glow: 1.3,
      params: { count: 300, grainSize: 0.095, spread: 0.34, spill: 1.15, fall: 10.2, crack: 0.7 },
    },
    frostSeep: {
      about: 'A fine pale blue grit trickles fast from a high crack in a small cold boulder.',
      colors: ['#7fd0ff', '#1d3e66', '#d8f4ff', '#ffffff'], glow: 1.2,
      params: { count: 440, grainSize: 0.062, spread: 0.18, spill: 0.75, boulder: 0.95, crack: 0.78, fall: 8 },
    },
    heavyCrumble: {
      about: 'Coarse rust-red rubble drops slowly from a low crack and builds a wide dim pile.',
      colors: ['#d08a52', '#432620', '#ffd39a', '#fff0d2'], glow: 0.6, speed: 0.85,
      params: { count: 140, grainSize: 0.12, spread: 0.72, fall: 7.2, spill: 1.42, boulder: 1.18, crack: 0.42 },
    },
    mossVein: {
      about: 'A vivid green glow spills a broad fan of fine gritty grains from the middle of the boulder.',
      colors: ['#8dff5a', '#1d4a2a', '#d6ff9e', '#f6ffe6'], glow: 1.15,
      params: { count: 380, grainSize: 0.072, spread: 0.55, spill: 1.2, crack: 0.5 },
    },
  },
  build: (fx) => buildGritSpill(fx, false),
  reduced: (fx) => buildGritSpill(fx, true),
});
