import { clamp01, defineEffect, keys } from '../../core/index.ts';
import type { Curve } from '../../core/index.ts';
import { paintSpill, paintWash, plasterWall, wheatEars, wheatStalks } from '../../shapes/wheat-mural-strokes.ts';

// Total play in seconds. The brush finishes the last ear, the finished mural holds for a beat, then a dry-brush
// sweep wipes it away before the end so the stepped themes have nothing left on their last drawing.
const DUR = 3.4;

type Controls =
  | 'width' | 'stalks' | 'stalkHeight' | 'spread' | 'strokeWidth'
  | 'earLength' | 'sway' | 'paintTime' | 'wash' | 'flecks';

export default defineEffect({
  id: 'ambient.wheat-mural-strokes',
  title: 'Wheat mural painted in strokes',
  category: 'ambient',
  use: 'Place at the foot of a wall when a mural of wheat is brushed onto the plaster in visible paint strokes.',
  find: {
    en: ['wheat mural painted in strokes', 'brush strokes paint wheat on a wall', 'wheat field mural', 'painted wheat stalks', 'mural brushed onto plaster'],
    zh: ['笔触画出麦穗壁画', '墙面彩绘麦田', '笔画刷出小麦', '手绘麦穗壁画', '墙上刷出的麦穗'],
  },
  events: ['spawn', 'level.start', 'checkpoint'],
  timing: 'once',
  duration: DUR,
  extent: 2.05,
  extentMax: 2.95,
  center: [0, 1.35],
  kind: 'trace',
  objects: ['wall'],
  elemental: true,
  params: {
    width: { default: 1.85, min: 1.4, max: 2.35, about: 'Half-width of the wall in world units; the mural scales with the wall.' },
    stalks: { default: 6, min: 4, max: 8, about: 'Number of wheat stalks brushed onto the wall, rounded to a whole number.' },
    stalkHeight: { default: 1.16, min: 1, max: 1.22, about: 'Height of the wheat stalks as a share of the wall half-height.' },
    spread: { default: 0.58, min: 0.42, max: 0.62, about: 'How far the stalk bases fan out across the wall.' },
    strokeWidth: { default: 1, min: 0.72, max: 1.3, about: 'Thickness of the brush strokes, kernels and awns.' },
    earLength: { default: 1, min: 0.72, max: 1, about: 'Length of the wheat ears and their awns.' },
    sway: { default: 0.12, min: 0.03, max: 0.14, about: 'How much the stalks bend and lean as they rise.' },
    paintTime: { default: 2.75, min: 1.8, max: 3, about: 'Seconds the brush takes to paint the whole mural.' },
    wash: { default: 1, min: 0.45, max: 1.35, about: 'Height of the broad dry-brush colour bands behind the wheat; 0.45 for fine streaks.' },
    flecks: { default: 42, min: 12, max: 90, about: 'Number of paint flecks and chaff specks that lift off the wall as it is painted.' },
  },
  variants: {
    goldenHarvest: {
      about: 'A broad amber harvest wall with tall heavy ears, a deep sway and plenty of flying chaff.',
      colors: ['#ffb627', '#a4521b', '#fff0a8'],
      params: { stalks: 7, stalkHeight: 1.2, earLength: 1, sway: 0.14, flecks: 74, spread: 0.62 },
    },
    blueTile: {
      about: 'A clean cobalt-and-white tile mural painted with fine quick strokes and broad washes.',
      colors: ['#2c5fb3', '#143065', '#eef4ff'],
      params: { strokeWidth: 0.8, width: 2.05, sway: 0.05, wash: 1.3, paintTime: 2.3, flecks: 24 },
    },
    quickSketch: {
      about: 'A quick loose sketch of a few swaying stalks squeezed into a short fast brush session.',
      colors: ['#6f4a2f', '#2f2620', '#e8c37a'],
      params: { paintTime: 1.85, stalks: 5, stalkHeight: 1.02, width: 1.6, sway: 0.135, flecks: 16, earLength: 0.86 },
      scale: 0.86,
    },
    bareLine: {
      about: 'A bare line drawing of wheat on pale plaster with the broad colour wash left off.',
      colors: ['#d8c9a8', '#5e5343', '#c89b3c'],
      parts: { wash: { off: true } },
      params: { strokeWidth: 0.9, flecks: 22, wash: 0.55 },
    },
  },
  build(fx) {
    const { width, stalks, stalkHeight, spread, strokeWidth, earLength, sway, paintTime, wash, flecks } = fx.p as Record<Controls, number>;
    const k = Math.sqrt(fx.intensity);
    const span = width;
    const halfH = span * 0.9;
    const halfW = span;
    const poolW = span * 0.92;
    const poolD = span * 0.3;
    const seed = fx.rand.range(1, 40);
    const count = Math.max(2, Math.round(Math.min(8, stalks)));
    // Each layer shares one timeline, so the brush strokes, ears and wipe stay in step.
    const brushRate = 1 / Math.max(0.12, paintTime / DUR);
    const paint: Curve = (u: number): number => clamp01(u * brushRate);
    const presence = keys([0, 0], [0.055, 1], [1, 1]);
    const erase = keys([0, 0], [0.86, 0], [0.94, 1], [1, 1]);
    // The shader wipes the paint away first; the layer's own alpha then closes the quads so the play ends truly empty.
    const fadeOut = keys([0, 1], [0.94, 1], [0.972, 0], [1, 0]);
    const wallSize = [halfW, halfH] as const;
    const onWall = [0, halfH] as const;
    const common = { size: wallSize, pos: onWall, p: { seed } };

    // ---- 1. The plaster wall panel itself, revealed from the foot upward so the paint has a surface to sit on. ----
    fx.shape(plasterWall, {
      ...common, name: 'wall', dur: DUR, color: 'core', color2: 'primary', color3: 'secondary', glow: 0.04, alpha: fadeOut,
      p: { seed, presence, erase },
    });

    // ---- 2. A pool of the same paint spilling onto the floor at the foot of the wall, brushed outward from the
    // base in broad streaks: a real ground-plane mark that carries the wall's colour onto the floor in 3D. ----
    fx.shape(paintSpill, {
      name: 'spill', dur: DUR, space: 'ground', pos: [0, -0.82 * poolD], size: [poolW, poolD],
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.05, alpha: fadeOut,
      p: { progress: paint, seed, erase },
    });

    // ---- 3. The broad dry-brush colour wash swept across the plaster behind the wheat, left to right. ----
    fx.shape(paintWash, {
      ...common, name: 'wash', dur: DUR, color: 'primary', color2: 'secondary', color3: 'core', glow: 0.04, alpha: fadeOut,
      p: { progress: paint, wash, seed, erase },
    });

    // ---- 4. The wheat stalks and leaves brushed up one after another in thick bristly strokes. ----
    fx.shape(wheatStalks, {
      ...common, name: 'stalks', dur: DUR, color: 'secondary', color2: 'primary', color3: 'accent', glow: 0.05, alpha: fadeOut,
      p: { progress: paint, count, spread, height: stalkHeight, stroke: strokeWidth, sway, seed, erase },
    });

    // ---- 5. The golden wheat ears: alternating kernel dabs and splayed awns flicked out at each stalk tip. ----
    fx.shape(wheatEars, {
      ...common, name: 'ears', dur: DUR, color: 'accent', color2: 'core', color3: 'secondary', glow: 0.1, alpha: fadeOut,
      p: { progress: paint, count, spread, height: stalkHeight, stroke: strokeWidth, earLen: earLength, sway, seed, erase },
    });

    // ---- 6. Paint flecks and chaff lift off the wall in real depth as the brush passes: a volume in front of the
    // wall that drifts up and out toward the viewer, with buoyant gravity so the game's gravity and wind reach it. ----
    const emitWin = Math.min(paintTime * 0.8, DUR - 1.25);
    fx.field({
      name: 'flecks', sprite: 'spark', aspect: [1.3, 2.1], count: Math.max(2, Math.round(flecks * fx.intensity)), emit: emitWin,
      life: [0.55, 0.95],
      from3d: { shape: 'box', at: [0, halfH * 0.95, 0.16], w: span * 1.5, h: halfH * 1.55, d: 0.3 },
      dir: Math.PI / 2, spread: 1.25, tilt: 0.55,
      speed: [0.22 * k, 0.72 * k], drag: 1.5, dragZ: 2.0, gravity: -0.35,
      flow: { strength: 0.14, scale: 0.5, scroll: 1.0, z: 0.2 },
      size: [0.045 * k, 0.095 * k],
      sizeOver: keys([0, 0], [0.14, 1], [0.7, 0.8], [1, 0]),
      alphaOver: keys([0, 0], [0.12, 1], [0.65, 0.8], [1, 0]),
      color: ['core', 'primary', 'accent'], glow: 0.7,
    });

    // ---- 7. The fresh paint warms the wall and the floor in front of it while it is being brushed on. ----
    const glowCurve = keys([0, 0], [0.14, 0.65], [0.78, 1], [0.9, 0.8], [0.985, 0]);
    fx.light({
      name: 'wash', color: 'accent', pos: [0, halfH * 1.1], radius: Math.max(2.0, span * 1.25),
      intensity: (u: number): number => glowCurve(u) * k,
    });

    fx.sound('sweep', { volume: 0.4, pitch: 0.82 });
    fx.sound('whoosh', { at: DUR * 0.2, volume: 0.26, pitch: 1.12 });
    fx.sound('sparkle', { at: DUR * 0.68, volume: 0.3, pitch: 1.1 });
  },
});
