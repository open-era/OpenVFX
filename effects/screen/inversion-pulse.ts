import { clamp01, defineEffect, ease } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { inversionLens, pulseEchoes, pulseField, pulseFront } from '../../shapes/screen-inversion-pulse.ts';

type Param =
  | 'reach'
  | 'hold'
  | 'ringWidth'
  | 'bands'
  | 'echoes'
  | 'spacing'
  | 'wobble'
  | 'grain'
  | 'solar'
  | 'halo'
  | 'feather'
  | 'rays';

/** Seconds: a whole number of drawings at 15 fps (18) so the stepped themes land cleanly on the empty tail. */
const DURATION = 1.2;
/** Share of the duration the pulse front takes to reach its furthest radius. */
const EXPAND = 0.46;
/** Share of the duration by which the clearing front has swept the negative field off the screen. */
const CLEAR_END = 0.95;

/**
 * Shared builder for the normal and reduced-motion plays. The normal play sends a bright pulse front racing
 * outward from the effect origin, bending the scene at its crest; behind it the sound fills with a solarised
 * negative colour field that holds briefly and then clears, trailed by echo rings and radial streaks.
 * The reduced-motion play keeps the same idea as a calm, slowly swelling negative wash with a soft ring and no
 * shake, no zoom and no fast motion.
 */
function make(fx: Fx<Param>, calm: boolean): void {
  const D = fx.duration;
  const px = fx.look.theme.pixel;
  const k = Math.min(1.35, Math.sqrt(fx.intensity));
  const { reach, hold: holdSec, ringWidth, bands, echoes, spacing, wobble, grain, solar, halo, feather, rays } = fx.p;

  // A tiny seeded offset in the band layout; kept small so stacked plays of the same plate line up.
  const twist = fx.rand.range(0.3, 0.32);
  const expandTime = EXPAND * D;
  const holdEnd = Math.min(0.72, EXPAND + holdSec / D);
  const clearMax = Math.max(reach, 1.1) + 0.35;

  const frontAt = (u: number): number => reach * ease.out(clamp01(u / EXPAND));
  const expandFront = (u: number): number => reach * ease.out(clamp01(u));
  const clearFront = (u: number): number => clearMax * ease.inOut(clamp01((u - holdEnd) / (CLEAR_END - holdEnd)));
  const restoreFront = (u: number): number => clearMax * ease.inOut(clamp01(u));
  const ringEnv = (u: number): number => {
    if (u >= CLEAR_END || u <= 0) return 0;
    const rise = clamp01(u / 0.025);
    if (u <= holdEnd) return rise;
    return rise * (1 - ease.smooth(clamp01((u - holdEnd) / (CLEAR_END - holdEnd))));
  };
  const fieldEnv = (u: number): number => (u >= CLEAR_END ? 0 : 1);
  const restoreEnv = (u: number): number => ease.smooth(clamp01(u / 0.08)) * (1 - ease.smooth(clamp01((u - 0.72) / 0.28)));
  const calmEnv = (u: number): number => {
    if (u <= 0 || u >= 0.95) return 0;
    if (u < 0.26) return ease.smooth(u / 0.26);
    if (u > 0.62) return 1 - ease.smooth(clamp01((u - 0.62) / 0.33));
    return 1;
  };

  if (!calm) {
    // ---- 1. Scene lens riding the pulse crest (drawn first; hosts without the scene image get no warp at all).
    fx.post(inversionLens, {
      name: 'wavefront', anchored: true, fallback: 'none', dur: expandTime,
      p: {
        front: expandFront,
        width: Math.max(0.045, ringWidth * 1.8),
        strength: 0.115 * k,
        wobble,
      },
    });

    // ---- 2. Inverted-colour field sweeping outward behind the front, holding, then clearing.
    fx.post(pulseField, {
      name: 'field', anchored: true, flash: true,
      color: 'primary', color2: 'secondary', color3: 'accent',
      alpha: fieldEnv,
      p: {
        front: frontAt, clear: clearFront, feather, bands,
        phase: (u: number) => twist + 0.1 * clamp01(u / CLEAR_END),
        wobble, grain, solar, px,
      },
    });

    // ---- 3. Trailing echo rings lagging behind the front, kept soft so they never read as a second flash.
    fx.post(pulseEchoes, {
      name: 'echoes', anchored: true,
      color: 'primary', color2: 'accent', color3: 'primary',
      alpha: (u: number) => ringEnv(u) * 0.42,
      p: {
        front: frontAt, count: Math.round(echoes), gap: spacing,
        width: ringWidth * 1.15, wobble, px,
      },
    });

    // ---- 4. The bright pulse front itself with its radial burst streaks, on top of everything.
    fx.post(pulseFront, {
      name: 'wavefront', anchored: true, flash: true,
      color: 'core', color2: 'primary', color3: 'accent',
      alpha: (u: number) => ringEnv(u) * Math.min(1, 0.92 + 0.08 * k),
      p: {
        front: frontAt, width: ringWidth, halo, wobble, px,
        count: Math.max(3, Math.round(rays * (0.72 + 0.28 * k))),
      },
    });

    // ---- 5. A soft accent rim riding the clearing wave outward to restore the screen.
    fx.post(pulseFront, {
      name: 'restore', anchored: true, at: holdEnd * D, dur: (CLEAR_END - holdEnd) * D,
      color: 'accent', color2: 'primary', color3: 'accent',
      alpha: (u: number) => restoreEnv(u) * Math.min(1, 0.34 + 0.03 * k),
      p: { front: restoreFront, width: ringWidth * 1.25, halo: halo * 0.8, wobble, count: 0, px },
    });
  } else {
    // Reduced motion: the same inverted colour wash, arriving slowly as a soft full-screen tide, with one calm
    // ring and faint echoes drifting outward. Kept at low opacity with deep roles so its luminance barely swings.
    const fieldPeak = 0.46 * Math.min(1.06, 0.94 + 0.06 * k);
    const calmFront = (u: number): number => 0.24 + 0.62 * ease.smooth(clamp01(u));
    fx.post(pulseField, {
      name: 'field', anchored: true,
      color: 'secondary', color2: 'accent', color3: 'secondary',
      alpha: (u: number) => calmEnv(u) * fieldPeak,
      p: {
        front: 1.3, clear: 0, feather: 0.18, bands: Math.max(2, bands * 0.7),
        phase: (u: number) => twist + 0.12 * u,
        wobble: wobble * 0.2, grain, solar, px,
      },
    });
    fx.post(pulseEchoes, {
      name: 'echoes', anchored: true,
      color: 'secondary', color2: 'accent', color3: 'secondary',
      alpha: (u: number) => calmEnv(u) * 0.3,
      p: {
        front: calmFront, count: Math.min(2, Math.round(echoes)), gap: spacing * 1.2,
        width: Math.max(0.03, ringWidth * 1.1), wobble: wobble * 0.3, px,
      },
    });
    fx.post(pulseFront, {
      name: 'wavefront', anchored: true,
      color: 'secondary', color2: 'accent', color3: 'secondary',
      alpha: (u: number) => calmEnv(u) * 0.34,
      p: {
        front: calmFront, width: Math.max(0.03, ringWidth * 1.2),
        halo: halo * 0.6, wobble: wobble * 0.3, count: 0, px,
      },
    });
  }

  // ---- Sound and feel, shared by both versions so reduced motion keeps the same sound cues.
  fx.sound('whoosh', { at: 0, pitch: 0.72, volume: 0.85 });
  fx.sound('shimmer', { at: expandTime * 0.82, pitch: 0.92, volume: 0.5 });
  if (calm) {
    fx.feel({ at: expandTime * 0.4, hitstop: 24 });
  } else {
    fx.feel({ at: expandTime * 0.42, shake: 0.11 * Math.min(1.2, k), hitstop: 32, zoom: 0.02 });
  }
}

export default defineEffect({
  id: 'screen.inversion-pulse',
  title: 'Inversion pulse',
  category: 'screen',
  kind: 'rings',
  objects: [],
  use: 'Sweep an outward pulse across the whole screen on a critical hit or reality shift: the colours flip to a negative as the wave passes, then clear.',
  find: {
    en: [
      'outward pulse',
      'inverting screen colours',
      'inverting screen colors',
      'colour inversion pulse',
      'color inversion pulse',
      'invert screen colors',
      'negative colour wave',
      'negative color shockwave',
      'screen negative ripple',
      'inverted palette pulse',
    ],
    zh: ['向外脉冲', '屏幕反色', '反色脉冲', '反相冲击波', '负片脉冲', '颜色反转波', '反向色彩脉冲', '全屏反相'],
  },
  events: ['hit.crit', 'scene.change'],
  timing: 'once',
  duration: DURATION,
  extent: 4,
  elemental: true,
  needs: ['scene-image'],
  params: {
    reach: {
      default: 1.08, min: 0.72, max: 1.35,
      about: 'How far the pulse expands before it stops, as a share of the screen corner distance: below 1 it stops short of the corners, above 1 it runs off the screen.',
    },
    hold: {
      default: 0.1, min: 0.05, max: 0.32,
      about: 'Seconds the inverted colours hold at full strength before the clearing wave sweeps them off.',
    },
    ringWidth: {
      default: 0.05, min: 0.025, max: 0.085,
      about: 'Thickness of the bright pulse front and its echo rings as a share of the corner distance.',
    },
    bands: {
      default: 4, min: 2, max: 7,
      about: 'Number of solarised negative colour bands running from the centre to the edge.',
    },
    echoes: {
      default: 3, min: 1, max: 5,
      about: 'Number of thin echo rings trailing behind the front; rounded to a whole number.',
    },
    spacing: {
      default: 0.11, min: 0.06, max: 0.17,
      about: 'Gap between trailing echo rings as a share of the corner distance.',
    },
    wobble: {
      default: 0.25, min: 0, max: 1,
      about: 'How scalloped the pulse front, field edge and echo rings are: 0 for clean circles, 1 for a wavy ripple.',
    },
    grain: {
      default: 0.4, min: 0.05, max: 1,
      about: 'Strength of the film grain and scanline texture across the negative field.',
    },
    solar: {
      default: 0.62, min: 0.1, max: 1,
      about: 'Sharpness of the solarised colour bands: low gives soft fades between colours, high hard posterised steps.',
    },
    halo: {
      default: 0.6, min: 0.1, max: 1.3,
      about: 'Brightness and reach of the outer glow halo around the pulse front.',
    },
    feather: {
      default: 0.09, min: 0.03, max: 0.26,
      about: 'Softness of the leading edge of the inverted field behind the pulse front.',
    },
    rays: {
      default: 12, min: 5, max: 20,
      about: 'Number of radial streaks bursting outward with the front; rounded to a whole number.',
    },
  },
  variants: {
    snappy: {
      about: 'A brisk, narrow pulse with a thin bright front, fewer echoes and a short hold, for quick combo hits.',
      speed: 1.25,
      params: { hold: 0.07, ringWidth: 0.03, echoes: 2, bands: 5, halo: 0.45 },
    },
    deepWave: {
      about: 'A slow, heavy swell that keeps the inverted colours longer with broad bands, a thick front and five echoes.',
      speed: 0.8,
      params: { hold: 0.3, ringWidth: 0.075, bands: 2.5, echoes: 5, spacing: 0.085, feather: 0.16, solar: 0.4, halo: 0.85 },
    },
    solarBurst: {
      about: 'A hot solarised negative in orange, violet and gold with hard posterised bands, heavy grain and a wide halo.',
      colors: ['#ff6a1f', '#7a12c8', '#ffe24a', '#fff4c8'],
      params: { solar: 0.95, bands: 5, grain: 0.85, halo: 1.05, wobble: 0.45, rays: 16 },
    },
    silverNegative: {
      about: 'A monochrome silver-gelatin negative with high-contrast pale and near-black bands, a slim white front and fewer echoes.',
      colors: ['#e6ecf5', '#141824', '#ffffff'],
      params: { solar: 0.9, bands: 3.5, grain: 0.7, feather: 0.065, echoes: 2, ringWidth: 0.038 },
    },
    rippleStorm: {
      about: 'A wide, strongly wobbling pulse with dense trailing echoes, a broad halo and a burst of many radial streaks.',
      params: { wobble: 0.95, echoes: 5, spacing: 0.12, rays: 20, halo: 0.9, ringWidth: 0.042, bands: 5.5 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
