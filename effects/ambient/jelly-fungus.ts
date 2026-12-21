import { defineEffect, ease } from '../../core/index.ts';
import type { Vec3 } from '../../core/types.ts';
import { jellyRosette, splitBark } from '../../shapes/jelly-fungus.ts';

const smooth = (t: number) => ease.inOut(Math.max(0, Math.min(1, t)));
const duration = 3.6;

export default defineEffect({
  id: 'ambient.jelly-fungus',
  title: 'Jelly fungus spreading on bark',
  category: 'ambient',
  use: 'Place at the middle of a fallen branch to show a flush of wet jelly fungus spreading along the grain.',
  find: {
    en: ['orange jelly clusters spreading bark', 'jelly fungus growing on wood', 'witches butter', 'amber fungal bloom', 'wet tree fungus'],
    zh: ['橙色胶质菌在树皮上蔓延', '金耳菌丛', '朽木上的胶冻菌', '树皮真菌生长'],
  },
  events: ['spawn'],
  timing: 'once', duration, extent: 2.38, extentMax: 3.05,
  kind: 'growth', objects: ['bark'],
  params: {
    span: { default: 2.18, min: 1.65, max: 2.75, about: 'Half length of the strip of bark.' },
    breadth: { default: 0.94, min: 0.68, max: 1.22, about: 'Half width of the bark and distance between bud rows.' },
    grain: { default: 6.5, min: 3, max: 10, about: 'Number of bark ridges per half width.' },
    count: { default: 6, min: 3, max: 9, about: 'Number of spreading colonies.' },
    radius: { default: 0.56, min: 0.32, max: 0.68, about: 'Radius of a mature cluster in units.' },
    spread: { default: 1.55, min: 0.65, max: 1.95, about: 'Seconds for growth to travel between the outermost colonies.' },
    curl: { default: 0.68, min: 0.12, max: 1.05, about: 'Depth of the folds in each jelly cup.' },
    gloss: { default: 1, min: 0.32, max: 1.55, about: 'Strength of the wet reflections on the lobes.' },
  },
  variants: {
    orange: { about: 'Tangerine jelly with honey rims colonises dark chestnut bark.',
      colors: ['#ff8616', '#be390c', '#ffca36', '#fff8be'], parts: { bark: { colors: ['#c48d5f', '#59321f', '#e8b275'] } },
      params: { radius: 0.54, count: 7, gloss: 1.25 } },
    lemon: { about: 'Small lemon yellow tufts race along a narrow twig.',
      colors: ['#ffdb31', '#bd6810', '#fff374', '#ffffe0'], params: { count: 9, radius: 0.33, breadth: 0.71, spread: 0.76 } },
    woodEar: { about: 'A few large copper ears unfold slowly from deeply ridged wood.',
      colors: ['#d06836', '#5d1912', '#ffad63', '#ffe7bf'], params: { count: 3, radius: 0.63, curl: 1, grain: 4, spread: 1.88 } },
  },
  build(fx) {
    const { span, breadth, grain, count, radius, spread, curl, gloss } = fx.p as Record<
      'span' | 'breadth' | 'grain' | 'count' | 'radius' | 'spread' | 'curl' | 'gloss', number>;
    const n = Math.round(count);
    const tilt = fx.rand.range(0.32, 0.52);
    const phase = fx.rand.range(0, 6.28);
    const grainSize = (u: number) => smooth(u / 0.094) * smooth((0.973 - u) / 0.14);

    // 3D staging: the bark strip is a slab leaning back about 25 degrees from upright so it faces the
    // front floor view like the top of a fallen branch, set a little behind the growth. Each colony
    // grows out from that surface on its own depth plane: the big cups stand off the bark toward the
    // viewer, the buds hug it, and every rosette turns outward with its place along the branch, so the
    // cluster fans in depth and swings around as the camera turns. The flat view ignores z and facing,
    // so its straight-on projection keeps every position, size, colour and timing.
    const lean = 0.44;
    const sn = Math.sin(lean), cs = Math.cos(lean), tn = Math.tan(lean);
    const barkZ = -0.36;
    const barkNormal: Vec3 = [0, sn, cs];
    const surfaceZ = (y: number) => barkZ - tn * y;
    const clamp1 = (v: number) => Math.max(-1, Math.min(1, v));
    const facingOf = (px: number, py: number, bud: boolean, turn: number): Vec3 => {
      const fan = bud ? 0.74 : 1;
      const nx = clamp1(px / span) * 0.18 * fan + turn * 0.06;
      const ny = 0.13 + clamp1(py / breadth) * 0.20 * fan;
      const len = Math.hypot(nx, ny, 1) || 1;
      return [nx / len, ny / len, 1 / len];
    };

    fx.shape(splitBark, {
      name: 'bark', rot: tilt, dur: duration,
      pos: [0, 0, barkZ] as Vec3, facing: barkNormal,
      size: [u => span * grainSize(u), u => breadth * grainSize(u)],
      color: 'secondary', color2: fx.recoloured('bark') ? 'accent' : 'gold', color3: 'primary', glow: 0,
      p: { grain, phase, knot: fx.rand.range(0.21, 0.53) },
    });

    // Roots stay fixed in bark coordinates. The first buds open a little ahead of each main colony.
    for (let i = 0; i < n; i++) {
      const progress = i / (n - 1);
      const x = (progress - 0.5) * 1.32 + fx.rand.range(-0.036, 0.036);
      const side = i % 2 ? 1 : -1;
      const crowd = Math.max(0, (n - 6) / 3);
      const y = 0.09 * Math.sin(4.3 * x + phase) - 0.055 * Math.sin(8 * x) + side * (fx.rand.range(0.09, 0.29) + 0.16 * crowd);
      const start = 0.26 + spread * progress;
      const scale = radius * (1 - 0.14 * crowd) * fx.rand.range(0.8, 1.14) * Math.pow(fx.intensity, 0.26);
      for (const bud of (n > 6 && i % 2 ? [false] : [true, false])) {
        const name = bud ? 'buds' : 'cups';
        const dx = span * x + (bud ? 0.17 * scale : 0);
        const dy = breadth * y - (bud ? side * scale * 0.83 : 0);
        const at = start + (bud ? fx.rand.range(-0.08, 0.12) : 0.04);
        const dur = 3.03 + 0.17 * progress - at;
        const open = (u: number) => smooth(u * dur / (bud ? 0.32 : 0.56));
        const r = scale * (bud ? 0.41 : 1);
        const turn = fx.rand.range(-0.45, 0.45);
        const px = dx * Math.cos(tilt) - dy * Math.sin(tilt);
        const py = dx * Math.sin(tilt) + dy * Math.cos(tilt);
        const lift = (bud ? 0.08 + 0.16 * scale : 0.16 + 0.42 * scale)
          + 0.04 * Math.sin(i * 1.9 + phase + (bud ? 0.8 : 0));
        const z = surfaceZ(py) + lift + (i - (n - 1) / 2) * 0.01;
        fx.shape(jellyRosette, {
          name, at, dur, pos: [px, py, z] as Vec3, facing: facingOf(px, py, bud, turn),
          size: u => r * open(u) * smooth((1 - u) * dur / 0.48), rot: turn,
          color: fx.recoloured(name) ? (bud || i % 2 ? 'accent' : 'primary') : 'gold',
          color2: fx.recoloured(name) ? 'secondary' : 'bad', color3: 'core', glow: 0,
          p: { phase: fx.rand.range(0, 6.28), curl, gloss, open, lobes: bud ? 2 + fx.rand.int(2) : 6 },
        });
      }
      if (i % 2 === 0) fx.sound('pop', { at: start + 0.26, volume: 0.14, pitch: 0.83 + progress * 0.51 });
    }
  },
});
