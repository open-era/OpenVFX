import { defineEffect, ease, type Fx } from '../../core/index.ts';
import { glidingBlock, partedMist } from '../../shapes/block-fog-wake.ts';

function step(t: number) {
  return ease.smooth(Math.max(0, Math.min(1, t)));
}

function crossing(calm: boolean) {
  return function build(fx: Fx) {
    const { radius, block, depth, flare, reach, rolls, crossingTime, drift } = fx.p as Record<
      'radius' | 'block' | 'depth' | 'flare' | 'reach' | 'rolls' | 'crossingTime' | 'drift', number>;
    const span = radius * Math.sqrt(fx.intensity);
    const phase = fx.rand.range(1, 12);
    const progress = (u: number) => step((u - 0.035) / crossingTime);
    const head = (u: number) => calm ? 0.03 + 0.28 * progress(u) : -0.64 + 1.32 * progress(u);
    const fade = (u: number) => 1 - step((u - 0.78) / 0.2);
    const size = (u: number) => span * (1 - step((u - 0.91) / 0.07));
    const flow = {
      head, half: block, depth, flare, reach, rolls, phase,
      flow: (u: number) => drift * u * (calm ? 0.19 : 1),
      open: (u: number) => step(u / 0.14) * (1 - step((u - crossingTime + 0.015) / 0.19)),
      veil: (u: number) => step(u / 0.13) * fade(u),
    };
    fx.shape(partedMist, {
      name: 'fog', size, dur: fx.duration, color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      p: flow,
    });
    fx.shape(partedMist, {
      name: 'curls', size, dur: fx.duration, color: 'accent', color2: 'primary', color3: 'core', glow: 0.06,
      p: { ...flow, lip: 1 },
    });
    fx.shape(glidingBlock, {
      name: 'block', pos: u => [head(u) * span, 0], dur: fx.duration,
      size: u => block * span * 1.23 * step(u / 0.08) * (1 - step((u - crossingTime - 0.03) / 0.16)),
      color: 'accent', color2: 'secondary', color3: 'core', glow: 0,
    });
    fx.sound('whoosh', { at: 0.12 * fx.duration, volume: 0.38, pitch: 0.78 });
  };
}

export default defineEffect({
  id: 'ambient.block-fog-wake', title: 'Fog splitting behind a moving block', category: 'ambient',
  use: 'Place at the middle of a fog bank when a sliding block parts the mist and the two rolling edges slowly close behind it.',
  find: {
    en: ['fog splitting behind moving block', 'sliding cube parts mist', 'fog wake behind a crate', 'moving obstacle opens a channel in fog', 'vapour closing behind a block'],
    zh: ['移动方块身后雾气分开', '滑块划开薄雾', '箱子穿过雾气', '方块身后的雾气尾流', '雾气从两侧重新合拢'],
  },
  events: ['dash'], kind: 'fog', objects: ['block'], elemental: true,
  timing: 'once', duration: 2.4, extent: 2.7, extentMax: 3.6,
  params: {
    radius: { default: 2.7, min: 1.8, max: 3.6, about: 'Half-span of the fog bank and the crossing in game units.' },
    block: { default: 0.145, min: 0.1, max: 0.21, about: 'Half-width of the cube and the throat of the wake in bank radii.' },
    depth: { default: 0.61, min: 0.46, max: 0.83, about: 'Thickness of the undisturbed bank relative to its length.' },
    flare: { default: 0.12, min: 0.04, max: 0.22, about: 'Extra distance each lip fans out past the block.' },
    reach: { default: 1.15, min: 0.64, max: 1.65, about: 'Distance behind the cube before the channel seals, in bank radii.' },
    rolls: { default: 3.2, min: 1.4, max: 5.5, about: 'Number of curling waves along each edge of the opening.' },
    crossingTime: { default: 0.64, min: 0.46, max: 0.72, about: 'Fraction of the play the cube spends crossing the fog.' },
    drift: { default: 1.6, min: 0.45, max: 2.9, about: 'Speed of the drifting folds of vapour relative to the moving cube.' },
  },
  variants: {
    seaMist: { about: 'A slow crossing of a deep blue bank that closes quickly.', colors: ['#93bed1', '#35527e', '#c7f0ec', '#ffffff'], params: { depth: 0.8, reach: 0.7, crossingTime: 0.72, drift: 0.6 } },
    slipstream: { about: 'A small fast slider leaves a long fork in a narrow strip of fog.', speed: 1.3, params: { block: 0.105, depth: 0.48, reach: 1.6, flare: 0.19, crossingTime: 0.5 } },
    furnace: { about: 'A heavy block drives tight eddies into a hot copper haze.', colors: ['#ec9063', '#703344', '#ffcb74', '#fff2ba'], params: { block: 0.2, rolls: 5.2, drift: 2.7, flare: 0.08 } },
    airshipWake: {
      about: 'Sunlit clouds part around your airship hull and roll slowly back into its wake.',
      colors: ['#d5eaff', '#597ba7', '#fff4dc', '#ffffff'], speed: 0.76,
      parts: { block: { off: true } },
      params: { radius: 2.85, block: 0.16, depth: 0.76, flare: 0.1, reach: 1.55, rolls: 2.1, crossingTime: 0.71, drift: 0.95 },
    },
    glowWake: {
      about: 'A bright neon trail glows through parting mist as a rider cuts past.',
      colors: ['#8ffcf4', '#3c8dff', '#e4fffa', '#ffffff'], speed: 1.2, glow: 1.8, saturation: 1.3, brightness: 1.12,
      parts: { block: { off: true } },
      params: { depth: 0.58, flare: 0.17, reach: 1.62, rolls: 2.6, crossingTime: 0.5, drift: 2.35 },
    },
  },
  build: crossing(false), reduced: crossing(true),
});
