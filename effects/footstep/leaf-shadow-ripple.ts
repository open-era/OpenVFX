import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import { shadeSprig, shadeTread } from '../../shapes/leaf-shadow-ripple.ts';

type Param = 'radius' | 'sprigs' | 'span' | 'fullness' | 'bend' | 'travel' | 'width' | 'sole' | 'depth';

export default defineEffect({
  id: 'footstep.leaf-shadow-ripple', category: 'footstep', title: 'Leaf shadow ripple',
  use: 'Play at each footfall under a canopy to send a ripple through the leaf shadows on the ground.',
  find: {
    en: ['rippling leaf shadows under footsteps', 'canopy shadows bending around a footprint', 'dappled shade footfall', 'forest floor shadow ripple', 'step through leaf shade'],
    zh: ['脚下荡漾的树叶阴影', '脚步踏出树影涟漪', '林间斑驳光影', '足迹周围的叶影波纹'],
  },
  timing: 'once', duration: 1, events: ['footstep'], elemental: true,
  kind: 'shadow', objects: [], extent: 1.67, extentMax: 2.32,
  params: {
    radius: { default: 1.4, min: 1.05, max: 1.85, about: 'Reach of the wave across the ground.' },
    sprigs: { default: 10, min: 6, max: 14, about: 'Number of three-leaf shadows around the step.' },
    span: { default: 0.32, min: 0.24, max: 0.41, about: 'Size of each cluster relative to wave reach.' },
    fullness: { default: 1, min: 0.68, max: 1.36, about: 'Width of the leaves from willow to broadleaf.' },
    bend: { default: 0.084, min: 0.03, max: 0.125, about: 'Displacement of a leaf at the crest as a fraction of reach.' },
    travel: { default: 0.68, min: 0.49, max: 0.81, about: 'Seconds for the first ripple to cross the shadows.' },
    width: { default: 0.049, min: 0.027, max: 0.083, about: 'Thickness of the broken threads of light between shadows.' },
    sole: { default: 0.45, min: 0.33, max: 0.58, about: 'Half length of the pressed sole in ground units.' },
    depth: { default: 0.8, min: 0.59, max: 1, about: 'Front to back proportion of the shadow pattern.' },
  },
  variants: {
    willow: { about: 'Narrow hanging leaves barely stir around a quick, light step.', speed: 1.22,
      colors: ['#58998b', '#18334a', '#bfe58b'], params: { fullness: 0.69, sprigs: 13, radius: 1.13, bend: 0.043, width: 0.03, sole: 0.34 } },
    autumn: { about: 'A slow tread sends a broad amber ripple through copper leaves.', speed: 0.86,
      colors: ['#bc653a', '#4c2332', '#ffcc69'], params: { fullness: 1.29, span: 0.4, sprigs: 8, travel: 0.77, width: 0.071 } },
    unseen: { about: 'A wide moonlit tremor marks an invisible walker without leaving a print.',
      colors: ['#7779bd', '#242149', '#b5f7ef'], parts: { print: { off: true } }, params: { depth: 0.63, radius: 1.77, bend: 0.12, sprigs: 12 } },
    rainbow: { about: 'A wide glowing halo of red, gold, green and violet ripples encircles the leaf shadows.',
      colors: ['#ff5a6e', '#ffd24a', '#4ee38a', '#8f6bff'], glow: 0.9,
      params: { radius: 1.82, width: 0.083, bend: 0.115, sprigs: 10, travel: 0.78 } },
  },
  build(fx) {
    const { radius, sprigs, span, fullness, bend, travel, width, sole, depth } = fx.p as Record<Param, number>;
    const k = Math.sqrt(fx.intensity), reach = radius * k;
    const phase = fx.rand.angle(), flat = fx.look.solid > 0;
    const count = Math.max(3, Math.min(18, Math.round(sprigs * k)));
    const front = (time: number) => {
      const t = clamp01(time / travel);
      return fx.reduced ? 0.46 + 0.23 * t : 0.12 + 0.88 * (1.52 * t - 0.52 * t * t);
    };
    // Interleave near and far branches. The same moving radius bends every leaf and carries the light.
    for (let i = 0; i < count; i++) {
      const angle = phase + TAU * (i + fx.rand.range(-0.27, 0.27)) / count;
      const distance = (i % 2 ? 0.75 : 0.49) + fx.rand.range(-0.1, 0.1);
      const x = distance * Math.cos(angle), y = distance * Math.sin(angle);
      const size = span * fx.rand.range(0.82, 1.24);
      const turn = fx.rand.angle();
      const end = 0.64 + 0.31 * distance + fx.rand.range(-0.03, 0.03);
      const open = keys([0, 0.24], [0.12, 1], [0.49 + 0.18 * distance, 1], [0.98, 0]);
      fx.shape(shadeSprig, {
        name: 'shadows', space: 'ground', dur: end, pos: [x * reach, y * reach * depth],
        size: [size * reach * 1.5, size * reach * 1.5 * depth], color: 'secondary', color2: 'primary', color3: 'accent', glow: 0,
        alpha: flat ? 1 : u => 0.88 * open(u),
        p: { x, y, turn, span: size, fullness, bend: bend * (fx.reduced ? 0.16 : 1), open, crest: u => front(u * end) },
      });
    }
    for (let j = 0; j < 2; j++) {
      const dur = travel * (j ? 0.88 : 1);
      const offset = phase + j * Math.PI;
      fx.ribbon({
        name: j ? 'echo' : 'ripple', space: 'ground', at: j * 0.113, dur, segments: 60,
        path(s, u) {
          const a = offset + 5.83 * s;
          const r = reach * front(dur * u) * (j ? 0.83 : 1) * (1 + 0.018 * Math.sin(5 * a + phase));
          return [r * Math.cos(a), depth * r * Math.sin(a)];
        },
        width: u => k * width * (j ? 1.03 : 1.65) * Math.sin(Math.PI * u) ** 0.68 * (1.72 - u),
        taper: s => Math.sin(Math.PI * s) ** 0.46 * (0.81 + 0.19 * Math.cos(17 * s)),
        color: j ? ['secondary', 'primary', 'accent', 'primary'] : ['primary', 'accent', 'core', 'accent', 'primary'],
        glow: 0.13, alpha: flat ? 1 : u => 0.86 * (1 - u * u),
      });
    }
    fx.shape(shadeTread, {
      name: 'print', space: 'ground', dur: 0.65, size: [sole * k * 0.63, sole * k], rot: fx.rand.range(-0.25, 0.13),
      color: 'secondary', color2: 'accent', glow: 0, alpha: flat ? 1 : keys([0, 0.85], [0.17, 1], [0.48, 0.83], [1, 0]),
      p: { erase: keys([0, 0.049], [0.11, 0], [0.44, 0], [0.95, 0.53]) },
    });
    fx.sound('pop', { volume: 0.12, pitch: 0.56 });
  },
});
