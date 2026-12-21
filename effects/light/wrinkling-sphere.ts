import { clamp01, defineEffect, ease, TAU } from '../../core/index.ts';
import { puckeredShell, sphereRadiance } from '../../shapes/wrinkling-sphere.ts';

export default defineEffect({
  id: 'light.wrinkling-sphere',
  title: 'Wrinkling sphere losing glow',
  category: 'light',
  use: 'Play at the centre of a spent energy orb as its light leaks out and its skin puckers shut.',
  find: {
    en: ['wrinkling sphere losing glow', 'shrivelling light orb', 'deflating luminous ball', 'fading orb with creased skin'],
    zh: ['发光球体起皱变暗', '光球萎缩', '能量球失去光芒', '球面皱缩熄灭'],
  },
  events: ['charge.release'], elemental: true,
  timing: 'once', duration: 1.6, extent: 1.82, extentMax: 2.45,
  kind: 'glow', objects: ['shell'],
  params: {
    radius: { default: 1, min: 0.65, max: 1.35, about: 'Radius of the taut sphere before it loses pressure.' },
    folds: { default: 14, min: 8, max: 21, about: 'Frequency of the creases across the skin.' },
    depth: { default: 0.85, min: 0.42, max: 1.15, about: 'Depth of the pinches along the rim and across the face.' },
    drain: { default: 0.58, min: 0.34, max: 0.78, about: 'Fraction of the play before the last light goes out.' },
    shrink: { default: 0.24, min: 0.08, max: 0.43, about: 'Fraction of the radius lost before the final collapse.' },
    count: { default: 28, min: 10, max: 52, about: 'Number of light motes shed from the sphere.' },
    spread: { default: 1.24, min: 0.78, max: 1.65, about: 'Outward speed of the motes in sphere radii per second.' },
  },
  variants: {
    ember: { about: 'A small spent ember cools quickly into deep, broad folds.',
      colors: ['#ff8031', '#952044', '#ffe075'], params: { radius: 0.72, folds: 9, drain: 0.35, depth: 1.1 } },
    pearl: { about: 'A large opal sphere holds its sheen as fine wrinkles form.',
      colors: ['#81e6f6', '#5548ad', '#ffb2df'], params: { radius: 1.26, folds: 20, drain: 0.76, shrink: 0.1, count: 12 } },
    husk: { about: 'A hollow shell sheds a wide shower of light and shrivels tightly.',
      params: { shrink: 0.43, spread: 1.65, count: 50, depth: 1.12, drain: 0.43 }, speed: 1.24 },
  },
  build(fx) {
    const { radius, folds, depth, drain, shrink, count, spread } = fx.p as
      Record<'radius' | 'folds' | 'depth' | 'drain' | 'shrink' | 'count' | 'spread', number>;
    const phase = fx.rand.next() * TAU;
    const bands = fx.look.solid > 0 ? 1 : 0;
    const radiusAt = (u: number) => radius * (1 - shrink * ease.smooth(clamp01(u / 0.78)))
      * (1 - ease.smooth(clamp01((u - 0.69) / 0.27)));
    const charge = (u: number) => 1 - ease.smooth(clamp01(u / drain));
    const fold = (u: number) => depth * ease.smooth(clamp01((u - 0.04) / 0.67));

    fx.shape(sphereRadiance, {
      name: 'halo', dur: 1.6 * drain, color: 'accent', color2: 'primary', glow: 0.9,
      size: u => 1.82 * radiusAt(u * drain) * (1 - 0.16 * u * u - 0.84 * u ** 6),
      p: { phase, bands, charge: u => 1 - ease.smooth(u) },
    });
    fx.sprites({
      name: 'motes', sprite: 'mote', from: { shape: 'ring', r: radius * 0.92 },
      flight: { from3d: { shape: 'sphere', at: [0, 0, 0], r: radius * 0.96 }, dragZ: 1.6 },
      count: count * fx.intensity, emit: drain * 0.84, life: [0.34, 0.58],
      speed: [spread * 0.54 * radius, spread * radius], drag: 1.6,
      size: [radius * 0.041, radius * 0.079], sizeOver: u => (1 - u * u) * ease.outCubic(clamp01(u * 4)),
      color: ['core', 'accent', 'primary'], alphaOver: u => 1 - u * u, glow: 0.82,
    });
    fx.shape(puckeredShell, {
      name: 'shell', dur: 1.6, size: u => radiusAt(u) / 0.84,
      color: 'primary', color2: 'secondary', color3: 'accent',
      p: { phase, bands, frequency: folds, fold, charge },
    });
    fx.sound('sparkle', { pitch: 0.62, volume: 0.28 });
  },
});
