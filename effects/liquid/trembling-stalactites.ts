import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx, Vec3 } from '../../core/index.ts';
import { dripBead, dripDrop, dripRipple } from '../../shapes/trembling-drip.ts';

type Params = 'height' | 'spread' | 'tremble' | 'quiver' | 'dropSize' | 'ripple' | 'splash' | 'gloss';

// 2 s: a whole number of stepped drawings in toon (30 at 15 fps) and pixel (24 at 12 fps).
const PERIOD = 2;
const RELEASE = 0.5;
// Base downward acceleration of the drops in units/s², before the game's gravity and an element's lift.
const G = 16;
const UP = Math.PI / 2;
// Seconds a pendant bead swells before it snaps, and the stretch of its neck at the end of that.
const SWELL_SPAN = 0.95;
const STRETCH_SPAN = 0.26;
// The ripple's echo starts this share of the loop after its main ring.
const ECHO_DELAY = 0.045;
// A dripping spire stands at this share of its tip height away from the origin: 0.866 * tip + 0.5 * away = tip, so
// the flat view's 30° look down draws the tip exactly where the upright bead and drop hang, as in the 3D floor view.
const AWAY_K = 0.268;

interface LatheSolid {
  kind: 'lathe';
  profile: readonly (readonly [number, number])[];
  segments: number;
}
interface ExtrudeSolid {
  kind: 'extrude';
  outline: readonly (readonly [number, number])[];
  depth: number;
  bevel: number;
}

// A ridged flowstone spire, hanging tip down: origin at the point, 1 unit tall at size 1.
const SPIRE: LatheSolid = {
  kind: 'lathe',
  profile: [
    [0, 0], [0.035, 0.06], [0.08, 0.18], [0.105, 0.35], [0.125, 0.54],
    [0.15, 0.72], [0.185, 0.86], [0.225, 0.95], [0.25, 1],
  ],
  segments: 14,
};
// A shorter, blunter stub for the small back spire.
const STUB: LatheSolid = {
  kind: 'lathe',
  profile: [[0, 0], [0.05, 0.08], [0.1, 0.24], [0.13, 0.46], [0.16, 0.68], [0.2, 0.86], [0.24, 1]],
  segments: 12,
};
// Relative positions along the roof's jagged underside from left (-1) to right (+1), and its vertical profile.
const ROOF_X: readonly number[] = [-1, -0.83, -0.61, -0.37, -0.15, 0.07, 0.3, 0.53, 0.74, 1, 1, -1];
const ROOF_Y: readonly number[] = [0.02, -0.13, 0, -0.17, -0.04, -0.16, -0.02, -0.15, -0.03, -0.09, 0.3, 0.3];

/** The cave roof slab: half-width 1.35 × spread, its depth growing a little with the spread as well. */
function roofSolid(spread: number): ExtrudeSolid {
  const outline: [number, number][] = ROOF_X.map((u, i) => [u * 1.35 * spread, ROOF_Y[i] ?? 0]);
  return { kind: 'extrude', outline, depth: 0.9 + 0.4 * spread, bevel: 0.05 };
}

interface SpireDef {
  x: number;
  away: number;
  len: number;
  tb: number;
  amp: number;
  profile: LatheSolid;
  drip: boolean;
}

// x and len are fractions of spread and height; tb is the snap time in the 2 s cycle and amp the shudder angle.
// Dripping spires take their depth from their tip height (see AWAY_K); the small back one has a fixed depth.
const HERO: SpireDef = { x: 0.02, away: 0, len: 0.55, tb: 0.9, amp: 0.15, profile: SPIRE, drip: true };
const LEFT: SpireDef = { x: -0.74, away: 0, len: 0.46, tb: 0.38, amp: 0.17, profile: SPIRE, drip: true };
const RIGHT: SpireDef = { x: 0.66, away: 0, len: 0.37, tb: 0.62, amp: 0.19, profile: SPIRE, drip: true };
const BACK: SpireDef = { x: -0.3, away: 0.42, len: 0.25, tb: 0.98, amp: 0.24, profile: STUB, drip: false };
// Far to near, so the flat view stacks the formations by depth; the hero is drawn after the smaller ones.
const SPIRES: readonly SpireDef[] = [BACK, RIGHT, HERO, LEFT];
// The three dripping tips, in the order the ripple shader's three rings are given.
const DRIPS: readonly SpireDef[] = [HERO, LEFT, RIGHT];

/** Share of the cycle since the last snap at `tb`; wraps, so every curve built on it closes at the loop seam. */
function since(t: number, tb: number): number {
  const d = (t - tb) % PERIOD;
  return d < 0 ? d + PERIOD : d;
}

/** Shared builder; `calm` softens the shudder for reduced motion while keeping every drip and ripple. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { height, spread, tremble, quiver, dropSize, ripple, splash, gloss } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const H = height;
  const freq = 3.1 * quiver * (calm ? 0.8 : 1);
  const sway = tremble * (calm ? 0.3 : 1);
  const g = Math.max(0, G * fx.look.gravity - fx.look.lift);
  const wind = fx.look.wind;
  const reachesFloor = g > 0.05;
  const v0 = 0.35;

  // Tremor angle (radians) of one spire: a small pre-shake while its bead stretches, then a ringing shudder
  // that dies out well before the loop ends.
  const angAt = (t: number, tb: number, amp: number): number => {
    const dt = t - tb;
    if (dt < -0.28 || dt > 0.86) return 0;
    const a = amp * sway;
    if (dt < 0) return a * 0.45 * ease.in(clamp01((dt + 0.28) / 0.28)) * Math.sin(TAU * freq * dt);
    const decay = Math.exp(-dt / 0.3) * (1 - ease.smooth(clamp01((dt - 0.5) / 0.35)));
    return a * decay * Math.sin(TAU * freq * dt);
  };
  const angOf = (s: SpireDef) => (u: number): number => angAt(u * PERIOD, s.tb, s.amp);
  // The spire's root stays fixed in the roof; its tip swings about it. Both coordinates are true scene heights.
  const tipOf = (s: SpireDef, u: number): [number, number] => {
    const a = angOf(s)(u);
    const L = s.len * H;
    return [s.x * spread - L * Math.sin(a), H - L * Math.cos(a)];
  };
  const awayOf = (s: SpireDef): number => (s.drip ? AWAY_K * H * (1 - s.len) : s.away);

  // ---- The cave roof and its hanging formations: solid lathe spires that rock about their roots.
  for (const s of SPIRES) {
    const L = s.len * H;
    const ang = angOf(s);
    const away = awayOf(s);
    fx.mesh({
      name: 'stalactites', geometry: s.profile, size: L, count: 1, variation: 0,
      pos: (u): Vec3 => [s.x * spread - L * Math.sin(ang(u)), away, H - L * Math.cos(ang(u))],
      tilt: ang,
      color: 'secondary', color2: 'primary', color3: 'accent',
      rim: 0.35 + 0.3 * gloss, emissive: soft ? 0.03 + 0.07 * gloss : 0.02,
      fallback: 'none',
      close: { size: keys([0, 1], [0.55, 0], [1, 0]) },
    });
  }
  // The roof slab is drawn after the spires so its lip covers their roots in the flat view.
  fx.mesh({
    name: 'ceiling', geometry: roofSolid(spread), size: 1, count: 1, variation: 0, pos: [0, 0.3, H],
    color: 'primary', color2: 'secondary', color3: 'accent',
    rim: 0.3 + 0.25 * gloss, emissive: soft ? 0.02 + 0.05 * gloss : 0.015,
    fallback: 'none',
    close: { size: keys([0, 1], [0.55, 0], [1, 0]) },
  });

  // ---- Water: each dripping tip swells a bead, stretches its neck, snaps (the spire shudders) and lets a
  // teardrop fall to the floor, where its landing rings spread and a small spray hops up.
  const swStart = PERIOD - SWELL_SPAN;
  const swEnd = PERIOD - STRETCH_SPAN;
  const swellCurve = (s: SpireDef) => (u: number): number => {
    const q = since(u * PERIOD, s.tb);
    if (q < 0.18) return 0.14 + 0.2 * Math.exp(-q / 0.1) * Math.abs(Math.cos(q * TAU * 1.4));
    if (q < swStart) return 0.14;
    if (q < swEnd) return 0.14 + 0.86 * ease.inOut((q - swStart) / (swEnd - swStart));
    return 1;
  };
  const stretchCurve = (s: SpireDef) => (u: number): number => {
    const q = since(u * PERIOD, s.tb);
    return q < swEnd ? 0 : ease.in(clamp01((q - swEnd) / STRETCH_SPAN));
  };

  interface Drip {
    s: SpireDef;
    away: number;
    beadQ: number;
    dropQ: number;
    startY: number;
    endY: number;
    tauF: number;
    landX: number;
    landT: number;
    landU: number;
    ringY: number;
  }
  const drips: Drip[] = DRIPS.map((s) => {
    const tipH = H * (1 - s.len);
    const away = awayOf(s);
    const beadMax = 0.3 * dropSize * k;
    const beadQ = Math.max(0.07, Math.min(beadMax, (tipH - 0.14) / 1.5));
    const scaleTip = beadQ / Math.max(beadMax, 1e-3);
    const releaseY = tipH - 1.1 * beadQ;
    const dropQ = Math.min(0.17 * dropSize * k * scaleTip, Math.max(0.05, (releaseY - 0.1) / 1.3));
    const endY = 1.27 * dropQ;
    const startY = Math.max(releaseY, endY + 0.05);
    const fallH = Math.max(0.04, startY - endY);
    const tauF = g > 0.05 ? (-v0 + Math.sqrt(v0 * v0 + 2 * g * fallH)) / g : fallH / v0;
    const landX = s.x * spread + 0.5 * wind * tauF * tauF;
    const landT = s.tb + tauF;
    return { s, away, beadQ, dropQ, startY, endY, tauF, landX, landT, landU: landT / PERIOD, ringY: 0.72 * away };
  });

  for (const d of drips) {
    const s = d.s;
    // The hanging bead follows the trembling tip.
    fx.shape(dripBead, {
      name: 'drips', dur: PERIOD,
      pos: (u): Vec3 => {
        const [tx, ty] = tipOf(s, u);
        return [tx, ty - 0.78 * d.beadQ, -d.away];
      },
      size: d.beadQ,
      color: 'accent', color2: 'core', color3: 'secondary',
      glow: soft ? 0.35 : 0.05,
      p: { swell: swellCurve(s), stretch: stretchCurve(s), gloss },
      close: { size: keys([0, 1], [0.55, 0], [1, 0]) },
    });

    // The teardrop leaves the tip at the snap and falls under the game's gravity and wind.
    const ub = s.tb / PERIOD;
    const ue = (s.tb + d.tauF) / PERIOD;
    const live = (u: number): number => (u >= ub && u <= ue ? 1 : 0);
    const tauAt = (u: number): number => Math.min(Math.max(0, u * PERIOD - s.tb), d.tauF);
    fx.shape(dripDrop, {
      name: 'drips', dur: PERIOD,
      pos: (u): Vec3 => {
        const tau = tauAt(u);
        const x = s.x * spread + 0.5 * wind * tau * tau;
        const y = Math.max(d.endY, d.startY - v0 * tau - 0.5 * g * tau * tau);
        return [x, y, -d.away];
      },
      size: [
        (u: number): number => (live(u) ? d.dropQ : 0),
        (u: number): number => (live(u) ? d.dropQ * (1.08 + 0.55 * clamp01(tauAt(u) / Math.max(d.tauF, 0.01))) : 0),
      ],
      color: 'accent', color2: 'core', color3: 'secondary',
      glow: soft ? 0.4 : 0.05,
      p: { gloss },
      close: { size: keys([0, 1], [0.55, 0], [1, 0]) },
    });
  }

  // ---- Floor ripples: one ground-space shape draws all three impacts as expanding rings with trailing echoes.
  const reach0 = ripple > 0 ? 0.7 * ripple * k : 0;
  const ringW = ripple > 0 ? 0.13 * (0.55 + 0.45 * Math.min(1, ripple)) * k : 0;
  const echo = reachesFloor ? 0.6 : 0;
  const shown = reachesFloor && ripple > 0 && ringW > 0;
  const maxLandU = Math.max(...drips.map((d) => d.landU));
  const spanU = Math.min(0.4, Math.max(0.08, 1 - maxLandU - ECHO_DELAY - 0.02));
  const rOut = shown ? reach0 + ringW * 0.5 : 0;
  const xs = drips.map((d) => d.landX);
  const ys = drips.map((d) => (shown ? d.ringY : 0));
  const minX = Math.min(...xs) - rOut;
  const maxX = Math.max(...xs) + rOut;
  const minY = Math.min(...ys) - rOut;
  const maxY = Math.max(...ys) + rOut;
  const rawHX = Math.max(0.05, (maxX - minX) * 0.5);
  const rawHY = Math.max(0.05, (maxY - minY) * 0.5);
  const qx = (minX + maxX) * 0.5;
  const qy = (minY + maxY) * 0.5;
  const margin = 0.08 * Math.max(rawHX, rawHY) + 0.02;
  const ringStart = (d: Drip): number => (shown ? d.landU : 0.3);
  fx.shape(dripRipple, {
    name: 'ripples', dur: PERIOD, space: 'ground', pos: [qx, qy], size: [rawHX + margin, rawHY + margin],
    color: 'accent', color2: 'core', color3: 'secondary',
    glow: soft ? 0.55 : 0.08,
    p: {
      x1: drips[0]!.landX - qx, y1: drips[0]!.ringY - qy, s1: ringStart(drips[0]!),
      x2: drips[1]!.landX - qx, y2: drips[1]!.ringY - qy, s2: ringStart(drips[1]!),
      x3: drips[2]!.landX - qx, y3: drips[2]!.ringY - qy, s3: ringStart(drips[2]!),
      span: spanU, reach: shown ? reach0 : 0, width: shown ? ringW : 0, echo, glow: 1,
    },
    close: { alpha: keys([0, 1], [0.6, 0], [1, 0]), p: { reach: (r: number): number => 1 - r, width: (r: number): number => 1 - r } },
  });

  // ---- Splash spray: a small field of droplets hopping up from each landing point, spread through space.
  const sprayCount = Math.round(splash * fx.intensity);
  for (const d of drips) {
    fx.field({
      name: 'spray', sprite: 'mote', at: d.landT, dur: PERIOD, count: shown ? sprayCount : 0,
      life: [0.22, 1 / 3],
      from: { shape: 'point', at: [d.landX, 0.07] },
      from3d: { shape: 'sphere', at: [d.landX, 0.07, -d.away], r: 0.09 },
      dir: UP, spread: 1.25, tilt: 0.55,
      speed: [2.0 * Math.sqrt(dropSize), 3.3 * Math.sqrt(dropSize)],
      gravity: 12, drag: 0.4,
      size: [0.035 * dropSize * k, 0.075 * dropSize * k],
      sizeOver: keys([0, 0.55], [0.14, 1], [0.75, 0.85], [1, 0]),
      alphaOver: (u: number): number => Math.min(clamp01(u / 0.05), clamp01((1 - u) / 0.4)),
      color: ['core', 'primary', 'accent'],
      glow: soft ? 0.75 : 0.12,
      flow: { strength: 0.22, scale: 0.32, z: 0.35, scroll: 1 },
      close: { size: keys([0, 1], [0.35, 0], [1, 0]) },
    });
  }

  // ---- Sound and feel: a drip at each snap, a landing plunk from the hero drop, a quiet cave wash.
  fx.sound('drip', { at: LEFT.tb + 0.02, pitch: 1.35, volume: 0.3 });
  fx.sound('drip', { at: RIGHT.tb + 0.02, pitch: 1.62, volume: 0.26 });
  fx.sound('drip', { at: HERO.tb + 0.02, pitch: 1.12, volume: 0.4 });
  if (shown) fx.sound('splash', { at: Math.min(PERIOD - 0.15, drips[0]!.landT), pitch: 1.45, volume: 0.2 });
  fx.sound('water', { loop: true, volume: 0.1 });
  if (tremble > 0) fx.feel({ at: HERO.tb, shake: 0.06 * Math.min(1, tremble) * (calm ? 0.3 : 1) });
}

export default defineEffect({
  id: 'liquid.trembling-stalactites',
  title: 'Trembling stalactites',
  category: 'liquid',
  kind: 'drops',
  objects: ['ceiling', 'stalactites'],
  use: 'A cave roof of pointed stalactites drips water: play it on the floor under the formation; the spires shudder as each drop breaks free and the drops ripple across the ground.',
  find: {
    en: ['trembling stalactites', 'stalactite drip', 'quivering stalactite', 'cave drip', 'dripping cave', 'dripping stalactites', 'cave water', 'stalactite'],
    zh: ['钟乳石', '颤抖的钟乳石', '钟乳石滴水', '洞穴滴水', '滴水', '仰头滴水'],
  },
  events: ['water.splash'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: 0,
  extent: 1.62,
  center: [0, 0.88],
  extentMax: 2.95,
  elemental: true,
  params: {
    height: { default: 2.4, min: 1.8, max: 3.6, about: 'Height of the cave roof above the floor, in units: how long the stalactites hang.' },
    spread: { default: 1, min: 0.5, max: 1.6, about: 'How far the stalactites are spread across the roof and how wide the roof slab is.' },
    tremble: { default: 1, min: 0, max: 2, about: 'How hard the stalactites shudder and swing when a drop breaks free; 0 leaves the rock still.' },
    quiver: { default: 1, min: 0.5, max: 1.6, about: 'How fast each shudder rings: a slow sway at 0.5, a rapid rattle at 1.6.' },
    dropSize: { default: 1, min: 0.5, max: 1.6, about: 'Size of the hanging beads, the falling drops and their splash droplets.' },
    ripple: { default: 1, min: 0, max: 2, about: 'Reach of the floor ripple rings where the drops land; 0 for none.' },
    splash: { default: 6, min: 0, max: 14, about: 'Droplets thrown up from each landing point; 0 for none.' },
    gloss: { default: 1, min: 0.2, max: 1.8, about: 'Strength of the wet sheen on the rock and the highlight on each drop.' },
  },
  variants: {
    icicle: {
      about: 'Pale frost-blue icicles that sway slowly and shed larger, heavy drops.',
      colors: ['#8fe4ff', '#2c7bb0', '#eaffff'],
      params: { quiver: 0.6, dropSize: 1.3, tremble: 1.2, ripple: 1.15 },
    },
    quake: {
      about: 'A fast violent rattle: the whole formation shudders hard and quickly sheds small splashy drops.',
      params: { tremble: 2, quiver: 1.6, dropSize: 0.8, splash: 10, spread: 1.25 },
    },
    still: {
      about: 'A quiet deep-green cave with motionless stone and fat, slow drops into wide rings.',
      colors: ['#7fd8b4', '#1c5a52', '#e9fff8'],
      glow: 0.8,
      params: { tremble: 0, quiver: 0.6, dropSize: 1.4, ripple: 1.35, splash: 3 },
    },
    amber: {
      about: 'Thick warm amber water that heaves slower with bigger glossy drops and small ripples.',
      colors: ['#ffc45c', '#9a4d00', '#fff2c4'],
      params: { dropSize: 1.45, ripple: 0.65, splash: 2, quiver: 0.7, tremble: 1.15 },
      parts: { spray: { off: true } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
