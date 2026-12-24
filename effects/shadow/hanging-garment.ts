import { defineEffect, fade, keys } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { hangingGarment } from '../../shapes/hanging-garment.ts';

type Param = 'radius' | 'width' | 'length' | 'swing' | 'throw' | 'softness' | 'depth' | 'cycles' | 'flutter' | 'profile';

function paint(fx: Fx<Param>, calm: boolean): void {
  const { radius, width, length, swing, throw: offset, softness, depth, cycles, flutter, profile } = fx.p;
  const phase = fx.rand.angle();
  const size = radius * Math.sqrt(fx.intensity);
  const close = { size: keys([0, 1], [0.22, 0.97], [0.6, 0.46], [0.9, 0]) };
  const shared = {
    breadth: width, length,
    swing: calm ? swing * 0.14 : swing,
    offset, softness, depth,
    cycles: calm ? 1 : Math.round(cycles),
    flutter: calm ? flutter * 0.12 : flutter,
    profile: Math.round(profile), phase,
  };
  const pass = (name: string, index: number, color: Role, color2: Role, color3: Role): void => {
    fx.shape(hangingGarment, { name, size, close, color, color2, color3, p: { ...shared, pass: index } });
  };
  pass('wall', 0, 'primary', 'secondary', 'core');
  pass('penumbra', 1, 'primary', 'secondary', 'core');
  pass('shadow', 2, 'primary', 'secondary', 'core');
  pass('garment', 3, 'accent', 'primary', 'core');
  pass('hanger', 4, 'primary', 'secondary', 'core');

  fx.sprites({
    name: 'motes', sprite: 'mote', rate: 6 * fx.intensity, life: [1, 2],
    from: { shape: 'box', w: radius * 1.15, h: radius * 0.95, at: [0.05 * radius, 0.02 * radius] },
    speed: [0.02, 0.12], gravity: -0.03, drag: 0.2, size: [0.03, 0.055],
    alphaOver: fade(0.18, 0.45), color: ['core', 'primary', 'accent'], glow: 0.6,
  });
  fx.sound('wind', { volume: 0.055, pitch: 0.7 });
}

export default defineEffect({
  id: 'shadow.hanging-garment',
  title: 'Hanging garment shadow',
  category: 'shadow',
  use: 'Centre on a sunlit wall where a hanging coat or cloak sways in a draught and throws its moving shadow beside it.',
  find: {
    en: ['hanging garment moving shadow', 'coat on a hook swaying shadow', 'cloak shadow on the wall', 'hanging clothes shadow'],
    zh: ['挂衣影子晃动', '墙上衣架投影', '悬挂衣服移动的影子', '大衣墙上光影'],
  },
  events: ['ambient.dust'],
  timing: 'loop',
  duration: 4,
  release: 0.65,
  extent: 2.3,
  extentMax: 2.9,
  kind: 'shadow',
  objects: ['wall', 'garment', 'hanger'],
  params: {
    radius: { default: 2.3, min: 1.5, max: 2.9, about: 'Half-size of the sunlit patch on the wall.' },
    width: { default: 1, min: 0.72, max: 1.12, about: 'Breadth of the garment relative to its height.' },
    length: { default: 1, min: 0.72, max: 1.12, about: 'Hem length of the garment, from a short jacket to a long coat.' },
    swing: { default: 0.15, min: 0.03, max: 0.22, about: 'Peak pendulum angle of the hanging garment in radians.' },
    throw: { default: 0.2, min: 0.06, max: 0.3, about: 'Distance the cast shadow is thrown from the garment.' },
    softness: { default: 0.055, min: 0.018, max: 0.1, about: 'Width of the diffuse edge around the cast shadow.' },
    depth: { default: 0.86, min: 0.45, max: 1, about: 'Darkness inside the cast shadow.' },
    cycles: { default: 2, min: 1, max: 3, about: 'Complete swings in the four second loop.' },
    flutter: { default: 0.45, min: 0, max: 1, about: 'How much the hem and cuffs ripple in the draught; 0 keeps them still.' },
    profile: { default: 0, min: 0, max: 1, about: 'Choose the silhouette: 0 for a buttoned coat, 1 for a flared cloak.' },
  },
  variants: {
    cloak: {
      about: 'A flared cloak ripples its hem as it swings across the wall.',
      params: { profile: 1, width: 1.02, length: 0.94, flutter: 0.82, swing: 0.17 },
    },
    gust: {
      about: 'A strong draught swings the coat wide over a long soft shadow.',
      params: { swing: 0.21, throw: 0.29, softness: 0.092, flutter: 0.95, cycles: 3 },
      colors: ['#6581bc', '#28335a', '#d3efff'],
    },
    noon: {
      about: 'High sun pins a short crisp shadow right beside the garment.',
      params: { throw: 0.07, softness: 0.02, swing: 0.06, depth: 0.95, cycles: 1 },
    },
    lamplight: {
      about: 'Warm low lamplight throws a deep soft shadow across the plaster.',
      params: { throw: 0.27, softness: 0.085, depth: 0.72, swing: 0.12 },
      colors: ['#e7a466', '#765576', '#ffe5ac'],
    },
    rag: {
      about: 'A loose linen rag with a wide rippling hem swings its soft shadow to and fro.',
      params: { profile: 1, width: 1.12, length: 0.84, flutter: 1, swing: 0.21, throw: 0.26, softness: 0.072, depth: 0.88 },
      colors: ['#b9ad96', '#544c3e', '#f6eedc'],
    },
    tent: {
      about: 'A long coat sways slowly on a wide sunlit canvas tent wall, its crisp shadow rocking beside it.',
      params: { radius: 2.7, width: 0.98, length: 1.08, swing: 0.18, throw: 0.24, softness: 0.045, depth: 0.88, cycles: 1, flutter: 0.68, profile: 0 },
      colors: ['#cda05c', '#6b4a2c', '#f7e6bd'],
    },
  },
  build(fx) {
    paint(fx, false);
  },
  reduced(fx) {
    paint(fx, true);
  },
});
