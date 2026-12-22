import { defineEffect, fade, keys, TAU, type Fx, type Particle, type Role, type Vec2 } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { silverAura, silverOrb, silverPool } from '../../shapes/cradle-silver-glow.ts';
import type { MeshSpec } from '../../core/index.ts';

type Solid = Exclude<MeshSpec['geometry'], string>;

type Knob = 'swing' | 'span' | 'glow' | 'pulse' | 'motes' | 'rise' | 'pool';

/** Pivot height above the floor: the rockers are arcs of this radius, so the contact stays under the pivot. */
const H = 0.75;
/** Height of the glowing orb's centre above the pivot, in the cradle's own frame. */
const ORB_Z = 0.4;
/** Geometric mean of the floor view (1) and the 2D projection's height scale (0.866), so shapes sit in place in both. */
const RIDE = 0.9306;
const ROCKER_R = H;
const ROCKER_IN = 0.62;
const ARC_HALF = 0.72;
const T = 0.085;
const Z_BOT_MID = -0.52;
const Z_BOT_END = -0.12;
const Z_RIM_MID = 0.18;
const Z_RIM_END = 0.52;
const Z_END_TOP = 0.7;

const bottomAt = (x: number, s: number): number => Z_BOT_MID + (Z_BOT_END - Z_BOT_MID) * (x / s) ** 2;
const rimAt = (x: number, s: number): number => Z_RIM_MID + (Z_RIM_END - Z_RIM_MID) * Math.abs(x / s) ** 2.8;

/** Side profile of a cradle wall: raised ends and a dipped rim over a curved trough. */
function wallOutline(s: number): Vec2[] {
  const N = 12;
  const pts: Vec2[] = [];
  for (let i = 0; i <= N; i += 1) {
    const x = -s + (2 * s * i) / N;
    pts.push([x, bottomAt(x, s)]);
  }
  pts.push([s, rimAt(s, s)]);
  for (let i = N - 1; i >= 0; i -= 1) {
    const x = -s + (2 * s * i) / N;
    pts.push([x, rimAt(x, s)]);
  }
  return pts;
}

/** Curved plank forming the floor of the trough. */
function plankOutline(s: number): Vec2[] {
  const N = 12;
  const pts: Vec2[] = [];
  for (let i = 0; i <= N; i += 1) {
    const x = -s + (2 * s * i) / N;
    pts.push([x, bottomAt(x, s)]);
  }
  for (let i = N; i >= 0; i -= 1) {
    const x = -s + (2 * s * i) / N;
    pts.push([x, bottomAt(x, s) + T]);
  }
  return pts;
}

/** A thin raised head or foot board at the end of the cradle. */
function endOutline(xc: number, s: number): Vec2[] {
  const z0 = bottomAt(xc, s) - 0.012;
  const xl = xc - T / 2;
  const xr = xc + T / 2;
  const r = T * 0.42;
  return [
    [xl, z0], [xr, z0], [xr, Z_END_TOP - r], [xr - r * 0.45, Z_END_TOP - r * 0.4],
    [xc, Z_END_TOP], [xl + r * 0.45, Z_END_TOP - r * 0.4], [xl, Z_END_TOP - r],
  ];
}

/** Curved rocker rail: an arc band about the pivot, its outer edge touching the floor at the bottom. */
function rockerOutline(): Vec2[] {
  const N = 10;
  const pts: Vec2[] = [];
  for (let i = 0; i <= N; i += 1) {
    const a = -Math.PI / 2 - ARC_HALF + (2 * ARC_HALF * i) / N;
    pts.push([ROCKER_R * Math.cos(a), ROCKER_R * Math.sin(a)]);
  }
  for (let i = N; i >= 0; i -= 1) {
    const a = -Math.PI / 2 - ARC_HALF + (2 * ARC_HALF * i) / N;
    pts.push([ROCKER_IN * Math.cos(a), ROCKER_IN * Math.sin(a)]);
  }
  return pts;
}

const ROCKER: Solid = { kind: 'extrude', outline: rockerOutline(), depth: 0.09 };

/** Grey a sprite to silver while the game has not recoloured the part. */
function silverEach(fx: Fx<Knob>, part: string) {
  const tint = fx.recoloured(part);
  if (tint) return undefined;
  const shade = fx.look.backdrop === 'light' ? 0.62 : 1.1;
  return (p: Particle) => {
    const luma = p.rgb[0] * 0.3 + p.rgb[1] * 0.59 + p.rgb[2] * 0.11;
    const v = Math.min(1, shade * luma);
    p.rgb[0] = v; p.rgb[1] = v; p.rgb[2] = v;
  };
}

function rock(fx: Fx<Knob>, motion: number) {
  const { swing, span, glow, pulse, motes, rise, pool } = fx.p as Record<Knob, number>;
  const k = Math.sqrt(fx.intensity);
  const calm = motion < 1;
  const phase = fx.rand.angle();
  const s = span * k;
  const W = 0.72 * s;
  const R = glow * k;
  const amp = swing * motion;
  const theta = (u: number): number => amp * Math.sin(TAU * u + phase);
  const beat = (u: number): number => 1 + pulse * 0.3 * Math.sin(TAU * 2 * u + phase);
  const orbX = (u: number): number => ORB_Z * Math.sin(theta(u));
  const orbY = (u: number): number => RIDE * (H + ORB_Z * Math.cos(theta(u)));
  const orbPos = (u: number): [number, number, number] => [orbX(u), orbY(u), 0];
  const floorX = (u: number): number => 2.2 * ORB_Z * Math.sin(theta(u));

  const close = { size: keys([0, 1], [0.35, 1], [0.8, 0], [1, 0]) };
  const endClose = { size: keys([0, 1], [0.4, 1], [0.85, 0], [1, 0]) };
  const glowSilver = fx.recoloured('glow') ? 0 : 1;
  const poolSilver = fx.recoloured('pool') ? 0 : 1;

  // ---- The pool of silver light cast on the floor, swinging with the orb; then the cradle's contact shadow.
  fx.shape(silverPool, {
    name: 'pool', space: 'ground', pos: (u: number): Vec2 => [floorX(u), 0], size: [1.3 * pool * k, 0.64 * pool * k],
    color: 'secondary', color2: 'accent', color3: 'primary', glow: 0.32,
    p: { silver: poolSilver, ripple: 1, pulse }, close,
  });
  fx.shape(disc, {
    name: 'shadow', space: 'ground', pos: [0, 0], size: [1.02 * s, 0.36 * W], alpha: 0.36, glow: 0,
    color: 'dark', color2: 'dark', p: { radius: 0.85, hole: -0.1, bloom: 0.6 }, close,
  });

  // ---- The silver glow: a wide radiance, then the orb itself, both rocking in the cradle's frame.
  const orbSize = R / 0.62;
  fx.shape(silverAura, {
    name: 'glow', pos: orbPos, size: (u: number) => 2.2 * R * (1 + pulse * 0.07 * Math.sin(TAU * 2 * u + phase)),
    color: 'secondary', color2: 'accent', color3: 'primary', glow: 0.5,
    p: { silver: glowSilver, ripple: 1, pulse }, close,
  });
  fx.shape(silverOrb, {
    name: 'glow', pos: orbPos, size: (u: number) => orbSize * (1 + pulse * 0.07 * Math.sin(TAU * 2 * u + phase)),
    color: 'primary', color2: 'accent', color3: 'core', glow: 0.6,
    p: { silver: glowSilver, swirl: 1, pulse }, close,
  });
  fx.light({
    name: 'glow', color: 'primary', pos: [0, RIDE * (H + ORB_Z)],
    radius: 2.6 * Math.max(0.5, R + 0.4),
    intensity: (u: number) => (0.38 + 0.34 * pulse) * beat(u), close: { alpha: keys([0, 1], [0.35, 1], [0.85, 0], [1, 0]) },
  });

  // ---- The wooden cradle: curved trough bottom, twin side walls, raised end boards and two rocker rails.
  const wall: Solid = { kind: 'extrude', outline: wallOutline(s), depth: T };
  const plank: Solid = { kind: 'extrude', outline: plankOutline(s), depth: W };
  const endL: Solid = { kind: 'extrude', outline: endOutline(-(s - T / 2), s), depth: W };
  const endR: Solid = { kind: 'extrude', outline: endOutline(s - T / 2, s), depth: W };
  const wallAway = W / 2 - T / 2;
  const rockAway = W / 2 - 0.1;
  const solid = (geometry: Solid, pos: [number, number, number], color: Role, color2: Role, color3: Role, rim: number, emissive: number): MeshSpec => ({
    name: 'cradle', geometry, size: 1, pos, tilt: theta, variation: 0, color, color2, color3, rim, emissive, fallback: 'none', close,
  });
  const rocker = (away: number): MeshSpec => ({
    name: 'rockers', geometry: ROCKER, size: 1, pos: [0, away, H], tilt: theta, variation: 0,
    color: 'accent', color2: 'secondary', color3: 'primary', rim: 0.5, emissive: 0.1, fallback: 'none', close,
  });
  fx.mesh(rocker(rockAway));
  fx.mesh(rocker(-rockAway));
  fx.mesh({ ...solid(wall, [0, wallAway, H], 'primary', 'secondary', 'accent', 0.5, 0.1) });
  fx.mesh({ ...solid(endL, [0, 0, H], 'secondary', 'primary', 'accent', 0.62, 0.12) });
  fx.mesh({ ...solid(endR, [0, 0, H], 'secondary', 'primary', 'accent', 0.62, 0.12) });
  fx.mesh({ ...solid(wall, [0, -wallAway, H], 'primary', 'secondary', 'accent', 0.5, 0.1) });
  // Drawn last so the flat 2D projection shows the curved trough floor as a separate band under the side wall.
  fx.mesh({ ...solid(plank, [0, 0, H], 'secondary', 'primary', 'accent', 0.42, 0.06) });

  // ---- Silver specks lifting out of the orb and drifting up past the rim, spread through the cradle's depth.
  const baseY = RIDE * (H + ORB_Z);
  const spreadZ = (p: Readonly<Particle>) => (p.r[3] - 0.5) * W * 0.95 + (p.r[2] - 0.5) * 0.22 * p.u;
  const lift = rise * (calm ? 0.55 : 1);
  fx.sprites({
    name: 'motes', sprite: 'mote', rate: motes * fx.intensity, life: [0.55, 1.0],
    from: { shape: 'disc', r: 0.12 + 0.34 * R, at: [0, baseY] },
    dir: Math.PI / 2, spread: 0.55, speed: [0.14 * lift, 0.4 * lift], gravity: -0.52 * lift, drag: 0.35,
    wobble: { amp: 0.085 * lift, freq: 1.3 },
    size: [0.05 * k, 0.11 * k], sizeOver: keys([0, 0.35], [0.24, 1], [0.7, 0.82], [1, 0]),
    color: ['core', 'primary', 'secondary'], alphaOver: fade(0.08, 0.68), glow: 0.72,
    depthOffset: spreadZ, each: silverEach(fx, 'motes'), close: endClose,
  });
  fx.sprites({
    name: 'motes', sprite: 'flare', rate: motes * 0.38 * fx.intensity, life: [0.5, 1.0],
    from: { shape: 'disc', r: 0.16 + 0.42 * R, at: [0, baseY] },
    dir: Math.PI / 2, spread: 0.7, speed: [0.1 * lift, 0.34 * lift], gravity: -0.42 * lift, drag: 0.4,
    wobble: { amp: 0.12 * lift, freq: 1.8 },
    size: [0.04 * k, 0.085 * k], sizeOver: keys([0, 0], [0.3, 1], [0.62, 0.7], [1, 0]),
    color: ['accent', 'core', 'primary'], alphaOver: fade(0.1, 0.62), glow: 0.9,
    depthOffset: spreadZ, each: silverEach(fx, 'motes'), close: endClose,
  });

  fx.sound('hum', { loop: true, volume: 0.09, pitch: 0.7 });
}

export default defineEffect({
  id: 'ambient.silver-glow-rocking-cradle',
  title: 'Silver glow rocking inside a cradle',
  category: 'ambient',
  use: 'Place on the floor of a nursery or shrine for a silver glow that rocks back and forth inside a wooden cradle.',
  find: {
    en: ['silver glow rocking inside cradle', 'glowing orb in a rocking cradle', 'rocking bassinet with a silver light', 'silver light rocking in a cradle', 'cradle with a glowing glow'],
    zh: ['摇篮里摇晃的银色光芒', '摇篮中的银光', '摇晃的摇篮与银色微光', '银色光球在摇篮里摇晃'],
  },
  events: ['ambient.fireflies', 'ambient.dust'],
  timing: 'loop', duration: 2, release: 0.5,
  center: [0, 0.86], extent: 1.52, extentMax: 1.84,
  kind: 'glow', objects: ['cradle', 'rockers'],
  params: {
    swing: { default: 0.3, min: 0.09, max: 0.42, about: 'Rocking angle in radians to either side of upright.' },
    span: { default: 1.18, min: 0.95, max: 1.42, about: 'Half length of the cradle from its middle to each raised end.' },
    glow: { default: 0.38, min: 0.24, max: 0.5, about: 'Radius of the silver orb of light.' },
    pulse: { default: 0.32, min: 0, max: 0.65, about: 'How deeply the glow breathes; 0 for a steady light.' },
    motes: { default: 10, min: 4, max: 20, about: 'Silver specks rising from the light each second.' },
    rise: { default: 1, min: 0.45, max: 1.4, about: 'How quickly the silver specks lift and drift away.' },
    pool: { default: 1, min: 0.55, max: 1.35, about: 'Size of the silver light pool on the floor.' },
  },
  variants: {
    ember: {
      about: 'A warm amber ember glows inside a walnut cradle that rocks more briskly.',
      colors: ['#ffb054', '#7a2c12', '#ff7a2e', '#fff0c4'], speed: 1.22,
      params: { swing: 0.31, pulse: 0.52, glow: 0.36, rise: 1.15 },
    },
    moonlit: {
      about: 'A pale moon-blue light rocks slowly in a tall blue-grey cradle.',
      colors: ['#b9e2ff', '#3f4f8c', '#6fa8ff', '#f2fbff'], speed: 0.74,
      params: { swing: 0.34, span: 1.32, motes: 14, rise: 1.2, pulse: 0.2 },
    },
    mini: {
      about: 'A small bedside cradle with a compact glow and just a few specks.',
      scale: 0.62, speed: 1.1,
      params: { span: 0.95, glow: 0.25, motes: 5, pool: 0.7 },
    },
    lullaby: {
      about: 'A deep slow rock with a broad soft glow and wide gentle specks for a quiet nursery.',
      colors: ['#e9dcff', '#6b5a9c', '#c0a6ff', '#fff8ff'], speed: 0.68,
      params: { swing: 0.17, glow: 0.42, pulse: 0.55, motes: 12, rise: 0.6, pool: 1.2 },
    },
  },
  build(fx) { rock(fx, 1); },
  reduced(fx) { rock(fx, 0.18); },
});
