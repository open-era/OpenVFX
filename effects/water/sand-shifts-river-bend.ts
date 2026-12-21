import { clamp01, defineEffect, ease, keys, lerp, ramp, TAU } from '../../core/index.ts';
import type { Fx, Role, Vec2 } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { sandbar } from '../../shapes/river-sandbar.ts';

type Param = 'width' | 'bend' | 'mound' | 'crest' | 'pour' | 'stream' | 'grains' | 'ripples';

/** Half the length of the visible river: the channel runs off the left and right of the frame. */
const RIVER_HALF = 2.8;
/** Where the sand deposit sits along the north bank. */
const DEPOSIT_X = 0.72;
/** Where the falling sand enters the top of the frame. */
const TOP_Y = 2.72;
/** When the pour starts, in seconds. */
const POUR_START = 0.18;

const smooth = (t: number): number => ease.smooth(clamp01(t));

/** One builder for the motion version and the calm (reduced-motion) one. */
function bendRiver(fx: Fx<Param>, calm: boolean): void {
  const { width, bend, mound, crest, pour, stream, grains, ripples } = fx.p;
  const T = fx.duration;
  const k = Math.sqrt(fx.intensity);
  const W = width * k;
  const seedA = fx.rand.next();
  const seedB = fx.rand.next();
  const seedC = fx.rand.next();
  const barX = DEPOSIT_X + (seedA - 0.5) * 0.14;
  const topX = barX - 0.18 + (seedB - 0.5) * 0.18;
  const barSand: Role = fx.recoloured('sandbar', true) ? 'primary' : 'gold';
  const fallSand: Role = fx.recoloured('sandfall', true) ? 'primary' : 'gold';

  // Timeline, in effect seconds.
  const leaveStart = T * 0.865;
  const leaveEnd = T * 0.985;
  const leaveAt = (t: number): number => 1 - smooth((t - leaveStart) / (leaveEnd - leaveStart));
  const barStart = POUR_START + 0.5;
  const growDur = Math.max(0.65, pour - 0.1);
  const growAt = (t: number): number => (calm ? 1 : smooth((t - barStart) / growDur));
  const bendAt = (t: number): number => (calm ? 1 : smooth((t - barStart - 0.12) / growDur));

  // River centreline: a gentle arch, pushed south around the deposit with an upstream counter-swing.
  const arch = (x: number): number => 0.16 + 0.10 * Math.sin(Math.PI * x / RIVER_HALF);
  const push = (x: number): number => {
    const d = (x - barX) / 1.5;
    const up = (x - (barX - 2.05)) / 1.05;
    return -Math.exp(-d * d) + 0.30 * Math.exp(-up * up);
  };
  const centerY = (x: number, grow: number): number => arch(x) + bend * grow * push(x);
  const riverAt = (s: number, grow: number, lane: number): Vec2 => {
    const x = -RIVER_HALF + 2 * RIVER_HALF * s;
    const y = centerY(x, grow);
    if (lane === 0) return [x, y];
    const x0 = Math.max(-RIVER_HALF, x - 0.02);
    const x1 = Math.min(RIVER_HALF, x + 0.02);
    const slope = (centerY(x1, grow) - centerY(x0, grow)) / Math.max(0.02, x1 - x0);
    const nl = Math.hypot(1, slope);
    const off = lane * W * 0.5;
    return [x - slope * off / nl, y + off / nl];
  };

  // Deposit footprint, riding the north bank as the river swings away from it.
  const bankAt = (t: number): number => centerY(barX, bendAt(t)) + W * 0.5;
  const barShape = (t: number): number => Math.pow(growAt(t), 0.62) * leaveAt(t);
  const barHalfW = (t: number): number => mound * k * barShape(t);
  const barHalfH = (t: number): number => crest * k * barShape(t);
  const barCy = (t: number): number => bankAt(t) + 0.02 * k + barHalfH(t) - 0.16 * W * 0.5;
  const barFoot = (t: number): number => barCy(t) - barHalfH(t);
  const landY = (t: number): number => barCy(t) + barHalfH(t) * 0.56;

  // --- River: outer shallows, body and bright current all follow the same shifting path.
  // Outlined themes ink every ribbon's rim, so there one body band carries the deeper shade along its length.
  const taper = (s: number): number => Math.pow(Math.sin(Math.PI * s), 0.16);
  const outlined = fx.look.outline > 0.02;
  if (!outlined) {
    fx.ribbon({
      name: 'river', space: 'ground', dur: T, head: 1, segments: 46, glow: 0.05, color: 'secondary',
      path: (s, u) => riverAt(s, bendAt(u * T), 0),
      width: (u) => 1.36 * W * leaveAt(u * T),
      alpha: (u) => leaveAt(u * T),
      taper,
    });
  }
  const bodyColor: Role | Role[] = outlined ? ['secondary', 'primary', 'primary', 'primary', 'secondary'] : 'primary';
  fx.ribbon({
    name: 'river', space: 'ground', dur: T, head: 1, segments: 46, glow: 0.1, color: bodyColor,
    path: (s, u) => riverAt(s, bendAt(u * T), 0),
    width: (u) => (outlined ? 1.24 : 1.08) * W * leaveAt(u * T),
    alpha: (u) => leaveAt(u * T),
    taper,
  });
  fx.ribbon({
    name: 'river', space: 'ground', dur: T, head: 1, segments: 46, glow: 0.12, color: 'accent',
    path: (s, u) => riverAt(s, bendAt(u * T), 0),
    width: (u) => 0.6 * W * leaveAt(u * T),
    alpha: (u) => leaveAt(u * T),
    taper,
  });

  // --- Flow threads: paired bright dashes streaking down the channel and riding the bend as it moves.
  if (calm) {
    const still: [number, number, number, Role[], number][] = [
      [-0.3, 0.3, 0.085, ['core', 'accent', 'core'], 0.5],
      [0.34, 0.66, 0.17, ['accent', 'core', 'accent'], 0.3],
    ];
    for (const [lane, spot, wMul, color, glow] of still) {
      fx.ribbon({
        name: 'river', space: 'ground', dur: T, head: 1, segments: 24, glow, color,
        path: (s) => riverAt(spot + (s - 0.5) * 0.22, 1, lane),
        taper: (s) => Math.pow(Math.sin(Math.PI * s), 0.5),
        width: (u) => wMul * W * leaveAt(u * T),
        alpha: (u) => leaveAt(u * T),
      });
    }
  } else {
    const glint = (at: number, dur: number, laneA: number, laneB: number, wMul: number, color: Role[], glow: number): void => {
      fx.ribbon({
        name: 'river', space: 'ground', at, dur, head: 1, segments: 26, glow, color,
        path: (s, u) => {
          const t = at + u * dur;
          const spot = clamp01(0.07 + 0.55 * u + s * 0.36);
          return riverAt(spot, bendAt(t), lerp(laneA, laneB, s));
        },
        taper: (s) => {
          const a = Math.max(0, Math.sin(Math.PI * clamp01((s - 0.05) / 0.3)));
          const b = Math.max(0, Math.sin(Math.PI * clamp01((s - 0.58) / 0.3)));
          return Math.pow(Math.max(a, b), 0.55);
        },
        width: (u) => wMul * W * Math.pow(Math.sin(Math.PI * u), 0.55),
      });
    };
    const step = Math.max(0.55, (growDur + 0.6) / 3.1);
    for (let i = 0; i < 3; i++) {
      const at = 0.08 + i * step;
      const dur = Math.min(1.5, leaveStart - 0.12 - at);
      const colors: Role[] = i % 2 === 0 ? ['core', 'accent', 'core'] : ['accent', 'core', 'accent'];
      const laneA = [-0.42, 0.3, -0.16][i]!;
      const laneB = [0.34, -0.46, 0.42][i]!;
      glint(at, dur, laneA, laneB, i % 2 === 0 ? 0.085 : 0.17, colors, i % 2 === 0 ? 0.5 : 0.3);
    }
  }

  // --- Sand deposit: the bar itself, growing and carrying the waterline down as the bend swings.
  fx.shape(sandbar, {
    name: 'sandbar', space: 'ground', dur: T, glow: 0,
    pos: (u) => [barX, barCy(u * T)],
    size: [u => barHalfW(u * T), u => barHalfH(u * T)],
    color: barSand, color2: 'secondary', color3: 'accent',
    p: { grain: 0.055, facet: seedA * TAU, strata: 0.62 + 0.36 * seedC, wet: 0.62 },
  });

  // --- Ripples: rings spread on the water where the growing deposit pushes into the channel.
  if (calm) {
    for (let i = 0; i < 2; i++) {
      const sizeR = ripples * k * (0.95 - 0.28 * i);
      fx.shape(ring, {
        name: 'ripples', space: 'ground', dur: T, glow: 0.3,
        pos: [barX + (seedB - 0.5) * 0.16 + i * 0.1, barFoot(1) - 0.14 * k],
        size: [u => sizeR * 1.3 * leaveAt(u * T), u => sizeR * 0.78 * leaveAt(u * T)],
        color: i === 0 ? 'core' : 'accent', color2: i === 0 ? 'accent' : 'core',
        p: { radius: 0.78, width: 0.075, bloom: 0.32 },
      });
    }
  } else {
    const ripDur = 0.92;
    const ripStep = Math.min(0.95, Math.max(0.4, growDur / 2.7));
    for (let i = 0; i < 3; i++) {
      const at = barStart + 0.2 + i * ripStep;
      const sizeR = ripples * k * (0.9 + 0.16 * i);
      const xoff = (i - 1) * 0.5 * (W / 1.2) + (seedC - 0.5) * 0.14;
      fx.shape(ring, {
        name: 'ripples', space: 'ground', at, dur: ripDur, glow: 0.36,
        pos: (u) => {
          const t = at + u * ripDur;
          const x = Math.max(-RIVER_HALF + 0.2, Math.min(RIVER_HALF - 0.2, barX + xoff));
          return [x, barFoot(t) - 0.16 * k];
        },
        size: [sizeR * 1.32, sizeR * 0.78],
        color: i === 1 ? 'core' : 'accent', color2: i === 1 ? 'accent' : 'core',
        alpha: keys([0, 0], [0.16, 1], [0.76, 1], [1, 0]),
        p: { radius: ramp(0.24, 0.94, ease.outCubic), width: ramp(0.14, 0.03, ease.out), bloom: 0.36 },
      });
    }
  }

  // --- Falling sand: a stream from the top of the frame, loose grains, and dust and spray where it lands.
  if (!calm) {
    const streamW = (u: number): number => stream * k * smooth(u / 0.07) * smooth((1 - u) / 0.11);
    fx.ribbon({
      name: 'sandfall', at: POUR_START, dur: pour, head: 1, segments: 20, glow: 0.14,
      path: (s, u) => {
        const t = POUR_START + u * pour;
        const y = lerp(TOP_Y, landY(t), s);
        const x = lerp(topX, barX + 0.02, Math.pow(s, 0.85))
          + Math.sin(Math.PI * s) * 0.04 * Math.sin(TAU * (u * 1.4 + seedA));
        return [x, y];
      },
      taper: (s) => (0.44 + 0.56 * s) * (1 - 0.22 * Math.pow(s, 7)),
      width: streamW,
      color: [fallSand, fallSand, 'accent'],
    });
    fx.ribbon({
      name: 'sandfall', at: POUR_START + 0.04, dur: pour, head: 1, segments: 18, glow: 0.1,
      path: (s, u) => {
        const t = POUR_START + 0.04 + u * pour;
        const y = lerp(TOP_Y, landY(t), s);
        const x = lerp(topX + 0.06, barX + 0.06, Math.pow(s, 0.85))
          + Math.sin(Math.PI * s) * 0.05 * Math.sin(TAU * (u * 1.7 + seedB + 0.3));
        return [x, y];
      },
      taper: (s) => 0.45 + 0.55 * s,
      width: (u) => stream * k * 0.42 * smooth(u / 0.08) * smooth((1 - u) / 0.13),
      color: ['accent', fallSand, 'accent'],
    });
    const grainCount = Math.max(6, Math.round(grains * fx.intensity));
    fx.sprites({
      name: 'sandfall', at: POUR_START, dur: pour + 0.02, sprite: 'mote',
      count: grainCount, emit: pour,
      life: [0.58, 0.8],
      from: { shape: 'box', w: stream * k * 0.92, h: 0.2, at: [topX, TOP_Y - 0.02] },
      dir: -Math.PI / 2, spread: 0.15, speed: [0.35, 1.1],
      gravity: 9.4,
      size: [0.042 * k, 0.09 * k], sizeOver: keys([0, 0.84], [0.16, 1], [0.84, 1], [1, 0]),
      color: [fallSand, 'accent', fallSand], glow: 0.12,
    });
    const landT = POUR_START + pour * 0.72;
    const y0 = landY(landT);
    const sprayDur = Math.max(0.45, pour - 0.4);
    const dropCount = Math.max(3, Math.round(grains * 0.3 * fx.intensity));
    fx.sprites({
      name: 'spray', at: POUR_START + 0.45, dur: sprayDur, sprite: 'mote',
      count: dropCount, emit: Math.min(sprayDur, pour),
      life: [0.26, 0.52],
      from: { shape: 'box', w: stream * k + 0.16, h: 0.1, at: [barX, y0] },
      dir: Math.PI / 2, spread: 2, speed: [0.55, 1.75 * k],
      gravity: 7.4, drag: 0.7,
      size: [0.036 * k, 0.072 * k], sizeOver: keys([0, 0.8], [0.35, 1], [1, 0]),
      color: [fallSand, 'accent', 'secondary'], glow: 0.16,
    });
    const puffCount = Math.max(2, Math.round(grains * 0.1 * fx.intensity));
    fx.sprites({
      name: 'spray', at: POUR_START + 0.55, dur: sprayDur, sprite: 'puff',
      count: puffCount, emit: Math.min(sprayDur, pour),
      life: [0.5, 0.85],
      from: { shape: 'box', w: stream * k + 0.12, h: 0.08, at: [barX, y0 + 0.05] },
      dir: Math.PI / 2 + 0.35, spread: 1.5, speed: [0.12, 0.45],
      gravity: -0.4, drag: 1.4,
      size: [0.09 * k, 0.19 * k], sizeOver: keys([0, 0.6], [0.45, 1], [1, 1.12]),
      alphaOver: keys([0, 0], [0.16, 0.5], [1, 0]),
      color: [fallSand, 'accent', 'secondary'], glow: 0.05,
    });
  }

  fx.sound('water', { volume: 0.34, pitch: 0.92 });
  fx.sound('rain', { volume: 0.24, pitch: 1.3 });
}

export default defineEffect({
  id: 'water.sand-shifts-river-bend',
  title: 'Sand shifts river bend',
  category: 'water',
  use: 'Place over a stretch of river to show falling sand piling into a bar that pushes the flow into a new bend.',
  find: {
    en: ['falling sand shifts river curve', 'sand deposit bends river', 'sandbar pushes river bend', 'falling sand redirects stream', 'sand pile changes river course'],
    zh: ['落沙改变河流弯曲', '沙堆推歪河道', '沙洲改道', '落沙填河'],
  },
  events: ['land.heavy'],
  timing: 'once',
  duration: 4.4,
  extent: 2.9,
  extentMax: 3,
  kind: 'grains',
  objects: ['river'],
  params: {
    width: { default: 1.2, min: 0.8, max: 1.7, about: 'Width of the river channel in units.' },
    bend: { default: 0.92, min: 0.3, max: 1.45, about: 'How far the deposit pushes the river off its old course, in units.' },
    mound: { default: 1.25, min: 0.8, max: 1.7, about: 'Half-length of the sand deposit along the bank, in units.' },
    crest: { default: 0.58, min: 0.36, max: 0.78, about: 'Half-height of the sand deposit above the waterline, in units.' },
    pour: { default: 2.4, min: 1.2, max: 2.9, about: 'Seconds the sand pours down before the stream runs dry.' },
    stream: { default: 0.34, min: 0.16, max: 0.5, about: 'Width of the falling sand stream, in units.' },
    grains: { default: 150, min: 40, max: 260, about: 'Number of sand grains in the falling pour.' },
    ripples: { default: 0.55, min: 0.3, max: 0.85, about: 'Size of the ripple rings where the deposit pushes the water.' },
  },
  variants: {
    rush: {
      about: 'A wide flood is shoved aside by a heavy, fast sand slide.',
      params: { bend: 1.3, width: 1.5, pour: 1.4, grains: 220, stream: 0.44, mound: 1.5, crest: 0.68 },
    },
    dune: {
      about: 'A huge slow dune swallows half the channel and drags it into a deep bend.',
      params: { mound: 1.65, crest: 0.75, bend: 1.2, width: 1.05, pour: 2.85, stream: 0.38, grains: 150 },
    },
    fineSand: {
      about: 'Pale trickling sand nudges the river only a little.',
      colors: ['#f0d9a0', '#9a6a3a', '#ffffff'],
      params: { bend: 0.45, mound: 0.85, crest: 0.4, stream: 0.18, grains: 200, pour: 2, ripples: 0.4, width: 1.1 },
    },
    torrent: {
      about: 'A wide dark freshet swings hard around a broad deposit.',
      colors: ['#1e6f9a', '#0c3b5e', '#7ad7ff'],
      params: { bend: 1.42, width: 1.68, pour: 2.1, grains: 180, crest: 0.56, mound: 1.3, ripples: 0.8, stream: 0.36 },
    },
  },
  build(fx) { bendRiver(fx, false); },
  reduced(fx) { bendRiver(fx, true); },
});
