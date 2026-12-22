import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx, Vec3 } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { dewBead, lizardDewLick, tongueTip } from '../../shapes/nature-lizard-dew-lick.ts';

type Control = 'reach' | 'arc' | 'width' | 'beads' | 'beadSize' | 'lick' | 'flick' | 'jaw';

/** The whole play, in seconds. */
const DUR = 1.85;
/** The lizard card stands upright in the scene just behind the effect origin. */
const CARD_Z = -0.14;
const LIZ_POS = [-0.20, 0.64] as const;
const LIZ_SIZE = 1.32;
/** Where along the tongue's full sweep the dew beads sit on the rounded back. */
const S_MIN = 0.20;
const S_MAX = 0.97;
const RIPPLE_LIFE = 0.28;

/** Top edge of the rounded back the beads rest on (the torso ellipse in the lizard shape). */
const humpTop = (x: number): number => {
  const u = (x + 0.28) / 0.58;
  return Math.abs(u) >= 1 ? 0.20 : 0.58 + 0.42 * Math.sqrt(1 - u * u);
};

/**
 * The tongue's full-sweep curve from the mouth over the rounded back: a cubic Bezier in space whose arch height
 * follows `arc` and whose z leans out toward the viewer as it crosses the scales.
 */
function makePath(arc: number) {
  const p0 = [0.22, 0.84, -0.05] as const;
  const p1 = [0.02, 0.84 + 0.14 * arc, 0.01] as const;
  const p2 = [-0.36, 0.84 + 0.42 * arc, 0.09] as const;
  const p3 = [-0.78, 0.84 + 0.08 * arc, 0.15] as const;
  return (s: number): Vec3 => {
    const t = 1 - s;
    const a = t * t * t, b = 3 * t * t * s, c = 3 * t * s * s, d = s * s * s;
    return [
      a * p0[0] + b * p1[0] + c * p2[0] + d * p3[0],
      a * p0[1] + b * p1[1] + c * p2[1] + d * p3[1],
      a * p0[2] + b * p1[2] + c * p2[2] + d * p3[2],
    ];
  };
}

interface BeadRec {
  s: number;
  r: number;
  x: number;
  y: number;
  z: number;
  caught: boolean;
  tCatch: number;
  rank: number;
  phase: number;
  lat: number;
}

/** Shared builder for the normal and the reduced-motion versions. */
function make(fx: Fx<Control>, calm: boolean): void {
  const { reach, arc, width, beads, beadSize, lick, flick, jaw } = fx.p;
  const reachMax = Math.max(0.08, Math.min(1, reach));
  const rawPath = makePath(arc);

  // A light whip ripple in the tongue while it darts and sweeps (softened in reduced motion).
  const lashAmp = calm ? 0.008 : 0.032;
  const path = (s: number, u: number): Vec3 => {
    const [x, y, z] = rawPath(s);
    const env = Math.sin(Math.PI * clamp01(u / 0.62));
    const w = lashAmp * env * Math.sin(s * 9.0 - u * 17.0) * (0.35 + 0.65 * s) * s;
    return [x, y + w, z];
  };

  // Timeline: anticipation, dart out across the scales, a dab hold, then a slurp back into the mouth.
  const start = 0.10;
  const tDart = start + lick;
  const hold = 0.09;
  const tHold = tDart + hold;
  const retract = Math.min(0.55, lick * 0.78 + 0.05);
  const tEnd = tHold + retract;
  const atDrops = tDart - 0.05;

  const headAt = (t: number): number => {
    if (t <= start) return 0;
    if (t < tDart) return reachMax * (1 - (1 - (t - start) / lick) ** 2.4);
    if (t <= tHold) return reachMax;
    if (t < tEnd) return reachMax * (1 - ((t - tHold) / retract) ** 2.4);
    return 0;
  };

  const gapeAt = (t: number): number => {
    if (t <= 0.02) return 0.35;
    if (t < 0.16) return 0.35 + 0.65 * ease.outCubic((t - 0.02) / 0.14);
    if (t <= tHold) return 1;
    if (t < tEnd) return 1 - 0.62 * ease.inOut((t - tHold) / retract);
    return 0.42;
  };

  const blinkAt = (t: number): number => {
    const q = (t - (tDart - 0.02)) / 0.07;
    return Math.exp(-q * q);
  };

  const wetAt = (t: number): number => {
    if (t <= start) return 0.42;
    const h = headAt(t < tDart ? t : tDart);
    return Math.min(0.42, rawPath(Math.max(0.02, h))[0] + 0.02);
  };

  const fadeOut = (u: number): number => {
    const x = clamp01((u - 0.86) / 0.115);
    return (1 - x) * (1 - x);
  };
  const timeOf = (u: number): number => u * DUR;

  // ---- the lizard, standing upright on the floor with its scaled back toward the viewer ----
  fx.shape(lizardDewLick, {
    name: 'lizard', dur: DUR, facing: 'upright', pos: [LIZ_POS[0], LIZ_POS[1], CARD_Z],
    size: LIZ_SIZE, color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.05,
    alpha: fadeOut,
    p: {
      jaw: u => jaw * gapeAt(timeOf(u)),
      wet: u => wetAt(timeOf(u)),
      blink: u => blinkAt(timeOf(u)),
    },
  });

  // ---- contact shadow on the floor under the lizard ----
  fx.shape(glow, {
    name: 'shade', dur: DUR, space: 'ground', pos: [-0.26, 0.02],
    size: [1.18, 0.18], color: 'secondary', color2: 'secondary',
    alpha: u => 0.58 * clamp01(u / 0.12) * fadeOut(u), glow: 0,
  });

  // ---- dew beads seated along the top of the rounded back, at different depths ----
  const n = Math.max(3, Math.round(beads));
  const recs: BeadRec[] = Array.from({ length: n }, (_, j) => {
    const base = S_MIN + (S_MAX - S_MIN) * (j + 0.5) / n;
    const s = Math.min(S_MAX, Math.max(S_MIN, base + fx.rand.range(-0.02, 0.02)));
    const r = beadSize * fx.rand.range(0.84, 1.12);
    const at = rawPath(s);
    return {
      s, r, x: at[0], y: humpTop(at[0]) + r * 0.24, z: at[2] - 0.012,
      caught: s <= reachMax + 1e-4, tCatch: 0, rank: 0,
      phase: fx.rand.range(0, 6.283), lat: fx.rand.sign() * fx.rand.range(0.012, 0.03),
    };
  });
  const caught = recs.filter(b => b.caught).sort((a, b) => a.s - b.s);
  caught.forEach((b, k) => {
    b.rank = k;
    const ratio = clamp01(1 - b.s / reachMax);
    b.tCatch = start + lick * (1 - ratio ** (1 / 2.4));
  });

  const qOf = (b: BeadRec): number => Math.max(0.05, 1 - 0.17 * (caught.length - 1 - b.rank));
  const sideOf = (b: BeadRec): number => (b.rank % 2 === 0 ? 1 : -1) * (0.024 + 0.010 * (b.rank % 3));
  const sbOf = (b: BeadRec, t: number): number => Math.max(0, qOf(b) * headAt(t));
  const ridePos = (b: BeadRec, u: number): Vec3 => {
    const t = timeOf(u);
    const sb = sbOf(b, t);
    const c = path(sb, u);
    const a = path(Math.max(0.0, sb - 0.012), u);
    const d = path(Math.min(1, sb + 0.012), u);
    const tx = d[0] - a[0], ty = d[1] - a[1];
    const len = Math.hypot(tx, ty) || 1;
    const nx = -ty / len, ny = tx / len;
    const lat = b.lat * 0.4 + sideOf(b);
    return [c[0] + nx * lat, c[1] + ny * lat + 0.008, c[2] + 0.016];
  };

  for (const b of recs) {
    const seat: Vec3 = [b.x, b.y, b.z];
    let posCurve: (u: number) => Vec3;
    let sizeCurve: (u: number) => number;
    let gleamCurve: (u: number) => number;
    if (b.caught) {
      posCurve = (u) => {
        const t = timeOf(u);
        const k = ease.outCubic(clamp01((t - b.tCatch) / 0.09));
        if (k <= 0) return seat;
        const r = ridePos(b, u);
        return [seat[0] + (r[0] - seat[0]) * k, seat[1] + (r[1] - seat[1]) * k, seat[2] + (r[2] - seat[2]) * k];
      };
      sizeCurve = (u) => {
        const t = timeOf(u);
        const pulse = 1 + 0.04 * Math.sin(t * 7.5 + b.phase);
        if (t < b.tCatch) return b.r * pulse;
        return b.r * pulse * clamp01(sbOf(b, t) / 0.05);
      };
      gleamCurve = (u) => {
        const t = timeOf(u);
        return 0.85 + 0.18 * Math.sin(t * 7.5 + b.phase) + 0.25 * Math.exp(-Math.max(0, t - b.tCatch) * 5);
      };
    } else {
      posCurve = () => seat;
      sizeCurve = (u) => {
        const t = timeOf(u);
        const grow = ease.outCubic(clamp01(t / 0.16));
        const pulse = 1 + 0.045 * Math.sin(t * 7.5 + b.phase);
        const out = 1 - clamp01((t - 1.50) / 0.26);
        return b.r * grow * pulse * out;
      };
      gleamCurve = (u) => 0.85 + 0.2 * Math.sin(timeOf(u) * 7.5 + b.phase);
    }
    fx.shape(dewBead, {
      name: 'dew', dur: DUR, pos: posCurve, size: sizeCurve,
      color: 'core', color2: 'secondary', color3: 'accent',
      p: { gleam: gleamCurve }, glow: 0.24,
    });
  }

  // ---- the tongue: a spatial ribbon from the mouth arching over the scales, with a rounded pad at its tip ----
  fx.ribbon({
    name: 'tongue', dur: DUR, segments: 36,
    path: (s, u) => path(s, u),
    head: u => headAt(timeOf(u)),
    tail: 0,
    width: width,
    taper: s => 1 - 0.30 * s,
    color: ['accent', 'accent', 'core'],
    glow: 0.32,
  });
  fx.shape(tongueTip, {
    name: 'tongue', dur: DUR,
    pos: (u) => {
      const t = timeOf(u);
      const h = Math.max(0.02, headAt(t));
      const p = path(h, u);
      return [p[0], p[1], p[2] + 0.02];
    },
    size: (u) => {
      const h = headAt(timeOf(u));
      return width * 0.31 * clamp01(h / 0.05);
    },
    rot: (u) => {
      const t = timeOf(u);
      const h = Math.max(0.02, headAt(t));
      const a = path(Math.max(0, h - 0.02), u);
      const b = path(Math.min(1, h + 0.02), u);
      return Math.atan2(b[1] - a[1], b[0] - a[0]);
    },
    color: 'accent', color2: 'core', color3: 'secondary',
    p: { sheen: 0.82 }, glow: 0.24,
  });

  // ---- droplets knocked loose from the back, falling in 3D to the floor ----
  const flickN = Math.max(0, Math.round(flick));
  if (flickN > 0) {
    fx.sprites({
      name: 'drops', at: atDrops, emit: 0.12,
      count: Math.max(1, flickN * fx.intensity),
      sprite: 'drop',
      from: { shape: 'disc', r: 0.15, at: [0.10, 0.985] },
      flight: { from3d: { shape: 'sphere', at: [0.10, 0.99, 0.08], r: 0.13 }, tilt: 0.42 },
      dir: 1.15, spread: 1.3,
      speed: calm ? [0.5, 1.15] : [0.72, 1.62],
      gravity: calm ? 6.8 : 8.2, drag: 0.5,
      life: [0.34, 0.56],
      size: [0.040, 0.080],
      sizeOver: keys([0, 0.8], [0.22, 1], [0.72, 0.92], [1, 0]),
      aspect: [1.05, 1.32], rot: 'velocity',
      color: ['core', 'primary', 'accent', 'secondary'],
      alphaOver: keys([0, 0.5], [0.14, 1], [0.72, 1], [1, 0]),
      glow: 0.45,
    });

    // Small splash rings and crown droplets on the floor where the beads come down.
    interface Splash { t: number; x: number; y: number; s: number }
    const splashes: Splash[] = Array.from({ length: flickN }, (_, i) => {
      const frac = (i + 0.5) / flickN;
      const t = Math.min(atDrops + frac * 0.12 + 0.52 + fx.rand.range(-0.04, 0.05), DUR - RIPPLE_LIFE - 0.04);
      return {
        t,
        x: fx.rand.range(-0.22, 0.56),
        y: -fx.rand.range(0.03, 0.28),
        s: fx.rand.range(0.78, 1.2) * (calm ? 0.85 : 1),
      };
    });
    fx.sim<{ idle: number }>({
      name: 'splash', space: 'ground',
      init: () => ({ idle: 0 }),
      step: () => {},
      draw(_s, pen, t) {
        for (const e of splashes) {
          const age = t - e.t;
          if (age >= 0 && age < RIPPLE_LIFE) {
            const q = age / RIPPLE_LIFE;
            const grow = ease.outCubic(q);
            const tail = q > 0.68 ? 1 - (q - 0.68) / 0.32 : 1;
            const size = (0.032 + 0.125 * grow) * e.s * tail;
            if (size > 0.004) pen.mark({ x: e.x, y: e.y, size, sprite: 'ring', color: 'accent', alpha: 0.9, aspect: 0.62 });
            if (q < 0.55) {
              const crown = 0.045 * e.s * (1 - (q / 0.55) * 0.55);
              const lift = 0.10 * Math.sin(Math.PI * (q / 0.55));
              if (crown > 0.004) {
                pen.mark({ x: e.x, y: e.y, z: 0.02 + lift, size: crown, sprite: 'drop', color: 'core', alpha: 0.95 });
              }
            }
          }
        }
      },
    });
  }

  // ---- sound: the whip out, the lick on the wet scales, the gulp, a bead dripping to the floor ----
  fx.sound('whoosh', { at: start, volume: 0.22, pitch: 1.45 });
  fx.sound('splash', { at: tDart - 0.04, volume: 0.26, pitch: 1.4 });
  fx.sound('pop', { at: tHold + retract * 0.78, volume: 0.24, pitch: 1.5 });
  if (flickN > 0) fx.sound('drip', { at: Math.min(atDrops + 0.68, DUR - 0.15), volume: 0.18, pitch: 1.6 });
}

export default defineEffect({
  id: 'nature.lizard-dew-lick',
  title: 'Lizard licking dew off scales',
  category: 'nature',
  use: 'Play on a dew-covered lizard as its tongue darts back over its shoulder to lick the beads off its scales.',
  find: {
    en: ['lizard licking dew off its scales', 'tongue licks dew beads off reptile back', 'gecko lapping morning dew', 'beaded scales licked clean'],
    zh: ['蜥蜴舔掉鳞片上的露珠', '舌头卷走背上的露水', '壁虎舔露珠', '鳞片上的露珠被舔走'],
  },
  events: ['pickup.item', 'water.splash'],
  timing: 'once',
  duration: DUR,
  extent: 1.22,
  extentMax: 1.32,
  center: [-0.14, 0.52],
  kind: 'drops',
  objects: ['lizard'],
  elemental: true,
  params: {
    reach: { default: 0.86, min: 0.5, max: 1, about: 'How far across the scaled back the tongue sweeps, and so how many beads it licks up.' },
    arc: { default: 1, min: 0.55, max: 1.45, about: 'Height of the tongue arch over the rounded back.' },
    width: { default: 0.15, min: 0.09, max: 0.20, about: 'Full width of the tongue ribbon at its root.' },
    beads: { default: 6, min: 3, max: 9, about: 'Dew beads resting along the top of the scales.' },
    beadSize: { default: 0.105, min: 0.065, max: 0.14, about: 'Size of each dew bead before it is licked.' },
    lick: { default: 0.6, min: 0.4, max: 0.78, about: 'Seconds the tongue takes to dart out, dab and slurp back.' },
    flick: { default: 3, min: 0, max: 6, about: 'Beads knocked loose to fall and splash on the floor, 0 for none.' },
    jaw: { default: 0.65, min: 0.25, max: 1, about: 'How wide the lizard opens its jaw to take the beads.' },
  },
  variants: {
    morning: {
      about: 'A slow dawn lick with plump bright beads and almost no spatter.',
      colors: ['#6db86a', '#1f4d3a', '#f2d06b', '#f6fff2'],
      params: { lick: 0.76, beadSize: 0.125, flick: 1, arc: 0.9, beads: 7, jaw: 0.5 }, speed: 0.88,
    },
    spatter: {
      about: 'A greedy flick that throws a spray of small beads off the back onto the floor.',
      colors: ['#e06a3c', '#5a2418', '#ffd27a', '#fff4d8'],
      params: { flick: 6, beads: 9, beadSize: 0.07, lick: 0.48, width: 0.09, reach: 0.72, arc: 1.1 },
    },
    thirsty: {
      about: 'A long deep sweep that licks nearly every bead with a wide open jaw.',
      colors: ['#7fc7d8', '#24506b', '#f7e27a', '#f4ffff'],
      params: { reach: 1, jaw: 1, lick: 0.74, width: 0.15, beads: 8, beadSize: 0.105, flick: 2 },
    },
    quick: {
      about: 'A fast sharp dart that snaps the beads off in a blink.',
      params: { lick: 0.4, reach: 0.95, width: 0.10, flick: 4, beads: 5, arc: 1.25, jaw: 0.8 }, speed: 1.15,
    },
  },
  build: fx => make(fx, false),
  reduced: fx => make(fx, true),
});
