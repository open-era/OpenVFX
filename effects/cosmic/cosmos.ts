import { bump, defineEffect, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { cosmicMoon } from '../../shapes/cosmic-moon.ts';
import { solidRing } from '../../shapes/solid.ts';

type Params =
  | 'radius' | 'months' | 'phaseOffset' | 'libration' | 'rocking' | 'relief' | 'craterSize' | 'craters'
  | 'seas' | 'earthshine' | 'stars' | 'halo';

// The Moon's own radius inside its quad, leaving room for the rough edge and the gleam.
const SPHERE = 0.8;

/** Both versions share one builder; `calm` is the reduced-motion one: it rocks less and the stars hold still. */
function make(fx: Fx<Params>, calm: boolean): void {
  const R = fx.p.radius;
  const quad = R / SPHERE;
  const flat = fx.look.solid > 0;
  // Everything that stands shrinks away over the release: a fade would be a grey ghost in a flat style.
  const closing = { size: keys([0, 1], [0.7, 0]) };
  const moon = {
    radius: SPHERE, months: calm ? 1 : fx.p.months, phase: fx.p.phaseOffset, lib: fx.p.libration * (calm ? 0.35 : 1),
    rate: calm ? 1 : fx.p.rocking, relief: fx.p.relief, crater: fx.p.craterSize, craters: fx.p.craters, mare: fx.p.seas,
    earth: fx.p.earthshine, solid: flat ? 1 : 0,
  };

  // ---- Behind the Moon: a few stars that wink on and off. Their longest life is a third of the period, so a baked
  // loop closes exactly, and the Moon is drawn over them.
  fx.sprites({
    name: 'stars', sprite: 'flare', rate: calm ? fx.p.stars * 0.5 : fx.p.stars, life: [1, 2], from: { shape: 'disc', r: R * 1.8 },
    speed: 0, size: [0.07, 0.15], sizeOver: bump(0.5), alphaOver: bump(0.5), spin: calm ? 0 : [-0.6, 0.6],
    color: ['core', 'accent', 'secondary'], glow: 1, close: closing,
  });

  // ---- A halo: soft light in a glowing style, a thin ring round it in a flat one.
  if (fx.p.halo > 0) {
    if (flat) {
      fx.shape(solidRing, {
        name: 'halo', size: quad * 1.5, color: 'accent', color2: 'primary', glow: 0, close: closing,
        p: { radius: (R * 1.22) / (quad * 1.5), width: 0.035 * fx.p.halo },
      });
    } else {
      fx.shape(glow, {
        name: 'halo', size: R * 1.9, color: 'primary', color2: 'accent', glow: 1, alpha: 0.4 * fx.p.halo, close: { alpha: keys([0, 1], [0.8, 0]), size: closing.size },
        p: { radius: 1, power: 2.4 },
      });
    }
  }

  // ---- The Moon: face, seas and small craters, then the warm band along its terminator, then the named crater.
  fx.shape(cosmicMoon, {
    name: 'moon', size: quad, color: 'primary', color2: 'accent', color3: 'secondary', glow: 0.4, close: closing,
    p: { ...moon, part: 0 },
  });
  fx.shape(cosmicMoon, {
    name: 'twilight', size: quad, color: 'accent', color2: 'core', color3: 'secondary', glow: 0.5, close: closing,
    p: { ...moon, part: 2 },
  });
  fx.shape(cosmicMoon, {
    name: 'crater', size: quad, color: 'accent', color2: 'core', color3: 'secondary', glow: 0.3, close: closing,
    p: { ...moon, part: 1 },
  });

  fx.sound('sweep', { loop: true, volume: 0.2, pitch: 0.6 });
}

export default defineEffect({
  id: 'cosmic.cosmos',
  title: 'Rocking Moon',
  category: 'cosmic',
  kind: 'sky',
  objects: ['moon'],
  use: 'A Moon hangs in the sky and its face rocks through a month of phases, a crater at its edge tipping into view and out again: play it centred on the Moon and stop it when the scene ends.',
  find: {
    en: ['moon', 'lunar', 'moon phases', 'libration', 'crescent', 'night sky', 'full moon', 'crater', 'space', 'astronomy'],
    zh: ['月亮', '月相', '月球', '月牙', '满月', '夜空', '天平动', '陨石坑'],
  },
  events: ['objective'],
  timing: 'loop',
  duration: 6,
  release: 0.6,
  extent: 3,
  // At radius 2.4 the halo's quad reaches 1.9 x 2.4 units.
  extentMax: 4.7,
  source: 'cosmos/the-moon-nods',
  params: {
    radius: { default: 1.5, min: 0.6, max: 2.4, about: 'Radius of the Moon in units; 1.5 is a little more than a character tall.' },
    months: { default: 1, min: 1, max: 3, about: 'Whole months of phases every 6 s; 3 runs the phases through three times as fast. Rounded to a whole number.' },
    phaseOffset: { default: 0.1, min: 0, max: 1, about: 'Where in the month it starts, in turns: 0 a new Moon, 0.25 a first quarter, 0.5 full.' },
    libration: { default: 22, min: 0, max: 40, about: 'How far the Moon rocks, in degrees: the bigger it is, the more the edge craters tip in and out; 0 holds the face still.' },
    rocking: { default: 2, min: 1, max: 4, about: 'Rocking cycles every 6 s: 4 is a quick nodding. Rounded to a whole number.' },
    relief: { default: 1, min: 0, max: 2.5, about: 'Roughness of the Moon\'s edge where mountains rise on it; 0 is a clean circle.' },
    craterSize: { default: 1, min: 0.6, max: 1.6, about: 'Size of the named edge crater and of the small craters; 1.6 is bold, pitted ground.' },
    craters: { default: 1, min: 0, max: 2, about: 'How many small craters pit the face; 0 for none.' },
    seas: { default: 1, min: 0, max: 1.6, about: 'Strength of the dark seas on the face; 0 for none.' },
    earthshine: { default: 1, min: 0, max: 1.6, about: 'How much of the unlit side still shows; 0 leaves only the lit crescent.' },
    stars: { default: 5, min: 0, max: 12, about: 'Stars winking behind the Moon each second; 0 for none.' },
    halo: { default: 1, min: 0, max: 2, about: 'Brightness of the halo round the Moon (a ring in a flat style); 0 for none.' },
  },
  variants: {
    nodding: {
      about: 'A Moon that rocks hard and fast, tipping its edge craters in and out four times a month.',
      params: { libration: 36, rocking: 4, craterSize: 1.3 },
    },
    blood: {
      about: 'A dark red eclipse Moon with heavy seas and a faint halo, for an ominous night.',
      colors: ['#ff4a2a', '#a01410', '#ffb08a'], params: { seas: 1.5, earthshine: 1.4, halo: 0.6, relief: 1.6 },
    },
    crescent: {
      about: 'A small, still crescent in a pale cold light, for a quiet night sky.',
      colors: ['#dff0ff', '#7ea0d8', '#ffffff'], params: { radius: 0.9, libration: 6, rocking: 1, earthshine: 0, phaseOffset: 0.08, months: 1, stars: 8 },
    },
    harvest: {
      about: 'A big golden full Moon, bright and pitted, with a wide glow.',
      colors: ['#ffc65a', '#c77a1d', '#fff0b8'], params: { radius: 2, phaseOffset: 0.5, months: 1, libration: 16, halo: 1.8, craters: 1.6 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
