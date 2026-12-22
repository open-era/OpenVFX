import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { dialMarks, dialPlate, glassRingArt, glintStar } from '../../shapes/glass-ring-highlight.ts';

type P = 'radius' | 'thickness' | 'sheenSpan' | 'sheenWidth' | 'orbit' | 'glintSize' | 'motes' | 'turns';

const DURATION = 2;
const RELEASE = 0.5;

/**
 * Closing curves over the release. The metal dial and glass ring stay whole a little longer while the light layers
 * thin out first, so the sheen and glint never float away from the ring they ride. Everything is gone before the end.
 */
const closeMesh = keys([0, 1], [0.34, 0.86], [0.78, 0], [1, 0]);
const closeLight = keys([0, 1], [0.12, 0.78], [0.4, 0], [1, 0]);
const closeAlpha = keys([0, 1], [0.16, 1], [0.42, 0], [1, 0]);

/** Dial radius as a share of the glass ring's outer radius: the metal bezel shows past the glass rim. */
const DIAL_RATIO = 1.09;
/** Number of engraved tick marks around the dial face. */
const TICKS = 24;
const HUB = 0.205;
const GROOVE = 0.66;

type Solid = { kind: 'custom'; positions: number[]; indices: number[]; normals: number[] };

/** A closed glass torus in the dial plane, built directly in view-space axes: x right, y up, z toward the viewer. */
function torusSolid(R: number, t: number, major = 24, minor = 8): Solid {
  const positions: number[] = [];
  const normals: number[] = [];
  const indices: number[] = [];
  for (let i = 0; i < major; i += 1) {
    const phi = (i / major) * TAU;
    const cp = Math.cos(phi), sp = Math.sin(phi);
    for (let j = 0; j < minor; j += 1) {
      const psi = (j / minor) * TAU;
      const cn = Math.cos(psi), sn = Math.sin(psi);
      positions.push((R + t * cn) * cp, (R + t * cn) * sp, t * sn);
      normals.push(cn * cp, cn * sp, sn);
    }
  }
  const at = (i: number, j: number): number => (i % major) * minor + (j % minor);
  for (let i = 0; i < major; i += 1) {
    for (let j = 0; j < minor; j += 1) {
      const a = at(i, j), b = at(i + 1, j), c = at(i + 1, j + 1), d = at(i, j + 1);
      indices.push(a, b, c, a, c, d);
    }
  }
  return { kind: 'custom', positions, indices, normals };
}

/** The turned metal dial in local units (radius 1): back plate, chamfered bezel, flat face and raised centre boss. */
const DIAL_PROFILE = [
  [0, -0.12], [0.88, -0.12], [1, -0.075], [1, -0.02], [0.92, 0.02], [0.24, 0.02], [0.19, 0.075], [0, 0.075],
] as const;
const DIAL_SOLID = { kind: 'lathe' as const, profile: DIAL_PROFILE, segments: 24 };
const DIAL_FACE_Z = 0.02;

/** Shared by the full play and its calm reduced-motion build so parts, colours and sounds never drift apart. */
function make(fx: Fx<P>, calm: boolean): void {
  const { radius, thickness, sheenSpan, sheenWidth, orbit, glintSize, motes, turns } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const R = radius * k;
  const t = thickness * k;
  const Rd = (R + t) * DIAL_RATIO;
  const soft = fx.look.edge > 0.2;
  const turnCount = Math.max(1, Math.round(turns));
  const laps = calm ? 0 : turnCount;
  const phase = fx.rand.next();
  const glintPhase = fx.rand.next();

  const faceZ = DIAL_FACE_Z * Rd;
  const ringZ = faceZ + t * 0.3;
  const decalZ = faceZ + 0.004 * Rd + 0.002 * k;
  const glintZ = faceZ + 0.028 * k;
  const orbitR = orbit * R;
  const glintAngle = (u: number): number => glintPhase * TAU + TAU * laps * u;
  const sheenHead = (u: number): number => phase * TAU + TAU * laps * u;

  // ---- 1. The solid metal dial: a turned plate facing the viewer.
  fx.mesh({
    name: 'dial', space: 'view', geometry: DIAL_SOLID, size: Rd, pos: [0, 0, 0],
    variation: 0, color: 'secondary', color2: 'primary', color3: 'accent',
    rim: 0.42, emissive: soft ? 0.1 : 0.04,
    close: { size: closeMesh },
    fallback: {
      shape: dialPlate,
      spec: {
        pos: [0, 0], size: Rd, color: 'secondary', color2: 'primary', color3: 'accent',
        glow: soft ? 0.06 : 0, close: { size: closeMesh },
        p: { hub: HUB },
      },
    },
  });

  // ---- 2. Engraved markings on the dial face, sitting just in front of the lathe face.
  fx.shape(dialMarks, {
    name: 'dial', pos: [0, 0, decalZ], facing: 'upright', size: Rd,
    color: 'secondary', color2: 'accent', color3: 'core',
    glow: soft ? 0.15 : 0.04, close: { size: closeMesh },
    p: { ticks: TICKS, hub: HUB, groove: GROOVE },
  });

  // ---- 3. The solid glass ring mounted on the dial rim.
  const Rout = R + t;
  fx.mesh({
    name: 'ring', space: 'view', geometry: torusSolid(R, t), size: 1, pos: [0, 0, ringZ],
    variation: 0, color: 'accent', color2: 'secondary', color3: 'core',
    rim: 0.85, emissive: soft ? 0.32 : 0.2,
    close: { size: closeMesh },
    fallback: {
      shape: glassRingArt,
      spec: {
        pos: [0, 0], size: Rout, color: 'accent', color2: 'secondary', color3: 'core',
        glow: soft ? 0.12 : 0.03, close: { size: closeMesh },
        p: { inner: (R - t) / Rout, sheen: 1 },
      },
    },
  });

  // ---- 4. The travelling sheen: a crescent of light on the front of the glass rim, covering only part of the ring.
  const sheenRho = R + t * 0.34;
  const sheenZ = ringZ + t * 0.94;
  const wideW = t * 1.5 * sheenWidth;
  const sheenPath = (s: number, u: number): [number, number, number] => {
    const th = sheenHead(u) - sheenSpan * (1 - s);
    return [sheenRho * Math.cos(th), sheenRho * Math.sin(th), sheenZ];
  };
  const corePath = (s: number, u: number): [number, number, number] => {
    const th = sheenHead(u) - sheenSpan * 0.9 * (1 - s);
    const rho = sheenRho + t * 0.08;
    return [rho * Math.cos(th), rho * Math.sin(th), sheenZ + t * 0.06];
  };
  const taperWide = (s: number): number => Math.pow(Math.sin(Math.PI * Math.pow(s, 1.45)), 0.9);
  const taperCore = (s: number): number => Math.pow(Math.sin(Math.PI * Math.pow(s, 1.55)), 1.6);
  fx.ribbon({
    name: 'sheen', segments: 22, path: sheenPath, width: wideW, taper: taperWide,
    color: ['accent', 'primary', 'core'], alpha: 1, glow: soft ? 0.4 : 0.12,
    close: { size: closeLight, alpha: closeAlpha },
  });
  fx.ribbon({
    name: 'sheen', segments: 18, path: corePath, width: wideW * 0.45, taper: taperCore,
    color: ['primary', 'core'], alpha: 1, glow: soft ? 0.65 : 0.22,
    close: { size: closeLight, alpha: closeAlpha },
  });

  // ---- 5. The light wake the glint drags across the metal dial face.
  const wakeSpan = 1.15;
  const wakePath = (s: number, u: number): [number, number, number] => {
    const th = glintAngle(u) - wakeSpan * (1 - s);
    return [orbitR * Math.cos(th), orbitR * Math.sin(th), glintZ - 0.008 * k];
  };
  const wakeTaper = (s: number): number => Math.pow(Math.sin(Math.PI * Math.pow(s, 1.15)), 1.15);
  fx.ribbon({
    name: 'glint', segments: 18, path: wakePath, width: glintSize * k * 0.95, taper: wakeTaper,
    color: ['primary', 'accent', 'core'], alpha: 1, glow: soft ? 0.35 : 0.1,
    close: { size: closeLight, alpha: closeAlpha },
  });

  // ---- 6. The orbiting glint itself: a star riding the dial face in front of the wake.
  const glintAt = (u: number): [number, number, number] => {
    const a = glintAngle(u);
    return [orbitR * Math.cos(a), orbitR * Math.sin(a), glintZ];
  };
  fx.shape(glintStar, {
    name: 'glint', pos: glintAt, facing: 'upright',
    size: (u: number) => glintSize * k * (0.86 + 0.14 * Math.sin(TAU * 2 * u + phase * TAU)),
    color: 'core', color2: 'accent', color3: 'primary',
    glow: soft ? 0.65 : 0.25, close: { size: closeLight },
    p: {
      spin: (u: number) => phase * TAU + (TAU / 4) * laps * u,
      core: 0.21, thin: 0.085, diag: 0.42, aura: 1,
    },
  });

  // ---- 7. Fine sparkles drifting around the dial and the glint's orbit, in depth just off the face.
  const n = Math.max(1, Math.round(motes * fx.intensity * (calm ? 0.5 : 1)));
  fx.sprites({
    name: 'motes', sprite: 'mote', rate: n * 1.6, life: [0.5, 1],
    from: { shape: 'ring', r: orbitR * 1.02 },
    speed: [0.015 * k, 0.06 * k], drag: 1.2,
    orbit: (calm ? 0 : TAU * turnCount) / DURATION,
    size: [0.028 * k, 0.055 * k],
    alphaOver: keys([0, 0], [0.14, 1], [0.68, 0.9], [1, 0]),
    color: ['primary', 'core', 'accent'], glow: 0.6,
    depthOffset: (p) => glintZ + (p.r[3] - 0.5) * 0.07 * k,
    close: { size: closeLight },
  });

  fx.sound('shimmer', { loop: true, volume: 0.24, pitch: 1.12 });
}

export default defineEffect({
  id: 'light.circling-glass-ring',
  title: 'Highlight circling a glass ring',
  category: 'light',
  use: 'Place on a glass ring mounted over a solid metal dial to show it is lit, enchanted or chosen; the sheen sweeps partway round the rim while a glint orbits the dial face.',
  find: {
    en: ['highlight circling a glass ring', 'glass ring highlight orbit', 'glint circling glass ring', 'shine sweeping around glass rim', 'metal dial glass ring glint', 'glass ring shimmer'],
    zh: ['环绕玻璃环的高光', '玻璃环旋转闪光', '玻璃环上的高光', '金属表盘上的玻璃环', '玻璃环光晕'],
  },
  events: ['ui.target'],
  timing: 'loop',
  duration: DURATION,
  release: RELEASE,
  extent: 1.22,
  extentMax: 1.58,
  kind: 'orbit',
  objects: ['dial', 'ring'],
  params: {
    radius: { default: 0.92, min: 0.72, max: 1.15, about: 'Radius of the glass ring centreline in effect units.' },
    thickness: { default: 0.14, min: 0.09, max: 0.23, about: 'Thickness of the glass ring tube in effect units.' },
    sheenSpan: { default: 1.6, min: 0.6, max: 2.8, about: 'Arc of the glass rim the travelling sheen covers, in radians; it never wraps the whole ring.' },
    sheenWidth: { default: 1, min: 0.55, max: 1.7, about: 'Width of the travelling glass sheen relative to the ring tube.' },
    orbit: { default: 0.62, min: 0.46, max: 0.78, about: 'Radius of the orbiting glint on the dial, as a share of the ring radius.' },
    glintSize: { default: 0.28, min: 0.16, max: 0.38, about: 'Half-size of the orbiting glint star in effect units.' },
    motes: { default: 10, min: 4, max: 22, about: 'Number of sparkle motes drifting around the dial with the glint.' },
    turns: { default: 1, min: 1, max: 3, about: 'Whole turns the glint and sheen make around the ring each loop.' },
  },
  variants: {
    amber: {
      about: 'Warm amber glass in a bronze dial with a long, broad sheen and fewer slow sparkles.',
      colors: ['#ffd27a', '#9a4f1c', '#fff2c8'],
      params: { sheenSpan: 2.2, sheenWidth: 1.15, thickness: 0.18, orbit: 0.66, motes: 7 },
    },
    frost: {
      about: 'Cool ice-blue glass with a narrow quick sheen and a busy swarm of sparkles.',
      colors: ['#8fe8ff', '#1f6fa8', '#e8fdff'], speed: 1.5,
      params: { sheenSpan: 1, sheenWidth: 0.8, thickness: 0.11, motes: 18, glintSize: 0.25 },
    },
    heavy: {
      about: 'A big thick ring under a broad sheen that turns slowly with a large glint.',
      colors: ['#ff9bd2', '#5b2a8a', '#fff0f8'], speed: 0.75,
      params: { radius: 1.1, thickness: 0.22, sheenSpan: 2.6, sheenWidth: 1.5, glintSize: 0.36, orbit: 0.7, motes: 14 },
    },
    mini: {
      about: 'A small compact dial with a few close sparkles for a small control.',
      scale: 0.66,
      params: { radius: 0.74, thickness: 0.13, orbit: 0.56, glintSize: 0.22, motes: 5, sheenSpan: 1.2 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
