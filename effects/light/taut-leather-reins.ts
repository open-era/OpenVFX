import { defineEffect, ease, keys } from '../../core/index.ts';
import { reinPair } from '../../shapes/taut-leather-reins.ts';

export default defineEffect({
  id: 'light.taut-leather-reins',
  title: 'Glowing taut leather reins',
  category: 'light',
  use: 'Place midway between the rider’s grip and the bit as a mount surges forward and both reins pull tight.',
  find: {
    en: ['glowing taut leather reins', 'horse reins pulled tight', 'light running along bridle straps', 'enchanted riding tack'],
    zh: ['发光的绷紧皮缰绳', '拉紧马缰', '缰绳流光', '发光马具'],
  },
  events: ['dash', 'charge.release'],
  kind: 'cord', objects: ['leather', 'bitRings'], elemental: true,
  timing: 'once', duration: 1.6, extent: 2.2, extentMax: 2.7,
  params: {
    reach: { default: 2.2, min: 1.5, max: 2.7, about: 'Half-size of the rein assembly in game units.' },
    gap: { default: 0.35, min: 0.24, max: 0.47, about: 'Separation of the bit rings relative to the full span.' },
    width: { default: 0.045, min: 0.034, max: 0.057, about: 'Width of each strap relative to the full span.' },
    rings: { default: 0.102, min: 0.078, max: 0.122, about: 'Radius of the polished bit rings relative to reach.' },
    stitches: { default: 17, min: 9, max: 26, about: 'Number of saddle stitches per strap length.' },
    slack: { default: 0.19, min: 0.07, max: 0.27, about: 'Sag of the leather before the pull.' },
    pull: { default: 0.31, min: 0.2, max: 0.46, about: 'Fraction of the play spent drawing the reins taut.' },
    halo: { default: 0.13, min: 0.065, max: 0.2, about: 'Reach of the light spilling off the edges.' },
  },
  variants: {
    chestnut: { about: 'Warm chestnut leather and brass rings for a heavy harness.', colors: ['#bc612d', '#53261e', '#ffc455', '#fff6cd'], params: { width: 0.057, rings: 0.12, stitches: 11 } },
    racing: { about: 'Narrow, close-set reins tighten quickly for a sprint.', speed: 1.35, params: { gap: 0.24, pull: 0.2, width: 0.035, slack: 0.1 } },
    moonlit: { about: 'A slow silver-blue gleam spreads across widely spaced reins.', colors: ['#508be8', '#28225b', '#80faff', '#ecffff'], speed: 0.8, params: { gap: 0.46, halo: 0.2, pull: 0.43 } },
  },
  build(fx) {
    const { reach, gap, width, rings, stitches, slack, pull, halo } = fx.p as Record<
      'reach' | 'gap' | 'width' | 'rings' | 'stitches' | 'slack' | 'pull' | 'halo', number>;
    const phase = fx.rand.range(0.05, 0.95);
    const pitch = fx.rand.range(0.42, 0.56);
    const calm = fx.reduced;
    const strength = calm ? 0.25 : 1;
    const tension = (u: number) => ease.outCubic(Math.min(1, (u / pull) ** 3));
    const size = keys([0, 0], [0.08, 0.88], [0.16, 1], [0.77, 1], [0.85, 0.82], [0.94, 0]);
    const energy = keys([0, 0.32], [pull * 0.8, 0.66], [pull, 1], [0.7, 0.78], [0.94, 0.25]);
    const spec = { dur: fx.duration, size: (u: number) => reach * size(u) };
    const p = {
      gap, halfBand: width, eye: rings, stitches: Math.round(stitches), pitch, phase, spread: halo,
      draw: (u: number) => strength * 0.28 * (1 - tension(u)),
      bend: (u: number) => strength * slack * (1 - tension(u)) + 0.012 +
        (calm ? 0 : 0.022 * Math.sin((u - pull) * 38) * Math.exp(-10 * Math.abs(u - pull))),
      energy: (u: number) => (calm ? 0.64 : energy(u)) * Math.sqrt(fx.intensity),
      front: (u: number) => calm ? 0.56 : (u - pull * 0.35) / 0.54,
    };
    fx.shape(reinPair, { ...spec, name: 'aura', color: 'primary', color2: 'accent', glow: 0.85, p: { ...p, pass: 0 } });
    fx.shape(reinPair, { ...spec, name: 'bitRings', color: 'secondary', color2: 'accent', color3: 'core', p: { ...p, pass: 1 } });
    fx.shape(reinPair, { ...spec, name: 'leather', color: 'secondary', color2: 'primary', color3: 'accent', p: { ...p, pass: 2 } });
    fx.shape(reinPair, { ...spec, name: 'edgeLight', color: 'accent', color2: 'core', color3: 'primary', glow: 0.72, p: { ...p, pass: 3 } });
    fx.sound('hit', { at: pull * fx.duration, volume: 0.34, pitch: 1.25 });
  },
});
