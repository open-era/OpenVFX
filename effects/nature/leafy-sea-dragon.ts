import { defineEffect, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { eelgrassFan, leafDragon } from '../../shapes/leafy-sea-dragon.ts';

function drift(motion: number) {
  return function build(fx: Fx) {
    const { blades, breadth, height, sway, size, lobes, snout, lag } = fx.p as Record<
      'blades' | 'breadth' | 'height' | 'sway' | 'size' | 'lobes' | 'snout' | 'lag', number>;
    const start = fx.rand.next() * 2 * Math.PI;
    const phase = (u: number) => start + 2 * Math.PI * u;
    const tide = sway * motion;
    const scale = 2.1 * Math.sqrt(fx.intensity);
    const close = { size: keys([0, 1], [0.18, 0.94], [0.6, 0.24], [0.85, 0]) };
    const count = Math.round(blades);
    // Upright underwater depth stack: rear eelgrass, two-slice dragon body, foreground shoots.
    fx.shape(eelgrassFan, {
      name: 'eelgrass', size: scale, pos: [0, 0, -0.28], facing: 'upright',
      color: 'secondary', color2: 'primary', color3: 'accent', glow: 0, close,
      p: { phase, tide, count, breadth, height, seed: fx.rand.next() },
    });
    const spot = fx.rand.next() * 6.28;
    const dragonPhase = (u: number) => phase(u) - lag;
    for (const z of [-0.04, 0]) {
      fx.shape(leafDragon, {
        name: 'dragon', size: scale * size, pos: [0, 0, z], facing: 'upright',
        color: 'primary', color2: 'secondary', color3: 'core', glow: 0, close,
        p: { phase: dragonPhase, sway: tide, lobes, snout, spot },
      });
    }
    fx.shape(eelgrassFan, {
      name: 'shoots', size: scale, pos: [0, 0, 0.28], facing: 'upright',
      color: 'secondary', color2: 'accent', color3: 'primary', glow: 0, close,
      p: { phase: u => phase(u) + 0.6, tide, near: 1, count: count - 1, breadth: 1.18 * breadth, height, seed: fx.rand.next() },
    });
    fx.sound('water', { loop: true, volume: 0.10 });
  };
}

export default defineEffect({
  id: 'nature.leafy-sea-dragon', title: 'Leafy sea dragon', category: 'nature',
  use: 'Place at the centre of an underwater grass bed to hide a leafy sea dragon in the swaying blades.',
  find: {
    en: ['camouflaged sea creature swaying blades', 'leafy sea dragon', 'leafy seadragon camouflage', 'seahorse hiding in kelp', 'swaying seagrass mimic'],
    zh: ['叶海龙', '海草间的拟态生物', '随水草摇摆的海龙', '海底伪装', '藏在海藻里的海马'],
  },
  events: ['ambient.dust'], elemental: true, kind: 'strips', objects: ['dragon'],
  timing: 'loop', duration: 4, release: 0.65, extent: 2.1, extentMax: 2.1,
  params: {
    blades: { default: 6, min: 4, max: 8, about: 'Number of long blades in the rear fan.' },
    breadth: { default: 0.059, min: 0.034, max: 0.084, about: 'Width of the folds in each blade.' },
    height: { default: 0.96, min: 0.68, max: 1.02, about: 'Height of the grass relative to the fish.' },
    sway: { default: 0.14, min: 0.04, max: 0.20, about: 'Sideways reach of the tide at the blade tips.' },
    size: { default: 0.9, min: 0.68, max: 1, about: 'Size of the animal relative to the grass bed.' },
    lobes: { default: 1, min: 0.58, max: 1.22, about: 'Length of the leaf fins on the head, back and belly.' },
    snout: { default: 0.36, min: 0.22, max: 0.43, about: 'Reach of the tubular snout beyond the eye.' },
    lag: { default: 1.15, min: 0.1, max: 3, about: 'Delay in radians before the sea dragon follows the grass.' },
  },
  variants: {
    kelpForest: { about: 'Broad jade fronds shelter a small fish in thick kelp.', colors: ['#63bb80', '#155656', '#b6d451', '#f3ffb1'], params: { blades: 8, breadth: 0.082, size: 0.74 } },
    hatchling: { about: 'A short-snouted hatchling hovers over sparse young grass.', params: { blades: 4, height: 0.7, snout: 0.23, lobes: 0.64, size: 0.7 }, speed: 1.3 },
    surge: { about: 'A long-finned adult rocks in a quick surge through thin blades.', params: { size: 1, sway: 0.2, lag: 2.7, lobes: 1.2, breadth: 0.036 }, speed: 1.55 },
  },
  build: drift(1), reduced: drift(0.16),
});
