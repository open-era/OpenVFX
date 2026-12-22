import { clamp01, defineEffect, ease } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { edgeOrbs, focusRim, slowZoomLens, softMargin } from '../../shapes/slow-zoom-blurred-edges.ts';

type Params = 'zoom' | 'edgeDepth' | 'feather' | 'haze' | 'swirl' | 'rim' | 'bokehCount' | 'bokehSize';

const DURATION = 2.8;
// Fraction of the play spent pressing in, holding the deepest push, then easing back to a clear, wide frame.
const RISE = 0.72;
const HOLD = 0.84;
const SETTLE = 0.97;
const CORNER = 0.42;
const ZOOM_REF = 0.36;

/** Push-in envelope: slow ease from wide and sharp to close and soft, a short hold, then a smooth return. */
function pushAt(u: number): number {
  if (u <= 0) return 0;
  if (u < RISE) return ease.inOut(u / RISE);
  if (u < HOLD) return 1;
  if (u < SETTLE) return 1 - ease.inOut((u - HOLD) / (SETTLE - HOLD));
  return 0;
}

function make(fx: Fx<Params>, calm: boolean): void {
  const { zoom, edgeDepth, feather, haze, swirl, rim, bokehCount, bokehSize } = fx.p as Record<Params, number>;
  const phase = fx.rand.range(0, Math.PI * 2);
  const turn = calm ? swirl * 0.25 : swirl;
  const drift = (u: number): number => phase + turn * 1.9 * pushAt(u) * (calm ? 0.4 : 1);
  // The border creeps inward as the push deepens, so the visible margin follows the zoom parameter.
  const depthAt = (u: number): number => edgeDepth * (0.52 + 0.48 * (zoom / ZOOM_REF) * pushAt(u));

  // 1. Slow lens push-in over the scene picture, with a soft edge smear that fades out at the centre.
  if (!calm) {
    fx.post(slowZoomLens, {
      name: 'edgeBlur', anchored: true, fallback: 'none',
      p: {
        pull: u => zoom * pushAt(u),
        soft: u => (0.45 + 0.9 * feather) * pushAt(u),
        swirl: u => turn * pushAt(u),
        clear: clamp01(1 - edgeDepth * 0.95),
        drift: u => phase * 7 + turn * 2.2 * pushAt(u),
      },
    });
  }

  // 2. Velvety defocused border that tightens inward as the frame pushes in.
  fx.post(softMargin, {
    name: 'edgeBlur', anchored: true,
    color: 'primary', color2: 'secondary', color3: 'accent',
    alpha: u => pushAt(u),
    p: { depth: depthAt, feather, haze: calm ? haze * 0.72 : haze, drift, corner: CORNER },
  });

  // 3. Soft luminous rim marking where the clear centre gives way to the blurred margin.
  if (rim > 0.001) {
    fx.post(focusRim, {
      name: 'focusRim', anchored: true,
      color: 'primary', color2: 'secondary', color3: 'accent',
      alpha: u => pushAt(u),
      p: { depth: depthAt, feather, drift, strength: rim / 1.4, corner: CORNER },
    });
  }

  // 4. Out-of-focus bokeh discs drifting slowly around the blurred margin.
  if (bokehCount >= 0.5) {
    fx.post(edgeOrbs, {
      name: 'bokeh', anchored: true,
      color: 'primary', color2: 'secondary', color3: 'accent',
      alpha: u => pushAt(u),
      p: {
        count: Math.round(bokehCount), size: bokehSize, depth: depthAt,
        drift: u => phase + turn * 2.2 * pushAt(u) * (calm ? 0.4 : 1),
        strength: calm ? 0.6 : 0.84,
      },
    });
  }

  fx.sound('sweep', { at: 0.06, pitch: 0.72, volume: 0.44 });
  fx.sound('shimmer', { at: DURATION * 0.46, pitch: 0.94, volume: 0.26 });
}

export default defineEffect({
  id: 'screen.slow-zoom-blurred-edges',
  title: 'Slow zoom with blurred edges',
  category: 'screen',
  use: 'Play across the view for a slow cinematic push-in: the scene drifts closer while its margins soften into a blurred, softly lit border.',
  find: {
    en: ['slow zoom', 'slow push in', 'dolly in blur', 'soft focus zoom', 'blurred edges', 'dreamy zoom', 'cinematic zoom', 'memory zoom'],
    zh: ['缓慢变焦', '慢推镜头', '边缘模糊的推近', '柔焦推镜', '虚化边缘', '电影感缓慢放大', '回忆推镜'],
  },
  events: ['checkpoint', 'level.complete', 'victory'],
  timing: 'once',
  duration: DURATION,
  extent: 1,
  elemental: true,
  kind: 'shimmer',
  objects: [],
  needs: ['scene-image'],
  params: {
    zoom: { default: 0.36, min: 0.15, max: 0.5, about: 'Extra magnification at the end of the push-in, as a fraction of the starting view.' },
    edgeDepth: { default: 0.44, min: 0.22, max: 0.75, about: 'How far the blurred border reaches inward from the frame edge, in half-screen heights.' },
    feather: { default: 0.45, min: 0.12, max: 0.9, about: 'Softness of the falloff from the blurred border to the clear centre.' },
    haze: { default: 0.56, min: 0.25, max: 1, about: 'Density of the soft-focus mist over the blurred border.' },
    swirl: { default: 0.45, min: 0, max: 1, about: 'Slow lens twist that rolls the blurred margin as it deepens; 0 keeps it still.' },
    rim: { default: 0.78, min: 0, max: 1.4, about: 'Brightness of the soft focus rim between the clear centre and the blur; 0 for none.' },
    bokehCount: { default: 5, min: 0, max: 8, about: 'Out-of-focus light discs drifting in the blurred margin; 0 for none.' },
    bokehSize: { default: 1, min: 0.5, max: 1.5, about: 'Size of the out-of-focus light discs.' },
  },
  variants: {
    memory: {
      about: 'A warm golden memory push-in that lingers slower with a wide, glowing border.',
      colors: ['#ffd18e', '#a1551f', '#fff3d6'],
      params: { zoom: 0.34, edgeDepth: 0.52, feather: 0.62, haze: 0.72, swirl: 0.35, rim: 0.95, bokehCount: 8, bokehSize: 1.2 },
      speed: 0.8,
    },
    dream: {
      about: 'A drifting blue-lilac dream haze with a broad soft border and large spinning bokeh.',
      colors: ['#9fe3ff', '#4d3f9e', '#ffd6f5'],
      params: { edgeDepth: 0.64, feather: 0.8, haze: 0.84, swirl: 0.85, rim: 0.72, bokehCount: 8, bokehSize: 1.5 },
      speed: 1.12,
    },
    rushIn: {
      about: 'A brisk tight close-up with a strong push, narrow crisp border and few small light discs.',
      colors: ['#fff4ec', '#6a5b8c', '#ff8fb8'],
      params: { zoom: 0.42, edgeDepth: 0.27, feather: 0.26, haze: 0.5, swirl: 0.18, rim: 0.55, bokehCount: 3, bokehSize: 0.82 },
      speed: 1.65,
    },
    veil: {
      about: 'A pale, slow soft-focus veil with a deep misty border and no bright focus rim.',
      colors: ['#dcfff4', '#3c7a76', '#ffffff'],
      params: { zoom: 0.2, edgeDepth: 0.72, feather: 0.86, haze: 0.9, swirl: 0.5, rim: 0.8, bokehCount: 5, bokehSize: 1.35 },
      parts: { focusRim: { off: true } },
      speed: 0.7,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
