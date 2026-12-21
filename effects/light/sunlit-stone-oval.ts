import { defineEffect, ease, fade } from '../../core/index.ts';
import { sunPaving, sunWindow } from '../../shapes/sunlit-stone-oval.ts';

export default defineEffect({
  id: 'light.sunlit-stone-oval',
  title: 'Sunlight spreading across stone',
  category: 'light',
  kind: 'glow',
  objects: ['flagstones'],
  use: 'Place at the centre of a stone floor as a break in the clouds lets a widening oval of sunlight through.',
  find: {
    en: ['sunlit oval spreading across stone', 'sun patch on flagstones', 'pool of daylight widening on a courtyard floor', 'sunlight on paving stones'],
    zh: ['石板上扩散的椭圆形阳光', '庭院地面的光斑', '阳光洒在石砖上'],
  },
  events: ['level.start', 'spawn'],
  timing: 'once', duration: 2.8, extent: 2.4, extentMax: 3.25,
  params: {
    radius: { default: 1.85, min: 1.15, max: 2.5, about: 'Half length of the fully open patch in floor units.' },
    depth: { default: 0.56, min: 0.34, max: 0.8, about: 'Ratio of the short axis to the long one.' },
    angle: { default: 0.21, min: -0.6, max: 0.65, about: 'Angle of the opening across the paving in radians.' },
    spread: { default: 1.55, min: 0.65, max: 1.92, about: 'Seconds for the patch to reach full size.' },
    feather: { default: 0.12, min: 0.045, max: 0.21, about: 'Softness of the sunlit edge as a fraction of its reach.' },
    grain: { default: 1, min: 0.68, max: 1.55, about: 'Number of stone courses relative to the usual paving.' },
    seam: { default: 0.028, min: 0.014, max: 0.054, about: 'Width of mortar relative to the stone course.' },
    count: { default: 21, min: 8, max: 48, about: 'Dust grains drifting in the light above the floor.' },
  },
  variants: {
    clerestory: { about: 'A narrow slant of light cuts diagonally across large slabs.', params: { depth: 0.35, angle: 0.62, grain: 0.7, feather: 0.05 } },
    midday: { about: 'A broad, nearly round opening lights the courtyard at once.', params: { radius: 2.35, depth: 0.79, spread: 0.8, count: 12 } },
    sunset: { about: 'Low amber light creeps slowly over close-set paving.', colors: ['#ffab47', '#9d4b39', '#ffda82', '#fff1bc'], params: { angle: -0.32, depth: 0.42, spread: 1.9, grain: 1.4, count: 38 } },
  },
  build(fx) {
    const { radius, depth, angle, spread, feather, grain, seam, count } = fx.p as Record<
      'radius' | 'depth' | 'angle' | 'spread' | 'feather' | 'grain' | 'seam' | 'count', number>;
    const scale = radius * Math.sqrt(fx.intensity) / 0.76;
    const phase = fx.rand.range(1.3, 7.7);
    const shift = fx.reduced ? 0 : fx.rand.range(0.19, 0.29);
    const opening = (u: number) => ease.out(Math.min(1, u * fx.duration / spread));
    const span = (u: number) => (0.07 + 0.93 * opening(u)) * ease.inOut(Math.min(1, (1 - u) / 0.26));
    const origin = (u: number) => shift * (opening(u) - 1);
    const pos = (u: number): [number, number] => [origin(u) * scale, 0];
    const size = (u: number) => scale * span(u);
    const tail = fx.look.solid > 0 ? 1 : fade(0.09, 0.27);
    // A cool half-shadow, a warm body and a smaller, oblique patch of direct light.
    fx.shape(sunWindow, {
      name: 'penumbra', space: 'ground', size, pos, alpha: tail, glow: 0.12,
      color: 'secondary', color2: 'gold', color3: 'primary', p: { depth, angle, feather },
    });
    fx.shape(sunWindow, {
      name: 'sunlight', space: 'ground', size: u => size(u) * 0.89, pos, alpha: tail, glow: 0.28,
      color: 'gold', color2: 'core', color3: 'secondary', p: { depth, angle, feather },
    });
    fx.shape(sunWindow, {
      name: 'directLight', space: 'ground', size: u => size(u) * 0.62,
      pos: u => [origin(u) * scale - size(u) * 0.1 * Math.cos(angle), -size(u) * 0.1 * Math.sin(angle)],
      alpha: tail, glow: 0.27,
      color: fx.recoloured('directLight') ? 'accent' : 'gold', color2: 'core', color3: 'gold',
      p: { depth, angle, feather: feather * 1.45 },
    });
    fx.shape(sunPaving, {
      name: 'flagstones', space: 'ground', size, pos, alpha: tail,
      color: 'secondary', color2: 'primary', color3: 'core', p: { depth, angle, span, origin, grain, phase, seam },
    });
    fx.light({ name: 'sunlight', color: 'gold', radius: radius * 1.2, intensity: u => 0.68 * span(u) * fx.intensity });
    fx.field({
      name: 'dust', sprite: 'mote', count: count * fx.intensity, at: 0.35, emit: 1.31,
      from3d: { shape: 'box', at: [0, 0.55 * scale, 0], w: scale * 0.88, h: 0.58 * scale, d: scale * depth * 0.72 },
      life: [0.52, 0.96], speed: [0.07, 0.22], gravity: -0.36, drag: 0.7,
      size: [0.032, 0.056], sizeOver: fade(0.23, 0.41), color: ['gold', 'core', 'accent'], glow: 0.65,
    });
    fx.sound('chime', { at: spread * 0.54, volume: 0.12, pitch: 1.12 });
  },
});
