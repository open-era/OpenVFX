import { clamp01, defineEffect, ease } from '../../core/index.ts';
import { mudBed, mudHandDent } from '../../shapes/mud-hand-dent.ts';

const DURATION = 3.1;
const unit = (x: number) => clamp01(x);
const smooth = (x: number) => ease.smooth(clamp01(x));

export default defineEffect({
  id: 'earth.mud-hand-dent',
  title: 'Glossy hand dent in mud',
  category: 'earth',
  use: 'Place on wet ground where a hand presses into mud and leaves a glossy hand-shaped dent that rebounds and slowly deepens.',
  find: {
    en: ['glossy dent deepening in mud', 'hand print sinking in mud', 'wet mud handprint rebounds', 'deepening palm print in mud', 'glossy mud depression'],
    zh: ['泥里的手印慢慢下陷', '湿泥手印回弹', '泥地上的光泽凹痕', '手形泥坑加深'],
  },
  events: ['hit.light'],
  timing: 'once',
  duration: DURATION,
  extent: 1.5,
  extentMax: 1.85,
  kind: 'deform',
  objects: ['mud'],
  params: {
    radius: { default: 1.05, min: 0.86, max: 1.24, about: 'Size of the hand print and the mud patch around it.' },
    depth: { default: 0.88, min: 0.5, max: 1.15, about: 'How deep the hand-shaped depression sinks at its fullest.' },
    rebound: { default: 0.8, min: 0.25, max: 1.1, about: 'Height of the raised mud lip that rebounds around the print.' },
    splay: { default: 1, min: 0.8, max: 1.22, about: 'How far the four fingers fan away from the palm.' },
    gloss: { default: 1, min: 0.45, max: 1.5, about: 'Strength and breadth of the glossy wet reflections.' },
    grain: { default: 1, min: 0.25, max: 1.5, about: 'Roughness of the mud edge and surface grain.' },
    wet: { default: 0.85, min: 0.3, max: 1.2, about: 'Sheen across the surrounding mud patch.' },
    sink: { default: 1.45, min: 0.8, max: 1.85, about: 'Seconds the depression takes to deepen after it rebounds.' },
  },
  variants: {
    wetClay: {
      about: 'Warm red clay takes a deep print with a tall, glossy lip.',
      colors: ['#b06a3d', '#4d2618', '#ffd08a', '#fff2d6'],
      params: { depth: 1.1, rebound: 1.05, gloss: 1.35, grain: 0.55, wet: 1.15, splay: 0.88 },
      speed: 0.9,
    },
    thickSilt: {
      about: 'Coarse dark silt swallows a shallow hand print slowly with little shine.',
      colors: ['#7a5b3e', '#2f2217', '#c99c66', '#e7d3ad'],
      params: { depth: 0.64, rebound: 0.42, gloss: 0.55, grain: 1.45, wet: 0.4, sink: 1.82, radius: 1.16 },
    },
    rainPuddle: {
      about: 'A pale rain puddle takes a wide quick print with sharp reflections.',
      colors: ['#8a9a86', '#33423f', '#d9fff4', '#f2fffb'],
      params: { depth: 0.6, rebound: 0.55, gloss: 1.5, grain: 0.35, wet: 1.2, sink: 0.95, splay: 1.2 },
      speed: 1.2,
    },
    quickPress: {
      about: 'A small hand presses and rebounds fast, then sinks quickly.',
      params: { radius: 0.88, depth: 0.78, rebound: 1.05, splay: 1.12, sink: 0.85 },
      speed: 1.35,
    },
  },
  build(fx) {
    const { radius, depth, rebound, splay, gloss, grain, wet, sink } = fx.p;
    const k = Math.sqrt(fx.intensity);
    const size = radius * k;
    const tilt = fx.rand.range(-0.28, 0.28);
    const salt = fx.rand.next();
    const px = fx.rand.range(-0.055, 0.055);
    const py = fx.rand.range(-0.045, 0.045);
    const t = (u: number) => u * DURATION;
    const press = (u: number) => ease.outCubic(unit(t(u) / 0.24));
    const reboundPulse = (u: number) => Math.sin(Math.PI * unit((t(u) - 0.24) / 0.46)) ** 1.35;
    const deepen = (u: number) => ease.inOut(unit((t(u) - 0.68) / sink));
    const lift = (u: number) => 1 - smooth((t(u) - (DURATION - 0.48)) / 0.42);
    const shapeScale = (u: number) => (0.48 + 0.52 * press(u)) * lift(u);
    const deepCurve = (u: number) => press(u) * (0.50 - 0.34 * reboundPulse(u) + 0.50 * deepen(u)) * depth;
    const rimCurve = (u: number) => press(u) * (1.0 + 0.36 * reboundPulse(u) - 0.55 * deepen(u)) * rebound;
    const glossCurve = (u: number) => press(u) * (0.62 + 0.38 * deepen(u)) * gloss;
    const heaveCurve = (u: number) => press(u) * (0.45 + 0.55 * reboundPulse(u)) * (1 - 0.5 * deepen(u));
    const rippleCurve = (u: number) => unit((t(u) - 0.2) / 0.8);

    fx.shape(mudBed, {
      name: 'mud', space: 'ground', dur: DURATION, rot: tilt * 0.65,
      size: u => size * 1.45 * shapeScale(u),
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      p: { heave: heaveCurve, wet, grain, salt, ripple: rippleCurve },
    });
    fx.shape(mudHandDent, {
      name: 'dent', space: 'ground', dur: DURATION, pos: [px, py], rot: tilt,
      size: u => size * shapeScale(u),
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      p: { deep: deepCurve, rebound: rimCurve, splay, gloss: 0, grain, shine: 0 },
    });
    fx.shape(mudHandDent, {
      name: 'gloss', space: 'ground', dur: DURATION, pos: [px, py], rot: tilt,
      size: u => size * shapeScale(u),
      color: 'accent', color2: 'core', color3: 'primary', glow: 0.12,
      p: { deep: deepCurve, rebound: rimCurve, splay, gloss: glossCurve, grain, shine: 1 },
    });
    fx.sound('splash', { at: 0.06, volume: 0.3, pitch: 0.68 });
    fx.sound('bubble', { at: 0.46, volume: 0.14, pitch: 0.8 });
  },
});
