import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { flameCast, hearthSpill, whitewash } from '../../shapes/flame-wall-cast.ts';

type Controls = 'radius' | 'count' | 'height' | 'curl' | 'speed' | 'softness' | 'spill' | 'grain';

function draw(fx: Fx<Controls>) {
  const { radius, count, height, curl, speed, softness, spill, grain } = fx.p as Record<Controls, number>;
  const k = Math.sqrt(fx.intensity);
  const size = radius * k;
  const phase = fx.rand.angle();
  const motion = fx.reduced ? 0.16 : 1;
  const beats = fx.reduced ? 1 : Math.round(speed);
  const time = (u: number) => u * TAU * beats;
  const pulse = (u: number) => 1 + motion * 0.065 * Math.sin(time(u) + phase);
  const close = { size: keys([0, 1], [0.22, 0.92], [0.82, 0]) };
  const cast = { count: Math.min(8, Math.max(2, Math.round(count * k))), reach: height, curl, time, phase, motion };
  const settle = keys([0, 1], [0.68, 0.16], [1, 0.08]);
  const castClose = { ...close, p: { reach: settle, curl: settle, spread: settle } };

  fx.shape(whitewash, {
    name: 'wall', size, color: fx.recoloured('wall') ? 'primary' : 'light', color2: 'secondary', color3: 'accent',
    p: { grain, white: fx.recoloured('wall') ? 0 : 1 }, glow: 0, close,
  });
  fx.shape(hearthSpill, {
    name: 'firelight', size, color: 'primary', color2: 'accent', color3: 'core',
    p: { reach: spill, pulse }, glow: 0, close,
  });
  fx.shape(flameCast, {
    name: 'penumbra', size, color: 'accent', color2: 'primary',
    p: { ...cast, spread: softness, shade: 0.62 }, glow: 0, close: castClose,
  });
  fx.shape(flameCast, {
    name: 'shadows', size, color: 'secondary', color2: 'primary',
    p: { ...cast, shade: 0.24 }, glow: 0, close: castClose,
  });
  fx.sound('rain', { loop: true, pitch: 0.58, volume: 0.18 });
}

export default defineEffect({
  id: 'shadow.flame-wall', title: 'Flame shadows on a white wall', category: 'shadow',
  use: 'Place at the centre of a whitewashed wall to cast climbing flame shadows from a fire below it.',
  find: {
    en: ['flame shadows climbing white wall', 'flickering fire shadows', 'firelight on plaster', 'torch shadows on masonry'],
    zh: ['白墙上攀升的火焰阴影', '摇曳的火影', '火光映墙', '墙上的火把投影'],
  },
  events: ['fire.burn'], timing: 'loop', duration: 3, release: 0.65, extent: 2, extentMax: 2.8,
  kind: 'shadow', objects: ['wall'], elemental: true,
  params: {
    radius: { default: 2, min: 1.2, max: 2.8, about: 'Half-width of the patch of wall in units.' },
    count: { default: 5, min: 3, max: 8, about: 'Number of main tongues in the projected silhouette.' },
    height: { default: 1.48, min: 0.82, max: 1.55, about: 'Climbing reach as a share of the wall radius.' },
    curl: { default: 0.14, min: 0.045, max: 0.21, about: 'Sideways bend of the rising tips.' },
    speed: { default: 3, min: 1, max: 6, about: 'Whole waves of flicker per three seconds.' },
    softness: { default: 0.045, min: 0.018, max: 0.085, about: 'Width of the offset half-shadow.' },
    spill: { default: 1.18, min: 0.68, max: 1.62, about: 'Height of the reflected pool of firelight.' },
    grain: { default: 0.62, min: 0.2, max: 1, about: 'Relief of the plaster and brick joints.' },
  },
  variants: {
    candle: { about: 'Three low shadows stir slowly above a small candle.', params: { height: 0.88, speed: 1, count: 3, spill: 0.78 }, scale: 0.76 },
    bonfire: { about: 'A crowd of sharply hooked shadows dances in a tall wash of firelight.', params: { count: 8, curl: 0.2, speed: 5, spill: 1.58 }, speed: 1.15 },
    distant: { about: 'Broad, soft shadows from a distant hearth drift over worn stone.', params: { softness: 0.085, grain: 1, curl: 0.055, speed: 2 }, stretch: [1.3, 0.85] },
    drifting: { about: 'Warm campfire shadows float free with no wall behind them over the treetops.', colors: ['#ff963a', '#7a3417', '#ff6a24', '#ffe8b0'], params: { height: 1.55, curl: 0.21, softness: 0.085, grain: 0.2, spill: 1.55, speed: 2, count: 4 }, scale: 1.1, parts: { wall: { off: true } } },
  },
  build: draw, reduced: draw,
});
