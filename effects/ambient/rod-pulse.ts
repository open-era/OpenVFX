import { defineEffect, keys, pulse, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { rodPulseLine, rodPulseTarget } from '../../shapes/rod-pulse.ts';

type Params = 'radius' | 'width' | 'beats' | 'swell' | 'arc' | 'size' | 'girth' | 'tilt' | 'spider';

function mark(fx: Fx<Params>, calm: boolean) {
  const p = fx.p;
  const flat = fx.look.solid > 0;
  const phase = fx.rand.angle();
  const cycle = pulse(calm ? 1 : Math.round(p.beats));
  const beat = (u: number) => calm ? 0.45 + 0.12 * cycle(u) : cycle(u);
  const close = { size: keys([0, 1], [0.18, 0.93], [0.55, 0.38], [0.8, 0]) };
  for (const slice of [-0.045, -0.015, 0.015, 0.045]) {
    fx.shape(rodPulseTarget, {
      name: 'target', facing: 'upright',
      pos: [0, 0, slice * p.radius * p.size * p.girth],
      size: p.radius * p.size, rot: p.tilt, close,
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      p: { spider: Math.round(p.spider), girth: p.girth, sheen: beat },
    });
  }
  for (const echo of [false, true]) {
    // The reflected arcs trail the crest rather than breathing in lockstep with it.
    const crest = (u: number) => beat(u - (echo ? 0.15 / Math.round(p.beats) : 0));
    fx.shape(rodPulseLine, {
      name: echo ? 'reflection' : 'ring',
      facing: echo ? [-0.28, 0.56, 0.78] : [0.22, 0.64, 0.74],
      pos: [0, 0, echo ? 0.04 : 0],
      close,
      size: u => p.radius * 1.25 * (1 + p.swell * (0.75 * beat(u) + 0.25 * crest(u)) + (echo ? 0.062 + 2.32 * p.width : 0)),
      color: echo ? 'secondary' : 'primary', color2: echo ? 'primary' : 'accent',
      glow: 0.38, alpha: flat ? 1 : u => (echo ? 0.19 : 0.29) + 0.33 * crest(u),
      p: {
        phase: u => phase + (calm ? 0 : 0.26 * Math.sin(TAU * u)),
        echo: echo ? 1 : 0, arc: p.arc,
        width: u => p.width * Math.sqrt(fx.intensity) * (echo ? (flat ? 0.78 : 0.54) : 1) * (0.94 + 0.46 * crest(u)),
      },
    });
  }
  fx.sound('sparkle', { volume: 0.12, pitch: 0.74 });
}

export default defineEffect({
  id: 'ambient.rod-pulse',
  title: 'Faint pulsing ring around a rod',
  category: 'ambient',
  use: 'Centre this quiet selection pulse on a collectible rod and stop it when the player picks it up.',
  find: {
    en: ['faint pulsing ring around rod', 'rod highlight', 'breathing ring', 'wand selection halo'],
    zh: ['杆子周围的微弱脉冲光环', '法杖高亮', '呼吸光圈'],
  },
  events: ['ui.target'],
  timing: 'sustained', duration: 3, release: 0.46,
  extent: 1.66, extentMax: 2.32,
  kind: 'rings', objects: ['target'],
  params: {
    radius: { default: 1.1, min: 0.78, max: 1.45, about: 'Resting radius of the ring in units.' },
    width: { default: 0.036, min: 0.022, max: 0.061, about: 'Weight of the halo and its two reflections.' },
    beats: { default: 2, min: 1, max: 4, about: 'Number of pulses in three seconds, rounded to whole beats.' },
    swell: { default: 0.13, min: 0.04, max: 0.23, about: 'Fraction of the radius added at the pulse crest.' },
    arc: { default: 0.35, min: 0.12, max: 0.83, about: 'How far the reflected crescents wrap around the rim.' },
    size: { default: 0.86, min: 0.58, max: 0.99, about: 'Size of the subject relative to the resting ring.' },
    girth: { default: 1, min: 0.72, max: 1.44, about: 'Thickness of the shaft or spider legs and abdomen.' },
    tilt: { default: -0.31, min: -1.15, max: 1.15, about: 'Turn the enclosed subject in radians.' },
    spider: { default: 0, min: 0, max: 1, about: 'Use a spider instead of the rod at half or above; 0 keeps the rod.' },
  },
  variants: {
    spider: {
      about: 'Mark a spider with a faint green pulsing ring while it waits for prey.',
      params: { spider: 1, tilt: 0, size: 0.88, swell: 0.09 }, colors: ['#49b790', '#8962a7', '#beff83'],
    },
    beacon: {
      about: 'Use a wide amber ring and fast beats for a quest item.',
      params: { width: 0.055, beats: 4, arc: 0.75, tilt: 0.48 }, colors: ['#ffa635', '#a94128', '#fff0a3'],
    },
    bare: {
      about: 'Place a slow blue pulse over an object the game already draws.',
      objects: false, params: { beats: 1, swell: 0.2, arc: 0.62 }, colors: ['#549aff', '#835de6', '#84ffff'],
    },
    reel: {
      about: 'Pulse a tight warm brass halo around a reel handle the game draws.',
      objects: false, glow: 3.5, intensity: 2.2, brightness: 1.2, saturation: 1.5,
      params: { radius: 0.78, width: 0.061, beats: 4, swell: 0.23, arc: 0.6 },
      colors: ['#ffb81f', '#ff8a00', '#ffee99'],
    },
    silverCollar: {
      about: 'Pulse a narrow silver collar of light around a bottle neck.',
      objects: false, glow: 2.2, intensity: 1.3, brightness: 1.1, saturation: 0.45, blend: 'normal',
      params: { radius: 0.78, width: 0.032, beats: 3, swell: 0.1, arc: 0.55 },
      colors: ['#c6d0dc', '#7e8da0', '#ffffff'],
    },
  },
  build: fx => mark(fx, false),
  reduced: fx => mark(fx, true),
});
