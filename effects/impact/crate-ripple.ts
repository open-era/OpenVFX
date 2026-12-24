import { defineEffect } from '../../core/index.ts';
import { crateRattle, timberCrate } from '../../shapes/crate-ripple.ts';

const duration = 1.65;
const smooth = (t: number) => {
  const s = Math.min(1, Math.max(0, t));
  return s * s * (3 - 2 * s);
};

function rattle(fx: Parameters<Parameters<typeof defineEffect>[0]['build']>[0], calm: boolean) {
  const p = fx.p;
  const count = Math.round(p.count!);
  const tiers = Math.min(count, Math.round(p.tiers!));
  const size = p.size! * Math.sqrt(fx.intensity);
  const pitch = size * (1.63 + p.gap!);
  const strength = p.amplitude! * (calm ? 0.18 : 1);
  const stained = fx.recoloured('crates') ? 1 : 0;
  const envelope = (u: number) => smooth(u / 0.08) * smooth((0.94 - u) / 0.13);

  // Batch the short floor scuffs along front and back base edges of the stack.
  for (let i = 0; i < count; i++) {
    const x = (i - (count - 1) / 2) * pitch;
    const floor = -(tiers - 1) * 0.73 * size;
    for (const sign of [-1, 1]) {
      for (const zOff of [-0.52, 0.52]) {
        fx.ribbon({
          name: 'scuffs', at: 0.175 + p.travel! * i / (count - 1), dur: 0.39,
          color: ['secondary', 'primary', 'accent'], glow: 0,
          path: (s, u) => [x + sign * size * (0.11 + 0.64 * s + 0.24 * u), floor - size * (0.8 + 0.06 * s), zOff * size],
          width: u => size * 0.16 * Math.sin(Math.PI * u),
          taper: s => Math.sin(Math.PI * s) ** 0.5,
        });
      }
    }
  }

  // Stack 9 depth slices of the entire crate stack so every box is a solid rocking 3D cube inside budget.
  const freq = calm ? 9 : p.frequency!;
  const halfW = (count - 1) * 0.5 * pitch + size * 1.45;
  const halfH = (tiers - 1) * 0.73 * size + size * 1.65;
  const sliceCount = 9;
  for (let si = 0; si < sliceCount; si++) {
    const t = si / (sliceCount - 1);
    const zBase = (t * 2 - 1) * 0.64 * size;
    fx.shape(timberCrate, {
      name: 'crates', dur: duration, size: [halfW, halfH], glow: 0, facing: [0, 0, 1],
      pos: u => [0, 0, zBase * envelope(u)], alpha: envelope,
      color: stained ? 'primary' : 'gold', color2: 'secondary', color3: 'accent',
      p: {
        brace: p.brace!, grain: 0.71, stain: stained, count, tiers, gap: p.gap!,
        crateSize: size, halfW, halfH, amp: strength, freq, travel: p.travel!,
        slice: t, dur: duration, env: envelope,
      },
    });
  }

  for (let row = 0; row < tiers; row++) {
    for (let i = 0; i < count - row; i++) {
      const column = i + row * 0.5;
      const x = (column - (count - 1) / 2) * pitch;
      const y = (row - (tiers - 1) / 2) * 1.46 * size;
      const start = 0.12 + p.travel! * (column + row * 0.36) / (count - 1);
      const age = (u: number) => Math.max(0, u * duration - start);
      const hit = (u: number) => {
        const t = age(u);
        return smooth(t / 0.07) * smooth(1 - t / 0.56);
      };
      const rock = (u: number) => strength * hit(u) * Math.sin(age(u) * freq + 0.4);
      const lift = (u: number) => size * (strength * hit(u) * 0.23 + Math.abs(rock(u)) * 0.49);
      const cx = (u: number) => x - size * rock(u) * 0.44;
      const cy = (u: number) => y + lift(u);
      if (row === tiers - 1) {
        fx.shape(crateRattle, {
          name: 'ticks', dur: duration, facing: [0, 0, 1], pos: u => [cx(u), cy(u) + 1.1 * size, 0.08 * size],
          size: u => size * p.ticks! * Math.sqrt(hit(u)) * envelope(u),
          color: 'accent', color2: 'core', glow: 0.12, p: { bend: rock },
        });
      }
      if (row === 0) {
        fx.sound('hit', { at: start + 0.08, pitch: 0.74 + i * 0.085, volume: 0.36 });
      }
    }
  }
}

export default defineEffect({
  id: 'impact.crate-ripple',
  title: 'Wooden boxes shaking in a ripple',
  category: 'impact',
  use: 'Place at the centre of a row of wooden cargo boxes to send a tremor from left to right after a heavy impact.',
  find: {
    en: ['wooden boxes shaking ripple', 'wooden crates rattling in sequence', 'cargo shake wave', 'packing case tremor'],
    zh: ['木箱依次震动', '木箱连锁摇晃', '货箱震动波', '木箱堆抖动'],
  },
  events: ['hit.heavy'],
  timing: 'once', duration, extent: 2.72, extentMax: 4.25,
  kind: 'wave', objects: ['crates'],
  params: {
    count: { default: 5, min: 3, max: 5, about: 'Number of wooden crates along the bottom row.' },
    tiers: { default: 1, min: 1, max: 3, about: 'Rows of crates, with one fewer box in each higher row.' },
    gap: { default: 0.19, min: 0.02, max: 0.42, about: 'Space between boxes in units of their half size.' },
    size: { default: 0.55, min: 0.39, max: 0.65, about: 'Half size of each crate, including the edges of the lid.' },
    amplitude: { default: 0.32, min: 0.13, max: 0.48, about: 'How far each box tips in radians when the tremor reaches it.' },
    frequency: { default: 28, min: 17, max: 36, about: 'Rocking speed in radians per second before the wobble dies away.' },
    travel: { default: 0.66, min: 0.22, max: 0.82, about: 'Seconds the tremor takes to cross the bottom row.' },
    brace: { default: 0.085, min: 0.055, max: 0.15, about: 'Half width of the wooden diagonal braces relative to box size.' },
    ticks: { default: 0.51, min: 0.32, max: 0.71, about: 'Length of the vibration marks above the shaking boxes.' },
  },
  variants: {
    pile: {
      about: 'A close pyramid of wooden boxes shudders up through three tiers after a blow.',
      params: { tiers: 3, count: 4, gap: 0.03, amplitude: 0.23, travel: 0.37 },
      colors: ['#cb813e', '#542808', '#ffd785'],
    },
    aftershock: {
      about: 'Three heavy freight cases rock slowly apart in the wake of a large impact.',
      params: { count: 3, size: 0.65, gap: 0.41, amplitude: 0.47, frequency: 17, travel: 0.82 },
      speed: 0.82, colors: ['#a95832', '#55282a', '#f5b465'],
    },
    clatter: {
      about: 'A quick rattle runs down a long line of small pale packing cases.',
      params: { count: 5, size: 0.43, frequency: 35, travel: 0.32, ticks: 0.7, brace: 0.13 },
      speed: 1.22, colors: ['#e7c791', '#8b6140', '#fff5d5'],
    },
    drawers: {
      about: 'A tight row of small wooden drawer fronts rattles in place one after another.',
      params: { count: 5, size: 0.5, gap: 0.06, amplitude: 0.19, frequency: 32, travel: 0.62, ticks: 0.44, brace: 0.12 },
      colors: ['#a36a38', '#3c2412', '#f4d29a'],
    },
    timberLimb: {
      about: 'A shock from a blow ripples down a long narrow limb of pale timber.',
      params: { count: 5, size: 0.39, gap: 0.02, amplitude: 0.24, frequency: 32, travel: 0.4, ticks: 0.71, brace: 0.06 },
      stretch: [1.6, 0.85], colors: ['#d6aa72', '#5e3a1d', '#fff1d2'],
    },
  },
  build(fx) { rattle(fx, false); },
  reduced(fx) { rattle(fx, true); },
});
