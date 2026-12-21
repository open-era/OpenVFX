import { defineEffect, keys } from '../../core/index.ts';
import { rollerShell, rollingGlass } from '../../shapes/glass-cylinder-roll.ts';

export default defineEffect({
  id: 'ambient.glass-cylinder-roll', category: 'ambient', title: 'Glass cylinder rolling over cloth',
  use: 'Play at the middle of a workbench as a glass roller presses the folds out of a piece of fabric.',
  find: {
    en: ['glass cylinder rolling cloth', 'glass tube rolling over fabric', 'smooth wrinkled linen', 'glass roller caustic', 'pressing cloth flat'],
    zh: ['玻璃圆筒滚过布面', '玻璃滚筒', '压平布料', '织物褶皱', '玻璃折射光斑'],
  },
  timing: 'once', duration: 2, extent: 2.1, extentMax: 2.1,
  kind: 'sweep', objects: ['cloth', 'cylinder'], events: ['pickup.item'], elemental: true,
  params: {
    radius: { default: 0.174, min: 0.12, max: 0.215, about: 'Radius of the glass cylinder relative to the frame.' },
    length: { default: 0.69, min: 0.46, max: 0.81, about: 'Length of the roller along the cloth.' },
    travel: { default: 0.78, min: 0.4, max: 0.88, about: 'Distance the roller covers in one pass.' },
    settle: { default: 0.76, min: 0.57, max: 0.88, about: 'Fraction of the play when the cylinder comes to rest.' },
    folds: { default: 5, min: 3, max: 8, about: 'Number of folds across the loose fabric.' },
    loft: { default: 0.047, min: 0.015, max: 0.075, about: 'Height of the wrinkles ahead of the glass.' },
    focus: { default: 0.04, min: 0.018, max: 0.074, about: 'Width of the light gathered into the cloth by the lens.' },
  },
  variants: {
    silk: { about: 'A slim roller glides across fine ripples in rose silk.', colors: ['#ff92ac', '#6a2958', '#ffce86'], params: { radius: 0.125, folds: 8, loft: 0.023, settle: 0.61 } },
    heavy: { about: 'Thick crystal slowly presses three deep folds out of coarse fabric.', speed: 0.8, params: { radius: 0.21, length: 0.79, loft: 0.072, folds: 3, settle: 0.87 } },
    backRoll: { about: 'A short sea-green cylinder rolls back and lifts the nap.', reverse: true, colors: ['#6ae6cd', '#234677', '#b3f58b'], params: { length: 0.48, travel: 0.87, focus: 0.065 } },
  },
  build(fx) {
    const { radius, length, travel, settle, folds, loft, focus } = fx.p as Record<'radius' | 'length' | 'travel' | 'settle' | 'folds' | 'loft' | 'focus', number>;
    const phase = fx.rand.angle();
    const roll = (u: number) => {
      const t = Math.min(1, Math.max(0, (u - 0.09) / (settle - 0.09)));
      return travel * (t * t * (3 - 2 * t) - 0.5) * (fx.reduced ? 0.24 : 1);
    };
    const span = keys([0, 0], [0.055, 0.8], [0.13, 1], [0.81, 1], [0.89, 0.66], [0.945, 0.16], [0.97, 0]);
    const size = (u: number) => 2.1 * Math.sqrt(fx.intensity) * span(u);
    const p = { radius, halfLen: length * 0.5, shift: roll, folds, loft, focus, phase };
    const surface = { facing: 'floor', size } as const;
    const turn = Math.atan2(-0.436, 0.90);
    // Split the swatch's vertical offset along and across the roller's axle.
    const travelAt = (u: number) => (roll(u) + 0.065 * 0.436) * size(u);
    fx.shape(rollingGlass, { name: 'cloth', ...surface, color: 'secondary', color2: 'primary', color3: 'accent', glow: 0, p });
    fx.shape(rollingGlass, { name: 'caustic', ...surface, color: 'accent', color2: 'core', color3: 'primary', glow: 0.42, p: { ...p, pass: 1 } });
    fx.mesh({ name: 'cylinder', geometry: rollerShell(radius, length), size,
      radius: travelAt, rot: turn,
      color: 'accent', color2: 'secondary', color3: 'primary', rim: 0.7, emissive: 0.12, alpha: 0.61,
      fallback: 'none',
    });
    const lens = { ...surface, pos: (u: number): [number, number, number] => [0, radius * size(u), 0] } as const;
    fx.shape(rollingGlass, { name: 'cylinder', ...lens, color: 'primary', color2: 'secondary', color3: 'accent', glow: 0, p: { ...p, pass: 2 } });
    fx.shape(rollingGlass, { name: 'reflections', ...lens, color: 'core', color2: 'accent', color3: 'primary', glow: 0.26, p: { ...p, pass: 3 } });
    fx.sound('sweep', { at: 0.2, volume: 0.19, pitch: 0.77 });
    fx.sound('sparkle', { at: settle * fx.duration, volume: 0.12, pitch: 1.25 });
  },
});
