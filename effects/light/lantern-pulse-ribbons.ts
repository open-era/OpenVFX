import { clamp01, defineEffect, lerp, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';

type Param = 'span' | 'sag' | 'ribbons' | 'ribbonWidth' | 'lampSize' | 'glowSize' | 'sway';

// A whole number of 1/3 s steps, so the pulsing cycle is seamless in the stepped themes too.
const PERIOD = 3;
const RELEASE = 0.6;
const LAMPS = 3;
// Fraction of the cycle at which the travelling glow reaches each lantern, left to right.
const ARRIVAL: readonly number[] = [0, 0.45, 0.9];
// Centre height and depth toward the viewer of each lantern in the row.
const HEIGHT: readonly number[] = [1.12, 1.24, 1.08];
const DEPTH: readonly number[] = [0.34, -0.32, 0.18];

// Lathe profiles, bottom to top, height running 0..1 so `size` is the part's full height in units.
const BODY_PROFILE: readonly (readonly [number, number])[] = [
  [0, 0], [0.12, 0.047], [0.22, 0.149], [0.28, 0.324],
  [0.30, 0.541], [0.28, 0.757], [0.23, 0.919], [0.19, 1],
];
const CAP_PROFILE: readonly (readonly [number, number])[] = [
  [0.50, 0], [0.56, 0.10], [0.26, 0.34], [0.12, 0.52],
  [0.14, 0.66], [0.06, 0.82], [0, 1],
];
const BODY_SOLID = { kind: 'lathe' as const, profile: BODY_PROFILE, segments: 10 };
const CAP_SOLID = { kind: 'lathe' as const, profile: CAP_PROFILE, segments: 10 };

// The closing point of the release: by this share of the release every solid part has shrunk away.
const SHRINK_AT = 0.88;

interface Mote {
  lamp: number;
  angle: number;
  radius: number;
  rise: number;
  cycles: number;
  phase: number;
  size: number;
}

/** Signed distance of a cycle phase from an arrival, wrapped into -0.5..0.5. */
function wrapDiff(x: number): number {
  return x - Math.floor(x + 0.5);
}

/** How strongly a lantern is flaring at cycle phase p, 0..1: a quick catch and a slow warm afterglow. */
function flare(p: number, arrive: number): number {
  const d = wrapDiff(p - arrive);
  const rise = Math.exp(-((d < 0 ? d / 0.05 : d / 0.11) ** 2));
  const after = d >= 0 ? 0.42 * Math.exp(-d * 6.5) : 0;
  return Math.max(rise, after);
}

export default defineEffect({
  id: 'light.lantern-pulse-ribbons',
  title: 'Lantern pulse ribbons',
  category: 'light',
  use: 'Play on a festive garland of hanging lanterns to send a warm glow pulsing along the flowing ribbons strung between them; stop it when the scene ends.',
  find: {
    en: ['lantern glow pulsing across ribbons', 'lantern garland pulse', 'pulsing lantern ribbons', 'festive lantern string glow'],
    zh: ['灯笼光脉冲穿过丝带', '灯笼彩带流光', '一串灯笼闪动彩带', '灯笼光辉飘带'],
  },
  events: ['ambient.fireflies'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: 0,
  extent: 2.25,
  extentMax: 3.25,
  kind: 'strips',
  objects: ['lanterns'],
  params: {
    span: { default: 1.55, min: 1.0, max: 2.15, about: 'Half the distance from the middle lantern to each end lantern.' },
    sag: { default: 0.55, min: 0.22, max: 0.85, about: 'How far each ribbon droops between two lanterns.' },
    ribbons: { default: 2, min: 1, max: 3, about: 'How many ribbons are strung across each gap between neighbouring lanterns.' },
    ribbonWidth: { default: 0.17, min: 0.10, max: 0.27, about: 'Width of each flowing ribbon in units.' },
    lampSize: { default: 0.78, min: 0.55, max: 1.0, about: 'Height of each hanging lantern in units.' },
    glowSize: { default: 0.24, min: 0.15, max: 0.4, about: 'Radius of the travelling lantern glow that runs along the ribbons.' },
    sway: { default: 0.12, min: 0.04, max: 0.24, about: 'How far the ribbons swing from side to side in the breeze.' },
  },
  variants: {
    festival: {
      about: 'A dense, bright garland with three broad ribbons in each gap and large pulsing lantern glows.',
      colors: ['#ffd24a', '#ff7a1a', '#ff3d77', '#fff2b0'],
      params: { ribbons: 3, sag: 0.62, lampSize: 0.82, glowSize: 0.32, ribbonWidth: 0.19 },
    },
    dusk: {
      about: 'A calm dusk garland of small dim lanterns with one slim ribbon per gap and a slow, gentle pulse.',
      colors: ['#bfe9ff', '#3a6bd6', '#7b4bd8', '#f2fbff'],
      params: { ribbons: 1, sag: 0.38, lampSize: 0.6, glowSize: 0.19, ribbonWidth: 0.12, sway: 0.06 },
      speed: 0.72,
    },
    gale: {
      about: 'A windy garland whose wide ribbons whip side to side while a large glow sweeps across quickly.',
      colors: ['#9cff6b', '#1f8a5b', '#e9ff6b', '#f7ffe0'],
      params: { ribbons: 3, sag: 0.82, ribbonWidth: 0.25, glowSize: 0.36, sway: 0.22, span: 2.0 },
      speed: 1.25,
    },
  },
  build(fx: Fx<Param>) {
    const { span, sag, ribbons, ribbonWidth, lampSize, glowSize, sway } = fx.p;
    const k = Math.sqrt(fx.intensity);
    const L = lampSize * k;
    const G = glowSize * k;
    const W = ribbonWidth * k;
    const calm = fx.reduced === true;
    const SW = sway * k * (calm ? 0.3 : 1);
    const flat = fx.look.solid > 0;
    const nRib = Math.max(1, Math.round(ribbons));
    const phase0 = fx.rand.range(0, TAU);
    const lx: readonly number[] = [-span, 0, span];
    const ly: readonly number[] = HEIGHT;
    const lz: readonly number[] = DEPTH;
    const shrink = (e: number): number => Math.max(0, 1 - e / SHRINK_AT);
    const vanish = (e: number): number => (e < SHRINK_AT ? 1 : 0);

    // Floor contact first: light pooled on the ground beneath each lantern, breathing and flaring with it.
    fx.sim({
      name: 'floorGlow',
      space: 'ground',
      init: () => 0,
      step: () => {},
      draw: (_s, pen, t) => {
        const p = ((t / PERIOD) % 1 + 1) % 1;
        for (let i = 0; i < LAMPS; i++) {
          const f = flare(p, ARRIVAL[i]!);
          const breathe = 0.5 + 0.5 * Math.sin(TAU * p + phase0 + i * 1.9);
          const gx = lx[i]!;
          const gy = -lz[i]!;
          if (flat) {
            pen.mark({ x: gx, y: gy, z: 0, size: L * (0.22 + 0.05 * breathe + 0.09 * f), sprite: 'mote', color: 'accent', alpha: 1, glow: 0.8 });
          } else {
            pen.mark({ x: gx, y: gy, z: 0, size: L * (0.50 + 0.28 * f), sprite: 'mote', color: 'primary', alpha: 0.22 + 0.12 * breathe + 0.26 * f, glow: 0.85 });
            pen.mark({ x: gx, y: gy, z: 0, size: L * (0.26 + 0.20 * f), sprite: 'mote', color: 'accent', alpha: 0.14 + 0.24 * f, glow: 0.8 });
          }
        }
      },
    });

    // Soft halo behind each lantern. Flat styles paint a solid themed disc behind the lantern; soft styles
    // draw a broad translucent glow.
    fx.sim({
      name: 'lanternHalo',
      init: () => 0,
      step: () => {},
      draw: (_s, pen, t) => {
        const p = ((t / PERIOD) % 1 + 1) % 1;
        for (let i = 0; i < LAMPS; i++) {
          const f = flare(p, ARRIVAL[i]!);
          const breathe = 0.5 + 0.5 * Math.sin(TAU * p + phase0 + i * 1.9);
          const x = lx[i]!;
          const y = ly[i]!;
          const z = lz[i]!;
          if (flat) {
            pen.mark({ x, y, z, size: G * (1.15 + 0.25 * breathe + 0.35 * f), sprite: 'mote', color: 'secondary', alpha: 1, glow: 0.75 });
          } else {
            pen.mark({ x, y, z, size: G * (1.85 + 0.45 * f), sprite: 'mote', color: 'primary', alpha: 0.30 + 0.14 * breathe + 0.28 * f, glow: 0.9 });
          }
        }
      },
    });

    // Hanging paper lanterns: a turned body and a flared capped roof, placed at three depths along the row.
    for (let i = 0; i < LAMPS; i++) {
      const x = lx[i]!;
      const y = ly[i]!;
      const z = lz[i]!;
      const base = y - 0.55 * L;
      const puff = (u: number): number => 1 + 0.07 * flare(u, ARRIVAL[i]!);
      fx.mesh({
        name: 'lanterns', geometry: BODY_SOLID, size: (u) => 0.74 * L * puff(u),
        pos: [x, -z, base],
        color: 'primary', color2: 'secondary', color3: 'core',
        rim: 0.95, emissive: 0.42,
        close: { size: shrink, alpha: vanish },
        fallback: 'none',
      });
      fx.mesh({
        name: 'lanterns', geometry: CAP_SOLID, size: (u) => 0.40 * L * puff(u),
        pos: [x, -z, base + 0.70 * L],
        color: 'secondary', color2: 'primary', color3: 'accent',
        rim: 0.5, emissive: 0.18,
        close: { size: shrink, alpha: vanish },
        fallback: 'none',
      });
    }

    // A world point on ribbon r of gap g at s (0 at the left lantern, 1 at the right) for cycle phase u.
    const ribbonPoint = (g: number, r: number, s: number, u: number): [number, number, number] => {
      const uu = nRib > 1 ? r / (nRib - 1) - 0.5 : 0;
      const ax = lx[g]!;
      const bx = lx[g + 1]!;
      const ay = ly[g]!;
      const by = ly[g + 1]!;
      const az = lz[g]!;
      const bz = lz[g + 1]!;
      const edge = 0.20 * L;
      const xA = ax + edge;
      const xB = bx - edge;
      const yOff = uu * 0.28 * L;
      const zOff = uu * 0.60;
      const sagR = sag * (r % 2 === 0 ? 1 : 0.82) * (1 - 0.12 * Math.abs(uu));
      const ph = r * 1.7 + g * 2.3 + phase0;
      const arch = Math.sin(Math.PI * s);
      const x = lerp(xA, xB, s);
      const y = lerp(ay, by, s) + 0.10 * L + yOff - sagR * arch
        + SW * 0.24 * Math.sin(TAU * (s + u) + ph) * arch;
      const z = lerp(az, bz, s) + zOff
        + SW * 0.9 * Math.sin(TAU * (s * 1.5 - u) + ph * 0.7) * arch;
      return [x, y, z];
    };

    // A slim cord across the tops of the lanterns, sagging a touch in each span.
    const cordPoint = (s: number, u: number): [number, number, number] => {
      const x0 = lx[0]! - 0.52 * L;
      const x1 = lx[2]! + 0.52 * L;
      const t0: [number, number, number] = [lx[0]!, ly[0]! + 0.55 * L, lz[0]!];
      const t1: [number, number, number] = [lx[1]!, ly[1]! + 0.55 * L, lz[1]!];
      const t2: [number, number, number] = [lx[2]!, ly[2]! + 0.55 * L, lz[2]!];
      const pts: readonly [number, number, number][] = [
        [x0, t0[1] + 0.05 * L, t0[2] + 0.10],
        t0, t1, t2,
        [x1, t2[1] + 0.05 * L, t2[2] + 0.10],
      ];
      const den = Math.max(1e-5, x1 - x0);
      const fs: readonly number[] = [0, (t0[0] - x0) / den, (t1[0] - x0) / den, (t2[0] - x0) / den, 1];
      let i = 0;
      while (i < 3 && s > fs[i + 1]!) i++;
      const w = clamp01((s - fs[i]!) / Math.max(1e-5, fs[i + 1]! - fs[i]!));
      const a = pts[i]!;
      const b = pts[i + 1]!;
      const droop = 0.06 * Math.min(1, 0.5 + L);
      const sx = lerp(a[0], b[0], w);
      const sy = lerp(a[1], b[1], w) - droop * Math.sin(Math.PI * w)
        + 0.012 * Math.sin(TAU * (s * 3 + u) + phase0);
      const sz = lerp(a[2], b[2], w) + 0.018 * Math.sin(TAU * (s * 2 - u) + phase0 * 0.5);
      return [sx, sy, sz];
    };
    fx.ribbon({
      name: 'cord',
      path: (s, u) => cordPoint(s, u),
      width: Math.max(0.03, 0.05 * L),
      taper: () => 1,
      color: 'secondary',
      glow: 0.25,
      segments: 24,
      close: { size: shrink, alpha: vanish },
    });

    // Flowing ribbon strips strung between neighbouring lanterns, each a true 3D band through the row's depth.
    for (let g = 0; g < LAMPS - 1; g++) {
      for (let r = 0; r < nRib; r++) {
        const ph = r * 0.9 + g * 1.4 + phase0;
        fx.ribbon({
          name: 'ribbons',
          path: (s, u) => ribbonPoint(g, r, s, u),
          width: (u) => W * (0.93 + 0.07 * Math.sin(TAU * (u + ph))),
          taper: (s) => 0.55 + 0.45 * Math.pow(Math.sin(Math.PI * clamp01(s)), 0.7),
          color: ['secondary', 'secondary', 'primary', 'primary', 'accent', 'accent', 'core'],
          glow: 0.55,
          segments: 26,
          close: { size: shrink, alpha: vanish },
        });
      }
    }

    // Small warm motes drifting up around the lanterns, periodic in the cycle.
    const motes: Mote[] = [];
    const moteTotal = Math.max(1, Math.round((calm ? 3 : 12) * fx.intensity));
    for (let i = 0; i < moteTotal; i++) {
      motes.push({
        lamp: fx.rand.int(LAMPS),
        angle: fx.rand.range(0, TAU),
        radius: fx.rand.range(0.3, 0.62) * L,
        rise: fx.rand.range(0.35, 0.8) * L,
        cycles: fx.rand.next() < 0.5 ? 1 : 2,
        phase: fx.rand.next(),
        size: fx.rand.range(0.028, 0.052) * (0.7 + 0.3 * k),
      });
    }

    // Front glow: the lantern's bright inner core, the pulse beads riding the ribbons and the drifting motes.
    // Soft styles fade with alpha; a flat style draws themed solid marks and fades them by size only.
    fx.sim({
      name: 'lanternGlow',
      init: () => 0,
      step: () => {},
      draw: (_s, pen, t, io) => {
        const p = ((t / PERIOD) % 1 + 1) % 1;
        for (let i = 0; i < LAMPS; i++) {
          const f = flare(p, ARRIVAL[i]!);
          const x = lx[i]!;
          const y = ly[i]!;
          const z = lz[i]!;
          if (flat) {
            pen.mark({ x, y, z, size: G * (0.34 + 0.28 * f), sprite: 'mote', color: 'core', alpha: 1, glow: 0.9 });
          } else {
            pen.mark({ x, y, z, size: G * (0.6 + 0.42 * f), sprite: 'mote', color: 'core', alpha: 0.16 + 0.46 * f, glow: 1 });
          }
        }
        // One glow bead travels the whole chain of ribbons: sTotal runs 0 (lamp 0) to 2 (lamp 2), crossing the
        // middle lantern at 1, and fades out around arrival so the loop closes smoothly.
        const sTotal = p * (2 / 0.9);
        const env = clamp01(p / 0.05) * clamp01((1 - p) / 0.08);
        const beads = calm ? 4 : 7;
        for (let r = 0; r < nRib; r++) {
          for (let j = 0; j < beads; j++) {
            const st = sTotal - j * 0.035;
            const win = clamp01(st / 0.09) * clamp01((2 - st) / 0.09);
            const F = env * win;
            if (st > 0 && st <= 2 && F > 0.04) {
              const gap = st < 1 ? 0 : 1;
              const s = st - gap;
              const pt = ribbonPoint(gap, r, s, p);
              const head = j === 0;
              const fade = 1 - j / (beads + 0.5);
              const baseSize = G * (head ? 1.15 : 0.95 - 0.09 * j);
              const role = head ? 'core' : j < 3 ? 'primary' : 'accent';
              if (flat) {
                pen.mark({ x: pt[0], y: pt[1], z: pt[2], size: baseSize * (0.35 + 0.65 * F), sprite: 'mote', color: role, alpha: 1, glow: 0.9 });
              } else {
                pen.mark({ x: pt[0], y: pt[1], z: pt[2], size: baseSize, sprite: 'mote', color: role, alpha: (head ? 0.95 : 0.55) * fade * F, glow: 0.95 });
              }
            }
          }
        }
        const shown = Math.max(1, Math.round(motes.length * io.density));
        for (let i = 0; i < shown && i < motes.length; i++) {
          const m = motes[i]!;
          const frac = (p * m.cycles + m.phase) % 1;
          const raw = Math.sin(Math.PI * frac);
          if (raw > 0.14) {
            const x = lx[m.lamp]! + Math.cos(m.angle) * m.radius * (0.7 + 0.3 * Math.sin(TAU * frac + m.angle));
            const y = ly[m.lamp]! + 0.14 * L + m.rise * frac + 0.04 * Math.sin(TAU * 2 * frac + m.angle);
            const z = lz[m.lamp]! + Math.sin(m.angle) * m.radius + 0.08 * Math.sin(TAU * frac + m.angle);
            const role = i % 3 === 0 ? 'core' : 'accent';
            if (flat) {
              pen.mark({ x, y, z, size: m.size * (0.45 + 0.55 * raw), sprite: 'mote', color: role, alpha: 1, glow: 0.8 });
            } else {
              pen.mark({ x, y, z, size: m.size, sprite: 'mote', color: role, alpha: Math.pow(raw, 1.3) * 0.7, glow: 0.85 });
            }
          }
        }
      },
    });

    fx.sound('wind', { loop: true, volume: 0.24, pitch: 1.15 });
    fx.sound('shimmer', { loop: true, volume: 0.14, pitch: 1.05 });
    fx.sound('chime', { at: 0, volume: 0.2, pitch: 1.2 });
  },
});
