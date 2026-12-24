import { bump, defineEffect, ease, fade, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { floorLantern, lanternPool, tatamiFloor, tatamiSeamGrid } from '../../shapes/light-tatami-mat-grid-glow.ts';

type Params =
  | 'seamGlow'
  | 'lanternWarmth'
  | 'gridDensity'
  | 'floorScale'
  | 'falloffSpan'
  | 'lanternSize'
  | 'breathDepth'
  | 'moteCount';

// Two seconds: a whole number of drawings at both 15 fps (toon: 30) and 12 fps (pixel: 24), so the loop never stutters.
const PERIOD = 2;
const OPEN = 0.28;
const RELEASE = 0.55;
const UP = Math.PI / 2;

/** Clean solid close curve over release: contracts smoothly and cuts to 0 at e = 0.60 so tiny quads never clip. */
const closeOpen = (e: number): number => {
  if (e >= 0.60) return 0;
  const s = 1 - ease.in(e / 0.60);
  return s < 0.14 ? 0 : s;
};
const closeQuad = keys([0, 1], [0.60, 1], [0.64, 0]);

/** Shared builder for full and reduced-motion versions. `calm` holds lantern breath steady and slows rising motes. */
function make(fx: Fx<Params>, calm: boolean): void {
  const S = fx.p.floorScale;
  const sqrtS = Math.sqrt(S);
  const seam = fx.p.seamGlow;
  const warm = fx.p.lanternWarmth;
  const dens = fx.p.gridDensity;
  const falloff = fx.p.falloffSpan;
  const lampSc = fx.p.lanternSize;
  const breath = calm ? 0 : fx.p.breathDepth;
  const motes = fx.p.moteCount;

  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const solid = flat ? 1 : 0;

  // Floor sits boldly across the scene; low paper floor lantern rests right beside its left edge.
  const floorPos: Vec2 = [0.16 * S, -0.18 * S];
  const floorW = 1.72 * S;
  const floorH = 1.08 * S;
  const lampPos: Vec2 = [-0.94 * S, 0.06 * S];
  const poolPos: Vec2 = [-0.88 * S, -0.28 * S];
  const lampQuad = 0.70 * S * lampSc;
  const poolW = 0.88 * S * (0.75 + 0.25 * warm);
  const poolH = 0.40 * S * (0.75 + 0.25 * warm);

  const openCurve = (u: number): number => 0.18 + 0.82 * ease.outCubic(u);
  const closeSpec = { size: closeQuad, p: { open: closeOpen } };

  // ---- 1. Woven tatami mat floor illuminated by the low lantern on the left.
  const floorP = { warmth: warm, falloff, density: dens, breath, solid };
  fx.shape(tatamiFloor, {
    name: 'tatamiFloor', loop: false, dur: OPEN, pos: floorPos, size: [floorW, floorH],
    color: 'secondary', color2: 'primary', color3: 'accent', glow: flat ? 0.04 : 0.16,
    p: { ...floorP, open: openCurve }, close: closeSpec,
  });
  fx.shape(tatamiFloor, {
    name: 'tatamiFloor', at: OPEN, pos: floorPos, size: [floorW, floorH],
    color: 'secondary', color2: 'primary', color3: 'accent', glow: flat ? 0.04 : 0.16,
    p: { ...floorP, open: 1 }, close: closeSpec,
  });

  // ---- 2. Glowing woven grid lines along each seam between the mats, fading toward the far wall.
  const gridP = { seamGlow: seam, warmth: warm, density: dens, falloff, breath, solid };
  fx.shape(tatamiSeamGrid, {
    name: 'seamGrid', loop: false, dur: OPEN, pos: floorPos, size: [floorW, floorH],
    color: 'accent', color2: 'core', color3: 'primary', glow: flat ? 0.15 : 0.82,
    p: { ...gridP, open: openCurve }, close: closeSpec,
  });
  fx.shape(tatamiSeamGrid, {
    name: 'seamGrid', at: OPEN, pos: floorPos, size: [floorW, floorH],
    color: 'accent', color2: 'core', color3: 'primary', glow: flat ? 0.15 : 0.82,
    p: { ...gridP, open: 1 }, close: closeSpec,
  });

  // ---- 3. Warm floor glow pool hugging the base of the lantern on the nearest tatami edge.
  const poolP = { warmth: warm, breath, solid };
  fx.shape(lanternPool, {
    name: 'lanternGlow', loop: false, dur: OPEN, pos: poolPos, size: [poolW, poolH],
    color: 'primary', color2: 'core', color3: 'accent', glow: flat ? 0.12 : 0.88,
    p: { ...poolP, open: openCurve }, close: closeSpec,
  });
  fx.shape(lanternPool, {
    name: 'lanternGlow', at: OPEN, pos: poolPos, size: [poolW, poolH],
    color: 'primary', color2: 'core', color3: 'accent', glow: flat ? 0.12 : 0.88,
    p: { ...poolP, open: 1 }, close: closeSpec,
  });

  // ---- 4. Low traditional wooden and shoji-paper andon lantern resting beside the tatami floor.
  const lampP = { warmth: warm, breath, solid };
  fx.shape(floorLantern, {
    name: 'lantern', loop: false, dur: OPEN, pos: lampPos, size: lampQuad,
    color: 'secondary', color2: 'primary', color3: 'core', glow: flat ? 0.08 : 0.36,
    p: { ...lampP, open: openCurve }, close: closeSpec,
  });
  fx.shape(floorLantern, {
    name: 'lantern', at: OPEN, pos: lampPos, size: lampQuad,
    color: 'secondary', color2: 'primary', color3: 'core', glow: flat ? 0.08 : 0.36,
    p: { ...lampP, open: 1 }, close: closeSpec,
  });

  // ---- 5. Quiet hall dust motes drifting upward in the warm air beside the lantern (real negative gravity).
  // Longest life (1.0 s) divides PERIOD (2.0 s) so the sustained stream closes cleanly.
  if (motes > 0) {
    const moteSize = pix ? keys([0, 0.4], [0.18, 1], [0.74, 0.75], [1, 0]) : bump(0.36);
    const moteAlpha = pix ? undefined : fade(0.16, 0.38);
    const shrinkOut = { size: keys([0, 1], [0.35, 0]) };

    fx.sprites({
      name: 'motes', at: OPEN * 0.5, sprite: 'mote', rate: motes * fx.intensity, life: [0.62, 1.0],
      from: { shape: 'box', w: 1.05 * S, h: 0.45 * S, at: [-0.45 * S, 0.22 * S] },
      dir: UP, spread: 0.75, speed: [0.16 * sqrtS, 0.42 * sqrtS], gravity: -(calm ? 0.55 : 1.15) * sqrtS, drag: 1.6,
      size: [0.055 * S, 0.095 * S], sizeOver: moteSize, alphaOver: moteAlpha,
      ...(calm ? {} : { wobble: { amp: 0.09 * S, freq: 1.8 } }),
      color: ['core', 'accent', 'primary'], glow: 0.88, close: shrinkOut,
    });
  }

  // ---- 6. Warm hall light radiating from the low floor lantern.
  fx.light({
    name: 'light', loop: false, dur: OPEN, pos: lampPos, color: 'primary',
    intensity: ramp(0, 1.15 * warm, ease.outCubic), radius: (2.6 + 1.1 * falloff) * S,
  });
  fx.light({
    name: 'light', at: OPEN, pos: lampPos, color: 'primary',
    intensity: (u) => warm * (1.1 + 0.08 * breath * Math.cos(u * TAU)),
    radius: (2.6 + 1.1 * falloff) * S, close: { alpha: keys([0, 1], [0.68, 0]) },
  });

  // ---- Quiet lantern ignition click, gentle room hum, and soft closing snuff.
  fx.sound('sparkle', { volume: 0.34, pitch: 0.88 });
  fx.sound('charge', { at: 0.1, loop: true, volume: 0.18, pitch: 0.48 });
  fx.sound('whoosh', { when: 'stop', volume: 0.36, pitch: 0.68 });
  if (!calm) {
    fx.feel({ shake: 0.02, zoom: 0.012 });
  }
}

export default defineEffect({
  id: 'light.tatami-mat-grid-glow',
  title: 'Tatami Mat Grid Glow',
  category: 'light',
  kind: 'glow',
  objects: ['tatamiFloor', 'lantern'],
  use: 'A quiet traditional room or training hall lit by a low paper floor lantern: warm light picks out the woven grid along each tatami mat seam and fades smoothly toward the far wall until stopped.',
  find: {
    en: [
      'tatami mat',
      'tatami grid',
      'floor lantern',
      'andon lamp',
      'mat seams',
      'dojo floor light',
      'paper lantern floor',
      'woven rush glow',
    ],
    zh: ['榻榻米网格光', '地灯', '行灯', '草席缝隙微光', '道场暖光', '和室灯光'],
  },
  events: ['ambient.dust', 'heal', 'objective'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.04,
  extent: 2.1,
  center: [0.02, -0.02],
  // At max floorScale 1.45, lanternSize 1.45 and falloffSpan 1.75, all layers stay inside 3.05 units.
  extentMax: 3.05,
  elemental: true,
  source: 'tatami-mat-grid-glow/lantern-grid-glow-along-mat-seams',
  params: {
    seamGlow: {
      default: 1.0, min: 0.4, max: 1.85,
      about: 'Brightness and thickness of the glowing grid lines picked out along the tatami mat seams.',
    },
    lanternWarmth: {
      default: 1.0, min: 0.45, max: 1.8,
      about: 'Intensity and warmth of the low floor lantern and its wash across the nearest mats.',
    },
    gridDensity: {
      default: 1.0, min: 0.55, max: 1.75,
      about: 'Fineness of the tatami mat subdivisions and woven rush grid lines.',
    },
    floorScale: {
      default: 1.0, min: 0.65, max: 1.45,
      about: 'Overall scale of the tatami floor patch and low lantern in units.',
    },
    falloffSpan: {
      default: 1.0, min: 0.5, max: 1.75,
      about: 'How far the lantern light reaches along the mat seams before fading toward the far wall.',
    },
    lanternSize: {
      default: 1.0, min: 0.65, max: 1.45,
      about: 'Size of the low wooden and shoji-paper floor lantern sitting beside the mats.',
    },
    breathDepth: {
      default: 1.0, min: 0, max: 2.0,
      about: 'Depth of the calm candle-wick breath pulsing across the lantern and seams; 0 holds steady.',
    },
    moteCount: {
      default: 8, min: 0, max: 18,
      about: 'Quiet hall dust motes drifting upward in the warm lantern air per second; 0 for none.',
    },
  },
  variants: {
    teaRoom: {
      about: 'Warm honey-amber paper lantern over deep rush-green tatami with fine woven seams and slow breath.',
      colors: ['#ffb84d', '#3e5e32', '#ffe994'],
      params: { lanternWarmth: 1.35, seamGlow: 1.25, gridDensity: 1.35, moteCount: 10 },
      speed: 0.8,
    },
    moonShoji: {
      about: 'Cool silver-blue moonlight pouring across wide tatami mats with indigo borders and long falloff.',
      colors: ['#7ec8ff', '#273a6b', '#d9f4ff'],
      params: { falloffSpan: 1.65, seamGlow: 1.45, gridDensity: 0.75, breathDepth: 0.3 },
    },
    nightWatch: {
      about: 'A small, dim bedside lantern casting a tight warm pool on the nearest seam with no drifting motes.',
      params: { lanternWarmth: 0.55, falloffSpan: 0.58, lanternSize: 0.72, moteCount: 0 },
      parts: { motes: { off: true } }, volume: 0.55,
    },
    dojoHall: {
      about: 'A broad training hall floor with bold glowing mat seams, dense rush weave and abundant golden dust.',
      colors: ['#ffa233', '#5c4228', '#ffdf73'],
      params: { floorScale: 1.38, seamGlow: 1.75, gridDensity: 1.65, falloffSpan: 1.5, moteCount: 16 },
      intensity: 1.2,
    },
    crimsonHearth: {
      about: 'Deep vermilion lantern warmth pulsing briskly across dark lacquer-bordered tatami mats.',
      colors: ['#ff5e3a', '#4a1b24', '#ffc66b'],
      params: { lanternWarmth: 1.6, breathDepth: 1.9, seamGlow: 1.4, lanternSize: 1.3 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
