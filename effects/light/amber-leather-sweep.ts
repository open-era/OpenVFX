import { defineEffect, keys } from '../../core/index.ts';
import { saddleSheen } from '../../shapes/amber-leather-sweep.ts';

type Brush = Parameters<Parameters<typeof defineEffect>[0]['build']>[0];

function paint(fx: Brush, calm: boolean) {
  const { radius, height, stitches, grain, width, slope, crossing, cooling } = fx.p as Record<'radius' | 'height' | 'stitches' | 'grain' | 'width' | 'slope' | 'crossing' | 'cooling', number>;
  const strength = Math.sqrt(fx.intensity);
  const envelope = keys([0, 0], [0.08, 0.88], [0.17, 1], [0.74, 1], [0.85, 0.68], [0.95, 0]);
  const size = (u: number) => radius * strength * (fx.look.solid > 0 ? envelope(u) : 1);
  const alpha = (u: number) => fx.look.solid > 0 ? 1 : envelope(u);
  const center = (u: number) => {
    const t = Math.min(1, Math.max(0, (u - 0.06) / crossing));
    return (calm ? 0.17 : 1.14) * (2 * t - 1) * (1.24 - 0.24 * Math.pow(2 * t - 1, 2));
  };
  const warmth = (u: number) => 1 - cooling * (1 - Math.min(1, Math.max(0, (u - 0.24) / 0.34)));
  const common = { dur: 1.6, size, alpha, space: 'ground' as const, rot: 0.11 + fx.rand.range(-0.03, 0.03) };
  const surface = { height, stitches, grain, width, slope, center, warmth };
  const dyed = fx.recoloured('leather') ? 1 : 0;
  // Two stacked hide layers give the curved leather strip real slab thickness on the ground.
  fx.shape(saddleSheen, {
    ...common, name: 'leather', pos: [0, 0, 0], color: 'secondary', color2: 'accent', color3: 'gold', glow: 0,
    p: { ...surface, pass: 0, dyed },
  });
  fx.shape(saddleSheen, {
    ...common, name: 'leather', pos: [0, 0, 0.045 * radius], color: 'secondary', color2: 'accent', color3: 'gold', glow: 0,
    p: { ...surface, pass: 0, dyed },
  });
  fx.shape(saddleSheen, {
    ...common, name: 'stitches', pos: [0, 0, 0.065 * radius], color: 'gold', color2: 'core', glow: 0, p: { ...surface, pass: 1 },
  });
  fx.shape(saddleSheen, {
    ...common, name: 'band', pos: [0, 0, 0.08 * radius], color: 'primary', color2: 'gold', color3: 'core', glow: 0.72,
    p: { ...surface, pass: 2 },
  });
  fx.shape(saddleSheen, {
    ...common, name: 'glint', pos: [0, 0, 0.095 * radius], color: 'primary', color2: 'gold', color3: 'core', glow: 0.45,
    p: { ...surface, pass: 3 },
  });
  fx.sound('chime' as Parameters<typeof fx.sound>[0], { at: 0.5 * crossing, volume: 0.26 });
}

export default defineEffect({
  id: 'light.amber-leather-sweep',
  title: 'Warm amber light over leather',
  category: 'light',
  use: 'Play at the centre of a leather item to pick out its grain and saddle stitching as it is selected.',
  find: {
    en: ['warm amber light over leather', 'leather highlight', 'saddle stitch sheen', 'golden glint across hide'],
    zh: ['皮革上的琥珀色暖光', '皮面扫光', '皮革缝线高光'],
  },
  events: ['pickup.coin'],
  timing: 'once', duration: 1.6, extent: 2.1, extentMax: 2.65,
  kind: 'sweep', objects: ['leather', 'stitches'],
  params: {
    radius: { default: 2, min: 1.25, max: 2.5, about: 'Half span of the leather and reflection in world units.' },
    height: { default: 0.49, min: 0.32, max: 0.68, about: 'Depth of the strip between the curved edges.' },
    stitches: { default: 15, min: 7, max: 22, about: 'Number of stitches in each line of thread.' },
    grain: { default: 23, min: 9, max: 36, about: 'Pebbles of grain per unit of the surface.' },
    width: { default: 0.49, min: 0.25, max: 0.83, about: 'Spread of light on either side of the reflection.' },
    slope: { default: 0.42, min: -0.6, max: 0.85, about: 'Slant of the light across the strip.' },
    crossing: { default: 0.79, min: 0.59, max: 0.92, about: 'Fraction of the play taken to cross the leather.' },
    cooling: { default: 0, min: 0, max: 1, about: 'Initial cool tint before warming to gold, with 0 for none.' },
  },
  variants: {
    prismShield: {
      about: 'A glint shifts from mint to gold against a cyan and rose sheen as it sweeps across a shield face.',
      parts: {
        leather: { off: true }, stitches: { off: true },
        glint: { colors: { primary: '#57ff98', gold: '#ffb42a', core: '#fffadb' } },
      },
      colors: { primary: '#00ceff', gold: '#ee27cb', core: '#b994ff' },
      params: { cooling: 1, height: 0.68, slope: 0.38, width: 0.51, crossing: 0.81, grain: 36 },
    },
    coolToAmber: {
      about: 'A bare icy blue band turns amber as it passes over an existing item.',
      parts: { leather: { off: true }, stitches: { off: true } },
      colors: { primary: '#62ceff', gold: '#ff991c', core: '#fff3c4' },
      params: { cooling: 1, height: 0.63, slope: -0.33, width: 0.65, crossing: 0.89 },
    },
    oxblood: {
      about: 'A narrow copper flash catches the coarse grain of a red leather belt.',
      colors: { primary: '#ffc46b', secondary: '#8a1923', accent: '#f2552d', gold: '#ff803a', core: '#ffe7aa' },
      params: { height: 0.33, width: 0.3, grain: 12, stitches: 9, crossing: 0.63 },
    },
    moonlit: {
      about: 'A broad silver reflection reveals fine stitching on a midnight blue cover.',
      colors: { primary: '#80b7ff', secondary: '#1e3980', accent: '#2b84ad', gold: '#84caff', core: '#f0fffe' },
      params: { height: 0.66, width: 0.75, slope: -0.5, stitches: 20 }, speed: 0.8,
    },
  },
  build(fx) { paint(fx, false); },
  reduced(fx) { paint(fx, true); },
});
