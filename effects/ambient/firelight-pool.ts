import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { firelightPool } from '../../shapes/firelight-pool.ts';

type Param = 'radius' | 'flicker' | 'sway' | 'softness' | 'focus' | 'grain' | 'relief' | 'weave';

function illuminate(fx: Fx<Param>, calm: boolean) {
  const { radius, flicker, sway, softness, focus, grain, relief, weave } = fx.p as Record<Param, number>;
  const size = radius * Math.sqrt(fx.intensity);
  const a = TAU * fx.rand.next(), b = TAU * fx.rand.next();
  const strength = calm ? 0.1 : flicker;
  const drift = calm ? 0.008 : sway;
  // Integer harmonics keep the two wandering lobes continuous at the loop seam.
  const flare = (u: number) => strength * (0.50 * Math.sin(TAU * 3 * u + a) + 0.31 * Math.sin(TAU * 7 * u + b)
    + 0.19 * Math.cos(TAU * 11 * u + a + b));
  const lean = (u: number) => drift * (0.75 * Math.sin(TAU * 2 * u + b) + 0.25 * Math.cos(TAU * 5 * u + a));
  const lift = (u: number) => drift * (0.54 * Math.cos(TAU * 3 * u + a) + 0.25 * Math.sin(TAU * 7 * u + b));
  // One projected centre: height on the plaster, distance along the floor for the spill.
  // The woven rug receives the entire pattern in the same ground plane.
  const rug = weave > 0.5;
  const height = rug ? 0 : size * 0.18;
  // The wall meets the floor just behind the pool. Keep the surface
  // relief fixed to that wall as the light moves over it, not to the viewer.
  const receiver = (raised: number) => rug
    ? { space: 'ground' as const, pos: [0, 0, raised] as const }
    : { facing: 'upright' as const, pos: [0, height, -size * 0.23 + raised] as const };
  const common = {
    dur: fx.duration, size,
    close: { size: keys([0, 1], [0.24, 0.91], [0.72, 0.18], [0.89, 0]), alpha: keys([0, 1], [0.79, 0]) },
  };
  const surface = { flare, lean, lift, feather: softness, focus, grain, relief,
    weave, flat: fx.look.solid > 0 ? 1 : 0 };
  const warm = (name: string) => !fx.look.element && !fx.recoloured(name);
  fx.shape(firelightPool, {
    ...common, space: 'ground', pos: [0, height, 0], name: 'spill', color: warm('spill') ? 'gold' : 'secondary', color2: warm('spill') ? 'gold' : 'accent',
    glow: 0.27, p: { ...surface, layer: 0 },
  });
  fx.shape(firelightPool, {
    ...common, ...receiver(0.002 * size), name: 'hotspot', color: warm('hotspot') ? 'gold' : 'primary',
    color2: warm('hotspot') && fx.look.backdrop === 'light' ? 'gold' : 'core',
    glow: 0.48, p: { ...surface, layer: 1 },
  });
  fx.shape(firelightPool, {
    ...common, ...receiver(0.012 * size * relief), name: 'surface', color: warm('surface') ? 'gold' : 'secondary',
    color2: warm('surface') ? 'gold' : 'accent', color3: 'core', glow: 0, p: { ...surface, layer: 2 },
  });
  fx.light({ name: 'spill', dur: fx.duration, color: warm('spill') ? 'gold' : 'secondary', radius: size * 0.75,
    intensity: u => fx.intensity * (0.63 + 0.32 * flare(u)) });
  fx.sound('rain', { loop: true, pitch: 0.57, volume: 0.065 });
}

export default defineEffect({
  id: 'ambient.firelight-pool',
  title: 'Flickering firelight on plaster',
  category: 'ambient',
  use: 'Place the circle on a plaster wall opposite a flame to catch its wavering light and reveal the rough surface.',
  find: {
    en: ['flickering firelight circle on plaster', 'torchlight on wall', 'hearth light', 'candle glow on stucco', 'firelight pool'],
    zh: ['灰泥墙上摇曳的火光', '火光光斑', '墙面烛光', '壁炉映光'],
  },
  events: ['fire.burn'],
  timing: 'loop', duration: 3, attack: 0.18, release: 0.55,
  extent: 2.4, extentMax: 3.4,
  kind: 'glow', objects: ['surface'], elemental: true,
  params: {
    radius: { default: 2.4, min: 1.35, max: 3.4, about: 'Half-width of the illuminated patch including scattered light.' },
    flicker: { default: 0.86, min: 0.12, max: 1.1, about: 'Depth of the irregular changes in brightness and reach.' },
    sway: { default: 0.059, min: 0.008, max: 0.09, about: 'How far the flame shifts the pool across the surface.' },
    softness: { default: 0.36, min: 0.18, max: 0.5, about: 'Width of the penumbra at the edge of the circle.' },
    focus: { default: 0.43, min: 0.26, max: 0.57, about: 'Width of the bright reflection inside the pool.' },
    grain: { default: 1, min: 0.5, max: 1.55, about: 'Fineness of plaster pits or the repeat of the woven pattern.' },
    relief: { default: 0.85, min: 0.48, max: 1.35, about: 'Contrast of raised flecks and small shadows.' },
    weave: { default: 0, min: 0, max: 1, about: 'Blend from plain plaster at 0 to woven diamonds at 1, laid on the floor above halfway.' },
  },
  variants: {
    rug: { about: 'A broad hearth reflection flickers across a diamond-patterned rug on the floor.',
      colors: ['#ffbb56', '#e96124', '#ffdf83', '#ffedb6'], params: { weave: 1, grain: 0.77, relief: 0.82, focus: 0.5 }, stretch: [1, 0.73] },
    candle: { about: 'A little candle casts a quiet oval of honey light in a niche.',
      params: { radius: 1.55, flicker: 0.38, focus: 0.3, sway: 0.024, softness: 0.46 }, stretch: [0.8, 1], speed: 0.72 },
    bonfire: { about: 'A large orange wash jumps in a draught beside a roaring bonfire.',
      colors: ['#ff932d', '#d9390a', '#ffbc52', '#ffe794'], params: { radius: 3, sway: 0.084, flicker: 1.07, focus: 0.55, grain: 0.68 } },
    fadingFirelight: { about: 'A low orange firelight sinks and slowly dims to a weak glow, its heat fading across rough contours.',
      colors: ['#ff8800', '#7d2708', '#ff8a22', '#ffab4d'], speed: 0.6, intensity: 0.72, glow: 0.8, brightness: 0.92,
      params: { radius: 1.8, flicker: 0.22, sway: 0.02, softness: 0.5, focus: 0.29, grain: 1.4, relief: 1.3 } },
  },
  build(fx) { illuminate(fx, false); },
  reduced(fx) { illuminate(fx, true); },
});
