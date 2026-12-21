import { defineEffect, fade, keys } from '../../core/index.ts';
import { facePaintDepth, facePaintFloor } from '../../shapes/ambient-face-paint-fade-depth.ts';

// The painted portrait stands upright on a floor that passes through the effect origin: its oval chin sits 0.895 of
// the quad's half-height below the quad's centre, so lifting the quad by that share of its size rests the face on
// its foot at y = 0 and it rises from (and sinks back into) that floor contact. The effect's centre rises with the
// default lift, so the 2D projection of the face sits exactly where it did.
const FOOT = 0.895;
const CENTER_Y = FOOT * 1.5;

export default defineEffect({
  id: 'ambient.face-paint-fade',
  title: 'Face paint fading to grey',
  category: 'ambient',
  use: 'Centre on a portrait when a heavy blow breaks a spell and the colour drains from the painted face as its eyes close.',
  find: {
    en: ['painted face losing color', 'face paint fading to grey', 'portrait draining of colour', 'desaturating mask', 'fading makeup'],
    zh: ['彩绘脸庞褪色', '脸谱变灰', '面部彩绘失去色彩', '肖像褪色', '妆容褪色'],
  },
  events: ['hit.heavy'],
  timing: 'once',
  duration: 2.4,
  center: [0, CENTER_Y],
  extent: 1.75,
  extentMax: 2.35,
  kind: 'sweep',
  objects: ['portrait', 'features'],
  params: {
    radius: { default: 1.5, min: 0.9, max: 2, about: 'Half size of the painted portrait in world units.' },
    breadth: { default: 1, min: 0.78, max: 1.23, about: 'Width of the face from temple to temple relative to its height.' },
    brush: { default: 1, min: 0.68, max: 1.32, about: 'Thickness of the eye paint, cheek strokes and forehead lozenge.' },
    eyes: { default: 1, min: 0.52, max: 1.35, about: 'How wide the eyes open before the colour drains.' },
    slope: { default: 0.38, min: -0.95, max: 0.95, about: 'Slant of the bleaching wave across the face.' },
    roughness: { default: 0.13, min: 0.025, max: 0.33, about: 'Depth of the ragged edge left by the receding paint.' },
    drain: { default: 0.54, min: 0.34, max: 0.66, about: 'Fraction of the play spent draining the colour before the grey portrait holds.' },
  },
  variants: {
    porcelain: { about: 'A slim porcelain face with fine cobalt stripes fades slowly for a quiet farewell.',
      colors: ['#197ebe', '#362885', '#d94b62', '#fff4dc'], speed: 0.8, params: { breadth: 0.83, brush: 0.72, slope: -0.68, drain: 0.65 } },
    wildfire: { about: 'A broad vermilion mask loses its gold flames quickly when a fire charm expires.',
      colors: ['#f23819', '#802042', '#ffbd22', '#ffe6ae'], params: { breadth: 1.17, brush: 1.28, roughness: 0.3, drain: 0.36 } },
    twilight: { about: 'A small violet portrait with sleepy eyes turns to ash for a fading dream.',
      colors: ['#ac58ff', '#502d99', '#69ede1', '#eedfff'], params: { eyes: 0.55, radius: 1.08, slope: -0.12, roughness: 0.04 } },
  },
  build(fx) {
    const { radius, breadth, brush, eyes, slope, roughness, drain } = fx.p as Record<'radius' | 'breadth' | 'brush' | 'eyes' | 'slope' | 'roughness' | 'drain', number>;
    const calm = fx.reduced === true;
    const r = radius * Math.sqrt(fx.intensity);
    const height = keys([0, r*0.74], [0.07, r], [0.76, r], [0.82, r*0.91], [0.9, r*0.24], [0.94, 0]);
    const front = keys([0.1, 1.42], [0.1 + drain*0.56, 0.26], [0.1 + drain, -1.42]);
    const grief = keys([0.12, 0], [0.12 + drain*0.55, 0.24], [0.12 + drain*0.86, 1]);
    const shared = { front, grief, tilt: slope, width: breadth, band: brush, rough: roughness, eyes, grain: fx.rand.range(-1, 1) };
    // Keep the chin planted and contract the whole profile, including its depth, as the colour drains.
    const lift = (depth: number) => (u: number): [number, number, number] => [0, FOOT * height(u), depth * height(u)];
    // The floor contact mark grows and shrinks with the portrait: spilled pigment and the mask's cast shadow below it.
    const poolW = keys([0, r*0.42], [0.07, r*0.92], [0.76, r*0.92], [0.82, r*0.84], [0.9, r*0.22], [0.94, 0]);
    const poolH = keys([0, r*0.16], [0.07, r*0.34], [0.76, r*0.34], [0.82, r*0.31], [0.9, r*0.08], [0.94, 0]);
    fx.shape(facePaintFloor, {
      name: 'portrait', space: 'ground', pos: [0, 0], size: [(u: number) => poolW(u) * breadth, poolH], glow: 0,
      color: 'secondary', color2: 'primary', color3: 'accent',
      p: { front, tilt: slope, rough: roughness, band: brush },
    });
    // The temples roll back from the painted face; the recessed sections carry no duplicate features.
    for (let i = 8; i >= 0; i--) {
      const back = i / 8;
      const span = Math.sqrt(1 - 0.7 * back * back);
      fx.shape(facePaintDepth, {
        name: 'portrait', facing: 'upright', pos: lift(0.08 - back * 0.48), dur: 2.4,
        size: [u => height(u) * span, u => height(u) * (1 - 0.24 * back * back)],
        color: 'core', color2: 'primary', color3: 'secondary', glow: 0,
        p: { ...shared, pass: 0, back },
      });
    }
    fx.shape(facePaintDepth, {
      name: 'pigment', facing: 'upright', pos: lift(0.089), dur: 2.4, size: height, color: 'secondary', color2: 'primary', color3: 'accent', glow: 0,
      p: { ...shared, pass: 1 },
    });
    fx.shape(facePaintDepth, {
      name: 'features', facing: 'upright', pos: lift(0.106), dur: 2.4, size: height, color: 'secondary', color2: 'core', color3: 'accent', glow: 0,
      p: { ...shared, pass: 2 },
    });
    // Drained pigment flecks lift off the mask and drift down through the air around it: born across the thickness of
    // the face in 3D, falling with the scene's gravity and blown by its wind, toward the pool on the floor.
    fx.field({
      name: 'pigment', sprite: 'mote', at: 0.18,
      emit: Math.min(1.1, 2.4 * drain * 0.85),
      count: Math.max(1, Math.round(72 * fx.intensity)),
      life: [0.45, 0.85],
      from3d: { shape: 'box', at: [0, 0.95 * r, 0], w: 1.36 * r, h: 1.2 * r, d: 0.6 * r },
      dir: -Math.PI / 2, spread: 1.5, tilt: 0.42,
      speed: [0.05 * r, 0.3 * r], drag: 1.5, dragZ: 1.1,
      gravity: 0.4 * r * (calm ? 0.6 : 1),
      flow: { strength: (calm ? 0.05 : 0.1) * r, scale: 0.55, scroll: 1.2, z: (calm ? 0.07 : 0.14) * r },
      size: [0.05 * r, 0.105 * r],
      sizeOver: keys([0, 0], [0.14, 1], [0.72, 0.8], [1, 0]),
      alphaOver: fade(0.08, calm ? 0.24 : 0.42),
      color: ['accent', 'primary', 'secondary'], glow: 0.28,
    });
    fx.sound('whoosh', { at: 2.4 * (0.1 + drain * 0.38) });
  },
});
