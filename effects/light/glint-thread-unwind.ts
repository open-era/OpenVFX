import { clamp01, defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx, Role, Vec2 } from '../../core/index.ts';
import { disc, ring } from '../../shapes/basic.ts';
import { glintStar } from '../../shapes/glint-thread-unwind.ts';

type Params =
  | 'turns'
  | 'reach'
  | 'sway'
  | 'thickness'
  | 'glints'
  | 'glintSize'
  | 'sparkle'
  | 'bobbinSize'
  | 'laps';

// Two seconds: 30 whole drawings in toon (15 a second) and 24 in pixel (12 a second), so the loop closes cleanly.
const PERIOD = 2;
const RELEASE = 0.5;
// Share of the thread path wound around the bobbin; the rest is the loose strand running out to the right.
const COIL = 0.56;
// The 30 degree look-down of the flat ground view, used to project the 3D coil and strand.
const TILT = 0.5;
const FLAT_Y = 0.866;
// Where the bobbin stands in the effect's plane.
const BX = -0.72;
const BASE = -0.54;
// Angle on the bobbin at which the thread leaves the top turn.
const LEAVE = 0.55;

/** Shrink to nothing well before the release ends, so flat themes leave no ghost and soft ones no haze. */
const closeSize = keys([0, 1], [0.16, 1.02], [0.7, 0.08], [0.86, 0], [1, 0]);
/** Ribbons keep their thickness until late, then fade their band out in soft themes and thin in flat ones. */
const closeRibbon = keys([0, 1], [0.25, 1], [0.72, 0], [1, 0]);
const closeSparkle = keys([0, 1], [0.08, 1], [0.34, 0], [1, 0]);

/** Shared builder for the full and the reduced-motion versions, so the two can never drift apart. */
function make(fx: Fx<Params>, calm: boolean): void {
  const p = fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const turns = Math.max(2, Math.round(p.turns));
  const reach = p.reach * k;
  const sway = p.sway * k;
  const thickness = p.thickness * k;
  const S = p.bobbinSize * k;
  const glintN = Math.max(1, Math.round(p.glints));
  const glintSize = p.glintSize * k;
  const sparkleRate = p.sparkle * fx.intensity;
  const laps = Math.max(1, Math.round(p.laps));

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  // Reduced motion keeps the strand alive and the glints twinkling, but stops the travel along the thread.
  const motion = calm ? 0 : 1;

  const wavePhase = fx.rand.range(0, TAU);
  const marks: { phase: number; jitter: number; tw: number; angle: number }[] = [];
  for (let i = 0; i < glintN; i++) {
    marks.push({
      phase: i / glintN + fx.rand.range(-0.22, 0.22) / glintN,
      jitter: fx.rand.range(0.72, 1.22),
      tw: fx.rand.range(0, 1),
      angle: fx.rand.range(-0.38, 0.38),
    });
  }

  // ---- Dimensions of the standing bobbin and the coil wound on it. World: right, away, up; the flat view
  // looks down 30 degrees, so screen y is 0.5 * away + 0.866 * up.
  const H = 1.04 * S;
  const top = BASE + H;
  const coreScreenH = H * 0.86;
  const coreMeshH = coreScreenH / FLAT_Y;
  const coreR = 0.22 * coreMeshH;
  const coilR = coreR + thickness * 0.5 + 0.012 * S;
  const yLo = BASE + 0.085 * S;
  const yHi = top - 0.085 * S;
  const flangeSize = 0.46 * S;
  const flangeY0 = BASE + 0.05 * S;
  const flangeY1 = top - 0.05 * S;
  const coreY0 = BASE + 0.06 * S;

  // ---- 1. The bobbin: a turned wooden core column with a ring flange at each end, standing on the floor.
  fx.mesh({
    name: 'bobbin', geometry: 'column', size: coreMeshH, pos: [BX, 0, coreY0 / FLAT_Y],
    color: 'secondary', color2: 'secondary', color3: 'accent',
    rim: 0.5, emissive: 0.42, variation: 0,
    close: { size: closeSize },
    fallback: {
      shape: disc, spec: {
        pos: [BX, coreY0 + coreScreenH * 0.5],
        size: [coreR * 1.25, coreScreenH * 0.625],
        color: 'secondary', color2: 'primary', p: { radius: 0.8, hole: -0.1 },
        close: { size: closeSize },
      },
    },
  });
  for (const cy of [flangeY0, flangeY1]) {
    fx.mesh({
      name: 'bobbin', geometry: 'ring3', size: flangeSize, pos: [BX, 0, cy / FLAT_Y],
      color: 'secondary', color2: 'secondary', color3: 'accent',
      rim: 0.45, emissive: 0.24, variation: 0,
      close: { size: closeSize },
      fallback: {
        shape: ring, spec: {
          pos: [BX, cy], size: flangeSize * 0.98,
          color: 'primary', color2: 'accent', p: { radius: 0.86, width: 0.14 },
          close: { size: closeSize },
        },
      },
    });
  }

  // ---- 2. The thread: a helix wound round the core that scrolls upward as the bobbin turns and peels off
  // the top turn into a loose strand that arcs out to the right, swaying with a travelling wave.
  const c0x = BX + coilR * 0.97;
  const c0y = yHi;

  const coilPoint = (sc: number, u: number): Vec2 => {
    const th = LEAVE + TAU * (turns * sc - u * motion);
    return [BX + coilR * Math.cos(th), yLo + (yHi - yLo) * sc - TILT * coilR * Math.sin(th)];
  };

  const strandBase = (t: number, u: number): Vec2 => {
    const x = c0x + reach * t;
    const hump = reach * (0.175 * Math.sin(Math.PI * 0.9 * t) - 0.082 * t * t);
    const wave = sway * Math.pow(t, 0.8) * Math.sin(TAU * (1.08 * t - u * motion) + wavePhase);
    const depth = 0.22 * Math.pow(t, 0.7) * Math.sin(TAU * (0.82 * t - u * motion) + wavePhase + 1.1);
    return [x, c0y + hump + wave - TILT * depth];
  };

  const peel = (t: number): number => {
    const x = clamp01(t / 0.3);
    return x * x * (3 - 2 * x);
  };

  const threadPoint = (s: number, u: number): Vec2 => {
    if (s <= COIL) return coilPoint(s / COIL, u);
    const t = clamp01((s - COIL) / (1 - COIL));
    const b = peel(t);
    const q = strandBase(t, u);
    if (b >= 1) return q;
    const p0 = coilPoint(1, u);
    return [p0[0] + (q[0] - p0[0]) * b, p0[1] + (q[1] - p0[1]) * b];
  };

  // A thread that rounds off at the bottom turn and thins a little toward the free end.
  const taper = (s: number): number => {
    const foot = clamp01(s / 0.03);
    const tip = s <= COIL ? 1 : 0.95 - 0.32 * ((s - COIL) / (1 - COIL));
    return 0.55 * (0.45 + 0.55 * foot) * tip;
  };
  const threadColor: Role[] = ['primary', 'accent', 'core', 'accent', 'primary', 'accent', 'core', 'accent', 'primary'];
  const segments = Math.min(180, Math.round((turns * 10) / COIL) + 18);

  fx.ribbon({
    name: 'thread', dur: PERIOD, segments,
    path: (s, u) => threadPoint(s, u),
    width: thickness * (flat ? 1.55 : 1),
    taper, color: threadColor, glow: soft ? 0.62 : 0.14,
    close: { size: closeSize, alpha: closeRibbon },
  });

  // ---- 3. Glinting marks: bright four-point glints that ride the thread from partway up the coil, over the
  // top turn and out along the loose strand, twinkling as they travel.
  const spanStart = 0.24;
  for (let i = 0; i < glintN; i++) {
    const g = marks[i]!;
    const localAt = (u: number): number => {
      const v = g.phase + u * laps * motion;
      return v - Math.floor(v);
    };
    const posAt = (u: number): Vec2 => threadPoint(spanStart + (1 - spanStart) * localAt(u), u);
    const envAt = (u: number): number => Math.pow(Math.sin(Math.PI * localAt(u)), 0.75);
    const twAt = (u: number): number => 0.55 + 0.45 * Math.pow(Math.abs(Math.sin(Math.PI * (2 * u + g.tw))), 1.3);
    const sizeAt = (u: number): number => glintSize * g.jitter * envAt(u) * twAt(u);
    const rotAt = (u: number): number => g.angle + 0.22 * Math.sin(TAU * (u * motion + g.tw));
    fx.shape(glintStar, {
      name: 'glints', dur: PERIOD,
      pos: posAt, size: sizeAt, rot: rotAt,
      color: 'accent', color2: 'core', color3: 'primary',
      glow: soft ? 0.86 : 0.32,
      p: { core: 0.23, thin: 0.17, cross: 0.72, aura: 0.22 },
      close: { size: closeSize },
    });
  }

  // ---- 4. Loose sparkles shed off the strand, floating in a shallow 3D pocket around it and drifting down.
  if (sparkleRate > 0) {
    fx.field({
      name: 'sparkles', sprite: 'star',
      rate: sparkleRate,
      life: [0.65, 1.0],
      from3d: {
        shape: 'sphere',
        at: [BX + reach * 0.52, top - 0.12 * S, 0.1],
        r: 0.34 * reach + 0.1,
      },
      speed: [0.02, 0.14], gravity: 0.34, drag: 0.9,
      size: [glintSize * 0.16, glintSize * 0.4],
      sizeOver: keys([0, 0], [0.2, 1], [0.7, 0.85], [1, 0]),
      alphaOver: keys([0, 0], [0.15, 1], [0.68, 0.92], [1, 0]),
      rot: [0, TAU], spin: [-1.4, 1.4],
      color: ['core', 'accent', 'primary'],
      glow: 0.85,
      close: { size: closeSparkle },
    });
  }

  // ---- 5. A pool of glint light on the floor under the bobbin.
  fx.shape(disc, {
    name: 'floorGlow', space: 'ground',
    pos: [BX + 0.05 * S, BASE + 0.015],
    size: [0.56 * S, 0.3 * S],
    color: 'secondary', color2: 'secondary',
    alpha: flat ? 1 : 0.34,
    glow: soft ? 0.3 : 0,
    p: { radius: 0.86, hole: -0.1, bloom: soft ? 0.7 : 0 },
    close: { size: closeSize },
  });

  fx.sound('sparkle', { volume: 0.24, pitch: 1.16 });
  fx.sound('shimmer', { volume: 0.13, pitch: 0.94 });
}

export default defineEffect({
  id: 'light.glint-thread-unwind',
  title: 'Glinting marks on unwinding thread',
  category: 'light',
  use: 'Place at a bobbin or spinning wheel while its thread unwinds, to show glinting marks running out along the loose strand.',
  find: {
    en: ['glinting marks on unwinding thread', 'glints on a thread running off a bobbin', 'sparkling unwinding spool', 'shimmering thread from a reel', 'glitter marks on a loose strand'],
    zh: ['退绕线上闪光的标记', '线轴上闪亮的丝线', '从线轴退绕的发光丝线', '退绕细线上的光点'],
  },
  events: ['objective', 'ambient.fireflies'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  extent: 1.72,
  extentMax: 2.25,
  center: [0.5, 0.28],
  kind: 'cord',
  objects: ['bobbin'],
  elemental: true,
  params: {
    turns: { default: 6, min: 3, max: 10, about: 'Number of thread turns wound around the bobbin.' },
    reach: { default: 2.0, min: 1.15, max: 2.7, about: 'How far the loose strand runs out from the bobbin.' },
    sway: { default: 0.22, min: 0.05, max: 0.45, about: 'Height of the wave travelling along the loose strand.' },
    thickness: { default: 0.078, min: 0.04, max: 0.105, about: 'Thickness of the thread and its soft glow.' },
    glints: { default: 7, min: 3, max: 10, about: 'Number of glinting marks riding the thread.' },
    glintSize: { default: 0.22, min: 0.12, max: 0.32, about: 'Size of each glinting star.' },
    sparkle: { default: 10, min: 0, max: 24, about: 'Loose sparkles shed off the strand each second; 0 for none.' },
    bobbinSize: { default: 1, min: 0.78, max: 1.24, about: 'Height and flange width of the bobbin.' },
    laps: { default: 1, min: 1, max: 3, about: 'Times the glinting marks run the whole thread each cycle.' },
  },
  variants: {
    goldenThread: {
      about: 'Warm golden glints race along a thick amber thread wound on a tall bobbin.',
      colors: ['#ffc857', '#a75a1e', '#ffe9a8', '#fff8dd'],
      params: { turns: 9, thickness: 0.078, glintSize: 0.19, glints: 10, laps: 2, sway: 0.28, reach: 1.8, bobbinSize: 1.12, sparkle: 18 },
    },
    silverSilk: {
      about: 'A fine pale silk strand streams far from a small bobbin, sprinkled with cool white glints.',
      colors: ['#cfeaff', '#3d6fb8', '#8fd2ff', '#f4fdff'],
      speed: 1.25,
      params: { reach: 2.55, thickness: 0.04, turns: 4, glintSize: 0.13, glints: 10, sway: 0.36, bobbinSize: 0.82, sparkle: 10, laps: 2 },
    },
    plainTwine: {
      about: 'A coarse brown twine carries a few big slow glints, with no loose sparkles, for a rustic workbench.',
      colors: ['#e8c391', '#6d4a2c', '#ffcf7a', '#fff3dc'],
      speed: 0.8,
      params: { thickness: 0.092, turns: 5, reach: 1.35, sway: 0.09, glints: 4, glintSize: 0.25, sparkle: 0, bobbinSize: 1.1, laps: 1 },
    },
    bareStrand: {
      about: 'The loose shining thread alone, with the bobbin left out so a game can stand it on its own spool.',
      colors: ['#a7f0ff', '#2f62c4', '#e6fffb'],
      parts: { bobbin: { off: true } },
      params: { turns: 8, glintSize: 0.2, glints: 9, sparkle: 20, sway: 0.3 },
    },
    warmYarnSpool: {
      about: 'A full tall spool of thick honey-coloured yarn with big warm highlights glowing over the wound coils, and only a short loose end.',
      colors: ['#ffb45e', '#a9451c', '#ffdca0', '#fff4dd'],
      speed: 0.75,
      parts: { glints: { brightness: 1.2 }, thread: { brightness: 0.92 } },
      params: { turns: 10, reach: 1.15, sway: 0.05, thickness: 0.105, glints: 10, glintSize: 0.32, sparkle: 0, bobbinSize: 1.24, laps: 1 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
