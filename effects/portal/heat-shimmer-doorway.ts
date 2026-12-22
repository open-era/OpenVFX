import { defineEffect, ease, keys, type Fx } from '../../core/index.ts';
import { mirageArch, mirageFront, mirageTread, mirageVeil } from '../../shapes/heat-shimmer-doorway.ts';

function doorway(fx: Fx, calm: boolean) {
  const p = fx.p as Record<'span' | 'height' | 'opening' | 'wobble' | 'rim' | 'steps' | 'count' | 'radius' | 'thickness', number>;
  const k = Math.sqrt(fx.intensity);
  const w = k * p.span;
  const h = k * p.height;
  const t = fx.duration;
  const phase = fx.rand.range(0, 6.28);
  const unfold = (u: number) => ease.outCubic(Math.min(1, u / p.opening));
  const shut = (u: number) => ease.smooth(Math.max(0, Math.min(1, (0.95 - u) / 0.22)));
  const spanScale = (u: number) => unfold(u) * shut(u);
  const width = (u: number) => w * spanScale(u);
  const height = (u: number) => h * Math.min(1, u * 9) * Math.min(1, shut(u) * 2);
  const turbulence = p.wobble * (calm ? 0.18 : 1);
  const steps = Math.round(p.steps);
  const count = Math.round(p.count);
  const archSlices = Math.max(2, Math.min(7, 16 - 1 - steps - count));
  const archDepth = 0.27 * k;
  // Recessed veil inside the extruded stone archway.
  fx.shape(mirageVeil, {
    name: 'shimmer', dur: t, size: [width, height],
    facing: 'upright', pos: u => [0, 0, -archDepth * 0.5 * spanScale(u)],
    color: 'primary', color2: 'secondary', color3: 'core', glow: 0.28,
    p: { rim: p.rim, wobble: turbulence, phase: u => phase + u * (calm ? 2 : 21) },
  });
  // Tight upright slices give the stone archway real masonry depth at 45 deg while front slice holds 2D fidelity.
  for (let s = archSlices - 1; s >= 0; s--) {
    const z = -archDepth * (s / (archSlices - 1));
    fx.shape(mirageArch, {
      name: 'arch', dur: t, size: [width, height],
      facing: 'upright', pos: u => [0, 0, z * spanScale(u)],
      color: 'secondary', color2: 'accent', color3: 'primary', glow: s === 0 ? 0.09 : 0,
      p: { rim: p.rim },
    });
  }
  for (let i = 0; i < steps; i++) {
    const start = 0.045 + (i + 1) * p.opening * 0.82 / steps;
    const end = 0.845 - 0.11 * i / steps;
    const reveal = (u: number) => ease.out(Math.min(1, u / 0.17, (1 - u) / 0.22));
    fx.shape(mirageTread, {
      name: 'steps', at: t * start, dur: t * (end - start),
      facing: 'floor',
      pos: u => [0, -0.79 * h - 0.135 * k * i + (1 - reveal(u)) * k * 0.095, k * (0.09 + 0.19 * i) * reveal(u)],
      size: [w * (0.91 + i * 0.105) * 1.22, k * 0.19],
      color: 'accent', color2: 'secondary', color3: 'core', glow: 0.08,
      p: { reveal, shine: keys([0, 0.1], [0.18, 0.91], [0.5, 0.06]) },
    });
  }
  for (let i = 0; i < count; i++) {
    const start = 0.07 + 0.34 * i / (count - 1);
    const offset = phase + 2.4 * i;
    const reach = (u: number) => k * p.radius * (calm ? 0.53 + i * 0.30 / count + 0.07 * u : 0.135 + 0.865 * ease.out(u));
    fx.shape(mirageFront, {
      name: 'rings', at: t * start, dur: t * 0.53, size: [reach, u => reach(u) * 0.91],
      facing: 'upright',
      pos: u => [0, 0, k * (0.06 + 0.98 * ease.out(u))],
      color: i % 2 ? 'accent' : 'primary', color2: 'core', color3: 'secondary', glow: 0.46,
      alpha: keys([0, 0], [0.10, 1], [0.58, 1], [0.95, 0]),
      p: {
        phase: u => offset + (calm ? 0.9 : 10) * u, wobble: turbulence,
        width: u => p.thickness * (1.8 - 1.28 * u) * (1 + 0.52 * fx.look.solid),
        erosion: keys([0, 0.28], [0.16, 0], [0.57, 0], [0.96, 1]),
      },
    });
  }
  fx.sound('portal', { pitch: 0.83, volume: 0.54 });
  fx.sound('sweep', { at: t * p.opening * 0.68, volume: 0.31, pitch: 1.16 });
}

export default defineEffect({
  id: 'portal.heat-shimmer-doorway',
  title: 'Heat shimmer rings from a doorway',
  category: 'portal',
  use: 'Place at the centre of a doorway as it opens to send ripples of hot air out towards the viewer.',
  find: {
    en: ['heat shimmer rings from doorway', 'hot air ripples', 'mirage archway', 'heat waves from portal', 'shimmering doorway opening steps'],
    zh: ['门口热浪光环', '拱门热气波纹', '热气扭曲', '闪光传送门台阶展开'],
  },
  events: ['teleport.in'],
  timing: 'once', duration: 2.2,
  extent: 2.4, extentMax: 3.1,
  kind: 'rings', objects: ['arch', 'steps'], elemental: true,
  params: {
    count: { default: 4, min: 2, max: 6, about: 'Number of overlapping heat rings released by the doorway.' },
    radius: { default: 2.34, min: 1.87, max: 3, about: 'How far each wave spreads from the centre of the opening.' },
    thickness: { default: 0.044, min: 0.025, max: 0.067, about: 'Width of each wavering crest and its second reflection.' },
    wobble: { default: 0.031, min: 0.008, max: 0.052, about: 'How strongly rising heat bends the rings and the light inside the arch.' },
    span: { default: 1.04, min: 0.77, max: 1.36, about: 'Half width of the doorway and its stair landing in units.' },
    height: { default: 1.59, min: 1.26, max: 1.96, about: 'Height of the arch above the centre, including space around the keystone.' },
    rim: { default: 0.116, min: 0.079, max: 0.158, about: 'Thickness of the stone surround relative to the width of the arch.' },
    opening: { default: 0.23, min: 0.12, max: 0.44, about: 'Fraction of the play spent unfolding the arch and its steps.' },
    steps: { default: 2, min: 1, max: 5, about: 'Number of stair treads that unfold from the sill.' },
  },
  variants: {
    openingSteps: {
      about: 'A pearl and violet doorway opens slowly as five shining steps extend towards the viewer.',
      colors: ['#9e88ff', '#48288a', '#6fe3fc', '#fff4cd'], speed: 0.82,
      params: { steps: 5, opening: 0.44, count: 2, span: 1.26, wobble: 0.016, thickness: 0.029 },
    },
    furnace: {
      about: 'A heavy furnace arch belches a quick succession of wide orange heat waves.',
      colors: ['#ff8d28', '#a42819', '#ffce40', '#fff7bd'], speed: 1.24,
      params: { count: 6, radius: 2.79, rim: 0.152, wobble: 0.048, height: 1.38, steps: 1 },
    },
    desertMirage: {
      about: 'A tall wavering slit with pale turquoise rings hangs in the air without masonry.',
      colors: ['#52e6db', '#2260ae', '#60caff', '#ffeda1'], parts: { arch: { off: true }, steps: { off: true } },
      params: { span: 0.83, height: 1.92, count: 3, thickness: 0.056, radius: 2.09, wobble: 0.05 },
    },
  },
  build(fx) { doorway(fx, false); },
  reduced(fx) { doorway(fx, true); },
});
