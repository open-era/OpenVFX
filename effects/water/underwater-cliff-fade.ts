import { defineEffect, fade, keys, TAU } from '../../core/index.ts';
import { cliffShelf, cliffWater } from '../../shapes/water-underwater-cliff-fade.ts';

export default defineEffect({
  id: 'water.underwater-cliff-fade',
  title: 'Underwater cliff fade',
  category: 'water',
  use: 'Centre on a submerged shelf where ripples of sunlight skim the rock and the ocean darkens beyond the drop-off to the right.',
  find: {
    en: ['ocean darkens beyond underwater cliff', 'underwater shelf drop off', 'deep water fade', 'sunlit reef edge', 'abyssal depth gradient'],
    zh: ['海底悬崖外海水变暗', '海底断崖', '浅滩落差', '深海渐暗', '水下焦散'],
  },
  events: ['ambient.dust'],
  timing: 'loop', duration: 4, release: 0.8,
  extent: 4, elemental: true, kind: 'wash', objects: ['shelf'],
  params: {
    ledge: { default: 0.04, min: -0.27, max: 0.32, about: 'Horizontal position of the drop as a fraction of half the view.' },
    falloff: { default: 1, min: 0.56, max: 1.65, about: 'How rapidly the sunlight dies away below the shelf.' },
    rays: { default: 1, min: 0.3, max: 1.8, about: 'Strength of the shafts entering the water.' },
    sway: { default: 0.09, min: 0.02, max: 0.18, about: 'Distance the shafts sweep as the surface rolls.' },
    crags: { default: 1, min: 0.35, max: 1.55, about: 'Roughness of the broken cliff silhouette.' },
    caustics: { default: 1, min: 0.15, max: 1.5, about: 'Brightness of the moving light net on the shallows.' },
    bubbles: { default: 4, min: 1, max: 8, about: 'Bubbles escaping the lip each second.' },
    silt: { default: 15, min: 5, max: 30, about: 'Specks of suspended sediment lit per second.' },
    current: { default: 0.26, min: 0.07, max: 0.52, about: 'Speed of the current carrying sediment over the edge.' },
  },
  variants: {
    midnight: { about: 'A narrow shelf above a nearly lightless trench.', colors: ['#286c98', '#12255d', '#26b7ce'], params: { ledge: -0.23, falloff: 1.56, rays: 0.54, silt: 6 } },
    lagoon: { about: 'A wide turquoise reef with a bright rippled floor.', colors: ['#2ad8c3', '#0e6090', '#a2f2c5'], params: { ledge: 0.29, falloff: 0.62, crags: 0.46, caustics: 1.45 } },
    surge: { about: 'A strong crosscurrent carries clouds of grit off a ragged overhang.', params: { silt: 30, current: 0.5, sway: 0.17, crags: 1.5 }, speed: 1.35 },
  },
  build(fx) {
    const { ledge, falloff, rays, sway, crags, caustics, bubbles, silt, current } = fx.p as Record<
      'ledge' | 'falloff' | 'rays' | 'sway' | 'crags' | 'caustics' | 'bubbles' | 'silt' | 'current', number>;
    const phase = fx.rand.next() * TAU;
    const close = { size: keys([0, 1], [0.18, 0.92], [0.48, 0.43], [0.7, 0]) };
    fx.shape(cliffWater, {
      name: 'water', size: [4, 3.3], dur: 4, color: 'primary', color2: 'secondary', color3: 'core',
      p: { phase, ledge, falloff, rays, sway }, glow: 0, close,
    });
    fx.shape(cliffShelf, {
      name: 'shelf', size: [4, 3.3], dur: 4, color: 'accent', color2: 'secondary', color3: 'core',
      p: { phase, ledge, crags, caustics }, glow: 0, close,
    });
    fx.sprites({
      name: 'silt', sprite: 'mote', rate: silt * fx.intensity, life: [1.2, 2],
      from: { shape: 'box', at: [0, 0.26], w: 4.65, h: 3.9 }, dir: 0, spread: 0.36,
      speed: [current * 0.35, current], gravity: 0.13, drag: 1.1,
      size: [0.024, 0.06], sizeOver: fade(0.24, 0.4), alpha: 0.7,
      color: ['accent', 'core', 'primary'], glow: 0.34, close: { size: keys([0, 1], [0.29, 0]) },
    });
    fx.sprites({
      name: 'bubbles', sprite: 'mote', rate: bubbles * fx.intensity, life: [1.45, 2],
      from: { shape: 'box', at: [ledge * 4 + 0.43, -0.89], w: 0.37, h: 0.63 },
      dir: 0, speed: [current * 0.28, current], spread: 0.4, gravity: -1.55, drag: 1.05,
      size: [0.048, 0.113], sizeOver: keys([0, 0], [0.28, 0.78], [0.78, 1], [1, 0]),
      color: ['secondary', 'primary', 'core'], glow: 0.32, close: { size: keys([0, 1], [0.29, 0]) },
    });
    fx.sound('rain', { loop: true, volume: 0.18, pitch: 0.53 });
  },
});
