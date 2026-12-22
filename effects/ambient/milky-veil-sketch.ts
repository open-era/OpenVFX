import { defineEffect } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { milkSheen, milkSwirl, milkVeil, pencilSketch } from '../../shapes/ambient-milky-veil-sketch.ts';

type Controls = 'span' | 'line' | 'hatch' | 'milk' | 'curl' | 'drift' | 'clouds' | 'sheen';

// One builder for the full-motion and calm versions; `calm` freezes the drift so the haze hangs still.
function milky(fx: Fx<Controls>, calm: boolean): void {
  const { span, line, hatch, milk, curl, drift, clouds, sheen } = fx.p;
  const power = Math.sqrt(fx.intensity);
  const turns = calm ? 0 : Math.round(drift);
  const salt = fx.rand.next();
  const saltSwirl = fx.rand.next();
  const saltSheen = fx.rand.next();
  const flat = fx.look.solid > 0;
  const strength = Math.min(1.3, 0.74 + 0.26 * power);

  // The drawing itself: depth-separated diorama planes (sky, midground tree/smoke, foreground cottage/hill).
  for (const [layer, z] of [[1, -0.68], [2, -0.34], [3, 0]] as const) {
    fx.shape(pencilSketch, {
      name: 'sketch', pos: [0, 0, z], facing: 'upright', size: span,
      color: 'primary', color2: 'secondary', color3: 'accent',
      glow: flat ? 0 : 0.22,
      p: { line: line * (0.8 + 0.2 * Math.min(power, 1.6)), hatch, salt, wobble: 1, layer },
    });
  }

  // The broad pale film of milk floating ahead of the drawing in world space.
  fx.shape(milkVeil, {
    name: 'veil', pos: [0, 0, 0.3], facing: 'upright', size: span, glow: 0,
    color: 'core', color2: 'accent', color3: 'secondary',
    p: { milk: milk * strength, curl, turns, salt },
  });

  // Thicker billows of milk that drift in front of the base veil.
  fx.shape(milkSwirl, {
    name: 'swirl', pos: [0, 0, 0.62], facing: 'upright', size: span, glow: 0, at: 0.12,
    color: 'core', color2: 'primary', color3: 'secondary',
    p: { clouds, curl, turns, salt: saltSwirl },
  });

  // A glossy pale band of light gliding on the frontmost sheet of wet milk.
  fx.shape(milkSheen, {
    name: 'sheen', pos: [0, 0, 0.92], facing: 'upright', size: span, glow: 0, at: 0.24,
    color: 'core', color2: 'accent',
    p: { sheen: sheen * strength, turns, salt: saltSheen },
  });

  fx.sound('shimmer', { at: 0.06, volume: 0.16, pitch: 0.8 });
  fx.sound('whoosh', { at: 0.3, volume: 0.09, pitch: 0.72 });
}

export default defineEffect({
  id: 'ambient.milky-veil-sketch',
  title: 'Milky veil over sketch lines',
  category: 'ambient',
  use: 'Lay over a drawing or sketchbook page while a pale milky haze drifts across it and softens the pencil strokes without hiding them; stop it to clear the page.',
  find: {
    en: ['milky blur over sketch lines', 'pale veil over drawing', 'milk haze on a sketch', 'translucent white wash over pencil', 'milky film over linework', 'soft pale mist on drawing'],
    zh: ['奶白色薄雾覆盖草图线条', '素描线条上的牛奶色朦胧', '半透明白雾盖住线稿', '草图上的柔和白纱'],
  },
  events: ['weather.fog', 'ambient.dust'],
  timing: 'sustained',
  duration: 3,
  release: 0.55,
  attack: 0.45,
  extent: 1.95,
  extentMax: 2.3,
  kind: 'fog', objects: ['sketch'],
  params: {
    span: { default: 1.95, min: 1.55, max: 2.25, about: 'Half-size of the drawing and of the milky wash over it.' },
    line: { default: 1, min: 0.65, max: 1.3, about: 'Weight of the pencil strokes.' },
    hatch: { default: 0.65, min: 0.2, max: 1, about: 'How much graphite hatching fills the roof and wall; 0.2 leaves only a few strokes.' },
    milk: { default: 0.55, min: 0.25, max: 0.85, about: 'Thickness of the translucent milky film over the drawing; 0.25 is a thin wash, 0.85 a creamy one.' },
    curl: { default: 0.6, min: 0.15, max: 1, about: 'How tightly the milk curls and folds as it drifts.' },
    drift: { default: 1, min: 0, max: 2, about: 'Times the milk wanders around the sheet each period, rounded to a whole number; 0 holds it still.' },
    clouds: { default: 0.5, min: 0.2, max: 0.85, about: 'Coverage of the thicker billows of milk that cross the drawing; 0.2 is a few stray puffs, 0.85 a broad bank.' },
    sheen: { default: 0.4, min: 0.15, max: 0.65, about: 'Strength of the glossy highlight sliding over the milk.' },
  },
  variants: {
    graphite: {
      about: 'A grey graphite study under a thin cool veil, with heavy hatching and crisp pencil lines.',
      colors: ['#c3c8d2', '#7c8494', '#9aa3b2'],
      params: { line: 1.08, hatch: 0.95, milk: 0.45, clouds: 0.62, sheen: 0.25 },
    },
    cream: {
      about: 'A thick warm creamy milk with broad slow billows that nearly bathes the drawing.',
      colors: ['#ffe9c4', '#d99a52', '#f7b56b'],
      params: { milk: 0.82, clouds: 0.8, curl: 0.85, sheen: 0.55, drift: 1 },
      speed: 0.7,
    },
    blueprint: {
      about: 'A cool blue pen sketch under a light pale wash, with sparse hatching and a faster drift.',
      colors: ['#9fd8ff', '#3f79d8', '#68c7ff'],
      params: { line: 0.85, hatch: 0.3, milk: 0.6, clouds: 0.4, sheen: 0.3, drift: 2 },
    },
    thinWash: {
      about: 'A bare sketch with only a faint wispy wash and a barely there gloss.',
      params: { milk: 0.25, clouds: 0.2, sheen: 0.15, line: 1.1, hatch: 0.45 },
    },
  },
  build(fx) { milky(fx, false); },
  reduced(fx) { milky(fx, true); },
});
