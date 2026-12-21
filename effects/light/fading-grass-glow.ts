import { defineEffect, fade, keys, TAU } from '../../core/index.ts';
import { meadowLight } from '../../shapes/fading-grass-glow.ts';
import { disc } from '../../shapes/basic.ts';

export default defineEffect({
  id: 'light.fading-grass-glow',
  title: 'Warm light fading in grass',
  category: 'light',
  use: 'Place at the foot of a meadow pickup as its last glimmer sinks into the grass.',
  find: {
    en: ['fading warm light in grass', 'meadow afterglow', 'golden light between grass blades'],
    zh: ['草丛中渐暗的暖光', '草地余晖', '草叶间消散的金光'],
  },
  events: ['pickup.item'],
  timing: 'once',
  duration: 2,
  extent: 1.85,
  center: [0, 0.55],
  extentMax: 2.35,
  kind: 'glow',
  objects: ['grass'],
  params: {
    radius: { default: 1.55, min: 1, max: 2, about: 'Radius of the pool of light.' },
    focus: { default: 0.13, min: 0.06, max: 0.22, about: 'Fraction of the pool occupied by its bright centre.' },
    linger: { default: 0.23, min: 0.09, max: 0.48, about: 'Fraction of the play before the light starts to recede.' },
    blades: { default: 24, min: 14, max: 34, about: 'Number of grass blades framing the glow.' },
    height: { default: 1.1, min: 0.72, max: 1.5, about: 'Length of the tallest blades.' },
    spread: { default: 1.15, min: 0.75, max: 1.5, about: 'Distance from the light to the outer roots.' },
    motes: { default: 14, min: 5, max: 25, about: 'Number of floating flecks of pollen.' },
    cooling: { default: 0, min: 0, max: 1, about: 'How far the light shifts to the secondary hue, 0 for none.' },
  },
  variants: {
    blueHour: {
      about: 'Warm amber light fades to blue as evening settles over the meadow.',
      colors: { gold: '#ffad37', primary: '#ffbd60', secondary: '#3279ff', good: '#1852ae', accent: '#52c5ff', core: '#fff8cc' },
      params: { cooling: 1, linger: 0.42, height: 0.78, motes: 6 },
      speed: 0.82,
    },
    fireflies: {
      about: 'A swarm of lime fireflies lights up tall reeds in a marsh.',
      colors: ['#ddff4a', '#0e754d', '#9ffc61'],
      params: { radius: 1.05, height: 1.45, motes: 25, focus: 0.07 },
    },
    frost: {
      about: 'A broad white glimmer fades quickly over a sparse patch of frozen grass.',
      colors: ['#b9f9ff', '#7873de', '#9dcfff'],
      parts: { pollen: { off: true } },
      params: { blades: 14, spread: 1.45, focus: 0.2 },
      speed: 1.45,
    },
    warmMound: {
      about: 'A warm golden mound of light shrinks inward and fades away.',
      colors: { gold: '#ffae38', primary: '#ff9626', secondary: '#c85a10', good: '#9a3e08', accent: '#ffd275', core: '#fff6d6' },
      parts: { grass: { off: true }, pollen: { off: true } },
      params: { radius: 1.75, focus: 0.18, linger: 0.15, cooling: 0.25 },
    },
    orangeToViolet: {
      about: 'An orange pool of light shifts to violet as it fades.',
      colors: { gold: '#ff7b1c', primary: '#ff943d', secondary: '#7e2eff', good: '#4d18b8', accent: '#b76eff', core: '#fff1d6' },
      parts: { grass: { off: true } },
      params: { cooling: 1, radius: 1.65, linger: 0.28, motes: 8 },
      speed: 0.9,
    },
    pressedGrass: {
      about: 'A warm golden light fades slowly over a dense mat of grass pressed flat to the ground.',
      colors: { gold: '#ffb648', primary: '#ffd67d', secondary: '#3f8a2e', good: '#1d4a1b', accent: '#9fe060', core: '#fff6cf' },
      parts: { grass: { stretch: [1.35, 0.24], offset: [0, -0.05] }, glow: { offset: [0, -0.05] } },
      params: { blades: 34, height: 1.2, spread: 1.32, radius: 1.65, focus: 0.16, linger: 0.34, motes: 10 },
      speed: 0.88,
    },
    deepBlueReeds: {
      about: 'Tall blue reeds sway and dim to dark navy around a fading pale-blue glow.',
      colors: { gold: '#5d8ade', primary: '#3660b8', secondary: '#123788', good: '#061a47', accent: '#7ba7ee', core: '#cfe2ff' },
      params: { cooling: 1, height: 1.46, blades: 32, spread: 1.3, radius: 1.55, focus: 0.11, linger: 0.34, motes: 8 },
      glow: 0.85,
      speed: 0.78,
    },
    windowLight: {
      about: 'A slanted patch of warm window light spills across a patch of grass and slowly fades.',
      colors: { gold: '#ffbe52', primary: '#ffd98a', secondary: '#2f6b2a', good: '#23501d', accent: '#b9e07a', core: '#fff6dc' },
      parts: { glow: { stretch: [1.8, 0.55], rotation: -0.35, offset: [0.05, 0.02] } },
      params: { radius: 1.55, focus: 0.16, linger: 0.38, blades: 32, height: 0.92, spread: 1.48, motes: 8 },
      speed: 0.85,
    },
  },
  build(fx) {
    const p = fx.p;
    const k = Math.sqrt(fx.intensity);
    const flat = fx.look.solid > 0;
    const light = keys([0, 0.12], [0.08, 1], [p.linger, 0.97], [0.7, 0.4], [0.96, 0]);
    const cool = keys([0, 0], [0.14, 0], [0.59, p.cooling], [1, p.cooling]);
    const grass = (near: boolean) => {
      const count = Math.round(p.blades * (near ? 0.42 : 0.58));
      for (let i = 0; i < count; ++i) {
        const side = 2 * (i + fx.rand.range(0.15, 0.85)) / count - 1;
        const x = side * p.spread;
        const y = 0.14 * side * side - (near ? 0.12 : 0);
        const height = p.height * fx.rand.range(0.57, 1) * (near ? 0.6 + 0.27 * Math.abs(side) : 1.14);
        const lean = 0.28 * side + fx.rand.range(-0.32, 0.32);
        const phase = fx.rand.range(0, TAU);
        const width = fx.rand.range(0.16, 0.23);
        const last = fx.rand.range(0.76, 0.9);
        const show = keys([0, 0.01], [0.09, 1], [0.49, 0.94], [last, 0]);
        fx.ribbon({
          name: 'grass', dur: 1.9, segments: 7, alpha: u => Math.min(1, 3 * show(u)),
          path: (s, u) => {
            const bend = lean + 0.08 * Math.sin(phase + TAU * u);
            const t = s * (0.48 + 0.52 * show(u));
            return [k * (x + bend * t * t), k * (y + height * t)];
          },
          width: u => width * k * show(u),
          taper: s => 1 - s * s,
          color: near ? ['secondary', 'accent', 'good', 'good'] : ['accent', 'primary', 'good', 'gold'],
          glow: 0,
        });
      }
    };
    fx.shape(disc, {
      name: 'grass', dur: 2, size: [u => 1.42 * p.spread * k * (flat ? 1 : 0.52 + 0.48 * light(u)), 0.18 * k],
      color: 'secondary', color2: 'good', alpha: keys([0, 0], [0.08, 1], [0.47, 1], [0.92, 0]),
      glow: 0, p: { hole: -0.2, bloom: 0 },
    });
    grass(false);
    const span = (u: number) => p.radius * k * (flat ? 0.85 * light(u) : 0.48 + 0.52 * light(u));
    fx.shape(meadowLight, {
      name: 'glow', dur: 2, pos: u => [0, k * (0.26 + 0.24 * light(u))],
      size: [span, u => 0.79 * span(u)], color: 'gold', color2: 'secondary', color3: 'core',
      glow: 0.65, alpha: flat ? 1 : light, p: { cool, focus: p.focus },
    });
    fx.light({ name: 'glow', dur: 2, radius: p.radius * k, color: 'gold', intensity: u => light(u) * k });
    grass(true);
    fx.sprites({
      name: 'pollen', sprite: 'mote', at: 0.1, count: p.motes * fx.intensity, emit: 0.66,
      from: { shape: 'box', at: [0, 0.57 * k], w: 1.6 * k, h: 0.54 * k },
      life: [0.58, 1.08], gravity: -1.1 * k, drag: 0.6, speed: [0.08, 0.32],
      size: [0.05 * k, 0.105 * k], sizeOver: fade(0.14, 0.62),
      color: ['core', 'gold', 'accent'], glow: 0.9,
    });
    fx.sound('sparkle', { volume: 0.22, pitch: 0.83 });
  },
});
