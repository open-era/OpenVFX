import { defineEffect, fade, keys, TAU } from '../../core/index.ts';
import { napCatShadow, napSunPatch, napTailShadow } from '../../shapes/nap-tail-sway.ts';

type Param = 'radius' | 'catSize' | 'sway' | 'curl' | 'softness' | 'breath' | 'slant' | 'panes' | 'motes';

const duration = 4;

export default defineEffect({
  id: 'shadow.nap-tail-sway',
  title: 'Napping cat tail shadow sway',
  category: 'shadow',
  use: 'Place on a sunlit floor to cast the shadow of a napping seated cat whose tail sways slowly inside a window patch of sunlight.',
  find: {
    en: ['napping cat tail shadow sways', 'seated cat shadow tail swishing', 'sleeping cat shadow on sunny floor',
      'window sun patch cat shadow', 'lazy cat tail shadow', 'cat nap shadow'],
    zh: ['打盹的猫尾巴影子摆动', '窗边阳光下睡猫的影子', '坐着睡觉的猫尾巴影子摇晃', '猫午睡投影', '猫咪打盹影子'],
  },
  events: ['debuff.sleep'],
  timing: 'loop',
  duration,
  release: 0.7,
  extent: 2.4,
  extentMax: 3.2,
  kind: 'shadow',
  objects: [],
  params: {
    radius: { default: 2.4, min: 1.7, max: 3.2, about: 'Half-size of the sunlit patch and its shadow in world units.' },
    catSize: { default: 1, min: 0.74, max: 1.12, about: 'Size of the seated cat relative to the sunlit patch.' },
    sway: { default: 0.85, min: 0.15, max: 1.4, about: 'Sideways reach of the tail wave as it sways.' },
    curl: { default: 0.42, min: 0.14, max: 0.85, about: 'How high the tail tip curls up off the floor.' },
    softness: { default: 0.06, min: 0.02, max: 0.11, about: 'Width of the penumbra band at the shadow edge.' },
    breath: { default: 1, min: 0, max: 1.6, about: 'Depth of the sleeper\'s breathing; 0 for a still sleeper.' },
    slant: { default: 0.18, min: -0.22, max: 0.28, about: 'Slant of the window light across the floor.' },
    panes: { default: 2, min: 0, max: 3, about: 'Shadowed mullion bars cutting the light; 0 for an open sunbeam.' },
    motes: { default: 26, min: 0, max: 64, about: 'Dust motes drifting in the sunbeam; 0 for none.' },
  },
  variants: {
    afternoon: {
      about: 'A broad amber afternoon sun warms a deeply curled sleeper breathing slowly.',
      speed: 0.8, colors: ['#f0a24b', '#7d3b30', '#ffd27a', '#fff1cf'],
      params: { slant: 0.24, curl: 0.66, sway: 0.62, motes: 40 },
    },
    kitten: {
      about: 'A small kitten twitches a short tail briskly in a tight square of morning sun.',
      speed: 1.35, params: { radius: 1.95, catSize: 0.76, sway: 1.25, curl: 0.28, motes: 14 },
    },
    moonbeam: {
      about: 'A cool narrow moonbeam with one bar shades a slow-breathing cat and many drifting motes.',
      speed: 0.7, colors: ['#a9c8ff', '#2c3a78', '#d9ecff', '#f2f8ff'],
      params: { slant: 0.04, panes: 1, softness: 0.1, sway: 0.58, motes: 48, breath: 0.6 },
    },
    breeze: {
      about: 'An open sunbeam with no bars plays over a lifted, lively tail and a drift of dust.',
      params: { sway: 1.32, curl: 0.74, panes: 0, motes: 56, slant: -0.14 },
    },
  },
  build(fx) {
    const { radius, catSize, sway, curl, softness, breath, slant, panes, motes } = fx.p as Record<Param, number>;
    const k = radius * Math.sqrt(fx.intensity);
    const calm = fx.reduced === true;
    const tailPhase = fx.rand.range(0, TAU);
    const breathShift = fx.rand.next();
    const lean = fx.rand.range(-0.05, 0.05);
    const ear = 0.92 + 0.16 * fx.rand.next();
    const motif = calm ? 0.22 : 1;
    const close = { size: (u: number) => Math.pow(Math.max(0, 1 - u * u * 1.6), 2) };
    const tone = (name: string) => (fx.recoloured(name) ? 0.82 : 0.50);

    fx.shape(napSunPatch, {
      name: 'sunPatch', space: 'ground', size: k, close, glow: 0.34,
      color: 'primary', color2: 'core', color3: 'accent',
      p: { slant: slant + lean, panes: Math.round(panes) },
    });

    fx.shape(napTailShadow, {
      name: 'tailShadow', space: 'ground', size: k, close, glow: 0,
      color: 'secondary', color2: 'primary', color3: 'accent',
      p: {
        zoom: catSize, phase: (u: number) => TAU * 2 * u + tailPhase,
        sway: sway * motif, curl, softness, tone: tone('tailShadow'),
      },
    });

    fx.shape(napCatShadow, {
      name: 'catShadow', space: 'ground', size: k, close, glow: 0,
      color: 'secondary', color2: 'primary', color3: 'accent',
      p: {
        zoom: catSize, ear, softness, tone: tone('catShadow'),
        breath: (u: number) => breath * (calm ? 0.35 : 1) * 0.5 * (1 - Math.cos(TAU * ((u + breathShift) % 1))),
      },
    });

    const sm = Math.sqrt(fx.intensity);
    fx.field({
      name: 'motes', sprite: 'mote',
      rate: Math.max(0, motes * fx.intensity / duration),
      life: duration,
      from3d: { shape: 'box', at: [0, k * 0.34, 0], w: k * 1.25, h: k * 0.85, d: k * 1.05 },
      dir: Math.PI * 0.35, spread: 2.4, speed: [0.01, 0.07], drag: 0.3,
      flow: { strength: 0.05 * motif, z: 0.035 * motif, scale: 0.75, scroll: 0.6 },
      size: [0.024 * sm, 0.048 * sm],
      sizeOver: keys([0, 0.62], [0.35, 1], [0.7, 0.86], [1, 0.42]),
      alphaOver: fade(0.14, 0.3),
      color: ['core', 'accent', 'primary'],
      glow: 0.35, close,
    });

    fx.sound('wind', { loop: true, volume: 0.07, pitch: 0.8 });
  },
});
