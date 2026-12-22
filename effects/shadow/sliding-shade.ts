import { clamp01, defineEffect, ease } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { slidingShade } from '../../shapes/sliding-shade.ts';
import { hullShade, keelShade } from '../../shapes/shadow-sliding-shade-depth.ts';

type Param = 'span' | 'depth' | 'curve' | 'boards' | 'count' | 'slant' | 'coverage' | 'softness' | 'pace' | 'drop';

function shade(fx: Fx<Param>, calm: boolean): void {
  const { span, depth, curve, boards, count, slant, coverage, softness, pace, drop } = fx.p;
  const scale = span * Math.sqrt(fx.intensity);
  const angle = slant + Math.sin(fx.rand.angle()) * 0.07;
  const travel = (u: number) => ease.inOut(clamp01((u - 0.04) / pace));
  // The silhouette closes with the layer in stepped styles, without cutting across the planks.
  const reveal = (u: number) => ease.out(clamp01(u / 0.12)) * ease.out(clamp01((0.96 - u) / 0.24));
  const size = (u: number) => scale * (fx.look.solid > 0 ? reveal(u) : 1);
  const bands = Math.round(count);
  const hull = curve > 0 && !fx.partOff('planking');
  if (hull) {
    fx.shape(keelShade, {
      name: 'planking', space: 'ground', dur: fx.duration, glow: 0,
      size: [u => size(u) * Math.sqrt(curve), u => size(u) * depth * 0.54 * curve],
      color: 'primary', color2: 'secondary', color3: 'accent',
      alpha: fx.look.solid > 0 ? 1 : u => 0.76 * curve * reveal(u),
      p: { curve, softness: fx.look.solid > 0 ? 0 : softness, reveal: fx.look.solid > 0 ? 1 : reveal },
    });
  }
  for (const [pass, name] of ['planking', 'penumbra', 'shadow'].entries()) {
    const tint = fx.recoloured(name);
    fx.shape(hull ? hullShade : slidingShade, {
      name, space: hull ? 'view' : 'ground', dur: fx.duration, glow: 0,
      pos: u => [0, hull ? size(u) * depth * 0.68 : 0],
      size: hull ? [u => size(u) * 1.1, u => size(u) * (depth + 0.32)] : [size, u => size(u) * depth],
      color: 'primary', color2: 'secondary', color3: 'accent',
      alpha: fx.look.solid > 0 ? 1 : u => reveal(u) * (pass === 0 ? 1 : 1 - drop * travel(u)),
      p: {
        ...(hull ? { depth } : {}),
        pass, curve, boards: Math.round(boards), bands, angle, coverage, softness,
        tone: pass === 0 || tint ? 1 : 0.27,
        reveal: fx.look.solid > 0 ? 1 : reveal,
        offset: u => calm ? 0.32 + 0.2 * travel(u) : travel(u),
        descent: drop, drop: u => drop * (calm ? 0.55 : travel(u)),
      },
    });
  }
  fx.sound('whoosh', { at: fx.duration * pace * 0.35, pitch: 0.52, volume: 0.14 });
}

export default defineEffect({
  id: 'shadow.sliding-shade',
  title: 'Sliding hull shadow',
  category: 'shadow',
  kind: 'shadow',
  objects: [],
  use: 'Center on a boat as it leaves a pier and the last strip of shade slides off its bow.',
  find: {
    en: ['dark shadow sliding off hull', 'cast shadow crossing ship', 'shade passing over boat', 'sunlight on planks'],
    zh: ['船身阴影滑过', '船体移出阴影', '移动投影', '木板上的阳光'],
  },
  events: ['checkpoint'],
  timing: 'once',
  duration: 2.4,
  // Include the rise from the keel to the rail and room for the projected deck.
  extent: 3.25,
  extentMax: 6.2,
  params: {
    span: { default: 2.4, min: 1.4, max: 3.2, about: 'Half length of the shaded area in units.' },
    depth: { default: 0.61, min: 0.34, max: 0.95, about: 'Height as a fraction of the length.' },
    curve: { default: 0.9, min: 0, max: 1, about: 'Bow curvature, with 0 for a flat seat.' },
    boards: { default: 5, min: 3, max: 8, about: 'Number of horizontal planks.' },
    count: { default: 1, min: 1, max: 6, about: 'Number of separate shadows crossing together.' },
    slant: { default: 0.34, min: -0.48, max: 0.52, about: 'Sideways lean of each cast shadow.' },
    coverage: { default: 0.72, min: 0.3, max: 0.9, about: 'Share of each interval covered by shade.' },
    softness: { default: 0.12, min: 0.04, max: 0.25, about: 'Width of the lighter shadow edge.' },
    pace: { default: 0.76, min: 0.52, max: 0.92, about: 'Fraction of the play spent sliding into daylight.' },
    drop: { default: 0.12, min: 0, max: 1, about: 'Downward drift and contraction as the caster approaches the surface, with 0 for level travel.' },
  },
  variants: {
    noonBench: {
      about: 'Two short shadows move across a sunlit wooden bench seat.',
      params: { curve: 0, boards: 3, count: 2, depth: 0.38, softness: 0.05, slant: -0.14, drop: 0 },
      parts: { planking: { colors: ['#db9045', '#935027', '#ffdd94'] } }, speed: 0.65,
    },
    planks: {
      about: 'Parallel plank shadows slide along the ground under a raised walkway.',
      params: { curve: 0, count: 5, coverage: 0.55, slant: -0.4, depth: 0.8, drop: 0 },
      parts: { planking: { off: true } },
    },
    timberBridge: {
      about: 'The shadow of a wooden footbridge shifts slowly, with narrow strips of light between the boards.',
      params: { span: 2.55, depth: 0.48, curve: 0, count: 6, coverage: 0.9, slant: -0.12, softness: 0.07, pace: 0.92, drop: 0 },
      parts: {
        planking: { off: true },
        penumbra: { colors: ['#403b36', '#353334', '#494039'] },
        shadow: { colors: ['#18191d', '#12141a', '#222126'] },
      },
      speed: 0.55,
    },
    lensPass: {
      about: 'A broad dark shadow passes diagonally over the lens and clears the view.',
      params: { span: 3.2, depth: 0.95, curve: 0, count: 1, slant: -0.4, coverage: 0.32, softness: 0.09, pace: 0.92, drop: 0 },
      parts: {
        planking: { off: true },
        penumbra: { colors: ['#242935', '#212733', '#272c39'] },
        shadow: { colors: ['#080b12', '#060911', '#0a0d14'] },
      },
      scale: 2.05, speed: 1.4,
    },
    descendingBox: {
      about: 'A single rectangular shadow slips down and shrinks away as a box descends.',
      params: { curve: 0, drop: 1, slant: 0, coverage: 0.5, depth: 0.48, pace: 0.89 },
      parts: { planking: { off: true } }, speed: 1.4,
    },
    spotlightCut: {
      about: 'One slow, very soft band of shadow cuts diagonally across a hull lit by a warm stage spotlight.',
      params: { span: 3.05, depth: 0.62, curve: 0.9, boards: 4, count: 1, slant: 0.52, coverage: 0.34, softness: 0.25, pace: 0.9, drop: 0 },
      colors: ['#ffd487', '#ab6b30', '#fff6cf'],
      parts: {
        penumbra: { colors: ['#6b4424', '#58361c', '#7d512c'] },
        shadow: { colors: ['#2a1a11', '#1d110b', '#331f15'] },
      },
      edge: 0.8, intensity: 0.7, speed: 0.85,
    },
    lakeBottom: {
      about: 'Two soft boat shadows glide together across a sunlit shallow lake bottom.',
      params: { span: 3.2, depth: 0.8, curve: 0.18, boards: 8, count: 2, slant: 0.36, coverage: 0.32, softness: 0.25, pace: 0.92, drop: 0 },
      colors: ['#9fdcc4', '#3d8f88', '#f0e1a6'],
      parts: {
        penumbra: { colors: ['#2f7a86', '#256673', '#3f8e99'] },
        shadow: { colors: ['#123c4c', '#0e2f3d', '#1a4b5c'] },
      },
      edge: 0.7, speed: 0.6,
    },
  },
  build(fx) { shade(fx, false); },
  reduced(fx) { shade(fx, true); },
});
