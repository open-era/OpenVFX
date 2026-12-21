import { defineEffect, fade, keys } from '../../core/index.ts';

export default defineEffect({
  id: 'ambient.floating-dust-speck-burst',
  title: 'Floating dust speck burst',
  category: 'ambient',
  use: 'Play at the point where a tap or a book opening shakes loose a pocket of dust that hangs in the air.',
  find: {
    en: ['floating dust speck burst', 'dust motes shaken loose', 'one shot airborne dust', 'fine dust scattering and drifting', 'dust off a book'],
    zh: ['浮尘迸散', '扬起的灰尘微粒', '抖落灰尘', '空中漂浮的尘埃', '翻书扬尘'],
  },
  events: ['hit.light'],
  timing: 'once',
  duration: 2.4,
  extent: 1.65,
  extentMax: 2.4,
  kind: 'motes',
  objects: [],
  params: {
    count: { default: 76, min: 38, max: 118, about: 'Number of grains shared between the outer spray and suspended dust.' },
    radius: { default: 1.25, min: 0.72, max: 1.72, about: 'How far the leading grains scatter before the air slows them.' },
    grainSize: { default: 0.076, min: 0.052, max: 0.105, about: 'Half-width of a typical nearby dust speck.' },
    brake: { default: 5.4, min: 3.4, max: 8, about: 'How quickly the initial outward puff slows to a hover.' },
    buoyancy: { default: 0.32, min: 0.08, max: 0.55, about: 'Upward acceleration of the fine dust in the rising air.' },
    flutter: { default: 0.09, min: 0.025, max: 0.18, about: 'Sideways wander as the suspended grains catch small air currents.' },
    linger: { default: 2.05, min: 1.35, max: 2.21, about: 'Seconds the last floating motes take to dwindle away.' },
  },
  variants: {
    book: {
      about: 'A close little puff of parchment dust for opening an old book.',
      colors: ['#d8ac6c', '#997659', '#ffedbc'], scale: 0.72,
      params: { radius: 0.86, count: 52, brake: 7.5, linger: 1.48 },
    },
    pollen: {
      about: 'Round yellow flecks float high and slowly apart when a flower is brushed.',
      colors: ['#ffcb48', '#d19127', '#ffffb0'], speed: 0.78,
      params: { grainSize: 0.102, buoyancy: 0.52, flutter: 0.16, brake: 3.6 },
    },
    chalk: {
      about: 'A broad, dense spray of fine chalk dust scatters from a clapped eraser.',
      colors: ['#e0edff', '#889bb8', '#ffffff'], speed: 1.22,
      params: { count: 114, radius: 1.68, grainSize: 0.061, buoyancy: 0.12, brake: 7 },
    },
    honeycomb: {
      about: 'Warm golden honey motes drift slowly upward as a sealed honeycomb opens.',
      colors: ['#ffa41f', '#a8570a', '#ffe38a'], speed: 0.72, glow: 1.4, scale: 0.95,
      params: { count: 58, radius: 1.05, grainSize: 0.1, buoyancy: 0.5, flutter: 0.13, brake: 4.2, linger: 2.18 },
    },
  },
  build(fx) {
    const { count, radius, grainSize, brake, buoyancy, flutter, linger } = fx.p;
    const grains = count * fx.intensity;
    const kick = radius * brake * Math.sqrt(fx.intensity);
    const size = grainSize * (fx.look.solid > 0 ? 0.78 : 1.38);

    // Couple the launch speed to air resistance so a quicker stop keeps the same spread.
    fx.sprites({
      name: 'outerDust', sprite: 'mote', count: grains * 0.32, emit: 0.055,
      speed: [kick * 0.47, kick], drag: brake, gravity: buoyancy * 0.42,
      wobble: { amp: flutter * 0.55, freq: 1.1 }, orbit: [-flutter * 3, flutter * 3],
      life: [linger * 0.32, linger * 0.69], size: [size * 0.7, size * 1.26],
      sizeOver: keys([0, 0.55], [0.12, 1], [0.54, 0.84], [1, 0]),
      color: 'secondary', alphaOver: fade(0.04, 0.5), glow: 0.12,
    });
    fx.sprites({
      name: 'fineDust', sprite: 'mote', count: grains * 0.48, at: 0.025, emit: 0.12,
      speed: [kick * 0.16, kick * 0.84], drag: brake, gravity: -buoyancy, wobble: { amp: flutter, freq: 0.73 },
      life: [linger * 0.73, linger], size: [size * 0.68, size * 1.12],
      sizeOver: keys([0, 0.32], [0.11, 1], [0.76, 0.94], [1, 0]),
      color: 'primary', alphaOver: fade(0.09, 0.74), glow: 0.2,
    });
    // Near flecks turn edge-on at different times rather than blinking in unison.
    fx.sprites({
      name: 'lint', sprite: 'mote', count: grains * 0.2, at: 0.06, emit: 0.095,
      speed: [kick * 0.23, kick * 0.73], drag: brake * 0.88, gravity: -buoyancy * 0.62, wobble: { amp: flutter * 1.2, freq: 0.54 },
      rot: [0, Math.PI], spin: [-2.2, 2.2],
      life: [linger * 0.61, linger * 0.94], size: [size * 0.85, size * 1.3], aspect: [1.08, 1.5],
      sizeOver: keys([0, 0.25], [0.14, 1], [0.72, 0.78], [1, 0]),
      color: 'accent', alphaOver: fade(0.12, 0.56), glow: 0.22,
      each(p) { p.alpha *= 0.78 + 0.22 * Math.cos(12 * p.u + 6.28 * p.r[0]); },
    });
    fx.sound('whoosh', { volume: 0.13, pitch: 1.35 });
  },
});
