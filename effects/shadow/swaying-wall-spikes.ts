import { defineEffect, keys } from '../../core/index.ts';
import { wallProjection } from '../../shapes/swaying-wall-projection.ts';

export default defineEffect({
  id: 'shadow.swaying-wall-spikes',
  title: 'Swaying spike shadows on a wall',
  category: 'shadow',
  use: 'Place at the centre of a wall to cast moving spearpoint shadows in a slanting patch of light.',
  find: {
    en: ['swaying wall spike shadows', 'spiked fence shadow', 'rocking spearhead silhouettes', 'moving iron railing shadows'],
    zh: ['墙上摇曳的尖刺影子', '铁栅栏投影', '晃动的尖矛阴影'],
  },
  events: ['ambient.dust'],
  timing: 'loop', duration: 4, release: 0.65,
  extent: 2.2, extentMax: 2.8,
  kind: 'shadow', objects: ['wall'],
  params: {
    width: { default: 2.2, min: 1.5, max: 2.8, about: 'Half-width of the projected light.' },
    height: { default: 1.85, min: 1.4, max: 2.5, about: 'Half-height of the lit wall.' },
    count: { default: 6, min: 4, max: 8, about: 'Number of silhouettes along the lower edge.' },
    reach: { default: 1, min: 0.72, max: 1.12, about: 'Length of each shadow cast up the wall.' },
    breadth: { default: 1, min: 0.72, max: 1.24, about: 'Width of the points relative to their spacing.' },
    form: { default: 0, min: 0, max: 3, about: 'Profile: 0 for iron spikes, 1 for jagged teeth, 2 for leaves or 3 for flowers.' },
    swing: { default: 0.21, min: 0.06, max: 0.36, about: 'Sideways travel at the tips of the shadows.' },
    lean: { default: -0.05, min: -0.25, max: 0.25, about: 'Slant of the projection at rest.' },
    blur: { default: 0.043, min: 0.015, max: 0.085, about: 'Spread of the offset penumbra.' },
    depth: { default: 1, min: 0.55, max: 1.5, about: 'Darkness of the cast silhouettes.' },
  },
  variants: {
    leaves: { about: 'A breeze bends sprays of pointed leaves across the wall.', params: { form: 2, count: 5, breadth: 0.84, swing: 0.23, lean: 0.07, blur: 0.026 }, colors: ['#bbdcab', '#659788', '#fff4bc'] },
    flowers: { about: 'Broad petalled flowers nod above their leaves in late sunlight.', params: { form: 3, count: 4, breadth: 1.12, swing: 0.17, blur: 0.025 }, colors: ['#ffca8c', '#aa647b', '#fff3d4'], speed: 0.78 },
    jagged: { about: 'A close row of uneven saw teeth rocks in a sharp sidelight.', params: { form: 1, count: 8, lean: -0.2, reach: 1.1, blur: 0.02 }, speed: 1.3 },
  },
  build(fx) {
    const { width, height, count, reach, breadth, form, swing, lean, blur, depth } = fx.p as Record<
      'width' | 'height' | 'count' | 'reach' | 'breadth' | 'form' | 'swing' | 'lean' | 'blur' | 'depth', number>;
    const phase = fx.rand.angle();
    const k = Math.sqrt(fx.intensity);
    const motion = fx.reduced ? 0.15 : 1;
    const close = { size: keys([0, 1], [0.28, 0.92], [0.61, 0.44], [0.82, 0]),
      p: { cut: keys([0, 1], [0.38, 0.56], [0.75, 0]) } };
    // The lit wall and its soft penumbra stand at the back; the swaying row of points stands in front of them.
    const depths = [-0.1, -0.09, 0.03];
    for (const [pass, name] of ['wall', 'penumbra', 'silhouettes'].entries()) {
      fx.shape(wallProjection, {
        name, size: [width * k, height * k], color: 'primary', color2: 'secondary', color3: 'accent',
        facing: 'upright', pos: [0, 0, depths[pass]! * height * k],
        p: { pass, count: Math.round(count), reach, breadth, form: Math.round(form), swing: swing * motion,
          lean, phase, blur, depth, cut: 1 }, close,
      });
    }
    fx.sound('sweep', { volume: 0.09, pitch: 0.72 });
  },
});
