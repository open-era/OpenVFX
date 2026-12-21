import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import {
  watercolorRays,
  watercolorSun,
  watercolorWash,
} from '../../shapes/watercolor-sunrise-clearing.ts';

type Params =
  | 'sunSize'
  | 'sunHeight'
  | 'bands'
  | 'grain'
  | 'wetEdge'
  | 'ragged'
  | 'wash'
  | 'clearTime'
  | 'rays'
  | 'drift'
  | 'motes';

// Whole play. The bloom, a short hold of the sunrise, then the lift inward from the screen edges.
const DURATION = 4.2;
// Half-size in effect units used to place the 3D motes around the low sun.
const EXTENT = 2.5;

/** Shared builder for the full and the reduced-motion plays, so both tell the same dawn story. */
function compose(fx: Fx<Params>, calm: boolean): void {
  const p = fx.p;
  const D = fx.duration;
  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;
  const k = Math.sqrt(fx.intensity);

  // Per-play choices: where the low sun sits and how the wash and the rays are torn.
  const sunX = fx.rand.range(-0.14, 0.14);
  const sunY = p.sunHeight;
  const phase = fx.rand.next() * 6.0;
  const sunSize = p.sunSize;

  // Timing: the bloom reaches the screen corners, the sunrise holds, then the clear front lifts the wash inward.
  // The calm version opens already painted and only holds and lifts, so no cell of the picture swings twice.
  const openLen = calm ? 0 : 1.05;
  const clearEnd = D - 0.16;
  const clearAt = Math.max(openLen + 0.12, clearEnd - p.clearTime);
  const clearLen = Math.max(0.3, clearEnd - clearAt);
  const driftNow = calm ? 0 : p.drift;

  const openCurve = (u: number): number => (calm ? 1 : ease.inOut(clamp01((u * D) / openLen)));
  const clearCurve = (u: number): number => ease.inOut(clamp01((u * D - clearAt) / clearLen));
  const riseCurve = (u: number): number => (calm ? 1 : ease.smooth(clamp01((u * D - 0.04) / (openLen * 0.9))));
  // The sun climbs out of the horizon before it holds.
  const sunYCurve = (u: number): number => (calm ? sunY : sunY - sunSize * 1.15 * (1 - riseCurve(u)));
  const horizon = sunY - sunSize * 0.72;
  // Screen layers reach alpha 0 a little before the end so no post layer is left held at full opacity.
  const closeAlpha = (u: number): number => 1 - ease.smooth(clamp01((u * D - (D - 0.42)) / 0.34));
  // The calm version holds a soft, low-contrast wash that lifts quietly, so no spot of the picture swings hard twice.
  const calmWash = calm ? 0.14 : 1;
  const calmSun = calm ? 0.62 : 1;
  const calmRays = calm ? 0.18 : 1;

  // 1. The whole-view watercolor wash: blooms out from the sun, holds as a painted dawn, then clears from the
  //    screen edges inward, leaving a wet pigment rim along the lifting front.
  fx.post(watercolorWash, {
    name: 'washes',
    dur: D,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    alpha: (u) => calmWash * closeAlpha(u),
    p: {
      sunX,
      sunY: sunYCurve,
      open: openCurve,
      clear: clearCurve,
      bands: Math.round(p.bands),
      grain: p.grain,
      wet: p.wetEdge,
      rag: p.ragged,
      drift: driftNow,
      wash: p.wash,
      solid: flat ? 1 : 0,
    },
  });

  // 2. The low sun: a soft watercolor disc rising out of the horizon, clipped by the same clearing front.
  fx.post(watercolorSun, {
    name: 'sun',
    dur: D,
    color: 'core',
    color2: 'accent',
    color3: 'primary',
    alpha: (u) => riseCurve(u) * closeAlpha(u) * calmSun,
    p: {
      sunX,
      sunY: sunYCurve,
      horizon,
      radius: sunSize,
      open: riseCurve,
      clear: clearCurve,
      rag: p.ragged,
      solid: flat ? 1 : 0,
    },
  });

  // 3. Soft watercolor rays fanning up from the sun, clipped by the same clearing front.
  fx.post(watercolorRays, {
    name: 'rays',
    dur: D,
    color: 'accent',
    color2: 'core',
    color3: 'primary',
    alpha: (u) => riseCurve(u) * (0.88 + 0.12 * openCurve(u)) * closeAlpha(u) * calmRays,
    p: {
      sunX,
      sunY: sunYCurve,
      radius: sunSize,
      count: Math.round(p.rays),
      reach: 1.05 + sunSize * 2.6,
      spread: 1.05,
      phase,
      open: openCurve,
      clear: clearCurve,
      rag: p.ragged,
      solid: flat ? 1 : 0,
      shimmer: calm ? 0 : 1,
    },
  });

  // 4. Sunlit motes: warm dust born in a 3D box around the low sun, drifting upward through the sunrise light.
  const motesN = Math.max(1, Math.round(p.motes * fx.intensity * (calm ? 0.55 : 1)));
  fx.field({
    name: 'motes',
    sprite: 'mote',
    count: motesN,
    at: 0.15,
    emit: Math.min(1.7, clearAt * 0.95),
    life: [1.0, 1.9],
    from3d: {
      shape: 'box',
      w: 1.8 * k,
      h: 0.48 * k,
      d: 0.5,
      at: [sunX * EXTENT, sunY * EXTENT + sunSize * EXTENT + 0.42, 0],
    },
    dir: Math.PI / 2,
    spread: 0.7,
    speed: calm ? [0.05, 0.16] : [0.1, 0.34],
    gravity: -0.1,
    drag: 0.5,
    size: flat ? [0.02, 0.04] : [0.045, 0.09],
    sizeOver: keys([0, 0.2], [0.45, 1], [1, 0.25]),
    alpha: soft ? 0.85 : 1,
    alphaOver: keys([0, 0], [0.2, 1], [0.78, 0.8], [1, 0]),
    flow: { strength: calm ? 0.03 : 0.08, scale: 0.6, scroll: 0.6, z: 0.08 },
    color: ['core', 'accent', 'primary'],
    glow: flat ? 0 : 0.8,
  });

  fx.sound('rise', { at: 0.22, volume: 0.2, pitch: 0.82 });
  fx.sound('sweep', { at: clearAt, volume: 0.16, pitch: 0.72 });
}

export default defineEffect({
  id: 'ambient.watercolor-sunrise-clearing',
  title: 'Watercolor sunrise clearing',
  category: 'ambient',
  kind: 'wash',
  objects: [],
  use: 'Play across the whole view at daybreak or on a new morning: a watercolor sunrise blooms in from a low sun and then lifts away from the screen edges inward.',
  find: {
    en: [
      'watercolor sunrise clearing from edges',
      'watercolor dawn wash clearing inward',
      'painted sunrise rising and lifting away from the edges',
      'wet paper dawn sky bloom and clear',
      'paper wash sunrise clearing from corners',
    ],
    zh: ['水彩日出从边缘散开', '水彩朝霞从四周消散', '水墨日出淡去', '纸纹日出晕染', '晨光水彩清场'],
  },
  events: ['level.start', 'scene.change'],
  timing: 'once',
  duration: DURATION,
  extent: EXTENT,
  elemental: true,
  params: {
    sunSize: { default: 0.125, min: 0.06, max: 0.2, about: 'Radius of the rising sun disc as a share of half the screen height.' },
    sunHeight: { default: -0.2, min: -0.5, max: 0.05, about: 'How high the sun sits on the screen: lower values put it closer to the bottom horizon.' },
    bands: { default: 4, min: 2, max: 7, about: 'How many horizontal wash strata streak the painted sky.' },
    grain: { default: 0.6, min: 0, max: 1.3, about: 'Strength of the paper tooth and pigment granulation; 0 for a smooth wash.' },
    wetEdge: { default: 0.8, min: 0, max: 1.4, about: 'How dark and concentrated the wet pigment rim along the moving edges is; 0 for none.' },
    ragged: { default: 0.6, min: 0, max: 1.2, about: 'How torn and uneven the bloom edge and the clearing front are.' },
    wash: { default: 0.94, min: 0.5, max: 1, about: 'How strongly the watercolor paint covers the view at the height of the sunrise.' },
    clearTime: { default: 2.1, min: 1.2, max: 2.8, about: 'Seconds the clearing from the screen edges inward takes.' },
    rays: { default: 7, min: 2, max: 12, about: 'How many soft light shafts fan up from the sun.' },
    drift: { default: 0.5, min: 0, max: 1.5, about: 'How fast the wash strata and paint pools drift while the sunrise holds; 0 for still paint.' },
    motes: { default: 26, min: 6, max: 60, about: 'How many sunlit dust motes drift upward through the low light.' },
  },
  variants: {
    dawnMist: {
      about: 'A pale, cool violet dawn with a small hazy sun, heavy paper grain and a long slow lift from the edges.',
      colors: ['#f4a6b8', '#4a3f8f', '#ffd9a0', '#fff6ec'],
      params: { wash: 0.84, sunSize: 0.1, grain: 0.9, ragged: 0.9, rays: 5, clearTime: 2.6, sunHeight: -0.28, motes: 16 },
    },
    goldRush: {
      about: 'A bold golden-orange sunrise with a big bright sun, many shafts and a quick, clean edge wipe.',
      colors: ['#ff9a3c', '#7a1f6e', '#ffe066', '#fffbe6'],
      params: { sunSize: 0.16, sunHeight: -0.12, rays: 10, clearTime: 1.5, wetEdge: 1.1, bands: 5, wash: 1, motes: 44 },
    },
    paperBloom: {
      about: 'A quiet, grainy paper bloom with a small sun, few rays and slow still paint before it clears.',
      params: { sunSize: 0.085, grain: 1.2, rays: 3, clearTime: 2.8, wash: 0.82, ragged: 0.35, bands: 3, drift: 0.1, motes: 10 },
    },
  },
  build(fx) {
    compose(fx, false);
  },
  reduced(fx) {
    compose(fx, true);
  },
});
