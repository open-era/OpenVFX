import { defineEffect, fade, keys, TAU, type Fx } from '../../core/index.ts';
import { dogBodyShadow, dogSunPatch, dogTailShadow } from '../../shapes/wagging-dog-tail-shadow.ts';

type Param = 'radius' | 'dogSize' | 'wag' | 'wagCycles' | 'tailLength' | 'curl' | 'smear' | 'bob' | 'softness' | 'slant' | 'motes';

const duration = 4;

export default defineEffect({
  id: 'shadow.wagging-dog-tail-shadow',
  title: 'Wagging dog tail shadow',
  category: 'shadow',
  kind: 'shadow',
  objects: ['dogShadow', 'tailShadow'],
  use: 'Place on a sunlit floor where a seated dog casts its shadow and wags its tail briskly, dust motes drifting through the beam.',
  find: {
    en: ['wagging dog tail shadow', 'dog shadow wagging tail', 'happy dog silhouette shadow', 'seated dog shadow on sunlit floor',
      'puppy tail wagging shadow', 'sunlit floor dog shadow'],
    zh: ['狗摇尾巴的影子', '摇尾巴的小狗影子', '阳光下摇尾巴的狗', '坐着摇尾巴的狗影子', '小狗尾巴摆动的影子'],
  },
  events: ['ambient.dust'],
  timing: 'loop',
  duration,
  release: 0.7,
  extent: 2.4,
  extentMax: 3.15,
  params: {
    radius: { default: 2.3, min: 1.7, max: 2.7, about: 'Half-size of the sunlit floor patch and its shadow in world units.' },
    dogSize: { default: 1.1, min: 0.84, max: 1.22, about: 'Size of the seated dog shadow relative to the sunlit patch.' },
    wag: { default: 0.85, min: 0.25, max: 1.35, about: 'Sideways sweep of the wagging tail across the floor.' },
    wagCycles: { default: 3, min: 1, max: 5, about: 'Number of tail wags in one loop.' },
    tailLength: { default: 0.60, min: 0.38, max: 0.75, about: 'Length of the tail shadow relative to the dog.' },
    curl: { default: 0.5, min: 0.12, max: 0.92, about: 'How high the tail tip hooks up over the dog\'s back.' },
    smear: { default: 0.6, min: 0, max: 1, about: 'Spread of the trailing ghost tails that blur the wag; 0 for one crisp tail.' },
    bob: { default: 0.5, min: 0, max: 1, about: 'How much the dog\'s body rocks and its head bobs with each wag; 0 for a still body.' },
    softness: { default: 0.06, min: 0.02, max: 0.11, about: 'Width of the penumbra band at the shadow edge.' },
    slant: { default: 0.16, min: -0.24, max: 0.28, about: 'Slant of the sunlight across the floor, leaning the shadow.' },
    motes: { default: 28, min: 0, max: 64, about: 'Dust motes drifting in the sunbeam; 0 for none.' },
  },
  variants: {
    puppy: {
      about: 'A small puppy wags a short tail fast with a thick smear in a tight warm sun patch.',
      speed: 1.3,
      params: { radius: 1.85, dogSize: 0.88, wag: 1.2, wagCycles: 5, tailLength: 0.42, curl: 0.38, smear: 0.8, bob: 0.85, motes: 18 },
    },
    moonbeam: {
      about: 'A cool blue moonbeam catches a big slow hound that wags with only a faint smear.',
      speed: 0.75, colors: ['#8fb6ff', '#2e3a68', '#dcecff', '#f4f8ff'],
      params: { radius: 2.55, dogSize: 1.1, wag: 0.55, wagCycles: 2, tailLength: 0.58, curl: 0.8, smear: 0.3, bob: 0.35, softness: 0.09, motes: 46, slant: -0.1 },
    },
    morning: {
      about: 'A crisp morning sunbeam falls on a tall dog with a long high tail, bobbing eagerly in a wide wag.',
      speed: 1.15, colors: ['#ffcf6e', '#7a4b2a', '#fff0b8', '#fffaf0'],
      params: { radius: 2.0, dogSize: 1.12, wag: 1.3, wagCycles: 4, tailLength: 0.6, curl: 0.42, smear: 0.9, bob: 0.7, softness: 0.035, motes: 36, slant: 0.22 },
    },
  },
  build: pose(false),
  reduced: pose(true),
});

function pose(calm: boolean) {
  return function build(fx: Fx<Param>) {
    const { radius, dogSize, wag, wagCycles, tailLength, curl, smear, bob, softness, slant, motes } = fx.p as Record<Param, number>;
    const k = radius * Math.sqrt(fx.intensity);
    const motif = calm ? 0.22 : 1;
    const cycles = calm ? 1 : Math.max(1, Math.round(wagCycles));
    const phase0 = fx.rand.range(0, TAU);
    const lean = fx.rand.range(-0.04, 0.04);
    const close = { size: (u: number) => Math.pow(Math.max(0, 1 - u * u * 1.6), 2) };
    const tone = (name: string) => (fx.recoloured(name) ? 0.80 : 0.48);
    const phase = (shift: number) => (u: number) => TAU * cycles * u + phase0 + shift;

    fx.shape(dogSunPatch, {
      name: 'sunPatch', space: 'ground', size: k, close, glow: 0.32,
      color: 'primary', color2: 'secondary', color3: 'accent',
      p: { slant: slant + lean, softness, dapple: 0.55 },
    });

    const shadowSize = k * dogSize * 0.92;

    fx.shape(dogTailShadow, {
      name: 'tailShadow', space: 'ground', size: shadowSize, close, glow: 0,
      color: 'secondary', color2: 'primary', color3: 'accent',
      p: {
        phase: phase(0),
        wag: wag * motif,
        curl,
        length: tailLength,
        smear: smear * motif,
        slant: slant + lean,
        softness,
        tone: tone('tailShadow'),
      },
    });

    fx.shape(dogBodyShadow, {
      name: 'dogShadow', space: 'ground', size: shadowSize, close, glow: 0,
      color: 'secondary', color2: 'primary', color3: 'accent',
      p: {
        phase: phase(0.35),
        bob: bob * (calm ? 0.3 : 1),
        slant: slant + lean,
        softness,
        tone: tone('dogShadow'),
      },
    });

    const sm = Math.sqrt(fx.intensity);
    fx.field({
      name: 'motes', sprite: 'mote',
      rate: Math.max(0, motes * fx.intensity / duration),
      life: duration,
      from3d: { shape: 'box', at: [0, k * 0.38, 0], w: k * 1.15, h: k * 0.78, d: k * 1.0 },
      dir: Math.PI * 0.35, spread: 2.4, speed: [0.01, 0.07], drag: 0.3,
      flow: { strength: 0.05 * motif, z: 0.035 * motif, scale: 0.75, scroll: 0.6 },
      size: [0.024 * sm, 0.048 * sm],
      sizeOver: keys([0, 0.62], [0.35, 1], [0.7, 0.86], [1, 0.42]),
      alphaOver: fade(0.14, 0.3),
      color: ['core', 'accent', 'primary'],
      glow: 0.35, close,
    });

    fx.sound('sweep', { loop: true, volume: 0.05, pitch: 1.25 });
  };
}
