import { clamp01, defineEffect, ease } from '../../core/index.ts';
import { goldBranch, goldenCrown, heartGlow, leafLights } from '../../shapes/treetop-gold-spread.ts';

const duration = 2.6;

export default defineEffect({
  id: 'nature.treetop-gold-spread',
  title: 'Golden glow spreading through a treetop',
  category: 'nature',
  use: 'Place on the heart of a tree crown when warm golden light floods outward through the leaves from within.',
  find: {
    en: ['golden glow spreading through treetop', 'gold light branching through a tree crown', 'golden radiance flooding tree leaves', 'sunlit treetop awakening', 'gold veins spreading across a canopy'],
    zh: ['金色光芒在树冠蔓延', '金光穿过树梢', '金色光辉遍布树冠', '树顶绽放金光', '树冠金色脉络'],
  },
  events: ['spawn', 'level.start'],
  timing: 'once',
  duration,
  extent: 2.15,
  extentMax: 2.65,
  kind: 'glow',
  objects: ['treetop'],
  params: {
    crownSize: { default: 1, min: 0.8, max: 1.25, about: 'Size of the treetop and the golden light inside it.' },
    spread: { default: 1.25, min: 0.7, max: 1.8, about: 'Seconds the golden front takes to travel from the heart to the leaf tips.' },
    branches: { default: 6, min: 4, max: 7, about: 'Number of main boughs the light branches into.' },
    thickness: { default: 1, min: 0.6, max: 1.45, about: 'Thickness of the glowing boughs relative to the crown.' },
    leaves: { default: 18, min: 8, max: 24, about: 'Number of golden leaf lights that ignite across the crown.' },
    heart: { default: 1, min: 0.55, max: 1.45, about: 'Size of the warm halo at the heart of the treetop.' },
    motes: { default: 30, min: 10, max: 60, about: 'Golden motes lifting through the leaves.' },
    rise: { default: 0.36, min: 0.12, max: 0.6, about: 'How strongly the drifting motes lift away from the crown.' },
  },
  variants: {
    sunburst: { about: 'A fast, thick burst of golden boughs with a wide blazing heart and a few drifting motes.', params: { spread: 0.7, branches: 7, thickness: 1.38, heart: 1.42, leaves: 10, motes: 10, rise: 0.14 } },
    duskfire: { about: 'A slow amber spread through a tall crown with many embers lifting past the leaves.', colors: ['#ff7a18', '#6e2500', '#ffe08a'], params: { spread: 1.75, crownSize: 1.22, branches: 5, thickness: 0.86, leaves: 24, heart: 0.72, motes: 58, rise: 0.58 } },
    moonlit: { about: 'A cool silver-blue radiance creeping through the crown with pale drifting motes.', colors: ['#7fd4ff', '#27408f', '#f2fcff'], params: { spread: 1.5, branches: 7, thickness: 0.8, leaves: 12, heart: 0.8, motes: 36, rise: 0.32 } },
    bareCrown: { about: 'Only the spreading golden boughs, leaf lights and drifting motes, with the tree silhouette hidden.', parts: { treetop: { off: true } }, params: { branches: 6, thickness: 1.18, leaves: 20, heart: 1.16 } },
  },
  build(fx) {
    const { crownSize, spread, branches, thickness, leaves, heart, motes, rise } = fx.p as Record<
      'crownSize' | 'spread' | 'branches' | 'thickness' | 'leaves' | 'heart' | 'motes' | 'rise', number>;
    const k = crownSize * Math.sqrt(fx.intensity);
    const phase = fx.rand.range(0, 17);
    const branchPhase = fx.rand.range(0, 17);
    const leafPhase = fx.rand.range(0, 17);
    const grow = (u: number) => clamp01((u * duration - 0.06) / spread);
    const settle = (u: number) => clamp01((1 - u) / 0.18);
    const tail = (u: number) => clamp01((1 - u) / 0.16);
    const energy = (u: number) => ease.outCubic(clamp01(u / 0.12)) * clamp01((1 - u) / 0.24);
    const crownIn = (u: number) => ease.outCubic(clamp01(u / 0.07));
    const crownOut = (u: number) => ease.smooth(clamp01((1 - u) / 0.13));
    const crownSizeCurve = (u: number) => k * (0.35 + 0.65 * crownIn(u)) * crownOut(u);

    fx.shape(goldenCrown, {
      name: 'treetop', dur: duration, size: [u => 2.3 * crownSizeCurve(u), u => 2.3 * crownSizeCurve(u)],
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.06, alpha: tail,
      p: { phase },
    });

    fx.shape(heartGlow, {
      name: 'glow', dur: duration, pos: [0, 0.18 * k], size: 0.86 * heart * k,
      color: 'gold', color2: 'core', color3: 'secondary', glow: 0.9, alpha: tail,
      p: { energy, radius: 0.82 },
    });

    fx.shape(goldBranch, {
      name: 'veins', dur: duration, pos: [0, 0.06 * k], size: 2.1 * k,
      color: 'gold', color2: 'core', color3: 'secondary', glow: 0.85, alpha: tail,
      p: { branches: Math.round(branches), growth: grow, thick: thickness, fade: settle, phase: branchPhase },
    });

    const leafTotal = Math.round(leaves);
    const leafLayers = Math.min(3, Math.ceil(leafTotal / 8));
    for (let layer = 0; layer < leafLayers; layer++) {
      fx.shape(leafLights, {
        name: 'leaves', dur: duration, pos: [0, 0.08 * k], size: 2.0 * k,
        color: 'gold', color2: 'core', color3: 'secondary', glow: 0.8, alpha: tail,
        p: { count: leafTotal, offset: layer * 8, growth: grow, width: settle, phase: leafPhase + layer * 4.7 },
      });
    }

    fx.sprites({
      name: 'motes', sprite: 'mote', count: Math.round(motes * fx.intensity), at: 0.08,
      emit: Math.max(0.7, Math.min(1.15, 0.35 + spread * 0.5)), life: [0.65, 1.3],
      from: { shape: 'disc', r: 0.8 * k, at: [0, 0.1 * k] },
      speed: [0.05 * k, 0.32 * k], gravity: -rise * k, drag: 0.9,
      size: [0.044 * k, 0.09 * k], sizeOver: u => Math.sin(Math.PI * Math.min(1, u)),
      alphaOver: u => Math.min(1, u * 6) * (1 - u),
      color: ['core', 'gold', 'gold'], glow: 0.68,
    });

    fx.sound('whoosh', { at: 0, volume: 0.14, pitch: 0.86 });
    fx.sound('sparkle', { at: 0.08, volume: 0.18, pitch: 0.95 });
    fx.sound('chime', { at: Math.min(2.1, 0.12 + spread * 0.72), volume: 0.12, pitch: 1.18 });
  },
});
