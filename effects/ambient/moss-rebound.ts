import { defineEffect, ease } from '../../core/index.ts';
import { mossCushion } from '../../shapes/moss-cushion.ts';

const smooth = (t: number) => ease.smooth(Math.max(0, Math.min(1, t)));

export default defineEffect({
  id: 'ambient.moss-rebound',
  title: 'Moss dimples then springs back',
  category: 'ambient',
  use: 'Place a tufted moss cushion at a soft landing to show one dent sinking in and springing back into shape.',
  find: {
    en: ['moss dimples then springs back', 'moss cushion rebounds', 'foot presses springy moss', 'forest floor compresses', 'soft moss dent recovers'],
    zh: ['苔藓凹陷后回弹', '脚踩青苔', '苔藓垫受压复原', '松软的林地回弹'],
  },
  events: ['hit.light'],
  timing: 'once', duration: 1.8, extent: 1.9, extentMax: 2.55,
  kind: 'deform', objects: ['soil'],
  params: {
    radius: { default: 1.9, min: 1.25, max: 2.55, about: 'Half-size of the bank including its outer leaves.' },
    depth: { default: 0.89, min: 0.52, max: 1, about: 'Depth of the depression in the moss cushion.' },
    spread: { default: 0.5, min: 0.33, max: 0.72, about: 'Width of the pressed spot relative to the bed.' },
    hold: { default: 0.27, min: 0.1, max: 0.45, about: 'Seconds the moss stays compressed before springing free.' },
    fans: { default: 13, min: 9, max: 19, about: 'Leaf clusters across each overlapping row.' },
    height: { default: 0.16, min: 0.105, max: 0.21, about: 'Relative height of the plush leafy pile.' },
    stems: { default: 6, min: 3, max: 8, about: 'Number of capsule stalks bending above the cushion.' },
  },
  variants: {
    woodland: { about: 'Lush forest moss with a deep footprint and tall golden capsules.', colors: ['#71ad43', '#1d542d', '#d7ec68', '#ffe7a0'], params: { height: 0.2, stems: 8, spread: 0.63, depth: 1 } },
    bog: { about: 'Heavy wet peat keeps a broad impression for longer before lifting.', colors: ['#269184', '#163449', '#abe68b', '#e3fbb9'], params: { hold: 0.45, spread: 0.71, fans: 10, stems: 4 }, speed: 0.8 },
    lightStep: { about: 'A narrow toe tap in a small patch of close-cropped moss.', params: { radius: 1.34, height: 0.11, hold: 0.12, depth: 0.61, spread: 0.35, fans: 17 }, speed: 1.24 },
    packedDirt: { about: 'Packed brown earth flattens under a broad dent, holds it, then slowly lifts back.', colors: ['#8a6a48', '#3f2e20', '#c4a273', '#e9d5ae'], params: { height: 0.105, fans: 18, spread: 0.58, depth: 0.74, hold: 0.4, stems: 3 }, speed: 1.05 },
  },
  build(fx) {
    const { radius, depth, spread, hold, fans, height, stems } = fx.p as Record<
      'radius' | 'depth' | 'spread' | 'hold' | 'fans' | 'height' | 'stems', number>;
    const dur = fx.duration;
    const seed = fx.rand.range(1, 21);
    const scale = radius * Math.sqrt(fx.intensity);
    const size = (u: number) => scale * smooth(u / 0.11) * smooth((0.925 - u) / 0.16);
    const release = 0.52 + hold;
    const calm = fx.reduced;
    const load = (t: number) => {
      const down = smooth((t - 0.23) / 0.29);
      const dt = t - release;
      if (calm) return depth * 0.65 * down * (1 - smooth(dt / 0.39));
      const lift = smooth(dt / 0.22);
      const bounce = smooth((dt - 0.11) / 0.13) * (1 - smooth((dt - 0.24) / 0.17));
      const settle = smooth((dt - 0.32) / 0.1) * (1 - smooth((dt - 0.42) / 0.13));
      return depth * (down * (1 - lift) - 0.24 * bounce + 0.065 * settle);
    };
    const pressAt = (u: number) => load(u * dur);
    const lagAt = (u: number) => load(u * dur - (calm ? 0 : 0.055));
    const p = { seed, spread, height, fans: Math.round(fans), stems: Math.round(stems), press: pressAt, lag: lagAt };
    // The bank is drawn in three upright slices: the soil bed sits at the back, the leafy pile in the middle and the
    // spore stalks stand in front. When the dent sinks, the slices push back into the scene and spring forward again
    // on the rebound, so the cushion has thickness and moves in space while the 2D projection keeps its layout.
    fx.shape(mossCushion, { name: 'soil', dur, size, glow: 0, color: 'secondary', color2: 'primary', pos: [0, 0, -0.46], facing: 'upright', p: { ...p, pass: 0 } });
    fx.shape(mossCushion, { name: 'leaves', dur, size, glow: 0, color: 'primary', color2: 'secondary', color3: 'accent', pos: u => [0, 0, -0.2 * pressAt(u)], facing: 'upright', p: { ...p, pass: 1 } });
    fx.shape(mossCushion, { name: 'capsules', dur, size, glow: 0, color: 'accent', color2: 'primary', color3: 'core', pos: u => [0, 0, 0.3 - 0.18 * lagAt(u)], facing: 'upright', p: { ...p, pass: 2 } });
    fx.sound('hit', { at: 0.32, volume: 0.12, pitch: 0.65 });
    fx.sound('hit', { at: release + 0.17, volume: 0.065, pitch: 1.44 });
  },
});
