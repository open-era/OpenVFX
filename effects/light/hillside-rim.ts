import { defineEffect, keys } from '../../core/index.ts';
import type { Vec3 } from '../../core/index.ts';
import { hillside } from '../../shapes/hillside-rim.ts';

export default defineEffect({
  id: 'light.hillside-rim',
  title: 'Soft hillside glow',
  category: 'light',
  use: 'Place at the midpoint of a distant hillside to pick out the rolling skyline in pale light through the mist.',
  find: {
    en: ['pale hillside outline glows softly', 'backlit rolling hills', 'soft ridge light', 'misty hill silhouette', 'glowing ridgeline'],
    zh: ['山坡轮廓泛着微光', '柔和山脊光', '薄雾中的山丘', '逆光山峦'],
  },
  events: ['weather.fog'],
  timing: 'loop', duration: 4, release: 0.8,
  extent: 4, extentMax: 5.5,
  kind: 'rim', objects: ['hills'], elemental: true,
  params: {
    span: { default: 4, min: 2.8, max: 5.5, about: 'Half the width of the landscape in units.' },
    relief: { default: 1, min: 0.65, max: 1.42, about: 'Height of the rounded hills above the valley.' },
    crest: { default: -0.24, min: -0.43, max: 0.06, about: 'Horizontal position of the high summit relative to the midpoint.' },
    folds: { default: 0.82, min: 0.18, max: 1.6, about: 'Strength of the small undulations across the slopes.' },
    breadth: { default: 0.16, min: 0.08, max: 0.25, about: 'Reach of the luminous haze on either side of the skyline.' },
    line: { default: 0.029, min: 0.017, max: 0.055, about: 'Thickness of the pale edge along the ridge.' },
    pulse: { default: 0.27, min: 0.08, max: 0.48, about: 'Depth of the slow swell in the light on the summits.' },
  },
  variants: {
    moonrise: { about: 'Silver blue light catches the narrow lip of a high ridge.', colors: ['#a5dafa', '#383c78', '#657de0', '#f6fbff'], params: { relief: 1.36, line: 0.019, folds: 1.35 } },
    daybreak: { about: 'A wide peach glow fills the saddle between low hills at dawn.', colors: ['#ffbd80', '#814775', '#f68d79', '#fff7cf'], params: { relief: 0.75, breadth: 0.24, crest: -0.39, folds: 0.35 } },
    contour: { about: 'A bold luminous contour without terrain sits over an existing horizon.', parts: { hills: { off: true } }, params: { line: 0.051, breadth: 0.1, crest: -0.06 } },
    paleTrace: { about: 'A pale luminous line traces a jagged low skyline as its light pulses brighter across it.', colors: ['#e9f8ff', '#1b3347', '#a6e6ff', '#f7fdff'], params: { span: 5, relief: 0.8, crest: 0.02, folds: 1.6, breadth: 0.08, line: 0.034, pulse: 0.48 } },
  },
  build(fx) {
    const { span, relief, crest, folds, breadth, line, pulse } = fx.p as Record<'span' | 'relief' | 'crest' | 'folds' | 'breadth' | 'line' | 'pulse', number>;
    const size = span * Math.sqrt(fx.intensity);
    const phase = fx.rand.next() * Math.PI * 2;
    const light = (u: number) => 1 + pulse * Math.sin(2 * Math.PI * u + phase);
    const ridge = { relief, crest, folds, phase, light };
    const close = {
      size: keys([0, 1], [0.45, 1], [0.72, 0.46], [0.86, 0], [1, 0]),
      p: { open: keys([0, 1], [0.25, 0.87], [0.86, 0], [1, 0]) },
    };
    const flat = fx.look.solid > 0;
    const zScale = size / 4;
    const zPos = (zOff: number): Vec3 => [0, 0, zOff * zScale];
    // Separate distant ridge, mist bank, near slope, and glowing skyline upright in z for true landscape parallax.
    fx.shape(hillside, { name: 'hills', facing: 'upright', pos: zPos(-0.56), size: size * 0.96, color: 'secondary', color2: 'secondary', color3: 'secondary',
      alpha: flat ? 1 : 0.42, p: { ...ridge, pass: 0 }, close, glow: 0 });
    fx.shape(hillside, { name: 'haze', facing: 'upright', pos: zPos(-0.24), size, color: 'primary', color2: 'accent',
      p: { ...ridge, pass: 1, breadth }, close, glow: 0.62 });
    fx.shape(hillside, { name: 'hills', facing: 'upright', pos: zPos(0), size, color: 'secondary', color2: 'accent', color3: 'primary',
      p: { ...ridge, pass: 0 }, close, glow: 0 });
    fx.shape(hillside, { name: 'rim', facing: 'upright', pos: zPos(0.18), size, color: fx.recoloured('rim', true) ? 'primary' : 'accent', color2: fx.recoloured('rim', true) ? 'primary' : 'core',
      p: { ...ridge, pass: 2, line }, close, glow: 0.82 });
    fx.sound('shield', { volume: 0.1, pitch: 0.76 });
  },
});
