import { clamp01, defineEffect, ease, keys, ramp, TAU } from '../../core/index.ts';
import type { Role, Vec3 } from '../../core/index.ts';
import { dampSlick, inkBeads, paintedWall, seepingStain } from '../../shapes/wall-ink-seep.ts';

type Params =
  | 'radius'
  | 'speed'
  | 'feather'
  | 'veins'
  | 'damp'
  | 'runs'
  | 'runLength'
  | 'beads'
  | 'wallSize'
  | 'grain';

const DURATION = 3.0;
const T0 = 0.16;
const FADE_START = 2.5;
const FADE_END = 2.94;
const SHEEN = 0.55;
// The painted swatch is a fixed upright wall in the effect's own xy plane: z = 0 is the wall face and +z runs
// out of the wall toward the viewer. Each layer of the seep sits at the depth of the paint film it darkens, and
// the veins and runs leave the wall surface in depth, so the whole seep reads as relief on a real wall in 3D.
const DAMP_Z = 0.03;
const STAIN_Z = 0.06;
const BEAD_Z = 0.1;
const VEIN_Z = 0.045;
const RUN_Z = 0.04;

export default defineEffect({
  id: 'liquid.ink-through-paint',
  title: 'Ink seeps through wall paint',
  category: 'liquid',
  use: 'Play at a point on a painted wall as ink seeps up through the existing coat of paint, darkening the film and running down in a few drips.',
  find: {
    en: [
      'ink seeping through wall paint',
      'stain bleeding through paint',
      'wall stain spreads under paint',
      'ink blot under paint film',
      'damp stain on painted wall',
      'ink dripping through plaster',
      'creeping stain on wall',
    ],
    zh: ['墨水从墙漆渗出', '墙漆下渗墨', '墙面渗出墨渍', '油漆里透出污渍', '墙漆下晕开的墨迹'],
  },
  events: ['enemy.alert', 'ui.confirm'],
  timing: 'once',
  duration: DURATION,
  extent: 1.9,
  extentMax: 2.35,
  kind: 'creep',
  objects: ['wall'],
  params: {
    radius: {
      default: 1.15,
      min: 0.75,
      max: 1.5,
      about: 'Final half-size of the seeping ink stain across the wall, in units.',
    },
    speed: {
      default: 1,
      min: 0.55,
      max: 1.75,
      about: 'How briskly the ink wicks outward through the paint and its drips creep down.',
    },
    feather: {
      default: 0.7,
      min: 0.15,
      max: 1,
      about: 'How ragged and lobed the spreading ink front is along the paint film.',
    },
    veins: {
      default: 7,
      min: 0,
      max: 12,
      about: 'How many hairline cracks wick ink outward from the blot; 0 for none.',
    },
    damp: {
      default: 0.8,
      min: 0.3,
      max: 1.3,
      about: 'How far the darkened damp halo spreads ahead of the ink through the paint.',
    },
    runs: {
      default: 2,
      min: 0,
      max: 4,
      about: 'How many ink runs seep down the wall from the blot; 0 for none.',
    },
    runLength: {
      default: 0.8,
      min: 0.3,
      max: 1.2,
      about: 'How far each ink run creeps down the wall, in units.',
    },
    beads: {
      default: 5,
      min: 0,
      max: 8,
      about: 'How many wet ink beads push out through pinholes around the front; 0 for none.',
    },
    wallSize: {
      default: 2,
      min: 1.8,
      max: 2.5,
      about: 'Half-size of the painted plaster swatch that the stain appears on, in units.',
    },
    grain: {
      default: 0.8,
      min: 0.2,
      max: 1.4,
      about: 'Strength of the roller stipple and plaster tooth in the paint coat.',
    },
  },
  variants: {
    deepIndigo: {
      about: 'Slow dark indigo ink soaks far across a heavily textured wall with a wide damp halo and long runs.',
      colors: ['#2a2f6e', '#101233', '#7f8fd6', '#e9ecf5'],
      params: { radius: 1.35, speed: 0.7, damp: 1.1, runs: 3, runLength: 1, veins: 10, grain: 1.15 },
    },
    crimsonBleed: {
      about: 'Brisk red ink bursts through cracked paint in a compact blot ringed with bright capillary veins.',
      colors: ['#b3262e', '#5d1018', '#ff7d6b', '#f7e8dd'],
      params: { radius: 0.95, speed: 1.5, veins: 12, runs: 1, runLength: 0.55, feather: 0.85, beads: 8 },
    },
    paleDamp: {
      about: 'A watery seep stains fresh paint with a broad glossy damp halo and few beads, with no drips.',
      colors: ['#5d8ea0', '#325664', '#bfe4ea', '#f2f0e4'],
      params: { radius: 1.05, speed: 0.85, damp: 1.3, veins: 2, beads: 3, grain: 0.35 },
      parts: { runs: { off: true } },
    },
    quickClue: {
      about: 'A fast compact blot with a few beads and one short run, quick to read as a clue marker on a wall.',
      colors: ['#0f6b5c', '#07362e', '#54d7b6', '#f1f7ec'],
      params: { radius: 0.85, speed: 1.75, feather: 0.25, veins: 3, damp: 0.35, runs: 1, runLength: 0.4, beads: 4 },
    },
  },
  build(fx) {
    const { radius, speed, feather, veins, damp, runs, runLength, beads, wallSize, grain } = fx.p as Record<Params, number>;
    const mild = Math.sqrt(fx.intensity);
    const R = radius * mild;
    const salt = fx.rand.range(1, 40);
    const G = Math.min(2.25, Math.max(1.0, 1.5 / speed));
    const W = wallSize * mild;
    const wallHalfY = W * 0.88;
    const fadeKeys = (at: number, dur: number) =>
      keys([0, 0], [0.05, 1], [clamp01((FADE_START - at) / dur), 1], [clamp01((FADE_END - at) / dur), 0]);

    // 1. The existing coat of painted wall the stain appears on (object part: turns off cleanly with objects: false).
    fx.shape(paintedWall, {
      name: 'wall',
      at: 0,
      dur: DURATION,
      size: W,
      glow: 0,
      color: 'core',
      color2: 'primary',
      color3: 'secondary',
      alpha: fadeKeys(0, DURATION),
      facing: 'upright',
      pos: [0, 0, 0],
      p: { grain, sheen: SHEEN, crack: 1, salt },
    });

    // 2. Damp darkened paint swelling ahead of the ink, with a soft wet sheen.
    const dampReach = R * (1 + 0.3 * damp);
    const dampDur = DURATION - 0.1;
    const dryAt = (at: number, dur: number) => (u: number) => ease.smooth(clamp01((u * dur - G * 0.85) / 0.75));
    fx.shape(dampSlick, {
      name: 'damp',
      at: 0.1,
      dur: dampDur,
      size: dampReach * 1.08,
      glow: 0,
      color: 'accent',
      color2: 'core',
      color3: 'secondary',
      alpha: fadeKeys(0.1, dampDur),
      facing: 'upright',
      pos: [0, 0, DAMP_Z],
      p: {
        salt,
        feather,
        grain,
        sheen: SHEEN,
        dry: dryAt(0.1, dampDur),
        reach: (u) => dampReach * ease.smooth(clamp01((u * dampDur) / (G * 0.72))),
      },
    });

    // 3. The main ink stain bleeding under the paint film: fast first spread, then a slow creep.
    const stainQuad = R / 0.82;
    const stainDur = DURATION - T0;
    const stainGrow = (u: number) => {
      const t = u * stainDur;
      const burst = 0.55 * ease.outCubic(clamp01(t / (G * 0.45)));
      const creep = 0.45 * ease.smooth(clamp01((t - G * 0.25) / (G * 0.75)));
      return clamp01(burst + creep);
    };
    fx.shape(seepingStain, {
      name: 'stain',
      at: T0,
      dur: stainDur,
      size: stainQuad,
      glow: 0,
      color: 'primary',
      color2: 'secondary',
      color3: 'accent',
      alpha: fadeKeys(T0, stainDur),
      facing: 'upright',
      pos: [0, 0, STAIN_Z],
      p: {
        salt, feather, grain, sheen: SHEEN, soak: 0.5 + 0.3 * damp, grow: stainGrow,
        dry: dryAt(T0, stainDur),
      },
    });

    // 4. Wet ink beads pushing out through pinholes around the spreading front.
    const beadCount = Math.round(beads);
    if (beadCount >= 1) {
      const beadDur = DURATION - T0 + 0.02;
      fx.shape(inkBeads, {
        name: 'beads',
        at: T0 - 0.02,
        dur: beadDur,
        size: stainQuad,
        glow: 0,
        color: 'primary',
        color2: 'secondary',
        color3: 'accent',
        alpha: fadeKeys(T0 - 0.02, beadDur),
        facing: 'upright',
        pos: [0, 0, BEAD_Z],
        p: {
          salt,
          feather,
          count: beadCount,
          grow: (u) => ease.out(clamp01((u * beadDur) / (G * 0.95))),
        },
      });
    }

    // 5. Hairline cracks in the paint film that wick ink outward from the blot.
    const veinCount = Math.round(veins);
    const baseAngle = fx.rand.angle();
    for (let i = 0; i < veinCount; i += 1) {
      const ang0 = baseAngle + (i / Math.max(1, veinCount)) * TAU + fx.rand.range(-0.3, 0.3);
      const startR = R * fx.rand.range(0.3, 0.55);
      const endR = R * fx.rand.range(0.95, 1.16) * (0.94 + 0.08 * feather);
      const bend1 = fx.rand.range(-0.4, 0.4);
      const bend2 = fx.rand.range(-0.5, 0.5);
      const delay = T0 + 0.05 + fx.rand.range(0, 0.3) / speed;
      const dur = Math.max(0.6, DURATION - delay - 0.42);
      const maxW = (0.042 + 0.03 * feather) * Math.sqrt(R) * fx.rand.range(0.8, 1.2);
      fx.ribbon({
        name: 'veins',
        at: delay,
        dur,
        segments: 16,
        path: (s) => {
          const rr = startR + (endR - startR) * s;
          const kink = bend1 * Math.sin(s * 4.4) + bend2 * s * s * 0.6;
          const a = ang0 + kink * (0.35 + 0.5 * feather);
          // The crack wicks out of the blot just above the wall face and lifts toward its tip as the ink pushes
          // the paint film up; the slight ripple gives the hairline relief in depth.
          const z = VEIN_Z + 0.11 * s + 0.022 * Math.sin(s * 5.2 + i * 1.7) * s;
          return [Math.cos(a) * rr, Math.sin(a) * rr, z];
        },
        head: (u) => ease.outCubic(clamp01((u * dur) / Math.max(0.35, G * 0.88))),
        tail: keys([0, 0], [0.86, 0], [0.97, 0.95], [1, 1]),
        width: (u) => {
          const env = u < 0.12 ? ease.outCubic(u / 0.12) : u < 0.74 ? 1 : 1 - ease.inCubic((u - 0.74) / 0.26);
          const w = maxW * clamp01(env);
          return w < 0.006 ? 0 : w;
        },
        taper: (s) => Math.max(0.12, (1 - 0.82 * s) * (0.8 + 0.2 * Math.sin(s * Math.PI * 2.5))),
        color: ['secondary', 'primary', 'accent'],
        alpha: 1,
        glow: 0,
      });
    }

    // 6. Ink runs seeping down the wall from the lower edge of the blot, inside the painted swatch.
    const runCount = Math.round(runs);
    const runColors: readonly Role[] = ['secondary', 'primary', 'accent'];
    for (let i = 0; i < runCount; i += 1) {
      const fan = runCount > 1 ? (i / (runCount - 1) - 0.5) * 0.9 : 0;
      const ang = -Math.PI / 2 + fan + fx.rand.range(-0.14, 0.14);
      const startR = R * fx.rand.range(0.66, 0.86);
      const x0 = Math.cos(ang) * startR;
      const y0 = Math.sin(ang) * startR;
      const want = runLength * fx.rand.range(0.78, 1.15);
      const bottom = Math.max(y0 - want, -(wallHalfY - 0.12));
      const len = Math.max(0.08, y0 - bottom);
      const delay = T0 + 0.34 + i * 0.08 + fx.rand.range(0, 0.16);
      const dur = Math.max(0.5, DURATION - delay - 0.4);
      const drift = fx.rand.range(-0.08, 0.08);
      const wob = fx.rand.range(0.04, 0.09);
      const baseW = (0.085 + 0.055 * runLength) * Math.sqrt(R);
      fx.ribbon({
        name: 'runs',
        at: delay,
        dur,
        segments: 14,
        path: (s, u): Vec3 => {
          const grow = ease.smooth(clamp01((u * dur) / Math.max(0.4, G * 0.85)));
          const y = y0 - len * grow * s;
          const x = x0 + drift * s * s + wob * Math.sin(s * 5 + i * 2.1 + u * 1.5) * Math.sin(s * Math.PI);
          // Each run is a raised rivulet: it leaves the blot at the paint film's depth, swells toward the hanging
          // tip as it creeps down, and undulates a little out of the wall so it catches light along its length.
          const z = RUN_Z + grow * (0.04 + 0.21 * s * s)
            + 0.035 * Math.sin(s * 6 + i * 2.1 + u * 1.5) * Math.sin(s * Math.PI);
          return [x, y, z];
        },
        head: (u) => ease.outCubic(clamp01((u * dur) / Math.max(0.35, G * 0.84))),
        tail: keys([0, 0], [0.86, 0], [0.97, 0.95], [1, 1]),
        width: (u) => {
          const env = u < 0.12 ? ease.outCubic(u / 0.12) : u < 0.74 ? 1 : 1 - ease.inCubic((u - 0.74) / 0.26);
          const w = baseW * clamp01(env);
          return w < 0.006 ? 0 : w;
        },
        taper: (s) => (0.5 + 0.9 * s * s) * (1 - 0.25 * Math.exp(-s * 14)),
        color: runColors,
        alpha: 1,
        glow: 0,
      });
    }

    fx.sound('bubble', { at: 0.05, volume: 0.3, pitch: 0.7 });
    if (runCount > 0) fx.sound('drip', { at: 1.05, volume: 0.22, pitch: 0.6 });
  },
});
