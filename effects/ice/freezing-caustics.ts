import { bump, clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import { freezingWeb, rimeFern } from '../../shapes/freezing-caustics.ts';

type Controls = 'radius' | 'cells' | 'thickness' | 'ripple' | 'freezeTime' | 'branches' | 'reach' | 'glints';

export default defineEffect({
  id: 'ice.freezing-caustics',
  title: 'Freezing water light web',
  category: 'ice',
  use: 'Place on water where a spreading freeze locks moving reflections into bright seams of ice.',
  find: {
    en: ['freezing water light web', 'water caustics freezing over', 'frost spreading through ripples', 'crystalline light net', 'frozen pool reflections'],
    zh: ['水面光网结冰', '冻结的水波焦散', '冰晶蔓延', '水面凝霜', '冰面光纹'],
  },
  events: ['water.splash'], elemental: true, timing: 'once', duration: 2.5,
  extent: 2.65, extentMax: 3.6, kind: 'lightcast', objects: [],
  params: {
    radius: { default: 2.45, min: 1.65, max: 3.35, about: 'Radius of the patch of reflected light.' },
    cells: { default: 3.6, min: 2.4, max: 5.1, about: 'Number of water cells across a radius.' },
    thickness: { default: 1, min: 0.6, max: 1.55, about: 'Weight of the light seams and ice spines.' },
    ripple: { default: 0.23, min: 0.08, max: 0.36, about: 'How far the water bends each moving seam.' },
    freezeTime: { default: 1.13, min: 0.68, max: 1.46, about: 'Seconds for the freezing front to cross the water.' },
    branches: { default: 4, min: 2, max: 6, about: 'Pairs of side crystals along each ice spine.' },
    reach: { default: 0.16, min: 0.08, max: 0.24, about: 'Length of each side crystal relative to the patch.' },
    glints: { default: 16, min: 5, max: 32, about: 'Pinpoints catching light as the ice sets.' },
  },
  variants: {
    skimIce: { about: 'Thin, widely spaced reflections stiffen slowly on a quiet pond.', params: { cells: 2.5, thickness: 0.7, freezeTime: 1.43, branches: 2, ripple: 0.11 } },
    snapFreeze: { about: 'A fast freeze locks choppy water into a dense net of sparks.', speed: 1.35, params: { freezeTime: 0.7, ripple: 0.34, cells: 4.8, glints: 30 } },
    winterBloom: { about: 'Broad ice feathers spread across a large pool with a drawn-out shimmer.', speed: 0.83, params: { radius: 3.25, reach: 0.23, branches: 6, thickness: 1.35, cells: 2.9 } },
    cosmicWeb: {
      about: 'A slow violet network of glowing filaments and bright galaxy knots grows across the dark like a cosmic web.',
      colors: ['#7a4bff', '#ff4fd8', '#9fe8ff'], speed: 0.55, glow: 1.25, scale: 1.05,
      params: { radius: 3.15, cells: 5, thickness: 1.28, ripple: 0.08, freezeTime: 1.46, glints: 30 },
      parts: { frost: { off: true }, glints: { size: 1.7, glow: 1.25 } },
    },
  },
  build(fx) {
    const { radius, cells, thickness, ripple, freezeTime, branches, reach, glints } = fx.p as Record<Controls, number>;
    const size = radius * Math.sqrt(fx.intensity) / 0.9;
    const salt = fx.rand.range(1, 17);
    const angle = fx.rand.range(0, Math.PI / 3);
    const flat = fx.look.solid > 0;
    const pixel = fx.look.theme.pixel > 0;
    const duration = fx.duration;
    const start = 0.32;
    const spread = (u: number) => clamp01((duration * u - start) / freezeTime);
    const retreat = (u: number) => 1 - ease.smooth(clamp01((u - 0.74) / 0.22));
    const patch = (u: number) => ease.outCubic(clamp01(u / 0.14)) * retreat(u);
    const calm = fx.reduced ? 0.22 : 1;

    const finish = (u: number) => size * (1 - ease.smooth(clamp01((u - 0.93) / 0.04)));
    fx.shape(freezingWeb, {
      name: 'reflections', space: 'ground', size: finish, dur: duration,
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.56,
      alpha: flat ? 1 : keys([0, 0], [0.09, 1], [0.75, 1], [0.96, 0]),
      p: {
        cells: cells * (pixel ? 0.72 : 1), width: thickness * (pixel ? 0.072 : flat ? 0.096 : 0.062), salt,
        clock: u => u * 8 * calm, ripple: ripple * calm,
        front: u => 1.25 * spread(u) - 0.15, radius: u => patch(u) * 0.95 - 0.05,
      },
    });
    fx.shape(rimeFern, {
      name: 'frost', space: 'ground', size: finish, dur: duration,
      color: 'accent', color2: 'primary', color3: 'core', glow: 0.78,
      p: {
        angle, length: u => 1.04 * spread(u) * retreat(u) - 0.09,
        width: (flat ? 0.031 : 0.024) * thickness,
        branches: Math.round(pixel ? 1 + branches * 0.5 : branches), reach,
      },
    });
    fx.sprites({
      name: 'glints', space: 'ground', sprite: 'flare', at: start + 0.52 * freezeTime,
      count: Math.round(glints * fx.intensity), emit: 0.65, life: [0.27, 0.44],
      from: { shape: 'disc', r: size * 0.75 }, speed: 0, size: [size * 0.027, size * 0.065],
      sizeOver: bump(0.38), color: ['primary', 'core', 'accent'], glow: 0.9,
    });
    fx.sound('sweep', { at: start, volume: 0.25, pitch: 1.25 });
    fx.sound('sparkle', { at: start + 0.82 * freezeTime, volume: 0.45, pitch: 1.4 });
  },
});
