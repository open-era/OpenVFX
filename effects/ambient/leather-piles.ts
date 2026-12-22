import { defineEffect, ease, TAU } from '../../core/index.ts';
import { curriersBench, foldedHides } from '../../shapes/leather-piles.ts';

export default defineEffect({
  id: 'ambient.leather-piles', title: 'Colored leather piles on a bench', category: 'ambient',
  use: 'Place at the centre of a leatherworker’s bench to show three stacks of dyed hides flexing in a draught.',
  find: {
    en: ['colored leather piles on bench', 'stacks of dyed hides', 'leather scraps on a workbench', 'folded leather swatches', 'tannery workshop', 'saddler’s bench'],
    zh: ['工作台上的彩色皮革堆', '成摞的染色皮革', '皮革边角料', '皮匠工作台', '折叠的皮料'],
  },
  events: ['weather.storm'], kind: 'deform', objects: ['bench'],
  timing: 'loop', duration: 4, attack: 0, release: 0.58, extent: 2.7, extentMax: 3.38,
  params: {
    span: { default: 2.6, min: 2.1, max: 3.3, about: 'Half width of the bench and spread of the piles.' },
    layers: { default: 5, min: 3, max: 6, about: 'Number of folded hides in the left pile; the middle has one more.' },
    thickness: { default: 1, min: 0.72, max: 1.25, about: 'Thickness of each doubled hide at the cut edge.' },
    breadth: { default: 1, min: 0.84, max: 1.08, about: 'Width of individual hides across the boards.' },
    curl: { default: 0.72, min: 0.18, max: 1.18, about: 'How high the loose corners curl away from the pile.' },
    draft: { default: 1, min: 0.55, max: 1.75, about: 'Speed of the ripple travelling through each loose hide.' },
    gloss: { default: 0.65, min: 0.12, max: 1, about: 'Strength of the moving reflection on the burnished leather.' },
    depth: { default: 1, min: 0.73, max: 1.24, about: 'Front to back depth of the bench top and folded skins.' },
  },
  variants: {
    saddlery: { about: 'Thick chestnut, oxblood and honey saddle leather with waxed edges.', colors: ['#bf6634', '#732e2a', '#e9aa55', '#ffe6b0'], params: { thickness: 1.23, layers: 4, gloss: 0.91, curl: 0.38 } },
    suede: { about: 'Broad low stacks of soft, matte, pastel suede bend in a gentle breeze.', colors: ['#60aaac', '#635486', '#ee9d96', '#fff2ce'], params: { layers: 3, breadth: 1.07, gloss: 0.14, thickness: 0.79, depth: 1.18 }, speed: 0.7 },
    patent: { about: 'Tall piles of glossy jewel-toned patent leather catch a brisk draught.', colors: ['#df3358', '#3058b8', '#28ceac', '#f7f1ff'], params: { layers: 6, breadth: 0.88, curl: 1.14, draft: 1.57, gloss: 1 }, speed: 1.22 },
  },
  build(fx) {
    const { span, layers, thickness, breadth, curl, draft, gloss, depth } = fx.p as Record<'span' | 'layers' | 'thickness' | 'breadth' | 'curl' | 'draft' | 'gloss' | 'depth', number>;
    const k = Math.sqrt(fx.intensity);
    const size = [span * k, 1.76 * k] as const;
    const closeFn = (u: number) => 1 - ease.smooth(Math.min(1, 1.27 * u));
    const close = { size: closeFn };
    const phase = fx.rand.angle();
    fx.shape(curriersBench, {
      name: 'bench', facing: 'upright', pos: [0, 0, -0.2 * depth * k], size, close,
      color: 'secondary', color2: 'dark', color3: 'primary', glow: 0,
      p: { grain: phase, depth },
    });
    fx.shape(curriersBench, {
      name: 'bench', facing: 'upright', pos: [0, 0, -0.06 * depth * k], size, close,
      color: 'secondary', color2: 'primary', color3: 'accent', glow: 0,
      p: { grain: phase, depth },
    });
    // The three quads share an origin so the folds stay planted on the boards through release.
    for (const [name, dye, lining, x, y, count, width, lag, zOff] of [
      ['middleHides', 'secondary', 'accent', 0.016, -0.134, 1, 0.34, 1.58, 0.0],
      ['leftHides', 'primary', 'secondary', -0.561, -0.243, 0, 0.331, 0, 0.16],
      ['rightHides', 'accent', 'primary', 0.573, -0.272, -1, 0.317, 3.17, 0.24],
    ] as const) {
      const seed = fx.rand.angle();
      const strength = fx.reduced ? 0.09 : 1;
      const wave = (u: number) => 0.5 + 0.5 * Math.sin(TAU * u - lag + phase);
      const stackP = {
        x, foot: -0.17 + (y + 0.17) * depth, layers: Math.round(layers) + count,
        breadth: breadth * width, pitch: 0.082 * thickness, depth, seed, gloss,
        lift: (u: number) => curl * (0.16 + 0.84 * strength * wave(u) ** 3),
        roll: (u: number) => seed + strength * draft * (2 * wave(u) - 1) * 2.7,
      };
      fx.shape(foldedHides, {
        name, facing: 'upright', pos: [0, 0, (zOff - 0.14) * depth * k], size, close,
        color: 'secondary', color2: 'dark', color3: lining, glow: 0, p: stackP,
      });
      fx.shape(foldedHides, {
        name, facing: 'upright', pos: [0, 0, zOff * depth * k], size, close,
        color: dye, color2: lining, color3: 'core', glow: 0, p: stackP,
      });
    }
    fx.sound('sweep', { loop: true, volume: 0.065, pitch: 0.66 });
  },
});
