import { defineEffect, keys, type Fx } from '../../core/index.ts';
import { fireSpill, reflectedFire } from '../../shapes/firelight-below.ts';

function illuminate(fx: Fx, calm: boolean) {
  const { width, reach, pulse, tongues, embers, reflection, flutter } = fx.p as Record<'width' | 'reach' | 'pulse' | 'tongues' | 'embers' | 'reflection' | 'flutter', number>;
  const k = Math.sqrt(fx.intensity);
  const w = width * k;
  const h = reach * k;
  const seed = fx.rand.range(0, Math.PI * 2);
  const cycle = (u: number) => Math.PI * 2 * u;
  const phase = (u: number) => seed + (calm ? 0.15 * Math.sin(cycle(u)) : 3 * cycle(u));
  const heat = (u: number) => {
    const t = cycle(u);
    const swell = 0.63 * Math.sin(2*t + seed) + 0.24 * Math.sin(3*t - seed) + 0.13 * Math.sin(7*t);
    return 0.82 + pulse * (calm ? 0.12 * Math.sin(t) : swell);
  };
  const close = { size: keys([0, 1], [0.36, 0.68], [0.74, 0], [1, 0]) };
  const themed = (part: string) => fx.look.element !== null || fx.recoloured(part);
  const hot = (part: string) => themed(part) ? 'primary' : 'gold';
  const red = (part: string) => themed(part) ? 'secondary' : 'bad';
  const lit = (part: string) => themed(part) ? 'accent' : 'core';
  const p = { heat, phase, ripple: flutter, fingers: tongues, opening: 1 };
  // Collapse about the foot of each fan, not the centre of its bounding box.
  const dim = { p: { opening: close.size }, size: keys([0, 1], [0.74, 1], [0.8, 0], [1, 0]) };

  fx.shape(reflectedFire, {
    name: 'reflection', space: 'ground', size: [w, k * reflection], close,
    color: red('reflection'), color2: hot('reflection'), color3: lit('reflection'),
    glow: 0.46, p: { heat, phase, facets: tongues + 1 },
  });
  fx.shape(fireSpill, {
    name: 'uplight', size: [w, h], pos: [0, 0.8*h], close: dim,
    color: red('uplight'), color2: hot('uplight'), color3: lit('uplight'),
    glow: 0.84, p,
  });
  fx.light({
    name: 'uplight', color: hot('uplight'), radius: w, pos: [0, 0.08*k],
    intensity: u => fx.intensity * heat(u) * 1.5,
  });
  fx.shape(fireSpill, {
    name: 'flames', size: [0.76*w, 0.32*h], pos: [0, 0.256*h], close: dim,
    color: red('flames'), color2: hot('flames'), color3: lit('flames'),
    glow: 0.36, p: { ...p, flame: 1, fingers: tongues * 1.34 },
  });
  fx.sprites({
    name: 'embers', sprite: 'spark', rate: embers*fx.intensity,
    from: { shape: 'line', from: [-0.42*w, 0], to: [0.42*w, 0] },
    life: [0.62, 1], gravity: -(calm ? 0.65 : 2.5)*h, speed: [0.04, 0.3],
    size: [0.045*k, 0.083*k], aspect: [1.1, 2.2],
    sizeOver: keys([0, 0], [0.21, 1], [0.58, 0.76], [1, 0]),
    color: [lit('embers'), hot('embers'), red('embers')], glow: 0.85,
    close: { size: keys([0, 1], [0.32, 0], [1, 0]) },
  });
  fx.sound('rain', { loop: true, volume: 0.13, pitch: 0.64 });
}

export default defineEffect({
  id: 'light.firelight-below',
  title: 'Pulsing firelight from below',
  category: 'light', kind: 'lightcast', objects: [], elemental: true, needs: ['light'],
  use: 'Place at the foot of a wall or character to cast flickering firelight upward from a low hearth.',
  find: {
    en: ['pulsing firelight from below', 'flickering hearth light', 'campfire uplight', 'warm glow from below', 'fire reflected on ice'],
    zh: ['从下方照来的火光', '跳动的火光', '篝火映照', '冰面火光倒影'],
  },
  events: ['fire.burn'], timing: 'loop', duration: 3, attack: 0, release: 0.48,
  extent: 1.85, extentMax: 2.55, center: [0, 0.64],
  params: {
    width: { default: 1.8, min: 1, max: 2.45, about: 'Half-width of the pool of firelight.' },
    reach: { default: 1.25, min: 0.8, max: 1.7, about: 'Vertical reach of the light above the hearth.' },
    pulse: { default: 0.33, min: 0.1, max: 0.46, about: 'Depth of the slow rise and fall in brightness.' },
    tongues: { default: 5, min: 3, max: 8, about: 'Density of the tongues of fire breaking up the light.' },
    flutter: { default: 1, min: 0.2, max: 1.55, about: 'Sideways movement of the shafts of light.' },
    embers: { default: 13, min: 4, max: 26, about: 'Hot flecks released per second.' },
    reflection: { default: 0.55, min: 0.25, max: 1.35, about: 'Depth of the reflected light across the floor.' },
  },
  variants: {
    iceReflection: {
      about: 'Orange light pulses across blue ice facets under a low fire.',
      colors: ['#ff861f', '#ed4213', '#ffdc79'],
      parts: { reflection: { colors: { secondary: '#204983', primary: '#8de6ff', accent: '#ff8321' } } },
      params: { reflection: 1.35, pulse: 0.44, reach: 0.85, width: 2.18, embers: 6 },
    },
    dyingCoals: {
      about: 'A narrow bed of red coals throws a slow, low light as a campfire dies.',
      colors: ['#ff4e1d', '#a51928', '#ffad44'], speed: 0.62,
      params: { reach: 0.8, width: 1.24, embers: 4, flutter: 0.35, reflection: 0.29 },
    },
    furnace: {
      about: 'A roaring forge casts tall shafts of light and a shower of cinders.',
      colors: ['#ffab32', '#ff5318', '#fff4ac'], speed: 1.3,
      params: { reach: 1.7, width: 1.48, tongues: 7, embers: 26, pulse: 0.43 },
    },
    coolingWall: {
      about: 'An orange wash on a wall slowly cools to grey-white from the top down at dusk.',
      colors: ['#ff8a1c', '#dce7ec', '#ffd8a0'], speed: 0.3,
      params: { width: 2.45, reach: 1.7, pulse: 0.1, tongues: 3, flutter: 0.2, embers: 4, reflection: 0.25 },
      parts: {
        uplight: { stretch: [1, 1.25], glow: 1.15 },
        reflection: { off: true },
        flames: { off: true },
        embers: { off: true },
      },
    },
    warmFace: {
      about: 'Warm firelight flickers softly across a face from below, with the flames and hearth hidden.',
      colors: ['#ff9d55', '#d9582c', '#ffe2ba'], speed: 1.05, glow: 1.6, intensity: 1.2,
      params: { width: 2.2, reach: 1.1, pulse: 0.46, tongues: 8, flutter: 1.45, embers: 4, reflection: 0.25 },
      parts: {
        uplight: { stretch: [1, 1], glow: 1.15 },
        reflection: { off: true },
        flames: { off: true },
        embers: { off: true },
      },
    },
    lanternReflection: {
      about: 'A warm lantern glow pulses in a flat reflection across blue ice, with the flames and hearth hidden.',
      colors: ['#ffb64a', '#d2571a', '#ffe9b8'], speed: 0.8, glow: 1.2,
      params: { width: 2.4, reach: 0.8, pulse: 0.46, tongues: 3, flutter: 0.25, embers: 4, reflection: 1.35 },
      parts: {
        reflection: { colors: { secondary: '#183a6b', primary: '#ff9a33', accent: '#ffd27a' }, glow: 1.25 },
        uplight: { opacity: 0.35 },
        flames: { off: true },
        embers: { off: true },
      },
    },
    iceTremor: {
      about: 'Cold blue-white light shudders and stutters rapidly up a tall blue ice wall as the glacier face quakes.',
      colors: ['#bfe9ff', '#2b5fa3', '#f2fbff'], speed: 2.2, glow: 1.15,
      params: { width: 2.45, reach: 1.7, pulse: 0.46, tongues: 8, flutter: 1.55, embers: 4, reflection: 0.6 },
      parts: {
        reflection: { colors: { secondary: '#123a6e', primary: '#7fdcff', accent: '#e9fbff' }, glow: 0.85, speed: 1.6 },
        uplight: { colors: { secondary: '#2a5fa8', primary: '#9fe8ff', accent: '#f4fdff' }, glow: 1.25, speed: 2.6, stretch: [1.1, 1.28] },
        flames: { off: true },
        embers: { off: true },
      },
    },
    dyingFace: {
      about: 'Hidden embers cast a slow, deepening red-orange light that fades across faces as the hearth dies.',
      colors: ['#e45a2a', '#7a1e16', '#ffb774'], speed: 0.34, glow: 1.35,
      params: { width: 1.9, reach: 1.2, pulse: 0.46, tongues: 5, flutter: 0.5, embers: 4, reflection: 0.5 },
      parts: {
        uplight: { glow: 1.2, stretch: [1, 1.08] },
        reflection: { opacity: 0.55, glow: 0.65 },
        flames: { off: true },
        embers: { off: true },
      },
    },
  },
  build(fx) { illuminate(fx, false); },
  reduced(fx) { illuminate(fx, true); },
});
