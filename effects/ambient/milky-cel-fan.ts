import { clamp01, defineEffect, ease } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { milkyCel } from '../../shapes/milky-cel.ts';

type Param = 'count' | 'size' | 'spread' | 'stagger' | 'pause' | 'bands' | 'swirl' | 'motes' | 'aura';

/** One builder for the plain and the calm build, so the two cannot drift apart. */
function fanBuild(calm: boolean) {
  return function build(fx: Fx<Param>) {
    const p = fx.p as Record<Param, number>;
    const k = Math.sqrt(fx.intensity);
    const S = p.size * k;
    const n = Math.max(3, Math.round(p.count));
    const bandCount = Math.max(1, Math.round(p.bands));
    const D = fx.duration;
    const openAt = p.pause;
    const openDur = calm ? 0.72 : 0.58;
    const lead = calm ? 0 : 0.035;
    const span = p.spread * (calm ? 0.34 : 1);
    const closeAt = D - 0.60;
    const closeDur = 0.50;
    const litDur = 0.30;

    const lightAt = (j: number) => 0.05 + j * p.stagger;
    const litOf = (j: number, u: number) => ease.outCubic(clamp01((u * D - lightAt(j)) / litDur));
    const openOf = (j: number, t: number) => clamp01((t - openAt - j * lead) / openDur);
    const shut = (t: number) => (t <= closeAt ? 1 : 1 - ease.smooth(clamp01((t - closeAt) / closeDur)));
    const litSum = (u: number) => {
      let sum = 0;
      for (let j = 0; j < n; j++) sum += litOf(j, u);
      return sum / n;
    };

    // A soft milky pool behind the stack, swelling as each cel lights.
    fx.shape(disc, {
      name: 'halo',
      pos: [0, S * 0.50],
      size: u => {
        const t = u * D;
        const grow = ease.outCubic(clamp01((t - 0.02) / 0.16));
        return S * (0.50 + 0.24 * p.aura) * grow * (0.72 + 0.28 * litSum(u)) * shut(t);
      },
      color: 'accent',
      color2: 'primary',
      alpha: u => 0.30 + 0.70 * litSum(u),
      glow: 0.5,
      p: { radius: 0.86, hole: -0.1, bloom: 1.15 },
    });

    // The aligned stack: nested cels light up in turn, then each turns to its place in the fan.
    for (let j = 0; j < n; j++) {
      const rank = n === 1 ? 0 : j / (n - 1);
      const sheen = fx.rand.range(0, 1);
      const lean = fx.rand.range(-0.03, 0.03);
      const sw = p.swirl * fx.rand.range(0.55, 1.15);
      const angle = span * (2 * rank - 1) + lean;
      fx.shape(milkyCel, {
        name: 'cels',
        pos: [0, 0],
        size: u => {
          const t = u * D;
          const open = ease.smooth(openOf(j, t));
          const nest = 1 - 0.30 * rank * (1 - open);
          const grow = ease.outCubic(clamp01((t - 0.02 - 0.02 * rank) / 0.13));
          return S * nest * grow * shut(t);
        },
        rot: u => {
          const prog = openOf(j, u * D);
          return angle * (calm ? ease.smooth(prog) : ease.outBack(prog));
        },
        color: 'primary',
        color2: 'secondary',
        color3: 'accent',
        glow: 0.1,
        p: { sheen, bands: bandCount, swirl: sw, lit: u => litOf(j, u) },
      });
    }

    // A light arc sweeping the rim as the cels fan apart.
    const sweepDur = openDur + 0.30;
    const arcR = S * 0.80;
    fx.ribbon({
      name: 'rimLight',
      at: openAt,
      dur: sweepDur,
      color: ['primary', 'accent', 'core'],
      glow: 0.55,
      width: u => S * 0.085 * Math.pow(Math.sin(Math.PI * clamp01(u)), 0.85),
      taper: s => Math.pow(Math.sin(Math.PI * s), 0.45),
      head: u => ease.outCubic(clamp01(u * 1.32)),
      tail: u => clamp01(u * 1.32 - 0.42),
      path: (s, u) => {
        const open = clamp01((u * sweepDur) / openDur);
        const reach = span * (calm ? ease.smooth(open) : ease.outCubic(open));
        const a = -reach + 2 * reach * s;
        return [Math.sin(a) * arcR, Math.cos(a) * arcR];
      },
    });

    // Milky motes lift off the opened fan and drift upward.
    fx.sprites({
      name: 'motes',
      sprite: 'mote',
      at: openAt + 0.04,
      emit: 0.42,
      count: Math.max(2, Math.round(p.motes * fx.intensity)),
      life: [0.58, 0.95],
      from: { shape: 'arc', r: S * 0.62, a0: Math.PI / 2 - span, a1: Math.PI / 2 + span, at: [0, 0.12] },
      dir: Math.PI / 2,
      spread: 1.15,
      speed: [0.45, 1.1],
      gravity: -0.75,
      drag: 0.5,
      size: [0.085, 0.145],
      sizeOver: u => 1 - 0.3 * u,
      color: ['core', 'accent', 'primary'],
      alphaOver: u => Math.min(1, u / 0.12) * (1 - u * u),
      glow: 0.6,
      spin: [-1.5, 1.5],
    });

    for (let j = 0; j < n; j++) {
      fx.sound('tick', { at: lightAt(j), volume: 0.16, pitch: 0.95 + 0.07 * j });
    }
    fx.sound('sweep', { at: openAt, volume: calm ? 0.2 : 0.3, pitch: 1.1 });
    fx.sound('sparkle', { at: openAt + openDur * 0.8, volume: 0.18, pitch: 1.2 });
  };
}

export default defineEffect({
  id: 'ambient.milky-cel-fan',
  title: 'Milky cel fan',
  category: 'ambient',
  use: 'Place on a display counter or altar where a stack of milky round cels lights up in turn and then fans open into an arc.',
  find: {
    en: ['milky panel layers fan apart', 'stacked round cels light up', 'milky cel stack fans open', 'round fan deck spreads apart', 'milky layers light in sequence'],
    zh: ['乳白圆片层层展开', '叠放圆片逐一点亮', '圆扇扇形展开', '乳白面板叠层散开'],
  },
  events: ['spawn', 'ui.confirm'],
  timing: 'once',
  duration: 2.5,
  extent: 2.15,
  extentMax: 2.52,
  center: [0, 0.78],
  kind: 'orbit',
  objects: ['cels'],
  params: {
    count: { default: 5, min: 3, max: 7, about: 'Number of round milky cels in the stack.' },
    size: { default: 1.4, min: 1.16, max: 1.68, about: 'Half-size of each cel, growing the whole fan.' },
    spread: { default: 0.82, min: 0.42, max: 1.15, about: 'Half-angle in radians the cels fan apart to.' },
    stagger: { default: 0.085, min: 0.04, max: 0.14, about: 'Seconds between each cel lighting up in the stack.' },
    pause: { default: 0.78, min: 0.42, max: 0.92, about: 'Seconds the cels stay aligned and lit before fanning apart.' },
    bands: { default: 3, min: 1, max: 5, about: 'Number of concentric milky bands across each cel face.' },
    swirl: { default: 0.5, min: 0, max: 1, about: 'Strength of the wavy swirl in the milky bands; 0 for plain round bands.' },
    motes: { default: 14, min: 4, max: 28, about: 'Number of milky motes drifting up off the open fan.' },
    aura: { default: 0.52, min: 0.2, max: 0.85, about: 'Size of the milky halo behind the stack.' },
  },
  variants: {
    ivory: {
      about: 'Pale ivory cels with a wide seven-layer spread opening slowly for a museum display.',
      colors: ['#f2e3c2', '#a9895c', '#fff6dd', '#ffffff'],
      params: { count: 7, spread: 1.02, size: 1.64, bands: 4, swirl: 0.3 },
      speed: 0.86,
    },
    jade: {
      about: 'Fewer, larger jade cels with five bold bands that open fast for a quick reveal.',
      colors: ['#79d9b6', '#1c6b5c', '#e6ffe8', '#ffffff'],
      params: { count: 3, size: 1.6, spread: 0.7, bands: 5, swirl: 0.85, pause: 0.55, motes: 8 },
      speed: 1.22,
    },
    duskDeck: {
      about: 'A deep indigo deck with plain round bands, a tight night fan and many drifting motes.',
      colors: ['#5966e0', '#232a66', '#9fd0ff', '#f4f8ff'],
      params: { count: 6, spread: 0.52, bands: 2, swirl: 0, pause: 0.86, motes: 26 },
      speed: 0.8,
    },
    quickFlip: {
      about: 'A small scarlet four-cel fan that snaps open at once and snaps shut quickly.',
      colors: ['#ff8a5b', '#9e2b2b', '#ffe9b0', '#ffffff'],
      params: { count: 4, size: 1.2, spread: 0.98, stagger: 0.045, pause: 0.45, motes: 6, bands: 2 },
      speed: 1.32,
    },
  },
  build: fanBuild(false),
  reduced: fanBuild(true),
});
