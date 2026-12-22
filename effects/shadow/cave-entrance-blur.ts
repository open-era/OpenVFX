import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { caveMouth } from '../../shapes/cave-entrance-blur.ts';

type Controls = 'radius' | 'opening' | 'height' | 'blur' | 'teeth' | 'mist' | 'drift' | 'breath';

function entrance(fx: Fx<Controls>, calm: boolean) {
  const { radius, opening, height, blur, teeth, mist, drift, breath } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const size = radius * k;
  const phase = fx.rand.angle();
  const motion = calm ? 0.14 : 1;
  const close = { size: keys([0, 1], [0.15, 0.96], [0.66, 0.16], [0.88, 0], [1, 0]) };
  for (const [layer, name] of ['arch', 'shadow', 'groundMist', 'scree'].entries()) {
    const pos =
      layer === 0 ? [0, 0, -0.06 * k] as const
        : layer === 1 ? (u: number) => [0, 0, (-0.015 + 0.02 * motion * Math.sin(TAU * u + phase)) * k] as const
          : layer === 2 ? (u: number) => [0, 0, (0.035 + 0.025 * motion * Math.cos(TAU * u)) * k] as const
            : [0, 0, 0.065 * k] as const;
    fx.shape(caveMouth, {
      name, size, close, pos, facing: 'upright', color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      p: {
        layer, opening, height, teeth, mist, tint: fx.recoloured(name) ? 1 : 0,
        blur: u => blur * (1 + 0.28 * motion * Math.cos(TAU * u + phase)),
        swell: u => breath * motion * Math.sin(TAU * u + phase),
        gust: u => drift * motion * Math.sin(TAU * u),
        eddy: u => drift * motion * Math.cos(2 * TAU * u + phase),
      },
    });
  }
  fx.sound('sweep', { volume: 0.14, pitch: 0.54 });
}

export default defineEffect({
  id: 'shadow.cave-entrance-blur',
  title: 'Blurred dark cave entrance',
  category: 'shadow',
  kind: 'shadow',
  objects: ['arch', 'scree'],
  use: 'Center on a cave mouth to mark a dark passage with a soft breathing shadow and a low bank of drifting mist.',
  find: {
    en: ['cave silhouette blur dark entrance', 'blurred cave mouth', 'dark cavern opening', 'misty grotto', 'stalactite shadows', 'shadowy tunnel entrance'],
    zh: ['模糊的黑暗洞穴入口', '山洞剪影', '洞口阴影', '钟乳石洞穴', '洞口薄雾'],
  },
  events: ['ambient.dust'],
  timing: 'loop',
  duration: 4,
  release: 0.8,
  extent: 2.5,
  extentMax: 3.5,
  params: {
    radius: { default: 2.5, min: 1.5, max: 3.5, about: 'Half-width of the whole cave and its apron of loose rock.' },
    opening: { default: 0.55, min: 0.34, max: 0.64, about: 'Width of the dark passage inside the arch.' },
    height: { default: 0.48, min: 0.24, max: 0.57, about: 'Height of the vault above the middle of the entrance.' },
    blur: { default: 0.063, min: 0.012, max: 0.13, about: 'Softness of the silhouette where the shadow meets the rock.' },
    teeth: { default: 0.19, min: 0.04, max: 0.32, about: 'Length of the hanging points of stone.' },
    mist: { default: 0.12, min: 0.05, max: 0.21, about: 'Thickness of the mist curling across the threshold.' },
    drift: { default: 0.22, min: 0.04, max: 0.35, about: 'Distance the wisps travel across the entrance each cycle.' },
    breath: { default: 0.045, min: 0.01, max: 0.075, about: 'How far the edge of the shadow advances and recedes.' },
  },
  variants: {
    crevice: { about: 'A narrow steep crack with long stone teeth guards a hidden passage.', params: { opening: 0.34, height: 0.56, blur: 0.022, teeth: 0.29 }, stretch: [0.78, 1.12] },
    seaCave: { about: 'A low wide sea cave exhales a thick bank of turquoise mist.', colors: ['#43898b', '#24304f', '#99ffec'], params: { height: 0.24, opening: 0.63, mist: 0.2, drift: 0.34, teeth: 0.05 } },
    furnace: { about: 'Ember light spills through the fog at the entrance to a volcanic tunnel.', colors: ['#e15329', '#491637', '#ffcd65'], params: { blur: 0.12, breath: 0.075, mist: 0.16 }, speed: 1.35 },
  },
  build(fx) { entrance(fx, false); },
  reduced(fx) { entrance(fx, true); },
});
