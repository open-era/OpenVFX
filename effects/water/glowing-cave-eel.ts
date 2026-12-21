import { defineEffect, keys } from '../../core/index.ts';
import { caveBasin, eelLight, eelWake, grottoEel } from '../../shapes/glowing-cave-eel.ts';

export default defineEffect({
  id: 'water.glowing-cave-eel',
  title: 'Glowing cave eel',
  category: 'water',
  use: 'Place at the centre of a cave pool where a luminous eel stirs the surface with each tail beat.',
  find: {
    en: ['glowing eel rippling cave water', 'bioluminescent eel', 'underground pool ripples', 'swimming cave fish', 'luminous eel wake'],
    zh: ['发光鳗鱼游过洞穴水潭', '鳗鱼激起水波', '洞穴发光鱼', '地下水潭涟漪'],
  },
  events: ['water.splash'],
  timing: 'loop', duration: 3, release: 0.62, elemental: true,
  extent: 2.65, extentMax: 3.45,
  kind: 'rings', objects: ['basin', 'eel'],
  params: {
    radius: { default: 2.55, min: 1.8, max: 3.35, about: 'Half span of the pool and its swimmer.' },
    depth: { default: 0.66, min: 0.56, max: 0.82, about: 'Front to back reach of the stone basin relative to its width.' },
    bend: { default: 0.26, min: 0.15, max: 0.32, about: 'Sideways flex of the tail through each stroke.' },
    girth: { default: 0.09, min: 0.069, max: 0.115, about: 'Thickness of the eel at its shoulders.' },
    beats: { default: 2, min: 1, max: 3, about: 'Whole swimming strokes per cycle.' },
    waves: { default: 3, min: 2, max: 4, about: 'Number of ripple crests following each end of the eel.' },
    spread: { default: 0.36, min: 0.23, max: 0.44, about: 'Distance a ripple travels before it dissipates.' },
    reach: { default: 0.26, min: 0.16, max: 0.36, about: 'Distance the light penetrates the water beside the eel.' },
    spots: { default: 11, min: 6, max: 16, about: 'Number of light organs along the flank.' },
  },
  variants: {
    lantern: { about: 'A broad golden eel lights up a still grotto.', colors: ['#ffbd41', '#562764', '#ff885f', '#fff9ac'], params: { girth: 0.115, reach: 0.36, beats: 1, waves: 2 } },
    dart: { about: 'A slender green eel beats its tail rapidly in shallow water.', colors: ['#4bf9aa', '#15477b', '#50b8ff', '#e7ffad'], params: { girth: 0.07, beats: 3, waves: 4, bend: 0.3, depth: 0.58 } },
    openWater: { about: 'A pale eel with widely spaced markings swims without the stone bank.', parts: { basin: { off: true } }, params: { spots: 6, spread: 0.44, bend: 0.19 }, colors: ['#75eaff', '#315cce', '#b6aaff'] },
  },
  build(fx) {
    const { radius, depth, bend, girth, beats, waves, spread, reach, spots } = fx.p as
      Record<'radius' | 'depth' | 'bend' | 'girth' | 'beats' | 'waves' | 'spread' | 'reach' | 'spots', number>;
    const seed = fx.rand.next() * Math.PI * 2;
    const calm = fx.reduced ? 1 : 0;
    const phase = (u: number) => seed + (calm ? 0.15 * Math.sin(2 * Math.PI * u) : Math.round(beats) * 2 * Math.PI * u);
    const size = radius * Math.sqrt(fx.intensity);
    const plane = {
      space: 'ground' as const, dur: fx.duration, size,
      close: { size: keys([0, 1], [0.2, 0.93], [0.76, 0]) },
    };
    fx.shape(caveBasin, {
      ...plane, name: 'basin', color: 'secondary', color2: 'accent', color3: 'primary',
      p: { phase, seed, depth }, glow: 0,
    });
    fx.shape(eelLight, {
      ...plane, name: 'radiance', color: 'primary', color2: 'accent',
      p: { phase, bend, depth, reach }, glow: 0.9,
    });
    fx.shape(eelWake, {
      ...plane, name: 'ripples', color: 'primary', color2: 'core',
      p: { phase, bend, depth, seed, waves: Math.round(waves), spread, calm }, glow: 0.45,
    });
    fx.shape(grottoEel, {
      ...plane, name: 'eel', color: 'secondary', color2: 'primary', color3: 'core',
      p: { phase, bend, girth, spots: Math.round(spots) }, glow: 0.13,
    });
    fx.sound('rain', { loop: true, volume: 0.14, pitch: 0.82 });
  },
});
