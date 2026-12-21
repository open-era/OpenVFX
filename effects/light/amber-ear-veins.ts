import { defineEffect } from '../../core/index.ts';
import { auricle } from '../../shapes/amber-auricle.ts';
import { earPool } from '../../shapes/light-amber-ear-veins-depth.ts';

/** The ear pair stands upright with its lobes resting just above the ground mark. */
const LIFT = 0.86;
/** Footprint of the ground pool as a share of the ear pair's half-size. */
const POOL_W = 1;
const POOL_D = 0.46;

export default defineEffect({
  id: 'light.amber-ear-veins',
  title: 'Amber veins glowing in ears',
  category: 'light',
  use: 'Centre between a character’s ears as heightened hearing sends warm light from the lobes through the cartilage.',
  find: {
    en: ['amber veins glowing in ears', 'glowing ear veins', 'pulsing ear capillaries', 'backlit ears', 'heightened hearing'],
    zh: ['耳朵里的琥珀色发光血管', '耳廓血管发光', '耳垂脉动', '透光的耳朵', '听觉强化'],
  },
  events: ['enemy.alert'],
  kind: 'branch', objects: ['ears', 'helix'],
  timing: 'sustained', duration: 2, release: 0.45,
  extent: 2.2, extentMax: 3.6, center: [0, 1.25],
  params: {
    radius: { default: 2, min: 1.3, max: 2.6, about: 'Half span of the pair including the space around the tips.' },
    spacing: { default: 0.49, min: 0.41, max: 0.54, about: 'Distance of each ear from the centre in radii.' },
    lean: { default: 0.13, min: -0.04, max: 0.24, about: 'Outward tilt of the upper ear relative to the lobe.' },
    gauge: { default: 0.023, min: 0.015, max: 0.038, about: 'Thickness of the main vein and its branches.' },
    forks: { default: 5, min: 3, max: 7, about: 'Number of vessels growing from each main vein.' },
    roll: { default: 0.094, min: 0.055, max: 0.14, about: 'Width of the rolled rim of the ear.' },
    surge: { default: 0.92, min: 0.25, max: 1.25, about: 'How much each passing pulse brightens and widens the vessels.' },
    travel: { default: 0.62, min: 0.34, max: 0.87, about: 'Fraction of each beat spent travelling from lobe to tip.' },
  },
  variants: {
    honey: { about: 'A slow warm honey glow fills broad channels in closely set ears.', colors: ['#ffb526', '#852e16', '#f77214', '#fff6bc'], params: { gauge: 0.034, spacing: 0.42, forks: 4 }, speed: 0.72 },
    frost: { about: 'Fine blue capillaries spread over upright ears in the cold.', colors: ['#79edff', '#302d75', '#5c91ee', '#ecffff'], params: { lean: 0, gauge: 0.016, forks: 7, roll: 0.06 } },
    alarm: { about: 'A quick crimson beat lights up splayed ears when danger is near.', colors: ['#ff5236', '#75203e', '#f32b5d', '#fff6d6'], speed: 1.48, params: { surge: 1.22, lean: 0.23, travel: 0.39, forks: 3 } },
  },
  build(fx) {
    const { radius, spacing, lean, gauge, forks, roll, surge, travel } = fx.p as Record<'radius' | 'spacing' | 'lean' | 'gauge' | 'forks' | 'roll' | 'surge' | 'travel', number>;
    const seed = fx.rand.range(0, 6.28);
    const size = radius * Math.sqrt(fx.intensity);
    const close = { size: (u: number) => Math.max(0, 1 - u * 1.72) ** 1.55 };
    const phase = (u: number) => (u - 0.5) / travel + 0.5;
    const surgeNow = fx.reduced ? 0.22 * surge : surge;
    const p = { spacing, lean, gauge, forks: Math.round(forks), roll, seed, phase, surge: surgeNow };
    const common = { size: [size * 0.5, size] as const, close, dur: 2 };
    // Split the pair into two splayed upright ears with stacked cartilage, veins and rolled rim layers in space.
    const earAt = (side: -1 | 1, layerZ: number) => ({
      ...common,
      pos: [side * (0.5 * size + layerZ * 0.42 * size), LIFT * size, layerZ * 0.908 * size] as [number, number, number],
      facing: [side * 0.42, 0, 0.908] as [number, number, number],
    });
    // Beat envelope of the pulse at the lobes, driving the ground pool, the light and the motes.
    const beat = (u: number): number => {
      const ph = phase(u);
      const damp = Math.min(1, Math.max(0, u / 0.1)) * Math.min(1, Math.max(0, (1 - u) / 0.1));
      return Math.exp(-ph * ph * 11) * damp;
    };
    for (const side of [-1, 1] as const) {
      const half = { ...p, side, center: side * 0.5 };
      fx.shape(auricle, {
        ...earAt(side, -0.05), name: 'ears', color: fx.recoloured('ears') ? 'primary' : 'gold', color2: 'secondary', color3: 'accent',
        p: { ...half, layer: 0 },
      });
      fx.shape(auricle, {
        ...earAt(side, 0.055), name: 'helix', color: 'secondary', color2: fx.recoloured('helix') ? 'accent' : 'gold',
        p: { ...half, layer: 1 }, glow: 0.14,
      });
      fx.shape(auricle, {
        ...earAt(side, 0), name: 'veins', color: fx.recoloured('veins') ? 'primary' : 'gold', color2: 'core', color3: fx.recoloured('veins') ? 'accent' : 'gold',
        p: { ...half, layer: 2 }, glow: 0.56,
      });
    }
    // Ground pool of the warm light the glowing vessels cast beneath the ears, pulsing outward with the beat.
    fx.shape(earPool, {
      name: 'veins', space: 'ground', dur: 2,
      size: [size * POOL_W, size * POOL_D],
      color: fx.recoloured('veins') ? 'primary' : 'gold', color2: 'secondary', color3: 'core',
      alpha: 1, glow: 0.5,
      p: { power: 2.15, phase, surge: surgeNow, forks: p.forks, spacing: spacing / POOL_W, seed },
    });
    // Warm motes of light leaving the vessels into the air around the ears, in space.
    fx.field({
      name: 'veins', sprite: 'mote',
      rate: p.forks * 4.2 * fx.intensity,
      life: [0.7, 1.25],
      from3d: { shape: 'box', at: [0, LIFT * size + 0.02 * size, 0], w: 1.9 * size, h: 1.35 * size, d: 0.85 * size },
      speed: [0.05, 0.3], gravity: -0.32, drag: 0.85, dragZ: 1.0,
      flow: { strength: 0.16, scale: 0.7, scroll: 0.8, z: 0.24 },
      size: [0.022 * size, 0.045 * size],
      sizeOver: (u: number) => Math.sin(Math.PI * u),
      alphaOver: (u: number) => Math.sin(Math.PI * u),
      color: fx.recoloured('veins') ? ['core', 'accent', 'primary'] : ['core', 'gold', 'gold'],
      glow: 0.9,
    });
    // A real warm light at the ears for hosts that light the scene.
    fx.light({
      name: 'veins', color: fx.recoloured('veins') ? 'primary' : 'gold',
      radius: 2.2 * size,
      intensity: (u: number) => 0.6 + 1.4 * surgeNow * beat(u),
      pos: [0, LIFT * size + 0.18 * size],
    });
    fx.sound('sparkle', { volume: 0.2 });
  },
});
