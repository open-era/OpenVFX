import { defineEffect, TAU } from '../../core/index.ts';
import type { Curve, Fx } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { fortCanopy, fortCushion, fortEntry } from '../../shapes/pillow-fort.ts';

type Params = 'width' | 'stack' | 'cushion' | 'arch' | 'doorway' | 'cadence' | 'piping' | 'breath' | 'quilt';

function smooth(t: number): number {
  const x = Math.max(0, Math.min(1, t));
  return x * x * (3 - 2 * x);
}

// A soft spring overshoot that starts while a fill is finishing and settles after it.
function springAt(p: number, motion: number): number {
  return motion * smooth((p - 0.72) / 0.28) * (1 - smooth((p - 1.02) / 0.55));
}

/** Both builds share one builder; the calm version only damps the bob, springs and air strokes. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { width, stack, cushion, arch, doorway, cadence, piping, breath, quilt } = fx.p as Record<Params, number>;
  const D = fx.duration;
  const k = Math.sqrt(fx.intensity);
  const motion = calm ? 0.25 : 1;
  const W = width * k;
  const c = cushion * k;
  const n = Math.max(1, Math.round(stack));
  const cad = Math.min(0.78, Math.max(0.48, cadence));
  const leaveStart = 0.74;
  const leaveLen = 0.14;
  const leaveAt = (t: number): number => smooth((t - leaveStart) / leaveLen);

  // ---- walls: a stack of cushions each side, filled from the ground up.
  const wallPhase = cad * 0.52;
  const step = wallPhase / n;
  const fillSpan = step * 1.5;
  const wallStart: number[] = [];
  const wallAir: ((t: number) => number)[] = [];
  const wallSpring: ((t: number) => number)[] = [];
  const wallH: ((t: number) => number)[] = [];
  const wallW: ((t: number) => number)[] = [];
  const wallY: ((t: number) => number)[] = [];
  for (let i = 0; i < n; i++) {
    const start = 0.03 + i * step;
    wallStart.push(start);
    const prog = (t: number): number => (t - start) / fillSpan;
    const air = (t: number): number => smooth(prog(t)) * (1 - 0.72 * leaveAt(t));
    const spr = (t: number): number => springAt(prog(t), motion);
    const lag = i / Math.max(1, n - 1);
    const app = (t: number): number => smooth(t / 0.055) * (1 - smooth((t - leaveStart - 0.012 * lag) / leaveLen));
    const h = (t: number): number => c * app(t) * (0.46 + 0.54 * air(t) + 0.1 * spr(t));
    const w = (t: number): number => c * app(t) * (0.84 + 0.16 * air(t) + 0.06 * spr(t));
    const prevY = i === 0 ? null : wallY[i - 1]!;
    const prevH = i === 0 ? null : wallH[i - 1]!;
    const y = (t: number): number => {
      const base = prevY && prevH ? prevY(t) + 0.62 * prevH(t) : 0;
      return base + 0.72 * h(t);
    };
    wallAir.push(air);
    wallSpring.push(spr);
    wallH.push(h);
    wallW.push(w);
    wallY.push(y);
  }
  const topH = wallH[n - 1]!;
  const topY = wallY[n - 1]!;
  const wallTopAt = (t: number): number => topY(t) + 0.72 * topH(t);

  // ---- roof: a quilted canopy that puffs up after the walls and arches overhead.
  const roofStart = cad * 0.4;
  const roofDur = cad * 0.55;
  const roofProg = (t: number): number => (t - roofStart) / roofDur;
  const roofAir = (t: number): number => smooth(roofProg(t)) * (1 - 0.7 * leaveAt(t));
  const roofSpring = (t: number): number => springAt(roofProg(t), motion);
  const roofAppear = (t: number): number => smooth((t - roofStart + 0.02) / 0.055)
    * (1 - smooth((t - leaveStart - 0.006) / leaveLen));
  const roofHq = (t: number): number => 1.22 * c * roofAppear(t)
    * (0.55 + 0.45 * roofAir(t) + 0.08 * roofSpring(t));
  const roofWq = (t: number): number => (W + 1.06 * c) * roofAppear(t)
    * (0.84 + 0.16 * roofAir(t) + 0.05 * roofSpring(t));
  const roofY = (t: number): number => wallTopAt(t) + 0.05 * c * roofAir(t) + 0.02 * c * roofSpring(t);
  const roofPhase = fx.rand.next() * TAU;
  const roofRot = (t: number): number => 0.012 * motion * roofAir(t) * Math.sin(3 * Math.PI * t + roofPhase);
  const archAt = (t: number): number => arch * (0.2 + 0.8 * roofAir(t) + 0.08 * roofSpring(t));

  // Top surface of the canopy in effect units, for the air strokes to peel off.
  const canopyTopAt = (t: number, fx0: number): number => {
    const uu = Math.max(-0.88, Math.min(0.88, fx0 * 1.06));
    const air = Math.max(0, Math.min(1.3, roofAir(t) + 0.5 * roofSpring(t)));
    const nq = Math.max(2, Math.min(6, Math.round(quilt)));
    const raw = ((uu * 0.5 + 0.5) * nq) % 1;
    const seg = Math.abs(raw - 0.5) * 2;
    const hump = (1 - seg * seg) * (0.05 + 0.06 * air);
    const th = (0.24 + 0.18 * air) * (1 - 0.16 * uu * uu * uu * uu);
    const top = archAt(t) * (1 - uu * uu) + th + hump;
    return roofY(t) + top * roofHq(t);
  };

  // ---- entry: the arched opening between the walls, behind them.
  const fullWallTop = c * (1.44 + 1.34 * (n - 1));
  const gapHalf = Math.max(0.24, W - 0.72 * c - 0.04 * k);
  const entryStart = cad * 0.3;
  const entryDur = cad * 0.45;
  const entryProg = (t: number): number => (t - entryStart) / entryDur;
  const entryAir = (t: number): number => smooth(entryProg(t)) * (1 - 0.72 * leaveAt(t));
  const entrySpring = (t: number): number => springAt(entryProg(t), motion);
  const entryAppear = (t: number): number => smooth((t - entryStart + 0.015) / 0.055)
    * (1 - smooth((t - leaveStart - 0.003) / leaveLen));
  const doorH = Math.max(0.5, doorway * (fullWallTop - 0.22 * k));
  const entryHe = doorH / 1.315;
  const entryWe = gapHalf / 0.574;
  const entrySize = (t: number): number => entryAppear(t) * (0.42 + 0.58 * entryAir(t) + 0.06 * entrySpring(t));

  // ---- ground shadows under the two wall stacks.
  const baseAppear = (t: number): number => smooth(t / 0.06)
    * (1 - smooth((t - leaveStart - 0.012) / leaveLen));
  for (const side of [-1, 1] as const) {
    fx.shape(disc, {
      name: 'shadows',
      pos: [side * W * 1.04, 0.02 * c],
      size: [
        (u: number) => 1.34 * c * baseAppear(u) * (0.86 + 0.14 * wallAir[0]!(u)),
        (u: number) => 0.24 * c * baseAppear(u) * (0.86 + 0.14 * wallAir[0]!(u)),
      ] as readonly [Curve, Curve],
      color: 'dark', color2: 'dark', p: { hole: -0.15, bloom: 0 }, glow: 0, alpha: 0.55,
    });
  }

  // ---- the arched opening (drawn before the walls so they tuck over its sides).
  fx.shape(fortEntry, {
    name: 'entry',
    pos: (u: number): [number, number] => [0, 0.741 * entryHe * entrySize(u)],
    size: [
      (u: number) => entryWe * entrySize(u),
      (u: number) => entryHe * entrySize(u),
    ] as readonly [Curve, Curve],
    color: 'secondary', color2: 'primary', color3: 'accent',
    p: { folds: Math.max(2, Math.round(quilt)), trim: piping },
    glow: 0,
  });

  // ---- the two leaning wall stacks.
  for (const side of [-1, 1] as const) {
    for (let i = 0; i < n; i++) {
      const air = wallAir[i]!;
      const spr = wallSpring[i]!;
      const h = wallH[i]!;
      const w = wallW[i]!;
      const y = wallY[i]!;
      const jx = (fx.rand.next() - 0.5) * 0.05 * c;
      const tiltJ = (fx.rand.next() - 0.5) * 0.1;
      const phase = fx.rand.next() * TAU;
      const xBase = side * (W - i * 0.06 * c) + jx;
      const bob = (u: number): number => motion * air(u) * Math.sin(4 * Math.PI * u + phase);
      const pos = (u: number): [number, number] => [xBase + side * 0.015 * c * bob(u), y(u) + 0.03 * c * bob(u)];
      const rot = (u: number): number => side * (0.025 + 0.055 * i) * (0.35 + 0.65 * air(u)) + tiltJ + 0.02 * side * bob(u);
      fx.shape(fortCushion, {
        name: 'walls',
        pos,
        rot,
        size: [(u: number) => w(u), (u: number) => h(u)] as readonly [Curve, Curve],
        color: 'primary', color2: 'secondary', color3: 'accent',
        p: { air: (u: number) => air(u) + 0.5 * spr(u), cord: piping, tuft: 0.115 },
        glow: 0.12,
      });
      fx.sound('shield', {
        at: (wallStart[i]! + 0.35 * fillSpan) * D,
        volume: 0.09,
        pitch: 0.78 + 0.09 * i + (side > 0 ? 0.05 : 0),
      });
    }
  }

  // ---- the overhead canopy and its little air strokes.
  fx.shape(fortCanopy, {
    name: 'roof',
    pos: (u: number): [number, number] => [0, roofY(u)],
    rot: roofRot,
    size: [(u: number) => roofWq(u), (u: number) => roofHq(u)] as readonly [Curve, Curve],
    color: 'primary', color2: 'secondary', color3: 'accent',
    p: {
      air: (u: number) => roofAir(u) + 0.5 * roofSpring(u),
      arch: archAt,
      cord: piping,
      quilt,
    },
    glow: 0.15,
  });

  const strokes = [-0.62, -0.25, 0.24, 0.6];
  for (let j = 0; j < strokes.length; j++) {
    const fx0 = strokes[j]! + (fx.rand.next() - 0.5) * 0.06;
    const dirS = fx0 >= 0 ? 1 : -1;
    const pick = 0.86 + fx.rand.next() * 0.2;
    const atFrac = roofStart + roofDur * (0.34 + 0.075 * j);
    const durFrac = roofDur * 0.66;
    const rise = breath * c * 1.12 * pick;
    const sideOut = 0.24 * rise * dirS;
    const widthK = (0.75 + 0.5 * breath) * (calm ? 0.58 : 1);
    fx.ribbon({
      name: 'air',
      at: atFrac * D,
      dur: durFrac * D,
      path: (s, u) => {
        const tf = atFrac + u * durFrac;
        const baseX = fx0 * roofWq(tf);
        const baseY = canopyTopAt(tf, fx0);
        const curl = Math.sin(Math.PI * s) * (0.32 + 0.18 * u);
        return [
          baseX + sideOut * s * (0.6 + 0.4 * s) + dirS * c * 0.07 * curl,
          baseY + rise * (0.25 * s + 0.9 * s * s) * (0.75 + 0.25 * u) + rise * 0.25 * Math.sin(Math.PI * s),
        ];
      },
      head: (u) => smooth(u / 0.55),
      tail: (u) => smooth((u - 0.35) / 0.65),
      width: (u) => c * 0.28 * widthK * Math.sin(Math.PI * u),
      taper: (s) => 0.15 + 0.85 * Math.sin(Math.PI * s),
      color: ['primary', 'core', 'accent'],
      glow: 0.25,
    });
  }

  // ---- buoyant puffs escaping off the ridge while the roof fills.
  const puffMid = roofStart + 0.62 * roofDur;
  const puffY = wallTopAt(puffMid) + 0.55 * c;
  const bs = 0.8 + 0.55 * breath;
  fx.sprites({
    name: 'air',
    sprite: 'puff',
    count: Math.max(2, Math.round((4 + 8 * breath) * fx.intensity)),
    at: (roofStart + 0.34 * roofDur) * D,
    emit: roofDur * 0.42 * D,
    life: [0.4, 0.8],
    from: { shape: 'box', w: 2 * (W + 0.45 * c), h: 0.3 * c, at: [0, puffY] },
    dir: Math.PI / 2,
    spread: 0.9,
    speed: [0.12 * c, 0.5 * c],
    gravity: -0.55 * c,
    drag: 1.3,
    size: [0.085 * k * bs, 0.15 * k * bs],
    aspect: [1, 1.3],
    rot: [0, TAU],
    spin: [-0.8 * motion, 0.8 * motion],
    sizeOver: (p) => (0.6 + 0.4 * smooth(p / 0.25)) * (1 - smooth((p - 0.35) / 0.65)),
    color: ['core', 'primary', 'accent'],
    glow: 0.35,
  });

  fx.sound('whoosh', { at: (roofStart + 0.08 * roofDur) * D, volume: 0.28, pitch: 0.82 });
  fx.sound('pop', { at: (roofStart + 0.78 * roofDur) * D, volume: 0.4, pitch: 0.72 });
  fx.sound('bubble', { at: (entryStart + 0.45 * entryDur) * D, volume: 0.16, pitch: 0.9 });
  fx.sound('wind', { at: (leaveStart + 0.02) * D, volume: 0.2, pitch: 0.78 });
}

export default defineEffect({
  id: 'ambient.pillow-fort',
  title: 'Pillow fort',
  category: 'ambient',
  use: 'Play it on open ground where characters need a cozy shelter: cushions stack into side walls and a quilted roof puffs up overhead into a connected pillow fort.',
  find: {
    en: ['pillow fort inflates overhead', 'cushion fort puffs up', 'blanket fort forms overhead', 'pillows build a roof shelter', 'cozy pillow fort'],
    zh: ['枕头堡垒膨胀', '头顶搭起枕头屋顶', '抱枕堡垒充气', '枕头城堡庇护所'],
  },
  events: ['spawn'],
  timing: 'once',
  duration: 4,
  extent: 2.6,
  extentMax: 5.2,
  center: [0, 1.7],
  kind: 'deform',
  objects: ['walls', 'roof', 'entry'],
  elemental: true,
  params: {
    width: { default: 1.72, min: 1.25, max: 2.25, about: 'Half-width from the middle to each wall stack in units.' },
    stack: { default: 2, min: 1, max: 3, about: 'Cushions stacked in each side wall; rounded to a whole number.' },
    cushion: { default: 0.84, min: 0.62, max: 1.08, about: 'Size of one wall cushion before it fills with air.' },
    arch: { default: 0.3, min: 0.15, max: 0.44, about: 'How high the roof arches overhead as it inflates.' },
    doorway: { default: 0.86, min: 0.55, max: 1, about: 'Height of the arched entry as a share of the gap under the roof.' },
    cadence: { default: 0.66, min: 0.48, max: 0.78, about: 'Share of the play spent filling the fort before it settles and deflates.' },
    piping: { default: 0.05, min: 0.022, max: 0.1, about: 'Thickness of the corded seams, trim and piping on the cushions.' },
    breath: { default: 0.45, min: 0.2, max: 0.7, about: 'Reach of the air strokes and puffs escaping as it inflates.' },
    quilt: { default: 3, min: 2, max: 5, about: 'Number of puffy humps quilted across the roof; rounded to a whole number.' },
  },
  variants: {
    sleepover: {
      about: 'A tall tower of three small cushions a side with a steep quilted roof, for a big sleepover fort.',
      params: { stack: 3, cushion: 0.7, width: 1.62, arch: 0.4, quilt: 4, doorway: 0.92, piping: 0.04 },
      colors: ['#ff9bb8', '#b83a6d', '#ffe58a'],
    },
    nook: {
      about: 'A low one-cushion nook with a short draped roof and a small arch, for a quiet corner shelter.',
      params: { width: 1.28, stack: 1, cushion: 0.76, arch: 0.24, doorway: 0.7, breath: 0.3, quilt: 2, piping: 0.06 },
      colors: ['#7fd4c4', '#27677a', '#fff2b0'],
      speed: 0.88,
    },
    greatHall: {
      about: 'A wide three-tier fort with fat cushions, thick piping and a broad five-hump roof for a whole party.',
      params: { width: 2.2, stack: 3, cushion: 0.96, arch: 0.42, doorway: 0.95, quilt: 5, piping: 0.088, cadence: 0.74, breath: 0.6 },
      colors: ['#ffd166', '#a9491f', '#fff7d6'],
    },
    quickPuff: {
      about: 'A quick puff of a fort that snaps fully inflated in half the time, with a thick roof and little air.',
      params: { cadence: 0.5, cushion: 1, arch: 0.38, quilt: 3, breath: 0.24, piping: 0.072 },
      colors: ['#a9c5ff', '#4156a8', '#fff3c4'],
      speed: 1.15,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
