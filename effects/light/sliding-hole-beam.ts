import { defineEffect, keys } from '../../core/index.ts';
import type { Role } from '../../core/index.ts';
import { slidingHoleOptics } from '../../shapes/sliding-hole-beam.ts';

export default defineEffect({
  id: 'light.sliding-hole-beam',
  title: 'Beam tilting as the hole slides',
  category: 'light',
  use: 'Place on an optical bench or puzzle wall where a lamp shines through a carriage hole that slides sideways, tilting the beam while a bank of fixed louvers pivots in place.',
  find: {
    en: ['beam tilting as hole slides', 'sliding aperture tilting beam', 'pivoting louvers redirecting beam', 'lamp beam through moving slot', 'tilting light shaft with turning slats'],
    zh: ['孔滑动光束偏转', '滑孔光束倾斜', '百叶原地转动折光', '移动光孔与倾斜光束', '滑动的孔与倾斜的光束'],
  },
  events: ['charge.gather', 'ui.target'],
  timing: 'loop',
  duration: 3,
  release: 0.4,
  attack: 0,
  extent: 2.7,
  extentMax: 3.5,
  kind: 'lightcast',
  objects: ['aperture', 'louvers'],
  elemental: true,
  params: {
    reach: { default: 2.7, min: 1.9, max: 3.5, about: 'Half-size of the rig in world units.' },
    slide: { default: 0.32, min: 0.16, max: 0.38, about: 'How far the opening slides to either side, as a share of the reach.' },
    opening: { default: 0.10, min: 0.07, max: 0.13, about: 'Radius of the hole in the sliding carriage, as a share of the reach.' },
    spread: { default: 0.22, min: 0.12, max: 0.28, about: 'How wide the light fans out above the hole, as a share of the reach per unit of beam length.' },
    slats: { default: 5, min: 3, max: 7, about: 'Number of louver blades in the fixed bank.' },
    pivot: { default: 1, min: 0.35, max: 1.5, about: 'How far the louver blades turn with the beam: 1 follows its tilt, smaller stays closer to upright, larger over-turns.' },
    glint: { default: 0.7, min: 0.2, max: 1.0, about: 'Size and strength of the sparkles on the carriage ends, the lamp and the axle ends.' },
  },
  variants: {
    sunSweep: {
      about: 'A slow warm beam swings through a wide three-blade shutter whose rims glow gold.',
      colors: ['#ffc061', '#a34d29', '#ffe9a8', '#fff8d6'],
      params: { slide: 0.37, opening: 0.125, spread: 0.26, slats: 3, pivot: 0.85, glint: 0.8 },
      speed: 0.72,
    },
    scanBar: {
      about: 'A quick cool beam flicks across seven fine cyan blades that tilt sharply with it.',
      colors: ['#29d6ff', '#2f3fa8', '#62ffe4', '#e6ffff'],
      params: { slide: 0.22, opening: 0.08, spread: 0.13, slats: 7, pivot: 1.45, glint: 0.55 },
      speed: 1.45,
    },
    heavyShutter: {
      about: 'A broad deep-amber beam creeps across four heavy blades that barely turn.',
      colors: ['#ff9b3d', '#7b2418', '#ffd36b', '#fff1c9'],
      params: { slide: 0.38, opening: 0.13, spread: 0.2, slats: 4, pivot: 0.4, glint: 1.0 },
      speed: 0.7, scale: 0.9,
    },
  },
  build(fx) {
    const { reach, slide, opening, spread, slats, pivot, glint } = fx.p;
    const phase = fx.rand.angle();
    const calm = fx.reduced ? 1 : 0;
    const close = keys([0, 1], [0.42, 0]);
    const p = { count: Math.round(slats), slide, opening, spread, pivot, glint, phase, calm };
    const draw = (pass: number, name: string, color: Role, color2: Role, color3: Role, glow: number, z: number, alpha = 1) => {
      fx.shape(slidingHoleOptics, {
        name, space: 'ground', pos: [0, 0, z], dur: fx.duration, size: reach, alpha, color, color2, color3, glow,
        close: { size: close }, p: { ...p, pass },
      });
    };
    // Build the optical bench flat on the floor with raised beam layers, thick carriage wall, and pivoting louver blades.
    for (const [z, alpha] of [[0.14, 0.36], [0.22, 0.56], [0.3, 0.36]] as const) {
      draw(0, 'beam', 'primary', 'secondary', 'core', 0.45, z, alpha);
    }
    for (let i = 0; i < 6; i++) {
      draw(1, 'aperture', 'secondary', 'primary', 'accent', 0, 0.04 + i * 0.075);
    }
    for (let i = 0; i < 5; i++) {
      draw(2, 'louvers', 'accent', 'secondary', 'primary', 0, 0.04 + i * 0.09);
    }
    draw(3, 'glints', 'core', 'accent', 'primary', 0.65, 0.45);
    fx.sound('sweep', { loop: false, pitch: 0.9, volume: 0.24 });
    fx.sound('hum', { loop: true, pitch: 0.7, volume: 0.12 });
  },
});
