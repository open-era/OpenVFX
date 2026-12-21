import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { burst } from '../../shapes/basic.ts';
import { frostFrond, tiledPitch } from '../../shapes/roof-rime.ts';

type Param = 'radius' | 'courses' | 'branches' | 'tiers' | 'width' | 'spread' | 'freezeTime' | 'icicleLength';
const duration = 2.6;

function freeze(fx: Fx<Param>, calm: boolean): void {
  const p = fx.p;
  const r = p.radius;
  const n = Math.round(p.branches);
  const weight = Math.sqrt(fx.intensity);
  const span = 1.6 * r / n;
  const time = p.freezeTime;
  const shine = fx.look.edge > 0.2 ? 0.28 : 0;
  // The pitch is a raised deck in space: the ridge lies away, the eave faces the viewer.
  const deck = 0.38 * r;
  fx.shape(tiledPitch, {
    name: 'roof', space: 'ground', pos: [0, 0, deck], size: r, color: 'secondary', color2: 'primary', color3: 'accent', glow: 0,
    p: { courses: Math.round(p.courses), reveal: keys([0, -0.04], [0.07, 1], [0.81, 1], [0.96, -0.04]) },
    dur: 2.5,
  });

  for (let i = 0; i < n; i++) {
    const lane = (2 * i + 1) / n - 1;
    const x = lane * 0.61 * r;
    const drift = (lane * 0.23 + fx.rand.range(-0.024, 0.024)) * r;
    const delay = 0.045 + time * (Math.abs(lane) * 0.34 + fx.rand.range(0.01, 0.09));
    const run = time * fx.rand.range(0.59, 0.72);
    const melt = 2.16 - Math.abs(lane) * 0.18;
    const front = (u: number) => {
      const t = delay + u * (melt - delay);
      const grow = clamp01((t - delay) / run);
      const retreat = clamp01((melt - t) / 0.44);
      return -0.04 + 0.98 * Math.min(calm ? grow : 0.5 * (grow + ease.out(grow)), retreat);
    };
    fx.shape(frostFrond, {
      name: 'branches', space: 'ground', at: delay, dur: melt - delay,
      pos: [x + drift / 2, 0, deck + 0.02 * r + 0.01 * (i % 3)], size: [span, r],
      color: 'primary', color2: 'accent', color3: fx.recoloured('branches') ? 'primary' : 'core',
      glow: shine, p: {
        front, lean: drift / (span * 0.94), tiers: Math.round(p.tiers),
        width: p.width * weight * fx.rand.range(0.85, 1.12), spread: p.spread,
      },
    });

    const at = delay + run;
    const length = r * p.icicleLength * fx.rand.range(0.52, 1);
    const tip = x + drift;
    const grow = (u: number) => Math.min(ease.out(clamp01(u * 3.8)), clamp01((1 - u) * 3.4));
    fx.ribbon({
      name: 'icicles', space: 'ground', at, dur: melt - 0.38 - at, segments: 5,
      path: (s, u) => [tip, -0.435 * r - length * s * grow(u), 0.012 + (deck - 0.012) * (1 - s * grow(u))],
      width: u => span * 0.21 * weight * grow(u),
      taper: keys([0, 0.7], [0.18, 1], [0.62, 0.58], [1, 0]),
      color: ['accent', 'primary', 'core'], glow: shine,
    });
    if (i === Math.floor(n / 2)) {
      const sparkle = r * 0.17 * weight;
      fx.shape(burst, {
        name: 'glint', space: 'ground', at: delay + run * 0.61, dur: calm ? 0.52 : 0.34,
        pos: [x + drift * 0.71, -0.19 * r, deck + 0.04 * r + 0.02],
        size: keys([0, 0], [0.3, sparkle * (calm ? 0.55 : 1)], [1, 0]),
        color: 'primary', color2: fx.recoloured('glint') ? 'primary' : 'core', glow: shine,
        p: { spikes: 4, jitter: 0, sharp: 2.6, inner: 0.16 },
      });
    }
  }
  fx.sound('charge', { at: 0.06, pitch: 1.45, volume: 0.25 });
  fx.sound('sparkle', { at: time * 0.72, pitch: 1.66, volume: 0.36 });
}

export default defineEffect({
  id: 'ice.roof-rime',
  title: 'Branching roof frost',
  category: 'ice',
  use: 'Place at the middle of a roof to grow forked ice from the ridge down the shingles and hang icicles from the eaves.',
  find: {
    en: ['branching ice spreading on roof', 'rooftop frost', 'frozen shingles', 'rime on tiles', 'ice ferns', 'icicles on eaves'],
    zh: ['屋顶冰晶蔓延', '屋瓦结霜', '屋檐冰柱', '树枝状冰花', '屋顶冻结'],
  },
  events: ['spell.cast'],
  timing: 'once', duration, elemental: true,
  extent: 3, extentMax: 4,
  kind: 'creep', objects: ['roof'],
  params: {
    radius: { default: 3, min: 2, max: 4, about: 'Half-width of the roof and its frost in units.' },
    courses: { default: 5, min: 3, max: 7, about: 'Number of overlapping rows of slate.' },
    branches: { default: 5, min: 3, max: 7, about: 'How many crystal stems run from ridge to eave.' },
    tiers: { default: 4, min: 3, max: 6, about: 'Pairs of side branches along each stem.' },
    width: { default: 0.12, min: 0.075, max: 0.18, about: 'Thickness of each vein relative to its lane.' },
    spread: { default: 0.7, min: 0.43, max: 0.85, about: 'How far the side needles fan away from the main vein.' },
    freezeTime: { default: 1.12, min: 0.72, max: 1.3, about: 'Seconds for ice to travel across the slope.' },
    icicleLength: { default: 0.25, min: 0.12, max: 0.4, about: 'How far the ice points hang below the gutter.' },
  },
  variants: {
    steelFerns: {
      about: 'Fine ice ferns spread across rows of cold steel shingles.',
      colors: ['#e2faff', '#798796', '#c5e9fa'], glow: 0, speed: 0.85,
      params: { radius: 3.5, courses: 3, branches: 5, tiers: 6, width: 0.085, spread: 0.55, freezeTime: 1.28 },
      parts: { icicles: { off: true } },
    },
    deepFreeze: {
      about: 'Broad, crowded fans and long icicles mark a hard freeze.',
      params: { tiers: 6, width: 0.17, icicleLength: 0.4, spread: 0.64 },
    },
    firstFrost: {
      about: 'Three slender stems creep slowly over the tiles on a cold morning.',
      params: { branches: 3, width: 0.08, freezeTime: 1.3 }, parts: { icicles: { off: true } },
    },
    moonlit: {
      about: 'Close-set violet crystals race across the roof in moonlight.',
      colors: ['#897aff', '#39368a', '#78ecff'], params: { branches: 7, freezeTime: 0.76 },
    },
  },
  build(fx) { freeze(fx, false); },
  reduced(fx) { freeze(fx, true); },
});
