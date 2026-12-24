import { clamp01, defineEffect, ease, fade, keys, lerp, TAU } from '../../core/index.ts';
import type { Fx, Pen, Role, Vec3 } from '../../core/index.ts';
import { burst, disc } from '../../shapes/basic.ts';

type Param =
  | 'beadCount'
  | 'beadSize'
  | 'reach'
  | 'knotSize'
  | 'slack'
  | 'foldTime'
  | 'twist'
  | 'cordWidth'
  | 'motes';

/** Total effect length in seconds. */
const DURATION = 2.4;
/** Seconds the cinched knot takes to shrink away at the end. */
const FADE = 0.55;
/** Seconds left empty before the end, so stepped themes hold no last drawing. */
const CLEAR = 0.12;
/** Height of the strand's centre above the floor at intensity 1. */
const BASE_H = 0.95;
/** Depth of the trefoil knot's loops relative to its width. */
const Z_DEPTH = 1.35;
/** Normalizer that keeps the trefoil about one unit across. */
const NORM = 2.75;
/** Share of the loosely coiled strand that lags behind the centre in the fold. */
const FOLD_LAG = 0.3;
/** Quick fade-in of the strand at the very start, in seconds. */
const FADE_IN = 0.05;
/** Radius of the bead's bright gloss spot relative to the bead radius. */
const GLOSS = 0.34;

const smooth = (x: number) => ease.smooth(clamp01(x));
const roleOf = (m: number): Role => (m === 0 ? 'primary' : m === 1 ? 'secondary' : 'accent');

interface Bead {
  /** Place along the strand, 0 (tail) to 1 (head). */
  s: number;
  /** Seeded size variation. */
  sizeVar: number;
  /** Body colour role, cycled across the strand so the palette is evenly spread. */
  role: Role;
  /** Seeded gloss offsets as fractions of the bead radius. */
  hx: number;
  hy: number;
}

interface StrandState {
  beads: Bead[];
}

function build(fx: Fx<Param>): void {
  const p = fx.p as Record<Param, number>;
  const { beadCount, beadSize, reach, knotSize, slack, foldTime, twist, cordWidth, motes } = p;
  const k = Math.sqrt(fx.intensity);
  const calm = fx.reduced === true;
  const solid = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2 && !solid;

  // Seeded choices so each play sits and turns a little differently.
  const tStart = fx.rand.range(-0.3, 0.3);
  const phase = fx.rand.range(0, TAU);
  const phaseZ = fx.rand.range(0, TAU);
  const lean = fx.rand.range(-0.06, 0.06);
  const turnStart = fx.rand.range(-0.1, 0.1);
  const zGain = fx.rand.range(0.9, 1.12);

  const H = BASE_H * k;
  const span = reach * k;
  const slackK = slack * k;
  const Rk = knotSize * k;
  const beadR = beadSize * k;
  const cord = cordWidth * k;

  // Timeline: the strand folds over between 0 and foldTime, holds tight, then dissolves over the last FADE seconds.
  const fadeLen = FADE / DURATION;
  const uFadeStart = (DURATION - CLEAR - FADE) / DURATION;
  const foldDur = Math.max(0.05, foldTime);
  const spinAmt = twist * Math.PI * (calm ? 0.3 : 1);
  const foldLag = calm ? 0.2 : FOLD_LAG;

  /** Per-bead fold progress: the centre dives in first, both ends whip in last, all at foldTime. */
  const foldOf = (s: number, u: number): number => {
    const local = (u * DURATION) / foldDur;
    return smooth(local * (1 + foldLag) - foldLag * Math.abs(2 * s - 1));
  };

  /** Overall cinch progress, drives how far the knot plane tips into space. */
  const cinch = (u: number): number => smooth((u * DURATION) / foldDur);

  /** Slow turn of the suspended knot through the hold, so it keeps showing its depth. */
  const holdTurn = (u: number): number => smooth(clamp01((u * DURATION - foldTime) / Math.max(0.2, DURATION - foldTime)));

  /** Little squeeze and spring-back just as the knot locks tight. */
  const settle = (u: number): number => {
    const dt = u * DURATION - foldTime;
    return dt > 0 ? Math.exp(-4.5 * dt) * Math.sin(dt * 12) : 0;
  };

  /** Size envelope so the strand appears quickly and shrinks away to nothing in every theme. */
  const lifeEnv = (u: number): number => smooth((u * DURATION) / FADE_IN) * (1 - smooth((u - uFadeStart) / fadeLen));

  /** The tight knot: a trefoil curve about one unit across, scaled by r. */
  const knotCurve = (t: number, r: number): Vec3 => {
    const x0 = (Math.sin(t) + 2 * Math.sin(2 * t)) / NORM;
    const y0 = (Math.cos(t) - 2 * Math.cos(2 * t) + 0.5) / NORM;
    const z0 = (-Math.sin(3 * t) / NORM) * Z_DEPTH;
    return [x0 * r, y0 * r, z0 * r * zGain];
  };

  /** Local 3D place of the bead at s at layer time u, before lifting to the strand's height. */
  const local = (s: number, u: number): Vec3 => {
    const t = u * DURATION;
    const g = cinch(u);
    const drift = (calm ? 0.25 : 1) * t * 1.1;
    const xs = 2 * s - 1;
    // Loose open bead strand: wide across, coiled through height and depth, winding lazily before it folds.
    const sway = 1 - 0.55 * g;
    const lx = span * xs * (0.86 + 0.14 * Math.cos(s * Math.PI * 3 + phase + drift * 0.6));
    const ly = slackK * sway * (0.46 * Math.sin(s * Math.PI * 2.5 + phase + drift)
      + 0.16 * Math.sin(s * Math.PI * 5 - phase * 1.3 + drift * 1.4));
    const lz = slackK * zGain * sway * (1.05 * Math.sin(s * Math.PI * 2 + phaseZ - drift * 0.8)
      + 0.18 * Math.sin(s * Math.PI * 3.5 + phaseZ * 0.7 + drift));

    const w = foldOf(s, u);
    const rk = Rk * (0.72 + 0.28 * w);
    const knot = knotCurve(tStart + TAU * s, rk);
    let x = lerp(lx, knot[0], w);
    let y = lerp(ly, knot[1], w);
    let z = lerp(lz, knot[2], w);

    // Folding arc: beads swing outward and over as they travel into the knot.
    const arc = Math.sin(Math.PI * w);
    const arcAmt = calm ? 0.35 : 0.85;
    const bulge = 1 + arc * 0.24 * slack * arcAmt;
    x *= bulge;
    z *= bulge;
    y += arc * 0.30 * k * arcAmt * Math.sin(s * Math.PI * 3 + phase * 1.3);

    // Yaw about the vertical once the fold is under way, then a gentle tip of the knot plane into space.
    const ft = t / foldDur;
    const yaw = turnStart + 0.72 * spinAmt * ease.inOut(clamp01((ft - 0.2) / 0.8))
      + 0.4 * spinAmt * holdTurn(u);
    const cy = Math.cos(yaw);
    const sy = Math.sin(yaw);
    const rx = x * cy + z * sy;
    const rz = -x * sy + z * cy;
    const pitch = 0.26 * g * (calm ? 0.3 : 1) + lean;
    const cp = Math.cos(pitch);
    const sp = Math.sin(pitch);
    const sq = 1 - 0.07 * settle(u) * (calm ? 0.3 : 1);
    return [rx * sq, (y * cp - rz * sp) * sq, (y * sp + rz * cp) * sq];
  };

  const world = (s: number, u: number): Vec3 => {
    const [x, y, z] = local(s, u);
    return [x, H + y, z];
  };

  // ---- CONTACT SHADOW: a soft oval on the floor under the hanging strand, shrinking as the knot cinches.
  const shadowRole: Role = fx.recoloured() || fx.recoloured('shadow', true) ? 'primary' : 'dark';
  const shadowSize = (u: number): number => {
    const g = ease.inOut(clamp01((u * DURATION) / foldDur));
    return (span * 0.62 * (1 - g) + Rk * 1.65 * g + beadR) * lifeEnv(u);
  };
  fx.shape(disc, {
    name: 'shadow', space: 'ground', dur: DURATION, pos: [0, 0],
    size: [shadowSize, (u: number) => shadowSize(u) * 0.52],
    color: shadowRole, color2: shadowRole, alpha: 0.55, glow: 0,
    p: { radius: 0.82, hole: -0.1, bloom: 0.55 },
  });

  // ---- THE BEAD STRAND: many glossy beads threaded in 3D that fold together and cinch into the tight knot.
  fx.sim<StrandState>({
    name: 'beads',
    init: (rng) => {
      const n = Math.max(8, Math.round(beadCount * Math.sqrt(fx.intensity)));
      const offset = rng.int(3);
      const beads: Bead[] = [];
      for (let i = 0; i < n; i += 1) {
        beads.push({
          s: n > 1 ? i / (n - 1) : 0.5,
          sizeVar: rng.range(0.84, 1.14),
          role: roleOf((i + offset) % 3),
          hx: rng.range(0.24, 0.4),
          hy: rng.range(0.28, 0.44),
        });
      }
      return { beads };
    },
    step: () => {},
    draw(state, pen: Pen, t, io) {
      const u = clamp01(t / DURATION);
      const env = lifeEnv(u);
      if (env <= 0.002) return;
      // Hang under the game's gravity and lean with its wind: the loose strand sags and sways, the tight knot less.
      const g = cinch(u);
      const sag = io.gravity * 0.06 * k * (1 - 0.5 * g);
      const sway = io.wind * 0.0022 * k * (1 - 0.55 * g);
      for (const b of state.beads) {
        const [bx, by, bz] = world(b.s, u);
        const rad = beadR * b.sizeVar * env;
        if (rad > 0.003) {
          const x = bx + sway;
          const y = by - sag;
          const z = bz;
          if (soft) {
            pen.mark({ x, y, z: z - rad * 0.6, size: rad * 1.95, sprite: 'glow', color: b.role, alpha: 0.2, glow: 1 });
          }
          pen.mark({ x, y, z, size: rad, sprite: 'mote', color: b.role, alpha: 1, glow: 0.35 });
          pen.mark({
            x: x - rad * b.hx, y: y + rad * b.hy, z: z + rad * 0.5, size: rad * GLOSS,
            sprite: 'glow', color: 'core', alpha: soft ? 0.95 : 0.85, glow: 0.9,
          });
        }
      }
    },
  });

  // ---- THE CORD: a thin thread in 3D through the bead holes, winding up into the knot with them.
  fx.ribbon({
    name: 'cord', dur: DURATION, segments: 96, path: (s, u) => world(s, u),
    taper: (s) => 0.35 + 0.65 * smooth(Math.min(s, 1 - s) * 14),
    width: (u) => cord * lifeEnv(u) * 1.05,
    alpha: (u) => lifeEnv(u),
    color: ['primary', 'secondary', 'accent', 'primary', 'secondary', 'accent', 'primary'],
    glow: 0.25,
  });

  // ---- LOCK GLINT: a bright starburst at the heart of the knot as it snaps tight, plus small catches on the beads.
  const lockAt = clamp01(foldTime / DURATION);
  fx.shape(burst, {
    name: 'glint', dur: DURATION, pos: [0, H, 0.04 * k], glow: 0.7, color: 'core', color2: 'accent',
    size: (u) => (calm ? 0.3 : 0.44) * k * smooth(1 - Math.abs(u - lockAt) / 0.055),
    p: { spikes: 4, inner: 0.24, jitter: 0.2, sharp: 2.4 },
  });
  const glintSpots = [0.16, 0.5, 0.82];
  for (let i = 0; i < glintSpots.length; i += 1) {
    const s = glintSpots[i] ?? 0.5;
    const peak = Math.min(uFadeStart - 0.06, lockAt + 0.022 + i * 0.026);
    const size = (0.14 - i * 0.02) * k;
    const here = (u: number): Vec3 => {
      const [x, y, z] = world(s, u);
      return [x, y, z + 0.035 * k];
    };
    fx.shape(burst, {
      name: 'glint', dur: DURATION, pos: here, glow: 0.6, color: i % 2 === 0 ? 'accent' : 'core', color2: 'primary',
      size: (u) => size * smooth(1 - Math.abs(u - peak) / 0.042),
      p: { spikes: 4, inner: 0.2, jitter: 0.18, sharp: 2.5 },
    });
  }

  // ---- LOOSE MOTES: small beads shaken free in 3D as the knot cinches tight.
  const moteCount = Math.max(0, Math.round(motes * Math.sqrt(fx.intensity)));
  const throwK = k * (calm ? 0.4 : 1);
  fx.field({
    name: 'motes', sprite: 'mote', count: moteCount,
    at: Math.min(foldTime * 0.92, 1.15), emit: 0.16, life: [0.35, 0.72],
    from3d: { shape: 'sphere', at: [0, H, 0], r: Rk * 1.35 },
    speed: [0.45 * throwK, 1.7 * throwK], gravity: 1.6 * k, drag: 0.6,
    size: [0.028 * k, 0.055 * k], sizeOver: keys([0, 0.8], [0.2, 1], [0.75, 0.75], [1, 0]),
    alphaOver: fade(0.06, 0.35), color: ['core', 'accent', 'primary'], glow: 0.45,
  });

  // ---- SOUNDS: a rising draw, a glassy shimmer and a crisp click as the knot locks tight.
  fx.sound('sweep', { volume: 0.2, pitch: 1.15 });
  fx.sound('shimmer', { at: foldTime * 0.9, volume: 0.13, pitch: 1.05 });
  fx.sound('click', { at: foldTime, volume: 0.2, pitch: 1.3 });
  fx.feel({ at: foldTime, shake: 0.05 });
}

export default defineEffect({
  id: 'ambient.beads-fold-into-knot',
  title: 'Beads folding into a tight knot',
  category: 'ambient',
  use: 'Play at a craft or charm point where a loose strand of beads folds together and cinches into a tight knot.',
  find: {
    en: ['beads folding into tight knot', 'bead strand cinches into a knot', 'beads gather and knot tight', 'pearls fold into a compact knot', 'beaded cord tightens into a knot'],
    zh: ['珠子折叠成紧结', '珠串收拢打结', '珠链盘紧成结', '珠子聚拢紧结'],
  },
  events: ['ui.confirm'],
  timing: 'once',
  duration: DURATION,
  extent: 1.85,
  extentMax: 2.35,
  center: [0, 0.95],
  kind: 'cord',
  objects: [],
  params: {
    beadCount: { default: 34, min: 20, max: 54, about: 'Number of beads threaded on the strand.' },
    beadSize: { default: 0.075, min: 0.05, max: 0.11, about: 'Radius of each bead in units.' },
    reach: { default: 1.6, min: 1.1, max: 2.05, about: 'Half-length of the loose strand before it folds, in units.' },
    knotSize: { default: 0.48, min: 0.32, max: 0.68, about: 'Radius of the tight knot when cinched, in units.' },
    slack: { default: 0.85, min: 0.35, max: 1.25, about: 'How widely the loose strand wanders through depth and height.' },
    foldTime: { default: 1.0, min: 0.65, max: 1.35, about: 'Seconds the strand takes to fold into the tight knot.' },
    twist: { default: 0.85, min: 0, max: 1.4, about: 'How far the strand swings round the vertical as it folds; 0 leaves it unturned.' },
    cordWidth: { default: 0.03, min: 0.014, max: 0.052, about: 'Width of the thread running through the beads, in units.' },
    motes: { default: 16, min: 0, max: 32, about: 'Small beads shaken loose as the knot cinches; 0 for none.' },
  },
  variants: {
    snug: {
      about: 'Few bold beads cinch quickly into a small, compact knot with almost no slack.',
      speed: 1.12,
      params: { beadCount: 22, beadSize: 0.102, reach: 1.15, knotSize: 0.34, slack: 0.38, foldTime: 0.66, twist: 0.5, cordWidth: 0.022, motes: 9 },
    },
    longStrand: {
      about: 'A long strand of many small beads drifts wide and slowly folds into a large knot.',
      speed: 0.9,
      params: { beadCount: 52, beadSize: 0.055, reach: 1.95, knotSize: 0.66, slack: 1.2, foldTime: 1.34, twist: 1.32, cordWidth: 0.018, motes: 30 },
    },
    golden: {
      about: 'Warm golden beads swing round with a strong twist and shake loose a bright shower.',
      speed: 0.95,
      colors: ['#ffcf66', '#b06a1c', '#fff3c4'],
      params: { beadSize: 0.088, knotSize: 0.54, slack: 1.05, foldTime: 1.18, twist: 1.38, motes: 32, cordWidth: 0.04 },
    },
  },
  build,
  reduced: build,
});
