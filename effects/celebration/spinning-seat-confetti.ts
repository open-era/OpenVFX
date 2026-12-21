import { clamp01, defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { swivelSeat } from '../../shapes/swivel-seat.ts';

type Controls = 'radius' | 'turns' | 'count' | 'paperSize' | 'throwSpeed' | 'fall' | 'flutter';
const palette: readonly Role[] = ['primary', 'accent', 'secondary', 'core', 'accent', 'primary', 'secondary'];
const seatTime = 2.28;

function spill(fx: Fx<Controls>, calm: boolean): void {
  const { radius, turns, count, paperSize, throwSpeed, fall, flutter } = fx.p;
  const grow = keys([0, 0], [0.055, 1.04], [0.095, 1], [0.8, 1], [0.86, 0.91], [0.95, 0.23], [0.995, 0]);
  const size = (u: number) => radius * grow(u);
  // The last turn coasts to a stop as the last handfuls fall past the pedestal.
  const start = -0.62 + fx.rand.range(-0.09, 0.09);
  const angle = (u: number) => {
    const t = clamp01(u / 0.88);
    return start + TAU * turns * (calm ? 0.075 : 1) * (1.5 * t - 0.5 * t ** 3);
  };
  fx.shape(swivelSeat, {
    name: 'chair', dur: seatTime, size, color: 'primary', color2: 'secondary', color3: 'accent',
    p: { turn: angle }, glow: 0,
  });

  // Two short curved speed lines sweep the outside of the cushion, always clear of its face.
  for (const side of [0, Math.PI]) {
    fx.ribbon({
      name: 'slipstream', at: 0.09, dur: 1.68, segments: 22,
      path(s, u) {
        const a = angle((0.09 + 1.68 * u) / seatTime) + side - (1 - s) * (calm ? 0.87 : 1.62);
        const r = radius * (0.8 + 0.25 * (1 - s));
        return [r * Math.sin(a), r * 0.33 * Math.cos(a) - 0.086 * radius];
      },
      width: u => radius * (calm ? 0.046 : 0.082) * Math.min(1, u * 8, (1 - u) * 5),
      taper: s => Math.sin(s * Math.PI) ** 0.68, color: ['secondary', 'accent', 'core'], glow: 0.22,
    });
  }

  const packets = 32;
  const width = paperSize * (1 + 0.86 * fx.look.edge) / Math.sqrt(fx.look.chunk);
  const tumble = flutter * (calm ? 0.24 : 1);
  for (let i = 0; i < packets; i++) {
    const at = 0.12 + i * 0.044;
    // Opposite lips of the rotating cushion shed paper. Its horizontal velocity combines
    // the outward slide with the sideways kick of the moving rim at the instant of release.
    const a = angle((at + 0.04) / seatTime) + Math.PI * (i % 2) + 1.22 + fx.rand.range(-0.16, 0.16);
    const x = Math.sin(a);
    const z = Math.cos(a);
    const kick = throwSpeed * (calm ? 0.46 : 1);
    const vx = (0.83 * x + 0.55 * z) * kick;
    const vz = (0.83 * z - 0.55 * x) * kick;
    const foil = i % 5 === 2;
    const w = width * (foil ? 0.74 : 1);
    fx.sprites({
      name: foil ? 'foil' : 'paper', sprite: 'square', at, emit: 0.085,
      count: count * fx.intensity / packets, life: [0.63, 0.91],
      from: { shape: 'box', at: [0.625 * radius * x, radius * (0.174 * z - 0.064)], w: radius * 0.29, h: 0.14 * radius },
      flight: {
        from3d: { shape: 'sphere', at: [0.625 * radius * x, -0.064 * radius, -0.625 * radius * z], r: 0.115 * radius },
        tilt: Math.atan2(-vz, Math.abs(vx)), dragZ: 0.48,
      },
      dir: vx < 0 ? Math.PI : 0, spread: 0.78, speed: [0.35 * kick, kick],
      gravity: fall * (calm ? 0.66 : 1), size: [0.71 * w, 1.16 * w],
      sizeOver: keys([0, 0.25], [0.09, 1], [0.66, 1], [0.86, 0.72], [1, 0]),
      aspect: foil ? [2.3, 3.25] : [1.12, 1.95], rot: [0, TAU], spin: [-6 * tumble, 6 * tumble],
      color: palette[i % palette.length]!, glow: foil ? 0.32 : 0,
      each(p) {
        const face = 0.52 + 0.48 * Math.abs(Math.sin(p.r[0] * TAU + p.age * tumble * (6 + 4 * p.r[1])));
        p.size *= face;
        p.aspect /= face;
        p.rot += 0.53 * Math.sin(p.age * 9 * tumble + p.r[2] * TAU);
      },
    });
  }
  fx.sound('whoosh', { at: 0.04, pitch: 1.16, volume: 0.36 });
  fx.sound('pop', { at: 0.15, pitch: 1.3, volume: 0.41 });
  fx.sound('sparkle', { at: 0.53, pitch: 1.07, volume: 0.31 });
}

export default defineEffect({
  id: 'celebration.spinning-seat-confetti', title: 'Spinning seat confetti', category: 'celebration',
  use: 'Play at cushion height when a prize chair spins and spills confetti over its rim.',
  find: {
    en: ['confetti pouring from spinning seat', 'swivel chair confetti shower', 'prize seat spinning', 'paper spilling off a rotating chair'],
    zh: ['旋转座椅洒出彩纸', '转椅彩屑瀑布', '抽奖座椅旋转撒花'],
  },
  events: ['reward.big', 'victory'], kind: 'spray', objects: ['chair'],
  timing: 'once', duration: 2.5, extent: 2.62, center: [0, -0.82], extentMax: 3.58,
  params: {
    radius: { default: 1.25, min: 0.86, max: 1.58, about: 'Scale the chair and its turning rim together.' },
    turns: { default: 2.15, min: 0.85, max: 3.4, about: 'How many turns the chair makes before it settles.' },
    count: { default: 192, min: 96, max: 320, about: 'Number of paper and foil pieces released in the shower.' },
    paperSize: { default: 0.075, min: 0.055, max: 0.094, about: 'Half-width of a piece of paper before it tumbles.' },
    throwSpeed: { default: 1.85, min: 0.7, max: 2.65, about: 'How fast pieces slide sideways off the rim.' },
    fall: { default: 7.2, min: 4.7, max: 9.2, about: 'Downward acceleration of the paper in still air.' },
    flutter: { default: 1, min: 0.3, max: 1.8, about: 'Rate at which each piece flips and rocks as it falls.' },
  },
  variants: {
    jackpot: { about: 'A fast gold and rose shower for a jackpot win.', colors: ['#ffc637', '#d44263', '#fff19b'], params: { turns: 3.15, count: 288, throwSpeed: 2.45 } },
    snowfall: { about: 'Large icy flakes drift down slowly for a winter prize.', colors: ['#77ecff', '#5165d4', '#e9ffff'], speed: 0.8, params: { count: 128, paperSize: 0.08, flutter: 0.47, fall: 4.9, turns: 1.1 } },
    fringe: { about: 'Tight curtains of small paper slip off a wide festival seat.', colors: ['#f14ea8', '#8434bf', '#66ffbc'], params: { throwSpeed: 0.78, radius: 1.55, paperSize: 0.056, count: 320, fall: 8.9 } },
  },
  build(fx) { spill(fx, false); },
  reduced(fx) { spill(fx, true); },
});
