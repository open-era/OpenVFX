import { clamp01, defineEffect, ease } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import {
  extinctionBrushes,
  extinctionPolarizer,
  extinctionSheen,
  rotatingFilm,
} from '../../shapes/rotating-extinction-bands.ts';

type Param =
  | 'count'
  | 'width'
  | 'softness'
  | 'swirl'
  | 'orders'
  | 'gloss'
  | 'sweepAngle'
  | 'drift'
  | 'blackout'
  | 'extinctionAt'
  | 'dialTicks';

const DURATION = 3.6;

/** Both normal and reduced-motion versions share one builder so they stay aligned. */
function make(fx: Fx<Param>, calm: boolean): void {
  const { count, width, softness, swirl, orders, gloss, sweepAngle, drift, blackout, extinctionAt, dialTicks } =
    fx.p as Record<Param, number>;
  const gain = Math.min(1, Math.sqrt(fx.intensity));
  const seed = fx.rand.next();
  const seed2 = fx.rand.next();
  const baseAngle = fx.rand.range(-0.34, 0.34);
  const phase0 = fx.rand.range(0, 6.2831853);
  const sweepRad = (sweepAngle * Math.PI) / 180;

  // Reduced motion fades in once and holds, with no end fade or blackout, so it never flashes there and back.
  const env = calm
    ? (u: number) => ease.outCubic(clamp01(u / 0.16))
    : (u: number) => ease.outCubic(clamp01(u / 0.10)) * (1 - ease.smooth(clamp01((u - 0.88) / 0.06)));

  // A calm analyser rests part-turned; the full play turns it smoothly through the sweep in one slow pass.
  const turn = (u: number): number => {
    if (calm) return 0.34 + 0.02 * Math.sin(u * Math.PI);
    return ease.smooth(clamp01((u - 0.06) / 0.82));
  };
  const angle = (u: number): number => baseAngle + sweepRad * turn(u);

  // Brief extinction dip: the whole sheet falls to near black at the chosen moment, then brightens again.
  const halfDip = 0.062;
  const plateau = 0.02;
  const dip = (u: number): number => {
    if (calm) return 0;
    const a = extinctionAt - halfDip;
    const b = extinctionAt + halfDip;
    if (u <= a || u >= b) return 0;
    const off = Math.abs(u - extinctionAt);
    if (off <= plateau) return 1;
    return ease.smooth(clamp01(1 - (off - plateau) / (halfDip - plateau)));
  };
  const veil = (u: number): number => blackout * dip(u);
  const slide = (u: number): number => (calm ? 0 : drift * (turn(u) - 0.5));
  const phase = (u: number): number => phase0 + (calm ? 0.45 * u : 2.1 * ease.smooth(u));

  // The sheet is one spatial film lying on the floor: the film, its interference crests, the dark extinction
  // brushes and the polarizer scale share a 1.15-unit ground tile whose inner 1.08 units fill the old frame.
  // 1. Bright birefringent nematic film covering the tile.
  fx.shape(rotatingFilm, {
    name: 'film',
    space: 'ground',
    size: 1.15,
    glow: 0,
    dur: DURATION,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    alpha: (u) => env(u) * gain,
    p: { orders, swirl, seed, phase, angle, bright: 1 },
  });

  // 2. Luminous interference crests and turning specular sweep.
  fx.shape(extinctionSheen, {
    name: 'sheen',
    space: 'ground',
    size: 1.15,
    glow: 0,
    dur: DURATION,
    color: 'core',
    color2: 'accent',
    color3: 'primary',
    alpha: (u) => env(u) * gain * (1 - 0.9 * veil(u)),
    p: { orders, swirl, seed: seed2, phase, angle, gloss },
  });

  // 3. Rotating dark extinction brushes sliding across the film, with the brief extinction veil.
  fx.shape(extinctionBrushes, {
    name: 'brushes',
    space: 'ground',
    size: 1.15,
    glow: 0,
    dur: DURATION,
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    alpha: (u) => env(u) * gain,
    p: {
      count,
      width,
      soft: softness,
      swirl,
      seed,
      angle,
      slide,
      veil,
      fringe: 0.35 + 0.55 * gloss,
    },
  });

  // 4. Graduated polarizer scale and turning analyser axis framing the sheet.
  fx.shape(extinctionPolarizer, {
    name: 'polarizer',
    space: 'ground',
    size: 1.15,
    glow: 0,
    dur: DURATION,
    color: 'core',
    color2: 'accent',
    color3: 'primary',
    alpha: (u) => env(u) * gain * 0.95,
    p: { angle, ticks: dialTicks },
  });

  fx.sound('sweep', { volume: 0.26 * gain, pitch: 0.82 });
  fx.sound('shimmer', {
    at: (calm ? 0.55 : extinctionAt) * DURATION,
    volume: 0.2 * gain * (calm ? 0.85 : blackout),
    pitch: 0.95,
  });
}

export default defineEffect({
  id: 'light.rotating-extinction-bands',
  title: 'Rotating extinction bands',
  category: 'light',
  use: 'Play across the whole screen to show a birefringent film under crossed polarisers whose dark extinction brushes rotate with the analyser and black out at extinction.',
  find: {
    en: [
      'rotating black bands under polarizer',
      'rotating extinction bands',
      'polarizer extinction brushes',
      'dark schlieren brushes under polarised light',
      'nematic liquid crystal film between crossed polarisers',
      'birefringent film rotating dark bands',
      'black extinction bands rotating',
    ],
    zh: ['偏振片下旋转的黑色消光带', '旋转黑带偏振光', '向列液晶消光刷', '正交偏振片下的黑色条纹', '双折射薄膜旋转暗带'],
  },
  events: ['ui.select', 'level.start'],
  timing: 'once',
  duration: DURATION,
  extent: 1,
  kind: 'shadow',
  objects: ['polarizer'],
  source: 'nematic-liquid-crystal-defects/dark-brush-extinction-sweep',
  params: {
    count: { default: 3, min: 2, max: 6, about: 'Number of dark extinction brush centres threading across the film.' },
    width: { default: 0.065, min: 0.03, max: 0.115, about: 'Half-width of each dark extinction band in effect units.' },
    softness: { default: 0.65, min: 0.15, max: 1, about: 'How gradually each dark brush and its coloured fringe fade at the edge.' },
    swirl: { default: 1.15, min: 0.3, max: 2.2, about: 'How tightly the director field bends the dark arms and colour bands.' },
    orders: { default: 3.2, min: 1.4, max: 5.5, about: 'Number of birefringent interference colour orders across the sheet.' },
    gloss: { default: 0.65, min: 0.15, max: 1, about: 'Brightness of the interference crests, glossy sweep and pale brush fringe.' },
    sweepAngle: { default: 90, min: 30, max: 180, about: 'Degrees the analyser turns across the play, rotating every brush with it.' },
    drift: { default: 0.55, min: 0, max: 1.5, about: 'How far the brushes slide across the film during the sweep; 0 keeps them in place.' },
    blackout: { default: 0.95, min: 0.45, max: 1, about: 'How deeply the whole sheet darkens at the extinction moment.' },
    extinctionAt: { default: 0.7, min: 0.5, max: 0.8, about: 'Share of the play where the sheet briefly blacks out at extinction.' },
    dialTicks: { default: 1, min: 0.4, max: 1.8, about: 'Length and weight of the graduated ticks on the polarizer scale.' },
  },
  variants: {
    slowDrift: {
      about: 'A slow, wide half-turn of swirling brushes that slides far across the sheet and blacks out completely.',
      speed: 0.72,
      params: {
        sweepAngle: 160,
        count: 4,
        width: 0.085,
        swirl: 1.9,
        orders: 4.4,
        drift: 1.25,
        blackout: 1,
        extinctionAt: 0.72,
        softness: 0.75,
        gloss: 0.75,
        dialTicks: 1.2,
      },
    },
    quickSnap: {
      about: 'A fast, thin-brushed quarter turn with tight colour orders and a shallow quick blackout.',
      speed: 1.15,
      params: {
        sweepAngle: 90,
        count: 3,
        width: 0.038,
        swirl: 0.7,
        orders: 2,
        drift: 0.2,
        blackout: 0.8,
        extinctionAt: 0.62,
        softness: 0.25,
        gloss: 0.9,
        dialTicks: 0.7,
      },
    },
    denseLattice: {
      about: 'A dense lattice of broad swirling brushes over fine interference colours, tinted cool.',
      colors: ['#22d3ee', '#4338ca', '#f472b6', '#fff7ed'],
      speed: 0.85,
      params: {
        count: 6,
        width: 0.095,
        swirl: 2.05,
        orders: 5.2,
        drift: 0.7,
        blackout: 0.85,
        extinctionAt: 0.66,
        softness: 0.85,
        gloss: 0.55,
        dialTicks: 1.5,
      },
    },
    haloPulse: {
      about: 'Two broad soft brushes and a bright glossy sheen pulse over a bare film with no polarizer scale.',
      parts: { polarizer: { off: true } },
      speed: 0.85,
      params: {
        sweepAngle: 45,
        count: 2,
        width: 0.11,
        swirl: 0.45,
        orders: 5.2,
        drift: 0,
        blackout: 0.55,
        extinctionAt: 0.78,
        softness: 1,
        gloss: 1,
        dialTicks: 1,
      },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
