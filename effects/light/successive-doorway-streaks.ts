import { clamp01, defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { doorwayTunnel } from '../../shapes/doorway-tunnel.ts';

type Params = 'doors' | 'streaks' | 'spread' | 'thickness' | 'length' | 'open' | 'narrow' | 'spacing' | 'span' | 'height' | 'glow' | 'motes';

/** Two seconds: a whole number of drawings at 12 and 15 a second. */
const DURATION = 2;
/** Camera distance to the z = 0 plane, in effect units. */
const CAM = 1.55;
/** Depth of the nearest doorway. */
const Z0 = 0.3;
/** Camera height as a share of the nearest doorway's height: below every opening top, so openings stay nested. */
const HORIZON_FRAC = 0.36;
/** The narrowest an opening or the light through it may become. */
const APERTURE_MIN = 0.42;

interface Lane {
  lx: number;
  ly: number;
}

/** Colour orders for the streaks, rotated so every role takes its turn at tail, middle and head. */
const STREAK_INKS: readonly (readonly Role[])[] = [
  ['primary', 'secondary', 'accent', 'core'],
  ['secondary', 'primary', 'core', 'accent'],
  ['accent', 'primary', 'secondary', 'core'],
  ['core', 'accent', 'primary', 'secondary'],
  ['primary', 'accent', 'secondary', 'core'],
  ['secondary', 'accent', 'primary', 'core'],
  ['accent', 'secondary', 'primary', 'core'],
];

/**
 * Light streaks rush down a corridor of successive door frames, receding along depth. The doors, the light inside
 * each opening and the streak paths are designed in 3D and projected with one perspective camera; `calm` is the
 * reduced-motion build, with fewer, steady-lit streaks and no sweeping front.
 */
function make(fx: Fx<Params>, calm: boolean): void {
  const p = fx.p as Record<Params, number>;
  const { streaks, spread, thickness, length, open: openN, narrow, spacing: spacingP, span: spanP, height: heightP, glow, motes } = p;
  const k = Math.sqrt(fx.intensity);
  const cam = CAM * k;
  const z0 = Z0 * k;
  const spacing = spacingP * k;
  const span = spanP * k;
  const height = heightP * k;
  const horizon = HORIZON_FRAC * height;
  const doors = Math.max(2, Math.min(6, Math.round(p.doors)));
  const f0 = cam / (cam + z0);
  const pad = (0.10 + 0.14 * glow) * k;
  const S = Math.max(span * f0, (height - horizon) * f0, horizon * f0) + pad;
  const zStart = z0 - 0.55 * k;
  const zLast = z0 + (doors - 1) * spacing;
  const zEnd = zLast + 0.55 * k;
  const frontEnd = zLast + 0.25 * k;
  const frontAt = (u: number): number => calm
    ? z0 + 0.4 * spacing
    : zStart + (frontEnd - zStart) * clamp01((u - 0.04) / 0.86);
  const fadeOut = (u: number): number => clamp01((1 - u) / 0.22);

  // The opening and the light's reach along z: the nearest door's opening, narrowing by `narrow` at each doorway.
  const aLast = Math.max(APERTURE_MIN, openN * Math.pow(narrow, doors - 1));
  const apAt = (z: number): number => {
    const u = (z - z0) / spacing;
    if (u <= 0) return openN;
    if (u >= doors - 1) return aLast;
    const i0 = Math.floor(u);
    const t = u - i0;
    const a0 = Math.max(APERTURE_MIN, openN * Math.pow(narrow, i0));
    const a1 = Math.max(APERTURE_MIN, openN * Math.pow(narrow, i0 + 1));
    return a0 + (a1 - a0) * t;
  };

  // Light pouring through the openings, then the door frames that mask it.
  const tunnelParams = { cam, horizon, z0, spacing, doors, open: openN, narrow, span, height, front: frontAt, bloom: glow };
  fx.shape(doorwayTunnel, {
    name: 'aperture', dur: DURATION, pos: [0, horizon], size: [S, S],
    color: 'core', color2: 'accent', color3: 'primary', glow: 0.9, alpha: fadeOut,
    p: { ...tunnelParams, mode: 1 },
  });
  fx.shape(doorwayTunnel, {
    name: 'doorways', dur: DURATION, pos: [0, horizon], size: [S, S],
    color: 'secondary', color2: 'primary', color3: 'accent', glow: 0.25, alpha: fadeOut,
    p: { ...tunnelParams, mode: 0 },
  });

  // A light at the nearest doorway for hosts that light the scene.
  const frontPulse = (u: number): number => Math.exp(-Math.pow((frontAt(u) - z0 - 0.4 * spacing) / (0.75 * spacing + 0.1), 2));
  const lightY = horizon + (height * openN * 0.5 - horizon) * f0;
  fx.light({
    name: 'aperture', color: 'primary', pos: [0, lightY], radius: (2.2 * span) / 0.86,
    intensity: (u) => (calm ? 0.65 : 0.42 + 0.72 * frontPulse(u)) * clamp01((1 - u) / 0.2),
  });

  // Light streaks: 3D paths through the narrowing openings, projected to ribbons that sweep from near to far.
  const wanted = calm ? Math.max(1, p.streaks * 0.5) : p.streaks;
  const n = Math.max(1, Math.min(12, Math.round(wanted * k)));
  const life = DURATION * 0.68;
  const start0 = 0.02;
  const startSpan = Math.max(0.02, DURATION - life - start0);
  const baseAng = fx.rand.angle();
  const lanes: Lane[] = [];
  for (let i = 0; i < n; i += 1) {
    const ang = baseAng + ((i + fx.rand.range(-0.28, 0.28)) / n) * TAU;
    const mag = fx.rand.range(0.55, 0.95);
    lanes.push({ lx: Math.cos(ang) * mag, ly: Math.sin(ang) * mag });
  }
  const project = (lane: Lane, s: number): readonly [number, number] => {
    const z = zStart + (zEnd - zStart) * s;
    const a = apAt(z);
    const f = cam / (cam + z);
    const ow = span * a;
    const oh = height * a;
    const wx = lane.lx * spread * 0.9 * ow;
    const wy = oh * 0.5 + lane.ly * spread * 0.9 * oh * 0.5;
    return [wx * f, horizon + (wy - horizon) * f];
  };
  const A0 = 0.05;
  const T = (1 - A0) / (1 + length);
  const L = length * T;
  const head = (u: number): number => clamp01((u - A0) / T);
  const tail = (u: number): number => clamp01((u - A0 - L) / T);
  const env = keys([0, 0], [0.07, 1], [0.86, 1], [0.98, 0]);
  const taper = (q: number): number => 1.35 - 0.6 * q;
  for (let i = 0; i < n; i += 1) {
    const lane = lanes[i]!;
    const at = start0 + (n > 1 ? (i / (n - 1)) * startSpan : 0);
    const width = (u: number): number => {
      const sMid = (head(u) + tail(u)) * 0.5;
      const zMid = zStart + (zEnd - zStart) * sMid;
      const fMid = cam / (cam + zMid);
      return thickness * k * 0.85 * fMid * env(u);
    };
    fx.ribbon({
      name: 'streaks', at, dur: life, segments: 16,
      path: (s) => project(lane, s),
      head, tail, width, taper,
      color: STREAK_INKS[i % STREAK_INKS.length]!,
      alpha: 1, glow: 0.9,
    });
  }

  // Dust motes drifting and settling through the corridor in 3D (from3d box volume).
  const motesNow = Math.max(1, Math.round(motes * fx.intensity));
  fx.field({
    name: 'motes', sprite: 'mote', count: motesNow, emit: 0.8, life: [0.45, 0.95],
    from3d: {
      shape: 'box', w: span * 1.3, h: height * 0.36, d: (zEnd - zStart) * 0.85,
      at: [0, height * 0.44, (zStart + zEnd) * 0.5],
    },
    from: { shape: 'box', w: span * 1.3, h: height * 0.36, at: [0, height * 0.44] },
    speed: [0.03 * k, 0.18 * k], gravity: 0.35, drag: 0.35,
    flow: { strength: 0.16 * k, scale: 0.55 * k, scroll: 0.9, z: 0.10 * k },
    size: [0.032 * k, 0.075 * k], sizeOver: (u) => 1 - 0.35 * u,
    aspect: [1, 1.25], spin: [-1.2, 1.2],
    color: ['core', 'accent', 'primary', 'secondary'],
    alphaOver: keys([0, 0], [0.14, 1], [0.72, 0.85], [1, 0]), glow: 0.9,
  });

  fx.sound('whoosh', { at: 0.04, volume: 0.32, pitch: 1.05 });
  fx.sound('sweep', { at: 0.42, volume: 0.26, pitch: 0.85 });
  fx.sound('chime', { at: 0.78, volume: 0.16, pitch: 1.15 });
}

export default defineEffect({
  id: 'light.successive-doorway-streaks',
  title: 'Streaks through successive doorways',
  category: 'light',
  use: 'Play at a corridor, portal or threshold when light streaks rush through successive door frames and narrow at each opening.',
  find: {
    en: ['light streaks through successive doorways', 'streaks through door frames', 'light narrowing at each door', 'glowing doorway tunnel', 'successive doorways light passage', 'beam funnelling through doors'],
    zh: ['光束穿过连续门框', '光条依次穿过门洞', '逐门收窄的光', '连续门洞光廊', '门框光影通道'],
  },
  events: ['scene.change', 'teleport.in', 'level.start'],
  timing: 'once',
  duration: DURATION,
  extent: 1.12,
  extentMax: 1.5,
  center: [0, 0.583],
  elemental: true,
  kind: 'lightcast',
  objects: ['doorways'],
  params: {
    doors: { default: 4, min: 2, max: 6, about: 'Number of successive door frames the light passes through.' },
    streaks: { default: 6, min: 2, max: 8, about: 'Number of light streaks running through the doorways.' },
    spread: { default: 0.7, min: 0.3, max: 0.9, about: 'How far the streaks fan out across each doorway opening.' },
    thickness: { default: 0.16, min: 0.08, max: 0.28, about: 'Width of each light streak near the viewer, in effect units.' },
    length: { default: 0.72, min: 0.45, max: 0.9, about: 'How much of the corridor one streak spans from tail to head.' },
    open: { default: 0.84, min: 0.68, max: 0.93, about: 'Opening size of the nearest doorway as a share of its frame.' },
    narrow: { default: 0.9, min: 0.8, max: 0.97, about: 'How strongly each doorway narrows the opening and the light passing through it.' },
    spacing: { default: 0.95, min: 0.6, max: 1.35, about: 'Distance between successive doorways along the corridor, in effect units.' },
    span: { default: 0.86, min: 0.62, max: 1.05, about: 'Half-width of the nearest doorway frame, in effect units.' },
    height: { default: 1.62, min: 1.25, max: 2, about: 'Height of the nearest doorway from the floor, in effect units.' },
    glow: { default: 1, min: 0.5, max: 1.8, about: 'Brightness and bloom of the light pouring through the openings.' },
    motes: { default: 140, min: 40, max: 300, about: 'Dust motes drifting in the light.' },
  },
  variants: {
    longHall: {
      about: 'A longer, slower corridor of six tightening doors with long thin streaks and plenty of dust.',
      speed: 0.9,
      params: { doors: 6, spacing: 1.22, narrow: 0.8, length: 0.78, thickness: 0.13, open: 0.72, motes: 190 },
    },
    flood: {
      about: 'A warm golden flood through two wide doorways with thick streaks and heavy bloom.',
      colors: ['#ffb347', '#c2410c', '#fff0c2'],
      params: { doors: 2, open: 0.84, narrow: 0.95, thickness: 0.25, streaks: 7, glow: 1.6, motes: 230 },
    },
    needles: {
      about: 'A cold cyan dart of seven thin fast streaks threading five tight doors with sparse dust.',
      colors: ['#59e4ff', '#1d4ed8', '#dff8ff'],
      speed: 1.15,
      params: { doors: 5, narrow: 0.82, streaks: 8, thickness: 0.085, spread: 0.88, length: 0.72, glow: 0.8, motes: 80 },
    },
    bare: {
      about: 'Only the glowing openings, light streaks and dust, for a scene that already has its own door frames.',
      parts: { doorways: { off: true } },
      params: { open: 0.72, streaks: 5, thickness: 0.19, motes: 110 },
    },
  },
  build: (fx) => make(fx, false),
  reduced: (fx) => make(fx, true),
});
