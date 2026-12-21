import { defineEffect } from '../../core/index.ts';
import { heartwood } from '../../shapes/heartwood.ts';

function draw(fx: Parameters<Parameters<typeof defineEffect>[0]['build']>[0], calm: boolean) {
  const p = fx.p;
  const size = p.radius! * 1.48 * Math.sqrt(fx.intensity);
  const close = { size: (u: number) => Math.pow(Math.max(0, 1 - u * 1.25), 2) };
  const beat = (lag: number) => (u: number) => {
    const wave = 0.5 - 0.5 * Math.cos(2 * Math.PI * (u - lag));
    return calm ? 0.6 + 0.15 * wave : 1 - p.depth! * (1 - wave * wave);
  };
  const grain = { rings: p.rings!, rough: p.bark!, reach: p.spread!, air: p.halo! };
  const woodColor = fx.recoloured('wood') ? 'secondary' : 'gold';
  // Lay the cut bough flat on the floor with stacked bark slices for stump thickness and glowing top rings.
  for (const z of [0.02, 0.08, 0.14, 0.2, 0.26]) {
    fx.shape(heartwood, {
      name: 'wood', space: 'ground', pos: [0, 0, z], dur: 2, size, close, glow: 0,
      color: 'secondary', color2: 'secondary', color3: 'accent',
      p: { ...grain, layer: 0 },
    });
  }
  fx.shape(heartwood, {
    name: 'wood', space: 'ground', pos: [0, 0, 0.32], dur: 2, size, close, glow: 0,
    color: woodColor, color2: 'secondary', color3: 'accent',
    p: { ...grain, layer: 0 },
  });
  fx.shape(heartwood, {
    name: 'veins', space: 'ground', pos: [0, 0, 0.34], dur: 2, size, close, color: 'primary', color2: 'accent', color3: 'core', glow: 0.65,
    p: { ...grain, layer: 1, width: p.split!, heat: beat(0) },
  });
  fx.shape(heartwood, {
    name: 'rim', space: 'ground', pos: [0, 0, 0.355], dur: 2, size, close, color: 'accent', color2: 'secondary', color3: 'primary', glow: 0.72,
    p: { ...grain, layer: 2, width: p.rim!, heat: beat(0.095) },
  });
  fx.sound('sparkle', { volume: 0.22 });
}

export default defineEffect({
  id: 'light.pulsing-heartwood',
  title: 'Pulsing glow in dark wood',
  category: 'light',
  use: 'Centre on a cut tree stump to show power breathing through the grain and out to the bark.',
  find: {
    en: ['pulsing glow in dark wood', 'glowing tree rings', 'enchanted stump', 'light in split timber', 'breathing heartwood'],
    zh: ['暗木中的脉动光', '发光年轮', '魔法树桩', '木纹裂隙发光'],
  },
  events: [],
  timing: 'loop', duration: 2, release: 0.46,
  extent: 2.15, extentMax: 2.96,
  kind: 'glow', objects: ['wood'],
  params: {
    radius: { default: 1.45, min: 0.86, max: 2, about: 'Radius of the cut including its bark.' },
    rings: { default: 7, min: 3, max: 11, about: 'Number of growth rings per radius.' },
    bark: { default: 1, min: 0, max: 1, about: 'Strength of relief and grain, 0 for a smooth round body.' },
    depth: { default: 0.87, min: 0.35, max: 1, about: 'How far the light dims between beats.' },
    spread: { default: 0.72, min: 0.36, max: 1.1, about: 'How far the glow reaches across the growth rings.' },
    split: { default: 0.044, min: 0.021, max: 0.075, about: 'Thickness of the seams of light in the cut.' },
    rim: { default: 0.034, min: 0.015, max: 0.085, about: 'Thickness of the light escaping around the edge.' },
    halo: { default: 0.22, min: 0.09, max: 0.36, about: 'Reach of the soft light beyond the rim.' },
  },
  variants: {
    amberPlanet: {
      about: 'An amber atmosphere pulses along the sunlit limb of a dark planet.',
      colors: ['#fff4b5', '#9a3d10', '#ffad29'], parts: { veins: { off: true } },
      params: { bark: 0, rim: 0.072, halo: 0.36, radius: 1.68 }, speed: 0.7,
    },
    embers: {
      about: 'Broad cracks in charred firewood redden rapidly like bellows feeding a fire.',
      colors: ['#ff8822', '#501a10', '#eb3612'], params: { split: 0.073, spread: 0.47, rings: 4 }, speed: 1.45,
    },
    moonBirch: {
      about: 'Thin silver-blue threads spread slowly through fine rings on a moonlit stump.',
      colors: ['#81edff', '#443066', '#8b94ff'], params: { split: 0.025, spread: 1, rings: 10, depth: 0.57 }, speed: 0.52,
    },
    honeyHive: {
      about: 'A warm orange glow pulses outward through the dense wax bands of a dark beehive.',
      colors: ['#ffa62b', '#5a1f04', '#ff7a00'],
      params: { bark: 0.85, rings: 11, split: 0.034, rim: 0.052, halo: 0.32, spread: 0.98, depth: 0.72, radius: 1.65 },
      speed: 0.72,
    },
  },
  build(fx) { draw(fx, false); },
  reduced(fx) { draw(fx, true); },
});
