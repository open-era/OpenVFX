import { defineEffect, TAU } from '../../core/index.ts';
import type { Curve, Fx } from '../../core/index.ts';
import { balloonKnotSolid, balloonShadeSolid, balloonWrinkle, balloonWrinkleSolid } from '../../shapes/balloon-wrinkle.ts';

const duration = 4;
const release = 0.5;
type Params = 'radius' | 'folds' | 'crinkles' | 'depth' | 'sway' | 'slide' | 'sheen' | 'bend';

/** Both versions share one builder; `calm` is the reduced-motion one: the shade barely drifts. */
function balloon(fx: Fx<Params>, calm: boolean): void {
  const { radius, folds, crinkles, depth, sway, slide, sheen, bend } = fx.p;
  const span = radius * Math.sqrt(fx.intensity);
  const motion = calm ? 0.22 : 1;
  const ph = fx.rand.range(0, TAU);
  const salt = fx.rand.range(0, 20);
  // Every driver is periodic over the loop, so the last frame meets the first.
  const swayAt = (u: number): number => sway * motion * Math.sin(TAU * u + ph);
  const slideAt = (u: number): number => slide * motion * Math.sin(TAU * u + ph * 1.7 + 0.9);
  const shiftAt = (u: number): number => 0.40 * slide * motion * Math.sin(TAU * u + ph * 0.6 + 2.0);
  const p: Record<string, Curve> = {
    folds: Math.round(folds), crinkles: Math.round(crinkles), depth, bend, salt, sheen,
    sway: swayAt, slide: slideAt, shift: shiftAt,
  };
  // The balloon deflates to nothing over the release in every theme, so no ghost is left.
  const close = { size: (e: number): number => Math.max(0, 1 - e / 0.88) ** 2 };
  const base = { dur: duration, size: span, glow: 0, close, p };
  // The balloon body is a closed solid in space: a creased bulb and its tied knot sitting in the drawing's own
  // place (the 2D view draws their flat outline), so the lit three.js view sees a real wrinkled body. The crease,
  // glint and sheen passes below paint their moving shade over it in both views; Canvas 2D keeps the skin drawing
  // as the bulb mesh's fallback.
  const bulb = balloonWrinkleSolid({ folds: Math.round(folds), crinkles: Math.round(crinkles), depth, bend, salt });
  fx.mesh({
    name: 'balloon', geometry: bulb, size: span, dur: duration, close, variation: 0, alpha: 1, fallback: {
      shape: balloonWrinkle,
      spec: {
        name: 'balloon', dur: duration, size: span, glow: 0, close, p: { ...p, pass: 0 },
        color: 'primary', color2: 'secondary', color3: 'accent',
      },
    },
    color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.55, emissive: 0.12,
  });
  // The lower bulb carries the deeper secondary tint, matching the shade that gathers low on the skin.
  fx.mesh({
    name: 'balloon', geometry: balloonShadeSolid({ folds: Math.round(folds), crinkles: Math.round(crinkles), depth, bend, salt }),
    size: span, dur: duration, close, variation: 0, alpha: 0.85, fallback: 'none',
    color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.4, emissive: 0.08,
  });
  fx.mesh({
    name: 'balloon', geometry: balloonKnotSolid, size: span, dur: duration, close, variation: 0, fallback: 'none',
    color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.5, emissive: 0.1,
  });
  // The glossy sheen and ridge glints lie on the skin.
  fx.shape(balloonWrinkle, {
    ...base, name: 'sheen', color: 'accent', color2: 'primary', color3: 'core', p: { ...p, pass: 3 },
  });
  fx.shape(balloonWrinkle, {
    ...base, name: 'glints', color: 'core', color2: 'accent', color3: 'primary', p: { ...p, pass: 2 },
  });
  // The effect: shade that shifts inside the creases. It stays dark unless the game recolours it.
  fx.shape(balloonWrinkle, {
    ...base, name: 'shadows', color: fx.recoloured('shadows') ? 'accent' : 'dark', color2: 'secondary', color3: 'accent',
    p: { ...p, pass: 1 },
  });
  fx.sound('wind', { loop: true, volume: 0.1, pitch: 0.9 });
}

export default defineEffect({
  id: 'ambient.balloon-wrinkle-shadows',
  title: 'Balloon wrinkle shadows',
  category: 'ambient',
  use: 'Play over a latex balloon to show the creases on its surface with soft shade sliding inside each wrinkle as the light shifts.',
  find: {
    en: ['shifting shadows in balloon wrinkles', 'balloon crease shadows moving', 'wrinkled balloon surface shade', 'flexing balloon folds shadow'],
    zh: ['气球褶皱里移动的阴影', '气球表面皱纹阴影', '气球褶皱光影变化'],
  },
  events: ['ambient.dust'],
  timing: 'loop',
  duration,
  release,
  extent: 1.5,
  extentMax: 2.0,
  kind: 'shadow',
  objects: ['balloon'],
  params: {
    radius: { default: 1.55, min: 1.15, max: 2.05, about: 'Half-size of the balloon and its knot, in units.' },
    folds: { default: 5, min: 3, max: 8, about: 'Number of long wrinkles fanning out from the tied neck.' },
    crinkles: { default: 4, min: 2, max: 7, about: 'Number of cross crinkles bunched around the lower bulb.' },
    depth: { default: 0.72, min: 0.3, max: 1, about: 'How deeply the creases shade the balloon skin.' },
    sway: { default: 0.7, min: 0.15, max: 1, about: 'How far the light swings and drags the shade across the balloon.' },
    slide: { default: 0.7, min: 0.15, max: 1, about: 'How far the dark pockets travel along each wrinkle.' },
    sheen: { default: 0.65, min: 0.2, max: 1, about: 'Strength of the glossy highlights on the lit ridges.' },
    bend: { default: 0.5, min: 0.15, max: 1, about: 'How much the wrinkles curve and wander across the skin.' },
  },
  variants: {
    deflated: {
      about: 'A limp, deeply creased balloon slumps under many sagging folds with heavy shade.',
      scale: 0.86, colors: ['#ff9b6a', '#7a4b2a', '#fff0c8'],
      params: { folds: 8, crinkles: 7, depth: 1, bend: 1, sway: 0.45, slide: 0.5, sheen: 0.35, radius: 1.55 },
    },
    festival: {
      about: 'A taut glossy party balloon with few wrinkles, bright sheen and a quick swinging light.',
      speed: 1.4, colors: ['#ff4f9a', '#ffd24a', '#fff6c9'],
      params: { folds: 3, crinkles: 2, depth: 0.5, sway: 1, slide: 0.9, sheen: 1, bend: 0.25 },
    },
    slowDrift: {
      about: 'A big calm balloon where the shade drifts slowly and evenly across shallow wrinkles.',
      speed: 0.45, scale: 1.1, colors: ['#9ad8ff', '#3b5fa8', '#e8f7ff'],
      params: { folds: 6, crinkles: 3, depth: 0.6, sway: 0.5, slide: 0.4, sheen: 0.55, bend: 0.65 },
    },
    nightHush: {
      about: 'Dim low light pools deep shade in the creases while only a faint sheen grazes the ridges.',
      colors: ['#3a4c8a', '#131a38', '#7a6cff'],
      params: { depth: 0.95, sheen: 0.25, sway: 0.35, slide: 0.85, folds: 5, crinkles: 5 },
    },
  },
  build(fx) { balloon(fx, false); },
  reduced(fx) { balloon(fx, true); },
});
