import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { ceramicPlate, ICING_STROKES, pipedLettering, pipingBag, plateLace } from '../../shapes/icing-plate-lettering.ts';
import type { IcingSeg } from '../../shapes/icing-plate-lettering.ts';

type Params = 'size' | 'thickness' | 'ridges' | 'gloss' | 'piping' | 'sprinkles' | 'bagSize' | 'rim' | 'wobble';

const DUR = 2.9;
const PIPE_AT = 0.16;
const EXIT_AT = 2.46;
const EXIT_LEN = 0.4;
const GAP = 0.045;
// Lettering box half-size at size 1, and the world scale of one lettering unit along both axes.
const LET_W = 1.56;
const LET_H = 0.6;
// Plate horizontal radius and the half-size of its square shape quad.
const PLATE_R = 1.62;
const PLATE_BOX = PLATE_R / 0.92;

interface SegPlan {
  a: Vec2;
  b: Vec2;
  t0: number;
  t1: number;
  len: number;
  s0: number;
}
interface StrokePlan {
  segs: SegPlan[];
  start: number;
  end: number;
}

/** Stroke plan: each segment's slot in the 0..1 piping progress, with an equal lift gap between strokes. */
function makePlan(): StrokePlan[] {
  const lens = ICING_STROKES.map((st) => st.map((sg: IcingSeg) => Math.hypot(sg[2] - sg[0], sg[3] - sg[1])));
  const strokeLen = lens.map((l) => l.reduce((s, x) => s + x, 0));
  const total = strokeLen.reduce((s, x) => s + x, 0);
  const avail = 1 - GAP * (ICING_STROKES.length - 1);
  const strokes: StrokePlan[] = [];
  let cursor = 0;
  let s0 = 0;
  for (let k = 0; k < ICING_STROKES.length; k += 1) {
    const st = ICING_STROKES[k]!;
    const lk = lens[k]!;
    const lenK = strokeLen[k]!;
    const span = (avail * lenK) / total;
    const segs: SegPlan[] = [];
    let acc = 0;
    for (let j = 0; j < st.length; j += 1) {
      const sg = st[j]!;
      const lj = lk[j]!;
      const t0 = cursor + (span * acc) / lenK;
      acc += lj;
      const t1 = cursor + (span * acc) / lenK;
      segs.push({ a: [sg[0], sg[1]], b: [sg[2], sg[3]], t0, t1, len: lj, s0 });
      s0 += lj;
    }
    strokes.push({ segs, start: cursor, end: cursor + span });
    cursor += span + GAP;
  }
  return strokes;
}

const PLAN = makePlan();

/** Where the piping tip is at reveal progress p, in lettering units; lifts in an arc between strokes. */
function headAt(p: number): Vec2 {
  for (let k = 0; k < PLAN.length; k += 1) {
    const st = PLAN[k]!;
    if (p < st.start) {
      const prev = PLAN[k - 1];
      if (!prev) return st.segs[0]!.a;
      const from = prev.segs[prev.segs.length - 1]!.b;
      const to = st.segs[0]!.a;
      const g = clamp01((p - prev.end) / Math.max(1e-6, st.start - prev.end));
      const lift = 0.22 * Math.sin(Math.PI * g);
      return [from[0] + (to[0] - from[0]) * g, from[1] + (to[1] - from[1]) * g + lift];
    }
    if (p <= st.end + 1e-9) {
      for (const sg of st.segs) {
        if (p <= sg.t1 + 1e-9) {
          const r = clamp01((p - sg.t0) / Math.max(1e-6, sg.t1 - sg.t0));
          return [sg.a[0] + (sg.b[0] - sg.a[0]) * r, sg.a[1] + (sg.b[1] - sg.a[1]) * r];
        }
      }
      return st.segs[st.segs.length - 1]!.b;
    }
  }
  const last = PLAN[PLAN.length - 1]!;
  return last.segs[last.segs.length - 1]!.b;
}

/** Shared builder for normal and reduced-motion (`calm`) plays. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { size, thickness, ridges, gloss, piping, sprinkles, bagSize, rim, wobble } = fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const sc = size * k;
  const flat = fx.look.solid > 0;
  const softGlow = flat ? 0 : 1;
  const dur = fx.duration;
  const completion = PIPE_AT + piping;
  const finish = calm ? 0.72 : completion;
  const phase = fx.rand.angle();
  const sweepOff = fx.rand.range(-0.22, 0.22);

  const exit = (u: number): number => {
    const x = clamp01((u * dur - EXIT_AT) / EXIT_LEN);
    return 1 - ease.inCubic(x);
  };
  const enter = calm
    ? (u: number): number => keys([0, 0.35], [0.04, 1])(u)
    : keys([0, 0.3], [0.015, 0.86], [0.032, 1.06], [0.048, 0.98], [0.06, 1]);
  const progress = (u: number): number => {
    const t = u * dur;
    return calm ? clamp01((t - 0.1) / 0.55) : clamp01((t - PIPE_AT) / piping);
  };

  // A shine sweeps over the finished word and plate during the hold before the exit.
  const holdStart = finish / dur;
  const sweepEnd = Math.min((EXIT_AT - 0.05) / dur, holdStart + 0.27);
  const sweepStart = Math.min(holdStart + 0.02, sweepEnd - 0.02);
  const glintCurve = keys([0, -3.4], [sweepStart, -3.4], [sweepEnd, 3.4], [1, 3.4]);
  const plateSweep = keys([sweepStart, -1.8 + sweepOff], [sweepEnd, 1.8 + sweepOff]);

  const plateSize = (u: number): number => PLATE_BOX * sc * enter(u) * exit(u);
  fx.shape(ceramicPlate, {
    name: 'plate',
    dur,
    size: plateSize,
    color: 'primary',
    color2: 'secondary',
    color3: 'core',
    glow: 0,
    p: { gloss, sweep: plateSweep },
  });
  fx.shape(plateLace, {
    name: 'plate',
    dur,
    size: plateSize,
    color: 'accent',
    color2: 'secondary',
    color3: 'core',
    glow: 0,
    p: { band: 0.04 * rim, sweep: plateSweep },
  });

  fx.shape(pipedLettering, {
    name: 'icing',
    dur,
    size: [(u) => LET_W * sc * exit(u), (u) => LET_H * sc * exit(u)],
    color: 'core',
    color2: 'secondary',
    color3: 'accent',
    glow: 0.28 * softGlow,
    p: { progress, thick: thickness, ridges, gloss, wobble, glint: glintCurve },
  });

  const worldScale = LET_H * sc;
  const bagIn = (u: number): number => ease.outCubic(clamp01((u * dur) / 0.14));
  const bagLift = (u: number): number => (calm ? 0 : ease.smooth(clamp01((u * dur - completion) / 0.42)));
  const bagS = (u: number): number => bagSize * k * bagIn(u) * (1 - bagLift(u)) * exit(u);
  const calmPos: Vec2 = [1.04 * sc, 0.22 * sc];
  const bagPos = (u: number): Vec2 => {
    if (calm) return calmPos;
    const t = u * dur;
    const h = headAt(progress(u));
    let x = h[0] * worldScale;
    let y = h[1] * worldScale;
    const e = bagLift(u);
    if (e > 0) {
      x += 0.22 * sc * e;
      y += 0.62 * sc * ease.outCubic(e);
    }
    return [x, y];
  };
  const bagRot = (u: number): number => {
    if (calm) return 0;
    const sway = wobble * 0.1 * Math.sin(progress(u) * 34 + phase);
    return -0.05 + sway + 0.42 * ease.outCubic(bagLift(u));
  };
  fx.shape(pipingBag, {
    name: 'pipingBag',
    dur,
    pos: bagPos,
    rot: bagRot,
    size: [(u) => 0.62 * bagS(u), (u) => 0.98 * bagS(u)],
    color: 'accent',
    color2: 'secondary',
    color3: 'core',
    glow: 0.12 * softGlow,
    p: { gloss },
  });

  fx.sprites({
    name: 'sprinkles',
    at: finish + 0.06,
    emit: 0.09,
    sprite: 'shard',
    count: Math.round(sprinkles * fx.intensity),
    from: { shape: 'ring', r: 0.48 * PLATE_R * sc },
    speed: [0.55 * sc, 1.25 * sc],
    drag: 4.5,
    life: [0.3, 0.46],
    size: [0.04 * sc, 0.065 * sc],
    aspect: [1.7, 2.8],
    rot: [0, Math.PI],
    spin: [-3.5, 3.5],
    color: ['core', 'accent', 'primary', 'secondary'],
    sizeOver: keys([0, 0.35], [0.18, 1], [0.72, 1], [1, 0]),
    alphaOver: keys([0, 0], [0.1, 1], [0.66, 1], [1, 0]),
    glow: 0.35 * softGlow,
  });

  fx.sprites({
    name: 'glints',
    at: finish + 0.04,
    emit: 0.1,
    sprite: 'flare',
    count: Math.round(10 * fx.intensity),
    from: { shape: 'ring', r: 0.82 * sc, at: [0, 0.06 * sc] },
    speed: [0.12 * sc, 0.55 * sc],
    drag: 2.6,
    life: [0.22, 0.36],
    size: [0.09 * sc, 0.15 * sc],
    rot: [0, Math.PI * 2],
    color: ['core', 'accent', 'primary'],
    sizeOver: keys([0, 0], [0.22, 1], [1, 0]),
    alphaOver: keys([0, 0], [0.15, 1], [0.7, 1], [1, 0]),
    glow: 0.85 * softGlow,
  });

  fx.sound('pop', { at: 0.02, volume: 0.45 });
  fx.sound('sweep', { at: calm ? 0.12 : PIPE_AT, volume: 0.3 });
  fx.sound('sparkle', { at: finish + 0.02, volume: 0.55 });
}

export default defineEffect({
  id: 'reward.icing-plate-lettering',
  title: 'Icing letters on a plate',
  category: 'reward',
  use: 'Play at the centre of a dessert plate as a piping bag pipes glossy icing letters one stroke at a time, then lifts away and sprinkles them.',
  find: {
    en: ['icing letters appearing on plate', 'piped icing lettering', 'cake writing', 'piping bag on plate', 'icing name on cake', 'icing word reveal', 'sugar lettering dessert'],
    zh: ['盘子上的糖霜字', '挤花写字', '蛋糕裱花字母', '糖霜文字出现', '裱花袋写字', '甜点盘子字母'],
  },
  events: ['reward.big', 'level.complete', 'victory'],
  timing: 'once',
  duration: DUR,
  extent: 1.78,
  extentMax: 2.16,
  kind: 'glyph',
  objects: ['plate', 'pipingBag'],
  params: {
    size: { default: 1, min: 0.72, max: 1.25, about: 'Scale of the plate and the piped lettering; 1 fills most of the frame.' },
    thickness: { default: 1, min: 0.68, max: 1.28, about: 'Thickness of the piped icing rope; 1 is a rope about a fifth of a unit wide.' },
    ridges: { default: 0.55, min: 0, max: 1, about: 'Depth of the star-nozzle ridges along each icing stroke; 0 for a smooth round rope.' },
    gloss: { default: 0.72, min: 0, max: 1, about: 'How shiny the icing, bag and plate are; 0 for matte icing.' },
    piping: { default: 1.42, min: 0.8, max: 1.7, about: 'Seconds the bag spends piping the letters before it lifts away.' },
    sprinkles: { default: 16, min: 0, max: 30, about: 'Sugar sprinkles scattered on the plate when the lettering is done; 0 for none.' },
    bagSize: { default: 1.12, min: 0.7, max: 1.5, about: 'Size of the piping bag; 0.7 is small and dainty, 1.5 is a big bakery bag.' },
    rim: { default: 1, min: 0.55, max: 1.55, about: 'Width of the accent band around the plate rim; 1 is a slender line.' },
    wobble: { default: 0.4, min: 0, max: 1, about: 'Hand-piped waviness in the strokes, ridges and bag sway; 0 for a steady straight pipe.' },
  },
  variants: {
    chocolate: {
      about: 'Dark chocolate piping on a cream plate with a toasted sugar band and extra sprinkles, for dessert menus.',
      colors: ['#5a3120', '#2b140b', '#e6b87a', '#ffd9a8'],
      params: { ridges: 0.8, gloss: 0.85, piping: 1.6, sprinkles: 18 },
    },
    pastelMini: {
      about: 'A dainty pastel pink-and-blue plate with fine strokes, a small bag and tiny blue sprinkles, for small UI plates.',
      colors: ['#ff9ec4', '#b34a80', '#9ad7ff', '#fff2f8'],
      scale: 0.78,
      params: { thickness: 0.84, bagSize: 0.72, piping: 1.05, sprinkles: 22, rim: 1.35 },
    },
    festive: {
      about: 'A bright festive piping with a thick yellow rope, a teal rim band and a generous shower of sprinkles.',
      colors: ['#ffd24a', '#d1482a', '#4fd1c5', '#fff6d8'],
      params: { size: 1.08, thickness: 1.1, sprinkles: 30, rim: 1.25, gloss: 0.95, piping: 1.3 },
    },
    ghostPiped: {
      about: 'The lettering pipes itself with no bag in sight, in cool mint tones, for an ambient counter display.',
      colors: ['#b9f5df', '#3f8f79', '#ffe9a8', '#f7fff9'],
      parts: { pipingBag: { off: true } },
      params: { piping: 1.65, wobble: 0.2, gloss: 0.85, sprinkles: 8 },
    },
  },
  build(fx) { make(fx, false); },
  reduced(fx) { make(fx, true); },
});
