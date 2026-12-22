import { defineEffect, ease } from '../../core/index.ts';
import { hueSprite } from '../../shapes/hue-sprite.ts';

export default defineEffect({
  id: 'status.sprite-hue-shift',
  title: 'Sprite hue shift',
  category: 'status',
  use: 'Center on a companion when its status changes to tint the whole sprite from the first color to the second.',
  find: {
    en: ['blue sprite turning violet', 'sprite hue shift', 'sprite color change', 'palette tween', 'blue to purple fairy', 'recolor a hovering sprite'],
    zh: ['蓝色精灵变紫色', '精灵变色', '角色色相渐变', '调色板过渡', '变色小精灵'],
  },
  events: ['pickup.powerup'],
  timing: 'once', duration: 2, extent: 1.52, extentMax: 2.08,
  kind: 'wash', objects: ['wings', 'wingsLeft', 'sprite'],
  params: {
    radius: { default: 1.25, min: 0.8, max: 1.64, about: 'Half size of the sprite canvas in world units.' },
    span: { default: 1, min: 0.62, max: 1.15, about: 'Width of the outstretched wings relative to the hood.' },
    flutter: { default: 2.5, min: 1, max: 4, about: 'Wing beats during the color change and settling time.' },
    hover: { default: 0.08, min: 0.015, max: 0.16, about: 'Vertical bob as a share of the sprite radius.' },
    crest: { default: 1, min: 0.69, max: 1.46, about: 'Length of the paired tufts on the hood.' },
    eyes: { default: 1, min: 0.68, max: 1.36, about: 'Size of the two eye lights.' },
    shift: { default: 0.44, min: 0.3, max: 0.58, about: 'Fraction of the play at which the two tints mix equally.' },
    transition: { default: 0.44, min: 0.16, max: 0.54, about: 'Share of the play spent blending between the two colors.' },
  },
  variants: {
    blueToViolet: { about: 'A blue sprite turns violet with pale lilac markings as it opens its wings.',
      colors: ['#0080ff', '#902bff', '#e5ddff', '#f2fbff'], params: { span: 1.13, transition: 0.52, crest: 1.22 } },
    ember: { about: 'A compact amber sprite flushes scarlet in a quick warning beat.',
      colors: ['#ffb823', '#e52a42', '#ffe596'], speed: 1.35, params: { span: 0.76, transition: 0.18, shift: 0.35 } },
    dew: { about: 'A long-eared green sprite drifts slowly into turquoise for a recovery cue.',
      colors: ['#8ddd38', '#00a6bd', '#eaffc8'], speed: 0.78, params: { crest: 1.45, hover: 0.13, flutter: 1.2 } },
    saturate: { about: 'A washed-out grey sprite steadily deepens to a vivid saturated rose as its status charges.',
      colors: ['#b09aa5', '#ff2d7e', '#ffb3d4', '#fff4f8'], speed: 0.9, params: { span: 1.05, transition: 0.54, shift: 0.42 } },
  },
  build(fx) {
    const { radius, span, flutter, hover, crest, eyes, shift, transition } = fx.p as Record<
      'radius' | 'span' | 'flutter' | 'hover' | 'crest' | 'eyes' | 'shift' | 'transition', number>;
    const phase = fx.rand.angle();
    const calm = fx.reduced ? 0.18 : 1;
    const r = radius * Math.sqrt(fx.intensity);
    const smooth = (x: number) => ease.smooth(Math.max(0, Math.min(1, x)));
    const tint = (u: number) => smooth(0.5 + (u - shift) / transition);
    const shine = (u: number) => Math.sin(Math.PI * tint(u));
    const size = (u: number) => r * smooth(u / 0.115) * smooth((0.98 - u) / 0.18) * (1 + 0.055 * calm * shine(u));
    const bob = (u: number) => r * hover * calm * Math.sin(phase + u * 9.4);
    // Depth layers of the hovering spirit in effect units: halo behind, wings hinged at the body's
    // midline and swept back, body in front. The 2D hosts project x/y only, so its picture is unchanged.
    const at = (z: number) => (u: number): [number, number, number] => [0, bob(u), z * r];
    const rot = (u: number) => 0.065 * calm * Math.sin(phase + u * 6.28);
    const spread = (u: number) => span * (0.91 - 0.085 * calm * Math.cos(phase + u * flutter * 2 * Math.PI));
    const common = { dur: fx.duration, size, rot, color: 'primary', color2: 'secondary' } as const;
    const hinge = 0.24;
    const sweep = Math.sin(hinge), face = Math.cos(hinge);
    fx.shape(hueSprite, { ...common, name: 'aura', color3: 'accent', glow: 0.55,
      pos: at(-0.36), facing: 'upright', p: { pass: 0, tint, shine } });
    fx.shape(hueSprite, { ...common, name: 'wings', color3: 'accent',
      pos: at(-0.04), facing: [sweep, 0, face], p: { pass: 1, tint, spread, shine, side: 1 } });
    fx.shape(hueSprite, { ...common, name: 'wingsLeft', color3: 'accent',
      pos: at(-0.04), facing: [-sweep, 0, face], p: { pass: 1, tint, spread, shine, side: -1 } });
    fx.shape(hueSprite, { ...common, name: 'sprite', color3: 'core',
      pos: at(0.1), facing: 'upright', p: { pass: 2, tint, eyes, crest, shine } });
    fx.sound('shield', { at: (shift - transition * 0.5) * fx.duration, volume: 0.28, pitch: 1.35 });
    fx.signal('shifted', (shift + transition * 0.5) * fx.duration);
  },
});
