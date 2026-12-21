import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { lensCloud, lensRim } from '../../shapes/lenticular-stack.ts';

type Params = 'plates' | 'span' | 'gap' | 'thickness' | 'taper' | 'lean' | 'sheen' | 'sweep' | 'glints';

interface Plate {
  w: number;
  h: number;
  x: number;
  y: number;
  seed: number;
  phase: number;
}

function buildStack(fx: Fx<Params>, calm: boolean): void {
  const { plates, span, gap, thickness, taper, lean, sheen, sweep, glints } = fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const count = Math.max(1, Math.round(plates));
  const sweeps = calm ? 1 : Math.max(1, Math.round(sweep));
  const glintCount = calm ? 0 : glints;
  const list: Plate[] = [];
  let sumW = 0;
  for (let i = 0; i < count; i += 1) {
    const t = count > 1 ? i / (count - 1) : 0;
    const jx = fx.rand.next() - 0.5;
    const jy = fx.rand.next() - 0.5;
    const jw = fx.rand.next() - 0.5;
    const seed = fx.rand.next();
    const phase = fx.rand.next();
    const w = span * (1 - taper * t) * (1 + 0.08 * jw);
    const h = w * thickness;
    const x = lean * (t - 0.5) * span + 0.04 * jx * span;
    const y = (t - 0.5) * gap * (count - 1) + 0.04 * jy;
    list.push({ w, h, x, y, seed, phase });
    sumW += w;
  }

  const close = { size: keys([0, 1], [0.82, 0]) };
  const bandCount = 2;
  const totalRate = glintCount > 0 ? (glintCount * fx.intensity) / 0.825 : 0;

  const posOf = (pl: Plate, u: number): [number, number] => {
    const sway = calm ? 0 : Math.sin(TAU * (u * sweeps + pl.phase + 0.28)) * 0.05 * pl.w;
    const bob = calm ? 0 : Math.sin(TAU * (u * sweeps + pl.phase)) * 0.08 * pl.h;
    return [k * (pl.x + sway), k * (pl.y + bob)];
  };
  const phaseOf = (pl: Plate, u: number): number => (calm ? pl.phase : u * sweeps + pl.phase);
  const breath = (pl: Plate, u: number, offset: number): number => (calm
    ? 1
    : 1 + 0.025 * Math.sin(TAU * (u * sweeps + pl.phase + offset)));

  for (let i = 0; i < list.length; i += 1) {
    const pl = list[i] as Plate;
    fx.shape(lensCloud, {
      name: 'cloudStack',
      pos: (u) => posOf(pl, u),
      size: [(u) => pl.w * k * breath(pl, u, 0), (u) => pl.h * k * breath(pl, u, 0.33)],
      color: 'primary',
      color2: 'secondary',
      color3: 'accent',
      glow: 0.1,
      p: { phase: (u) => phaseOf(pl, u), sheen, seed: pl.seed, bands: bandCount },
      close,
    });
    fx.shape(lensRim, {
      name: 'rimLight',
      pos: (u) => posOf(pl, u),
      size: [(u) => pl.w * k * breath(pl, u, 0), (u) => pl.h * k * breath(pl, u, 0.33)],
      color: 'core',
      color2: 'accent',
      color3: 'primary',
      glow: 0.35,
      p: { phase: (u) => phaseOf(pl, u), thickness: 0.12 + 0.14 * sheen, seed: pl.seed },
      close,
    });
  }
  if (totalRate > 0) {
    for (let i = 0; i < list.length; i += 1) {
      const pl = list[i] as Plate;
      const plateRate = totalRate * (pl.w / sumW);
      if (plateRate > 0.05) {
        fx.sprites({
          name: 'shimmerGlints',
          sprite: 'flare',
          rate: plateRate,
          life: [0.65, 1],
          from: { shape: 'box', w: 1.45 * pl.w * k, h: 0.55 * pl.h * k, at: [pl.x * k, (pl.y + 0.58 * pl.h) * k] },
          size: [0.1 * k, 0.22 * k],
          aspect: [1.1, 1.7],
          rot: [0, TAU],
          color: ['core', 'accent', 'primary', 'core'],
          alphaOver: keys([0, 0], [0.12, 1], [0.45, 0.7], [0.75, 0.95], [1, 0]),
          sizeOver: keys([0, 0.45], [0.2, 1], [0.7, 0.9], [1, 0.25]),
          glow: 1,
          close,
        });
      }
    }
  }
  fx.sound('shimmer', { loop: true, volume: 0.22, pitch: 0.82 });
}

export default defineEffect({
  id: 'weather.lenticular-cloud-stack',
  title: 'Stacked lens clouds',
  category: 'weather',
  use: 'Place in an open sky to show a calm stack of smooth lens-shaped clouds shimmering as pearly highlights sweep across their rims.',
  find: {
    en: ['shimmering lens clouds stacked', 'stacked lenticular clouds', 'lenticular cloud stack', 'lens-shaped clouds', 'saucer clouds', 'mountain wave clouds', 'iridescent cloud stack'],
    zh: ['叠层透镜云', '闪光的透镜云', '荚状云堆叠', '碟状云', '透镜状云层'],
  },
  events: ['weather.fog'],
  timing: 'loop',
  duration: 4,
  release: 0.8,
  extent: 3.15,
  extentMax: 5.2,
  kind: 'vapour',
  objects: [],
  params: {
    plates: { default: 5, min: 3, max: 7, about: 'How many lens-shaped cloud plates are stacked, the largest at the base.' },
    span: { default: 2.6, min: 2.1, max: 3.4, about: 'Half-width of the widest plate in units.' },
    gap: { default: 0.96, min: 0.55, max: 1.35, about: 'Vertical distance between neighbouring plates in units.' },
    thickness: { default: 0.18, min: 0.12, max: 0.26, about: 'Half-height of a plate as a share of its half-width.' },
    taper: { default: 0.34, min: 0.12, max: 0.62, about: 'How much each higher plate narrows, as a share of the base width.' },
    lean: { default: 0.15, min: -0.45, max: 0.45, about: 'Sideways slide of the stack from base to crown, as a share of its span.' },
    sheen: { default: 0.7, min: 0.25, max: 1, about: 'Strength of the shimmering rim light and pearly bands.' },
    sweep: { default: 2, min: 1, max: 4, about: 'How many shimmer sweeps travel across the stack in one period.' },
    glints: { default: 18, min: 0, max: 30, about: 'Number of twinkling glints around the rims: 0 for none.' },
  },
  variants: {
    sunset: {
      about: 'Warm peach and violet plates lean back at sunset under a slow pearly sheen.',
      colors: ['#ffb46e', '#7b3f6e', '#ffe4ae', '#fff5d8'],
      speed: 0.8,
      params: { plates: 4, span: 2.85, gap: 0.88, thickness: 0.2, taper: 0.46, lean: -0.3, sheen: 0.95, sweep: 1, glints: 22 },
    },
    highSilver: {
      about: 'Seven thin silver-cyan plates climb high with fast shimmering rims and many glints.',
      colors: ['#b6ecff', '#4f7fc4', '#eefbff', '#ffffff'],
      speed: 1.25,
      params: { plates: 7, span: 3.2, gap: 1.02, thickness: 0.12, taper: 0.52, lean: 0.08, sheen: 0.9, sweep: 4, glints: 30 },
    },
    stormDrift: {
      about: 'Broad slate plates lean strongly downwind under a slow dim sheen.',
      colors: ['#8fa6c6', '#2c395e', '#d4e4ff', '#f2f8ff'],
      speed: 0.75,
      params: { plates: 6, span: 3.1, gap: 0.82, thickness: 0.2, taper: 0.26, lean: 0.4, sheen: 0.45, sweep: 1, glints: 6 },
    },
  },
  build(fx) { buildStack(fx, false); },
  reduced(fx) { buildStack(fx, true); },
});
