import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx, Vec3 } from '../../core/types.ts';
import { burst, glow } from '../../shapes/basic.ts';

type Controls = 'length' | 'width' | 'bend' | 'forks' | 'reach' | 'travel' | 'glint';

function fracture(fx: Fx<Controls>, calm: boolean) {
  const p = fx.p;
  const k = Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0;
  const w = p.width * k * (flat ? 1.3 : 1);
  const run = p.travel;
  const xs = [-1, -0.86, -0.72, -0.65, -0.44, -0.36, -0.14, 0, 0.09, 0.24, 0.43, 0.52, 0.74, 0.81, 1];
  const ys = [-0.29, -0.12, -0.18, -0.11, -0.18, -0.04, 0.05, 0, 0.16, 0.1, 0.24, 0.19, 0.32, 0.24, 0.36];
  const nodes: Vec3[] = xs.map((x, i) => [
    x * p.length * k,
    (ys[i]! + (i === 7 ? 0 : (fx.rand.next() - 0.5) * 0.12)) * p.bend * k,
    (i === 7 ? 0 : Math.sin(x * Math.PI) * 0.24 + (fx.rand.next() - 0.5) * 0.24) * p.bend * k,
  ]);
  // The cut and its reflections follow the same 3D vertices even while the tip advances.
  function along(points: Vec3[], zOff = 0) {
    return (s: number): Vec3 => {
      const d = s * (points.length - 1);
      const i = Math.min(points.length - 2, Math.floor(d));
      const a = points[i]!, b = points[i + 1]!;
      const f = d - i;
      return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f + zOff];
    };
  }
  const path = along(nodes);
  const head = (u: number) => calm ? 1 : clamp01(u * fx.duration / run);
  const tail = (u: number) => calm ? 0 : ease.inOut(clamp01((u - 0.53) / 0.33));
  const weight = keys([0, calm ? 0 : 0.7], [0.12, 1.15], [0.33, 1], [0.60, 0.87], [0.85, 0]);
  const seam = {
    path, head, tail, dur: fx.duration, segments: 56,
    taper: (s: number) => 0.24 + Math.sin(Math.PI * s) * (0.65 + 0.22 * Math.cos(28 * Math.PI * s)),
  };

  // Small cracks turn away from alternating sides of the break, with a late kink near the tip.
  const cuts = [4, 8, 10, 2, 6, 12, 5, 9, 3];
  for (let i = 0; i < Math.round(p.forks); i++) {
    const j = cuts[i]!;
    const [x, y, z] = nodes[j]!;
    const side = i % 2 ? 1 : -1;
    const dy = side * p.reach * (0.57 + fx.rand.next() * 0.43) * k;
    const dx = (fx.rand.next() - 0.43) * Math.abs(dy);
    const dz = (fx.rand.next() - 0.5) * 0.48 * Math.abs(dy);
    const at = calm ? 0 : run * j / 14;
    const dur = 0.57 + 0.13 * fx.rand.next() - at;
    const branchPts: Vec3[] = [
      [x, y, z],
      [x + dx * 0.45, y + dy * 0.44, z + dz * 0.45],
      [x + dx * 0.55 + dy * 0.15, y + dy * 0.67, z + dz * 0.72],
      [x + dx, y + dy, z + dz],
    ];
    const branch = {
      name: 'splits', at, dur, segments: 12,
      path: along(branchPts),
      taper: (s: number) => 1 - s * 0.94,
      head: (u: number) => calm ? 1 : ease.out(clamp01(u * dur / 0.13)),
    };
    const thin = keys([0, calm ? 0 : 1], [0.21, 1], [0.56, 0.79], [1, 0]);
    fx.ribbon({ ...branch, path: along(branchPts, -0.02 * k), width: u => w * 1.48 * thin(u), color: 'secondary' });
    fx.ribbon({ ...branch, path: along(branchPts, 0.02 * k), width: u => w * 0.89 * thin(u), color: ['primary', 'core', 'accent'], glow: 0.56 });
    const foot = path((j + side * 0.75) / 14);
    fx.ribbon({
      ...branch, name: 'facets', segments: 4,
      path: along([[x, y, z], [(foot[0] + x) / 2 + dx * 0.24, (foot[1] + y) / 2 + dy * 0.17, (foot[2] + z) / 2 + dz * 0.26], foot]),
      taper: s => 1 - Math.abs(2 * s - 1),
      width: u => Math.min(2.1 * w, Math.abs(dy) * 0.34) * thin(u),
      color: ['accent', 'primary', 'secondary'], glow: 0.16,
    });
  }

  fx.ribbon({ ...seam, name: 'bevel', path: along(nodes, -0.035 * k), width: u => w * 2.25 * weight(u), color: 'secondary' });
  fx.ribbon({ ...seam, name: 'bevel', width: u => w * 1.57 * weight(u),
    color: ['primary', 'accent', 'primary', 'accent', 'primary'], glow: 0.35 });
  fx.ribbon({ ...seam, name: 'edge', path: along(nodes, 0.035 * k), width: u => w * 0.77 * weight(u),
    taper: s => 0.25 + 0.68 * Math.sin(Math.PI * s), color: 'core', glow: 0.72 });

  for (const j of [2, 6, 10, 12]) {
    const node = nodes[j]!;
    const pos: Vec3 = [node[0], node[1], node[2] + 0.06 * k];
    const at = calm ? 0.05 : run * j / 14 + 0.03;
    const size = p.glint * k * (0.86 + 0.36 * fx.rand.next());
    const flare = keys([0, 0], [0.22, size], [0.5, size * 0.53], [1, 0]);
    if (!flat) fx.shape(glow, {
      name: 'glints', pos, at, dur: 0.27, size: u => flare(u) * 1.9,
      color: 'primary', color2: 'accent', alpha: 0.58, glow: 1,
    });
    fx.shape(burst, {
      name: 'glints', pos, at, dur: 0.22, size: flare, color: 'accent', color2: 'core',
      p: { spikes: 4, inner: 0.18, sharp: 2.1, jitter: 0.08 }, glow: 0.64,
    });
  }
  fx.feel({ shake: 0.045 });
  fx.sound('hit', { pitch: 1.64, volume: 0.46 });
  fx.sound('sparkle', { at: run * 0.6, pitch: 1.48, volume: 0.27 });
}

export default defineEffect({
  id: 'destruction.glass-fracture-line',
  title: 'Bright glass fracture line',
  category: 'destruction',
  use: 'Place at the middle of a pane for a single bright crack racing from left to right across the glass.',
  find: {
    en: ['bright glass fracture line', 'glowing glass crack', 'cracking pane', 'hairline split', 'glass fissure'],
    zh: ['玻璃裂纹', '发光裂缝', '玻璃裂痕', '玻璃破裂线'],
  },
  events: ['hit.light', 'hit.heavy'],
  timing: 'once',
  duration: 0.9,
  extent: 1.88,
  extentMax: 2.45,
  kind: 'branch',
  objects: [],
  elemental: true,
  params: {
    length: { default: 1.64, min: 1.1, max: 2.2, about: 'Horizontal reach on each side of the pane centre.' },
    width: { default: 0.071, min: 0.053, max: 0.095, about: 'Thickness of the cut and the lips of fractured glass.' },
    bend: { default: 1, min: 0.4, max: 1.8, about: 'Vertical displacement of the corners in the main line.' },
    forks: { default: 6, min: 2, max: 9, about: 'Number of secondary cracks along the edge.' },
    reach: { default: 0.83, min: 0.32, max: 1.2, about: 'Length of the longest secondary cracks.' },
    travel: { default: 0.24, min: 0.12, max: 0.38, about: 'Seconds for the split to cross the pane.' },
    glint: { default: 0.26, min: 0.13, max: 0.42, about: 'Radius of the reflections at sharp turns.' },
  },
  variants: {
    hairline: { about: 'A long fine blue split for a pane under light stress.', colors: ['#389bff', '#2347ac', '#42cedc'], params: { length: 1.78, width: 0.058, bend: 0.5, forks: 3, reach: 0.54 }, speed: 0.76 },
    splintered: { about: 'Long forks and a deep cut for a pane about to give way.', params: { width: 0.078, bend: 1.5, forks: 9, reach: 1.1 } },
    frost: { about: 'A short icy break with broad glints for a frozen surface.', params: { length: 1.17, glint: 0.41, travel: 0.14 }, speed: 1.25 },
    blueIce: {
      about: 'Glowing blue fissures branch across the ice with flashes of pale cyan.',
      colors: ['#008bff', '#1231ac', '#61eaff', '#e8ffff'], glow: 1.6, speed: 0.84,
      params: { forks: 9, reach: 1.2, width: 0.088, bend: 1.14, glint: 0.21, travel: 0.24 },
      parts: { splits: { size: 1.75 }, facets: { size: 1.3 } },
    },
    fadingLine: {
      about: 'A thin bright line draws across the screen and dims from left to right.',
      colors: ['#49cbff', '#147dca', '#80e2ff', '#ffffff'], glow: 1.5, speed: 0.65, shake: 0,
      params: { bend: 0.4, length: 1.83, travel: 0.12, width: 0.078 },
      parts: {
        splits: { off: true }, facets: { off: true }, glints: { off: true },
        bevel: { stretch: [1, 0.04] }, edge: { stretch: [1, 0.04] },
      },
    },
    refractionLine: {
      about: 'A bright refractive light line with crisp specular glints shimmers cleanly across a surface.',
      colors: ['#7cf6ff', '#2274cc', '#e2fcff', '#ffffff'], glow: 2, speed: 0.75, shake: 0,
      params: { bend: 0.4, length: 1.98, travel: 0.28, width: 0.068, glint: 0.28 },
      parts: {
        splits: { off: true }, facets: { off: true },
        glints: { size: 0.95 },
      },
    },
    powderHairline: {
      about: 'A fine dark crack creeps through pale powder with short splits along its chalky rim.',
      colors: ['#b9b1a4', '#f6f3e9', '#91897e', '#292624'], glow: 0, speed: 0.62, shake: 0,
      params: { length: 1.86, width: 0.077, bend: 0.92, forks: 7, reach: 0.49, travel: 0.38 },
      parts: {
        glints: { off: true }, facets: { colors: ['#e3ded2', '#c5bbae', '#faf8f0'] },
        splits: { colors: ['#756e66', '#e0dacf', '#9f978d', '#504a43'] },
      },
    },
    paleRoute: {
      about: 'A pale silver route traces across glass with a brief amber glimmer at each waypoint.',
      colors: ['#d4e5f2', '#536c85', '#dce6ef', '#f4f7fb'], glow: 0.16, speed: 0.48, shake: 0,
      params: { length: 1.92, width: 0.064, bend: 0.84, travel: 0.38, glint: 0.15 },
      parts: {
        splits: { off: true }, facets: { off: true },
        bevel: { size: 1.35 }, edge: { size: 1.85 },
        glints: { size: 1.25, colors: ['#ffcb62', '#724623', '#ffab45', '#fff3bf'] },
      },
    },
    gaugeWarning: {
      about: 'A thin amber crack glows across the gauge glass with short forks and bright glints at the bends.',
      colors: ['#ff731c', '#8a271b', '#ffc340', '#fff9cb'], glow: 1.85, speed: 0.68, shake: 0,
      params: { length: 1.24, width: 0.062, bend: 0.86, forks: 4, reach: 0.59, travel: 0.18, glint: 0.18 },
      parts: { edge: { size: 1.25 }, facets: { size: 0.85 }, splits: { size: 1.25 } },
    },
    narrowingSeam: {
      about: 'A bright gold seam narrows to an amber hairline as its glowing rim recedes.',
      colors: ['#ffce52', '#ce5317', '#fff6c5', '#f99120'], glow: 1.35, speed: 0.7, shake: 0,
      params: { bend: 0.4, length: 1.84, travel: 0.12, width: 0.09 },
      parts: {
        splits: { off: true }, facets: { off: true }, glints: { off: true },
        bevel: { stretch: [1, 0.05], speed: 1.7, size: 1.55 },
        edge: { stretch: [1, 0.05], size: 0.8 },
      },
    },
    iceRefraction: {
      about: 'Multiple bright icy refraction lines and specular glints shift across a clear frozen surface.',
      colors: ['#7cf2ff', '#1e76cc', '#d4faff', '#ffffff'], glow: 2, speed: 0.72, shake: 0,
      params: { length: 1.65, width: 0.053, bend: 0.44, forks: 9, reach: 1.18, travel: 0.36, glint: 0.25 },
      parts: {
        bevel: { offset: [0, 0.38], rotation: -0.06, stretch: [1.08, 0.45] },
        edge: { offset: [0, -0.34], rotation: 0.08, delay: 0.11, speed: 1.1, stretch: [1.08, 0.45], size: 2.1, colors: ['#88f4ff', '#2684dc', '#d8fcff', '#d4faff'] },
        splits: { delay: 0.04, rotation: 1.52, stretch: [0.72, 1.38], size: 0.65, colors: ['#58e4ff', '#1c6cc4', '#b4f4ff', '#e4ffff'] },
        facets: { off: true },
        glints: { delay: 0.07, size: 0.85 },
      },
    },
    stemCracks: {
      about: 'A thin ivory crack runs along a green stem and branches into short side splits.',
      colors: ['#e6ecbc', '#a5b679', '#fff4d1', '#fffce3'], glow: 0, speed: 0.68, shake: 0,
      params: { length: 1.56, width: 0.065, bend: 0.83, forks: 5, reach: 0.32, travel: 0.38 },
      parts: {
        bevel: { rotation: -1.48, stretch: [1, 0.62], size: 2.1, colors: ['#769f4b', '#355b32', '#a3bf65'] },
        edge: { rotation: -1.48, stretch: [1, 0.62], size: 1.15 },
        splits: { rotation: -1.48, stretch: [1, 0.62], size: 1.12, colors: ['#fff4bf', '#e4e9b1', '#f3ffcb', '#fffde3'] },
        facets: { rotation: -1.48, stretch: [1, 0.62], size: 0.85 }, glints: { off: true },
      },
    },
  },
  build(fx) { fracture(fx, false); },
  reduced(fx) { fracture(fx, true); },
});
