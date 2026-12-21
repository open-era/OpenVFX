import { defineEffect } from '../../core/index.ts';
import type { Fx, Origin, Vec2 } from '../../core/index.ts';
import { coilWrap, ropeLine, scaffoldFrame } from '../../shapes/scaffold-lashing-tighten.ts';

type Param = 'ties' | 'width' | 'height' | 'coilTurns' | 'slack' | 'thickness' | 'twist' | 'pace' | 'dust';

/** Total play length in seconds. */
const D = 2.9;
/** Coil cinch window, then the brace lines pull taut one after another. */
const COIL_T0 = 0.1;
const COIL_DUR = 0.42;
const COIL_LOCK = COIL_T0 + COIL_DUR;
const LINE_T0 = 0.6;
const LINE_DUR = 0.3;
/** Everything is gone before this fraction of the play ends, so flat themes leave no ghost. */
const EXIT_A = 0.78;
const EXIT_B = 0.94;
/** Half-width of a scaffold post, in effect units at intensity 1. */
const POLE_HW = 0.068;
const RY_F = 0.36;
const TAIL_MAX = 0.22;

/** Endpoints of scaffold line `i` in the frame's local units: four diagonal braces and one long cross tie. */
function anchors(i: number, w: number, h: number): readonly [Vec2, Vec2] {
  const xL = -0.72 * w;
  const xR = 0.72 * w;
  const yT = 0.7 * h;
  const yB = -0.7 * h;
  if (i === 0) return [[xL, 0], [0, yT]];
  if (i === 1) return [[0, 0], [xR, yT]];
  if (i === 2) return [[xL, yB], [0, 0]];
  if (i === 3) return [[0, yB], [xR, 0]];
  return [[xL, yT], [xR, yB]];
}

function makeBuild(calm: boolean) {
  return function build(fx: Fx<Param>): void {
    const k = Math.sqrt(fx.intensity);
    const ties = Math.max(3, Math.min(5, Math.round(fx.p.ties)));
    const turns = Math.max(2, Math.min(5, Math.round(fx.p.coilTurns)));
    const w = fx.p.width * k;
    const h = fx.p.height * k;
    const thick = fx.p.thickness * k;
    const slack = fx.p.slack * (calm ? 0.55 : 1) * k;
    const lay = fx.p.twist * k;
    const pace = fx.p.pace;
    const twang = calm ? 0 : 0.045 * (slack / 0.3);

    // Layer quads shrink cleanly over the exit window; the shaders draw in the fixed logical frame passed in p.
    const exitScale = (u: number): number => {
      if (u <= EXIT_A) return 1;
      const x = Math.min(1, Math.max(0, (u - EXIT_A) / (EXIT_B - EXIT_A)));
      const v = 1 - x * x;
      return v < 0.04 ? 0 : v;
    };

    // 1. Scaffold frame (the object): three posts and three ledgers with clamp plates.
    const sx = 0.8 * w + 0.05 * k;
    const sy = 0.86 * h + 0.07 * k;
    fx.shape(scaffoldFrame, {
      name: 'scaffold',
      dur: D,
      size: [u => sx * exitScale(u), u => sy * exitScale(u)],
      color: 'secondary',
      color2: 'primary',
      color3: 'accent',
      p: { w, h, pw: POLE_HW * k, sx, sy },
    });

    // 2. Coil around the left post: loose turns and a hanging tail cinch shut first.
    const px = -0.72 * w;
    const py = 0.35 * h;
    const rxTight = POLE_HW * k + thick * 0.85;
    const rxLoose = rxTight + slack * 0.35;
    const pitchTight = Math.max(2.18 * thick, 0.02 * k);
    const pitchLoose = pitchTight + slack * 0.055;
    const halfSpan = (turns - 1) * 0.5 * pitchLoose;
    const ryLoose = rxLoose * RY_F;
    const tailMax = TAIL_MAX * k;
    const topR = halfSpan + ryLoose + thick + 0.035 * k;
    const botR = halfSpan + ryLoose * 0.62 + thick + tailMax + 0.035 * k;
    const hx = rxLoose + thick + 0.04 * k;
    const hy = Math.max(topR, botR);
    fx.shape(coilWrap, {
      name: 'coil',
      dur: D,
      pos: [px, py],
      size: [u => hx * exitScale(u), u => hy * exitScale(u)],
      color: 'primary',
      color2: 'accent',
      color3: 'core',
      p: {
        t0: COIL_T0, dur: COIL_DUR, thick, lay, turns, rxTight, rxLoose, pitchTight, pitchLoose,
        ryF: RY_F, tailMax, pole: POLE_HW * k, sx: hx, sy: hy,
      },
    });

    // 3. Separate scaffold lines: all sags, staggered pulls, twangs and lock sparkles in one quad.
    const sagMax = Math.max(slack * 1.04, twang);
    let lo = 0;
    let hi = 0;
    for (let i = 0; i < ties; i += 1) {
      const [a, b] = anchors(i, w, h);
      for (let j = 0; j <= 16; j += 1) {
        const s = j / 16;
        const y = a[1] + (b[1] - a[1]) * s - sagMax * 4 * s * (1 - s);
        lo = Math.min(lo, y);
        hi = Math.max(hi, y);
      }
    }
    const lhx = 0.72 * w + thick * 1.3 + 0.05 * k;
    const lhy = Math.max(-lo, hi) + thick * 1.3 + 0.05 * k;
    fx.shape(ropeLine, {
      name: 'lines',
      dur: D,
      size: [u => lhx * exitScale(u), u => lhy * exitScale(u)],
      color: 'primary',
      color2: 'accent',
      color3: 'core',
      p: {
        w, h, ties, t0: LINE_T0, pace, dur: LINE_DUR, slack, thick, lay,
        twang, sx: lhx, sy: lhy,
      },
    });

    // 4. Dust flecks knocked loose at each lock, falling under the game's gravity.
    const dustCount = Math.max(0, Math.round(fx.p.dust * (calm ? 0.5 : 1) * fx.intensity));
    const emit = (at: number, from: Origin): void => {
      if (dustCount <= 0) return;
      fx.sprites({
        name: 'dust',
        at,
        count: dustCount,
        sprite: 'mote',
        life: [0.34, 0.58],
        from,
        speed: [0.35, 1.25],
        drag: 2.2,
        gravity: 4.2,
        size: [0.036 * k, 0.082 * k],
        sizeOver: u => 1 - u * u,
        alphaOver: u => 1 - u * u * u,
        color: ['accent', 'primary', 'secondary'],
        glow: 0.3,
      });
    };
    emit(COIL_LOCK, { shape: 'disc', r: 0.12 * k, at: [px, py] });
    fx.sound('wind', { volume: 0.5, pitch: 0.85 });
    fx.sound('tick', { at: COIL_LOCK, volume: 0.45, pitch: 0.88 });
    fx.feel({ at: COIL_LOCK, shake: 0.04 });
    let lastLock = COIL_LOCK;
    for (let i = 0; i < ties; i += 1) {
      const [a, b] = anchors(i, w, h);
      const lock = LINE_T0 + i * pace + LINE_DUR;
      lastLock = lock;
      emit(lock, { shape: 'line', from: a, to: b });
      fx.sound('tick', { at: lock, volume: 0.42, pitch: 0.92 + i * 0.06 });
    }
    fx.sound('chime', { at: lastLock, volume: 0.46, pitch: 1.05 });
    fx.feel({ at: lastLock, shake: 0.06 });
  };
}

export default defineEffect({
  id: 'ambient.scaffold-lashing-tighten',
  title: 'Scaffold lashings tightening',
  category: 'ambient',
  use: 'Centre on a scaffold frame when its rope coil cinches round a post and the brace lines pull taut one after another, such as a rig being made fast.',
  find: {
    en: ['scaffold ropes tighten in sequence', 'scaffold lashing tighten', 'ropes pull taut one after another', 'scaffold rope cinch', 'tighten scaffold ties'],
    zh: ['脚手架绳索依次收紧', '脚手架拉绳绷紧', '绑绳依次拉紧', '绳圈勒紧立柱'],
  },
  events: ['ui.confirm'],
  timing: 'once',
  duration: D,
  extent: 1.45,
  extentMax: 1.55,
  kind: 'cord',
  objects: ['scaffold'],
  params: {
    ties: { default: 4, min: 3, max: 5, about: 'Number of scaffold lines that pull taut in sequence.' },
    width: { default: 1.25, min: 0.95, max: 1.45, about: 'Half-width of the scaffold frame in units.' },
    height: { default: 1.2, min: 0.9, max: 1.35, about: 'Half-height of the scaffold frame in units.' },
    coilTurns: { default: 3, min: 2, max: 5, about: 'Number of rope turns wrapped around the cinched post.' },
    slack: { default: 0.3, min: 0.12, max: 0.45, about: 'How far a loose line sags before it pulls taut.' },
    thickness: { default: 0.054, min: 0.038, max: 0.07, about: 'Half-width of the rope and coil.' },
    twist: { default: 0.12, min: 0.07, max: 0.2, about: 'Distance between twists in the braided line.' },
    pace: { default: 0.22, min: 0.14, max: 0.3, about: 'Seconds between one line locking and the next starting.' },
    dust: { default: 8, min: 0, max: 16, about: 'Dust flecks shaken loose at each tie; 0 for none.' },
  },
  variants: {
    snapRig: {
      about: 'Warm heavy lashings slam taut fast with five braces and a heavy dust burst.',
      colors: ['#ff7a3a', '#5c2418', '#ffe08a'],
      speed: 1.15,
      params: { ties: 5, pace: 0.14, slack: 0.42, thickness: 0.066, coilTurns: 4, twist: 0.09, dust: 14 },
    },
    tallTimber: {
      about: 'A tall, broad pale scaffold cinches slowly with five turns and five braces.',
      colors: ['#d8c27a', '#6b5a34', '#fff4c2'],
      speed: 0.85,
      params: {
        width: 1.42, height: 1.33, ties: 5, pace: 0.28, slack: 0.16, thickness: 0.046,
        coilTurns: 5, twist: 0.18, dust: 3,
      },
    },
    heavyCinch: {
      about: 'A thick five-turn coil and three slow braces, cool blue, with no dust.',
      colors: ['#4fd6ff', '#123a6e', '#d8fbff'],
      parts: { dust: { off: true } },
      params: { ties: 3, coilTurns: 5, thickness: 0.069, slack: 0.36, pace: 0.26, twist: 0.1, dust: 0 },
    },
    bareRopes: {
      about: 'Just the sparkling ropes and their coil cinching, with no scaffold timber or dust.',
      colors: ['#ff5fb7', '#5a1a6e', '#fff0a8'],
      parts: { scaffold: { off: true }, dust: { off: true } },
      params: { ties: 5, slack: 0.24, thickness: 0.058, coilTurns: 4, pace: 0.18, dust: 0 },
    },
  },
  build: makeBuild(false),
  reduced: makeBuild(true),
});
