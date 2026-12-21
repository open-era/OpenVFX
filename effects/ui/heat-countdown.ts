import { defineEffect, keys, TAU } from '../../core/index.ts';
import { heatDigit } from '../../shapes/heat-countdown.ts';

// Clockwise from the top bar, then the crossbar.
const masks = [63, 6, 91, 79, 102, 109, 125, 7, 127, 111];
type Controls = 'start' | 'radius' | 'width' | 'heat' | 'waves' | 'rise' | 'count' | 'rim';

export default defineEffect({
  id: 'ui.heat-countdown', category: 'ui', title: 'Heat-distorted countdown digits',
  use: 'Place on the launch pad for a countdown that ripples in the heat and signals zero after three seconds.',
  find: {
    en: ['heat distorted countdown digits', 'timer numbers bent by hot air', 'heat haze countdown', 'wavy digital launch timer', 'rippling countdown on the floor'],
    zh: ['热浪扭曲的倒计时数字', '热气折射计时器', '高温倒数', '发射台地面倒计时', '波动的电子数字'],
  },
  kind: 'glyph', objects: [], events: ['level.start'], elemental: true,
  timing: 'once', duration: 3.8, extent: 1.85, extentMax: 2.45,
  params: {
    start: { default: 3, min: 2, max: 9, about: 'Starting numeral, rounded to the nearest whole number.' },
    radius: { default: 1.5, min: 1, max: 2, about: 'Radius of the timer on the launch pad.' },
    width: { default: 0.105, min: 0.072, max: 0.135, about: 'Half thickness of each bevelled bar relative to the dial radius.' },
    heat: { default: 0.094, min: 0.025, max: 0.148, about: 'Sideways displacement of the numeral under refraction.' },
    waves: { default: 2.35, min: 1.25, max: 3.5, about: 'Number of heat ripples across the diameter.' },
    rise: { default: 1.15, min: 0.44, max: 1.9, about: 'Passing waves of hot air per second.' },
    count: { default: 86, min: 32, max: 156, about: 'Number of cinders released by the hot pad.' },
    rim: { default: 0.06, min: 0.032, max: 0.1, about: 'Width of the draining clock arc relative to its radius.' },
  },
  variants: {
    meltdown: { about: 'Heavy amber bars buckle rapidly in a shower of cinders.', colors: ['#ff751b', '#b92215', '#ffdf70'], params: { heat: 0.135, rise: 1.73, width: 0.13, count: 152 } },
    pilotLight: { about: 'A small blue timer wavers slowly just before ignition.', colors: ['#36cbff', '#3848bc', '#bbffff'], params: { radius: 1.06, heat: 0.047, waves: 1.5, rise: 0.57, count: 37 } },
    longFuse: { about: 'Nine thin numerals count off a long fuse inside a broad clock arc.', speed: 0.34, params: { start: 9, width: 0.078, rim: 0.096, waves: 3.1 } },
  },
  build(fx) {
    const { start, radius, width, heat, waves, rise, count, rim } = fx.p as Record<Controls, number>;
    const first = Math.round(start);
    const size = radius * Math.sqrt(fx.intensity);
    const phase = fx.rand.range(0, TAU);
    const calm = fx.reduced;
    const age = (u: number) => Math.min(first, first * u * fx.duration / 3);
    const pulse = (u: number) => Math.exp(-7 * (u * fx.duration * first / 3 - Math.floor(age(u))));
    const show = keys([0, 0.3], [0.037, 1], [0.887, 1], [0.937, 0.72], [0.973, 0]);
    const phaseAt = (u: number) => phase + TAU * u * fx.duration * rise * (calm ? 0.14 : 1);
    // The same shear travels across the hot infill and its cooler outer edge.
    for (const edge of [true, false]) {
      fx.shape(heatDigit, {
        name: edge ? 'bevel' : 'digits', space: 'ground',
        size: u => size * show(u) * (calm ? 1 : 1 + 0.062 * pulse(u)),
        color: edge ? 'secondary' : 'primary', color2: edge ? 'secondary' : 'primary', color3: edge ? 'primary' : 'accent',
        glow: edge ? 0.09 : 0.36,
        p: {
          mask: u => masks[first - Math.floor(age(u))]!, phase: phaseAt, waves,
          width: width * (edge ? 1.19 : 0.79), heat: calm ? heat * 0.32 : heat,
          pulse: calm ? 0 : pulse,
        },
      });
    }
    fx.ribbon({
      name: 'dial', space: 'ground', dur: 3, segments: 96,
      path: (s, u) => {
        const a = TAU * s;
        const r = size * (0.956 + (calm ? 0 : 0.12 * heat * Math.sin(6*a - phaseAt(3*u/fx.duration))));
        return [r * Math.sin(a), r * Math.cos(a)];
      },
      tail: u => u, head: 1, taper: () => 1, width: u => rim * size * Math.min(1, (1-u)*20),
      color: ['accent', 'primary', 'secondary', 'accent'], glow: 0.26,
    });
    for (const side of [-1, 1]) fx.sprites({
      name: 'cinders', sprite: 'mote', count: Math.round(count * fx.intensity / 2),
      from: { shape: 'disc', r: 0.16*size, at: [side*0.66*size, -0.23*size] },
      flight: { from3d: { shape: 'sphere', at: [side*0.66*size, 0.115*size, 0], r: 0.115*size }, dragZ: 0.5, flowZ: 0.14*size },
      emit: 3, life: [0.38, 0.68], speed: [0.03*size, 0.21*size], gravity: -3.1*size,
      size: [0.019*size, 0.045*size], sizeOver: keys([0, 0], [0.18, 1], [0.63, 0.75], [1, 0]),
      color: ['core', 'accent', 'primary'], glow: 0.67,
    });
    for (let i = 0; i < first; i++) fx.sound('pop', { at: 3*i/first, pitch: 0.87 + 0.41*i/first, volume: 0.23 });
    fx.signal('zero', 3);
    fx.sound('sparkle', { at: 3, pitch: 1.17, volume: 0.38 });
  },
});
