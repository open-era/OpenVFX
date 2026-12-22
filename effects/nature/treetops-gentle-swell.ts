import { clamp01, defineEffect, ease, fall, fade, TAU, type Fx } from '../../core/index.ts';
import { treetopShade } from '../../shapes/treetops-gentle-swell.ts';

const DURATION = 4;

/** A lobed leafy broadleaf crown, cut as a thick solid so it turns in space. */
const CROWN_OUTLINE: readonly (readonly [number, number])[] = [
  [-0.20, 0.00], [0.20, 0.00], [0.42, 0.09], [0.78, 0.13], [0.98, 0.34],
  [0.94, 0.62], [0.76, 0.78], [0.72, 1.02], [0.50, 1.20], [0.22, 1.28], [0.02, 1.44],
  [-0.24, 1.32], [-0.52, 1.22], [-0.72, 1.02], [-0.74, 0.76], [-0.96, 0.56],
  [-1.00, 0.30], [-0.82, 0.12], [-0.46, 0.07],
];
const CROWN_SOLID = { kind: 'extrude' as const, outline: CROWN_OUTLINE, depth: 0.52, bevel: 0.045 };

/** Closing curves over the release: flat themes shrink away early, soft themes also fade. */
const END_SIZE = fall(0.02, (s) => Math.min(1, 3 * s));
const END_ALPHA = fall(0.5, (s) => Math.min(1, 2.2 * s));
const END = { size: END_SIZE, alpha: END_ALPHA };

type Params = 'trees' | 'height' | 'crown' | 'lift' | 'span' | 'depth' | 'spread' | 'motes' | 'drift';
type Tree = { x: number; z: number; h: number; cr: number; rot: number; lean: number; bow: number; phase: number };

const waveOf = (t: Tree, u: number): number => 0.5 - 0.5 * Math.cos(TAU * (u - t.phase));

/**
 * A small grove of trees whose leafy treetops swell gently up and settle back in a slow loop, the lift
 * travelling from tree to tree. The trunks stay rooted on the floor while the crowns rise, the ground
 * shadow breathes and sends out a thin ring, and pollen motes lift through the crowns in space.
 */
function grove(fx: Fx<Params>, calm: boolean): void {
  const { trees, height, crown, lift, span, depth, spread, motes, drift } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const n = Math.max(1, Math.round(trees));
  const amp = lift * k * (calm ? 0.45 : 1);
  const hBase = height * k;
  const start = fx.rand.range(0, 1);
  const soft = fx.look.edge > 0.2;

  // Place the trees across the grove and stagger them in depth, each with its own lift phase.
  const groveTrees: Tree[] = [];
  for (let i = 0; i < n; i++) {
    const f = n > 1 ? i / (n - 1) : 0.5;
    groveTrees.push({
      x: (f - 0.5) * span * k + fx.rand.range(-0.1, 0.1) * k,
      z: ((i % 2 ? 1 : -1) * depth * (0.34 + 0.17 * (i % 3)) + fx.rand.range(-0.1, 0.1)) * k,
      h: hBase * fx.rand.range(0.86, 1.05),
      cr: crown * k * fx.rand.range(0.84, 1.08),
      rot: fx.rand.range(-0.55, 0.55),
      lean: fx.rand.range(-0.07, 0.07),
      bow: fx.rand.range(-0.15, 0.15),
      phase: start - spread * f + fx.rand.range(-0.05, 0.05),
    });
  }
  const avgWave = (u: number): number => {
    let sum = 0;
    for (const t of groveTrees) sum += waveOf(t, u);
    return sum / groveTrees.length;
  };

  // Solid leafy crowns and tapered 3D trunks, standing on the floor and lifting in space.
  for (let i = 0; i < groveTrees.length; i++) {
    const t = groveTrees[i]!;
    const { x, z, h, cr, rot, lean, bow, phase } = t;
    const topX = x + lean * h + bow;
    const wave = (u: number) => 0.5 - 0.5 * Math.cos(TAU * (u - phase));
    const rise = (u: number) => amp * wave(u);
    const trunk = (s: number, u: number): [number, number, number] => [
      x + (lean * h + bow) * s + bow * 0.45 * Math.sin(Math.PI * s),
      (h + rise(u) + 0.05 * cr) * s,
      z,
    ];
    const cool = i % 2 === 0;
    fx.mesh({
      name: 'crowns', geometry: CROWN_SOLID,
      pos: u => [topX, h + rise(u) - 0.04 * cr, z],
      size: u => cr * (1 + 0.09 * wave(u)),
      rot, variation: 0, fallback: 'none',
      color: cool ? 'primary' : 'accent', color2: cool ? 'secondary' : 'primary', color3: cool ? 'accent' : 'secondary',
      rim: 0.55, emissive: soft ? 0.22 : 0.1, close: END,
    });
    fx.ribbon({
      name: 'trunks', path: trunk, width: 0.31 * k * (0.75 + 0.25 * crown),
      taper: s => (0.34 + 0.66 * (1 - s) ** 0.85) * (1 + 0.28 * Math.exp(-9 * s)),
      color: ['secondary', 'primary', 'secondary'], segments: 12, head: 1, tail: 0, alpha: 1, glow: 0.1, close: END,
    });
  }

  // The pooled canopy shadow on the floor, with a thin ring that spreads as the grove swells.
  const shadeX = span * k * 0.5 + crown * k * 0.78;
  const shadeZ = depth * k * 0.3 + crown * k * 0.42;
  fx.shape(treetopShade, {
    name: 'shadows', space: 'ground', pos: [0, 0, 0.012],
    size: [u => shadeX * (1 - 0.12 * avgWave(u)), u => shadeZ * (1 - 0.12 * avgWave(u))],
    color: 'secondary', color2: 'primary', color3: 'accent', glow: 0, close: END,
    p: {
      ring: u => 0.52 + 0.26 * avgWave(u),
      ringAlpha: avgWave,
      shade: 0.5, width: 0.035, lobes: 4,
    },
  });

  // Loose pollen motes lifting through the crowns in space, carried by a slow curl.
  fx.field({
    name: 'motes', sprite: 'mote', rate: motes * fx.intensity, life: [1.2, 2],
    from3d: { shape: 'box', at: [0, hBase + 0.3 * k, 0], w: span * k * 0.9, h: 0.95 * k, d: depth * k * 0.9 + 0.5 * k },
    speed: [0.05 * k, (0.12 + 0.3 * drift) * k],
    gravity: -0.36 * drift * k, drag: 1.3, dragZ: 1.3,
    size: [0.05 * k, 0.105 * k],
    sizeOver: u => 0.65 + 0.35 * Math.sin(Math.PI * clamp01(u)),
    alphaOver: fade(0.18, 0.42),
    color: ['core', 'accent', 'primary'],
    glow: soft ? 0.55 : 0.22,
    flow: { strength: 0.07 * k, scale: 0.85 * k, scroll: 0.5, z: 0.055 * k },
    close: END,
  });

  fx.sound('wind', { loop: true, volume: 0.18, pitch: 0.9 });
}

export default defineEffect({
  id: 'nature.treetops-gentle-swell',
  title: 'Treetops gently rising and falling',
  category: 'nature',
  use: 'Place at ground level under a grove for a slow ambient swell that lifts and settles the treetops.',
  find: {
    en: ['treetops gently rising and falling', 'treetops lifting and settling', 'grove breathing slow rise and fall', 'canopy lifting up and down', 'trees bobbing gently in a swell'],
    zh: ['树梢缓缓起伏', '树冠轻轻升降', '树顶随风缓缓起落', '树梢慢慢上下浮动', '林冠缓慢呼吸般起伏'],
  },
  events: ['ambient.dust', 'ambient.fireflies'],
  timing: 'loop',
  duration: DURATION,
  release: 0.6,
  extent: 3.1,
  extentMax: 4.3,
  center: [0, 1.9],
  kind: 'wave',
  objects: ['crowns', 'trunks'],
  params: {
    trees: { default: 4, min: 2, max: 5, about: 'Number of trees standing in the grove.' },
    height: { default: 2.2, min: 1.5, max: 2.9, about: 'Height of each trunk from the floor to its crown.' },
    crown: { default: 0.98, min: 0.65, max: 1.3, about: 'Size of each leafy treetop.' },
    lift: { default: 0.6, min: 0.2, max: 0.95, about: 'How far the treetops rise at the top of each swell.' },
    span: { default: 3, min: 2, max: 4, about: 'Width of the grove from left to right.' },
    depth: { default: 1.9, min: 0.6, max: 2.8, about: 'How far the trees stand apart front to back.' },
    spread: { default: 0.55, min: 0.05, max: 1, about: 'Share of the loop the swell takes to travel across the grove.' },
    motes: { default: 42, min: 10, max: 70, about: 'Pollen motes drifting up through the crowns.' },
    drift: { default: 0.5, min: 0.15, max: 1, about: 'How buoyantly and quickly the loose motes float upward.' },
  },
  variants: {
    autumn: {
      about: 'A golden autumn grove that swells slowly with warm amber crowns and many drifting leaves.',
      colors: ['#e8892c', '#7a3a1a', '#ffd166', '#fff3cf'],
      params: { height: 2.4, crown: 1.08, lift: 0.68, motes: 56, drift: 0.62 },
      speed: 0.85,
    },
    mini: {
      about: 'A low, compact stand of small trees that bobs quickly, for close ground cover.',
      colors: ['#6fd47a', '#256b45', '#d6ff8a'],
      params: { trees: 3, height: 1.5, crown: 0.68, lift: 0.3, span: 2, depth: 1, motes: 20 },
      speed: 1.25, scale: 0.85,
    },
    giant: {
      about: 'A towering grove of huge crowns that heave high and settle long.',
      colors: ['#7ecb6a', '#1f5a3c', '#e4ff9c'],
      params: { trees: 5, height: 2.9, crown: 1.3, lift: 0.95, span: 4, depth: 2.8, motes: 64, drift: 0.8 },
      speed: 0.72, scale: 1.1,
    },
    unison: {
      about: 'Every treetop rises and settles together in one slow breathing canopy.',
      colors: ['#8fe0c8', '#2f6f7a', '#e8fff2'],
      params: { spread: 0.05, trees: 4, lift: 0.72, crown: 1.05, motes: 30, drift: 0.4 },
    },
  },
  build(fx) { grove(fx, false); },
  reduced(fx) { grove(fx, true); },
});
