import { clamp01, defineEffect, ease } from '../../core/index.ts';
import { paving, rolledEdge, shoeTread } from '../../shapes/sidewalk-unroll.ts';

const smooth = (u: number) => ease.smooth(clamp01(u));

export default defineEffect({
  id: 'earth.sidewalk-unroll',
  title: 'Sidewalk unrolling under feet',
  category: 'earth',
  use: 'Place at the middle of a crossing to lay a sidewalk towards +x just ahead of alternating footsteps.',
  find: {
    en: ['sidewalk unrolling under feet', 'pavement unfurls as you walk', 'footsteps creating a path', 'rolling out paving stones', 'walkway appearing underfoot'],
    zh: ['脚下展开的人行道', '边走边铺路', '脚步铺出石板路', '向前展开的步道'],
  },
  events: ['footstep'],
  timing: 'once', duration: 2.6,
  extent: 2.65, extentMax: 3.3,
  kind: 'sweep', objects: [],
  params: {
    reach: { default: 2.2, min: 1.68, max: 2.76, about: 'Half the length of the paved crossing.' },
    width: { default: 1.66, min: 1.24, max: 2.12, about: 'Full width including the two kerbs.' },
    slabs: { default: 6, min: 4, max: 8, about: 'Number of concrete flags and alternating steps.' },
    curb: { default: 0.2, min: 0.12, max: 0.29, about: 'Fraction of the path occupied by its two edges.' },
    pace: { default: 0.66, min: 0.5, max: 0.72, about: 'Fraction of the play spent laying the sidewalk.' },
    print: { default: 0.77, min: 0.52, max: 0.9, about: 'Length of a footprint relative to the slab pitch.' },
    stance: { default: 0.32, min: 0.19, max: 0.42, about: 'Distance between left and right tracks as a share of width.' },
    curl: { default: 0.24, min: 0.18, max: 0.32, about: 'Radius of the rolled leading edge.' },
  },
  variants: {
    promenade: { about: 'Broad pale limestone flags roll out at a strolling pace.', speed: 0.85, colors: ['#c6b79b', '#524556', '#f6dbaf'], params: { width: 2.09, slabs: 4, curb: 0.27, pace: 0.7 } },
    sprint: { about: 'Short rapid steps run down a narrow strip of pavement.', speed: 1.4, params: { width: 1.27, slabs: 8, stance: 0.23, pace: 0.52, curl: 0.19 } },
    garden: { about: 'A short moss-edged garden walk unrolls without leaving prints.', colors: ['#86a79b', '#325258', '#daed82'], parts: { footprints: { off: true } }, params: { reach: 1.75, slabs: 5, curb: 0.28 } },
  },
  build(fx) {
    const { reach, width, slabs, curb, pace, print, stance, curl } = fx.p as Record<'reach' | 'width' | 'slabs' | 'curb' | 'pace' | 'print' | 'stance' | 'curl', number>;
    const n = Math.round(slabs);
    const scale = Math.sqrt(fx.intensity);
    const half = reach * scale, w = width * scale * 0.5;
    const pitch = 2 * half / n;
    const pad = 1.16; // Transparent margin around each procedural shape.
    const grain = fx.rand.range(0.2, 16);
    const first = fx.rand.next() < 0.5 ? -1 : 1;
    const calm = fx.reduced;
    const run = (u: number) => {
      if (calm) return 1;
      const t = clamp01(u / pace);
      return t - 0.31 * Math.sin(2 * Math.PI * n * t) / (2 * Math.PI * n);
    };
    const open = (u: number) => smooth(u / (calm ? 0.17 : 0.05)) * smooth((0.965 - u) / 0.14);
    const span = (u: number) => run(u) * smooth((0.96 - u) / 0.084);
    const front = (u: number) => half * (2 * run(u) - 1);
    const lip = (u: number) => smooth(u / (calm ? 0.17 : 0.06)) * smooth((pace + 0.035 - u) / 0.105);
    const roll = curl * scale * (calm ? 0.3 : 1);

    // The leading vertex advances, but the joint pitch and the grain never slide.
    for (const kerbs of [0, 1]) {
      fx.shape(paving, {
        name: kerbs ? 'curbs' : 'sidewalk', space: 'ground',
        pos: u => [half * (run(u) - 1), 0], size: [u => pad * half * span(u), u => pad * w * open(u)],
        color: kerbs ? 'accent' : 'primary', color2: 'secondary', color3: 'core',
        p: { count: n, kerbs, curb, grain, run },
      });
    }

    fx.shape(rolledEdge, {
      name: 'roll', space: 'ground', pos: u => [front(u), 0],
      size: [u => pad * roll * lip(u), u => pad * w * lip(u)],
      color: 'primary', color2: 'secondary', color3: 'accent', p: { turn: u => run(u) * n },
    });
    // A row of rounded crests turns the floor strip up at its travelling edge. Reduced motion lays the strip out
    // already unrolled, with no travelling edge to turn up, so it has no crests.
    const ribs = calm ? 0 : 5;
    const crest = Math.max(roll, w * 0.285);
    for (let i = 0; i < ribs; i++) {
      const y = (w - crest * 0.78) * (2 * i / (ribs - 1) - 1);
      fx.mesh({
        name: 'roll', geometry: 'dome', pos: [-half, y, 0], radius: u => 2 * half * run(u),
        size: u => crest * lip(u), color: i === 0 || i === ribs - 1 ? 'accent' : 'primary',
        color2: 'secondary', color3: 'core', rim: 0.23, fallback: 'none',
      });
    }

    const foot = Math.min(0.5 * print * pitch, w * 0.46);
    for (let i = 0; i < n; i++) {
      const side = i % 2 ? -first : first;
      const x = -half + (i + 0.5) * pitch;
      const y = side * w * stance * fx.rand.range(0.91, 1.08);
      const strike = pace * (i + 1) / n + 0.025;
      const stamp = (u: number) => smooth((u - strike + 0.025) / (calm ? 0.088 : 0.041)) * smooth((0.875 - u) / 0.075);
      fx.shape(shoeTread, {
        name: 'footprints', space: 'ground', pos: [x, y], rot: side * fx.rand.range(0.045, 0.17),
        size: [u => pad * foot * stamp(u), u => pad * foot * 0.54 * stamp(u)], color: 'secondary', color2: 'core', p: { side },
      });
      fx.sound('step', { at: strike * fx.duration, volume: 0.35, pitch: fx.rand.range(0.87, 1.03) });
    }
  },
});
