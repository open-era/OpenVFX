import { defineEffect, keys, TAU, type Fx } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { castWeave, wovenFlame } from '../../shapes/light-woven-shadows.ts';

type Param = 'radius' | 'pitch' | 'thread' | 'turn' | 'flicker' | 'flameSize' | 'pins';

function project(fx: Fx<Param>, calm: boolean) {
  const { radius, pitch, thread, turn, flicker, flameSize, pins } = fx.p;
  const size = radius * Math.sqrt(fx.intensity);
  const phase = fx.rand.range(0, TAU);
  const depth = flicker * (calm ? 0.12 : 1);
  const bend = (u: number) => depth * (0.72 * Math.sin(TAU * u + phase) + 0.28 * Math.sin(3 * TAU * u));
  const flare = (u: number) => 1 + depth * (0.044 * Math.cos(3 * TAU * u + phase) + 0.024 * Math.sin(5 * TAU * u));
  const close = { size: keys([0, 1], [0.25, 0.87], [0.75, 0], [1, 0]) };
  fx.shape(castWeave, {
    name: 'shadows', size, close, color: 'primary', color2: 'secondary', color3: 'accent',
    p: { pitch, thread, turn, pins, bend, flare },
  });
  const lamp = size * flameSize;
  fx.shape(disc, {
    name: 'halo', size: u => lamp * 1.3 * flare(u), close,
    color: 'accent', color2: 'primary', alpha: fx.look.solid > 0 ? 1 : 0.5,
    p: { radius: 0.78, hole: -0.1 }, glow: 0.6,
  });
  fx.shape(wovenFlame, {
    name: 'flame', size: [lamp * 0.76, u => lamp * (1 + (flare(u) - 1) * 2.8)],
    color: 'primary', color2: 'secondary', color3: 'core', close, p: { lean: bend },
  });
  fx.sound('whoosh', { loop: true, pitch: 0.52, volume: 0.13 });
}

export default defineEffect({
  id: 'light.woven-shadows',
  title: 'Woven shadows',
  category: 'light',
  use: 'Place at the centre of a wicker lamp to cast a flickering lattice across a nearby wall.',
  find: {
    en: ['flickering light casting woven shadows', 'basket lantern', 'wicker shade', 'candle lattice'],
    zh: ['编织灯影', '竹编灯罩', '摇曳烛光', '交错光影'],
  },
  events: ['fire.burn'],
  timing: 'loop', duration: 3, release: 0.6,
  extent: 2.3, extentMax: 3.6,
  kind: 'lightcast', objects: [],
  params: {
    radius: { default: 2.3, min: 1.5, max: 3.6, about: 'Half-width of the projected light in units.' },
    pitch: { default: 3.6, min: 2.5, max: 7, about: 'Number of threads per radius near the light.' },
    thread: { default: 0.155, min: 0.07, max: 0.22, about: 'Shadow half-width as a fraction of the thread spacing.' },
    turn: { default: 0.58, min: -0.8, max: 0.8, about: 'Angle of the weave in radians.' },
    flicker: { default: 0.75, min: 0.1, max: 1, about: 'How far the flame and its shadows sway.' },
    flameSize: { default: 0.3, min: 0.14, max: 0.39, about: 'Flame height relative to the light pool.' },
    pins: { default: 0, min: 0, max: 1, about: 'Use woven shadows at 0 or pin shadows above halfway.' },
  },
  variants: {
    pinShadows: { about: 'A naked flickering flame throws rows of tiny pin shadows.', params: { pins: 1, turn: 0, pitch: 6, thread: 0.15, flicker: 1 } },
    wicker: { about: 'Wide wicker bands shade a slow lantern.', params: { pitch: 3, thread: 0.19, turn: -0.3 }, speed: 0.6 },
    gauze: { about: 'A fine straight gauze screens the light of a small flame.', params: { pitch: 7, turn: 0, thread: 0.075, flameSize: 0.16 } },
    sandWicker: {
      about: 'Wicker strips cast a slowly swaying lattice of warm shade across sunlit sand, with no flame in view.',
      colors: { primary: '#eccb86', secondary: '#966a3a', accent: '#fbe0a2' },
      parts: { flame: { off: true }, halo: { off: true } },
      params: { radius: 2.6, pitch: 3.1, thread: 0.22, turn: -0.42, flicker: 1 },
      speed: 0.7, glow: 0.35,
    },
    wickerFence: {
      about: 'Warm firelight dances through the gaps of a long, straight-woven wicker fence band.',
      colors: { primary: '#ffb04a', secondary: '#5a2a10', accent: '#ff6a22', core: '#fff1c4' },
      parts: { flame: { off: true }, halo: { off: true } },
      params: { radius: 2.7, pitch: 4.6, thread: 0.2, turn: 0, flicker: 1 },
      stretch: [1.45, 0.62],
      speed: 0.8, glow: 0.45,
    },
  },
  build(fx) { project(fx, false); },
  reduced(fx) { project(fx, true); },
});
