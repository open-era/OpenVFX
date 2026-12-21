import { defineEffect, ease, keys, type Fx } from '../../core/index.ts';
import { ceramicHalf } from '../../shapes/ceramic-half.ts';

type Controls = 'radius' | 'tilt' | 'well' | 'sprigs' | 'roughness' | 'fissure' | 'delay' | 'gap' | 'turn' | 'chips' | 'throwSpeed';

function split(fx: Fx<Controls>, calm: boolean) {
  const p = fx.p;
  const radius = p.radius * Math.sqrt(fx.intensity);
  const snap = p.delay;
  const spread = radius * p.gap * (calm ? 0.32 : 1);
  const drift = fx.rand.range(-0.18, 0.18);
  const release = (u: number) => ease.outCubic(Math.min(1, Math.max(0, (u - snap) / 0.47)));
  const size = keys([0, 1], [snap, 1], [snap + 0.06, 1.035], [0.61, 0.96], [0.78, 0.56], [0.94, 0]);
  for (const side of [-1, 1]) {
    fx.shape(ceramicHalf, {
      name: 'plate', dur: 1, size: [u => radius * size(u), u => radius * p.tilt * size(u)],
      pos: u => [side * spread * release(u), side * spread * (0.28 + drift) * release(u)],
      rot: u => side * p.turn * release(u) * (calm ? 0.1 : 1),
      color: 'core', color2: 'primary', color3: 'secondary', glow: 0,
      p: { side, rough: p.roughness, well: p.well, leaves: Math.round(p.sprigs), depth: 0.09, open: u => Math.min(1, 4 * release(u)) },
    });
  }

  // Walk down the fracture from the top lip before the pieces come loose.
  const cut = [[0.19, 0.82], [0.055, 0.59], [0.175, 0.44], [-0.075, 0.13], [0.115, -0.05], [-0.105, -0.34], [0.035, -0.56], [-0.15, -0.85]] as const;
  fx.ribbon({
    name: 'crack', dur: snap, segments: 28,
    path: s => {
      const i = Math.min(6, Math.floor(s * 7));
      const t = s * 7 - i;
      const a = cut[i]!, b = cut[i + 1]!;
      return [radius * p.roughness * (a[0] + t * (b[0] - a[0])), radius * p.tilt * (0.045 + a[1] + t * (b[1] - a[1]))];
    },
    width: u => radius * p.fissure * (0.85 + 0.3 * u),
    head: u => Math.min(1, 0.18 + u * 1.16), taper: s => 0.72 + 0.28 * Math.cos(s * 14),
    color: ['secondary', 'primary', 'secondary'], glow: 0,
  });
  const speed = p.throwSpeed * (calm ? 0.42 : 1);
  fx.sprites({
    name: 'chips', sprite: 'shard', at: snap, count: p.chips * fx.intensity, emit: 0.065,
    from: { shape: 'line', from: [0, -radius * p.tilt * 0.61], to: [0, radius * p.tilt * 0.61] },
    dir: 1.57, spread: 5.8, speed: [0.46 * speed, speed], drag: 3.9, gravity: 6,
    life: [0.33, 0.55], rot: [0, 6.28], spin: calm ? 0 : [-11, 11], size: [0.045, 0.098], aspect: [1.1, 1.85],
    sizeOver: keys([0, 0.55], [0.18, 1], [0.52, 0.85], [1, 0]), color: ['core', 'primary', 'secondary'], glow: 0,
  });
  fx.feel({ at: snap, shake: 0.1, hitstop: 24 });
  fx.sound('hit', { at: snap, pitch: 1.55, volume: 0.65 });
  fx.sound('sparkle', { at: snap + 0.075, pitch: 1.38, volume: 0.26 });
}

export default defineEffect({
  id: 'impact.ceramic-plate-split',
  title: 'Ceramic plate split',
  category: 'impact',
  use: 'Play at the centre of a dish as its glaze cracks and the two jagged halves fly apart.',
  find: {
    en: ['cracked ceramic plate splitting', 'break a porcelain dish', 'shattered crockery', 'dinner plate snapping in half', 'pottery chips'],
    zh: ['陶瓷盘子裂开', '瓷盘碎裂', '餐盘断成两半', '陶瓷碎片'],
  },
  events: ['hit.heavy'], timing: 'once', duration: 1, extent: 1.85, extentMax: 2.65,
  kind: 'debris', objects: [],
  params: {
    radius: { default: 1.23, min: 0.85, max: 1.52, about: 'Size of the unbroken dish in game units.' },
    tilt: { default: 0.78, min: 0.55, max: 1, about: 'Vertical proportion of the plate, from foreshortened to overhead.' },
    well: { default: 0.56, min: 0.4, max: 0.65, about: 'Radius of the recessed centre inside the painted border.' },
    sprigs: { default: 16, min: 8, max: 24, about: 'Number of brush motifs around the rim.' },
    roughness: { default: 1, min: 0.45, max: 1.6, about: 'Depth of the zigzags along both broken faces.' },
    fissure: { default: 0.065, min: 0.035, max: 0.13, about: 'Width of the travelling fracture relative to the plate.' },
    delay: { default: 0.27, min: 0.16, max: 0.36, about: 'Seconds the crack takes to cross the plate before it breaks.' },
    gap: { default: 0.52, min: 0.26, max: 0.78, about: 'Distance each piece slides in plate radii.' },
    turn: { default: 0.34, min: 0.09, max: 0.65, about: 'Radians each broken piece twists away from the cut.' },
    chips: { default: 17, min: 6, max: 32, about: 'Number of small chips flung from the break.' },
    throwSpeed: { default: 5.6, min: 3, max: 7.6, about: 'Top speed of the chips in units per second.' },
  },
  variants: {
    blueChina: { about: 'A fine cobalt floral border on white porcelain breaks slowly with just a few chips.', colors: ['#7daee0', '#193b86', '#fffbef'], params: { delay: 0.36, sprigs: 22, chips: 7, turn: 0.16, tilt: 0.94 } },
    earthenware: { about: 'A squat earthenware platter with a broad ochre rim snaps into two heavy pieces.', colors: ['#e49c53', '#78392d', '#ffe2b5'], params: { well: 0.4, sprigs: 9, roughness: 1.5, gap: 0.31, tilt: 0.61 }, speed: 0.85 },
    smash: { about: 'A quick hard blow spins the halves wide and scatters a dense spray of chips.', params: { delay: 0.16, chips: 32, throwSpeed: 7.3, turn: 0.63, gap: 0.75 }, speed: 1.28 },
    scoredTablet: { about: 'A small chalky white medicine tablet with a straight score line splits cleanly in two with a few crumbs.', colors: ['#ffffff', '#e2e7ed', '#8d97a6'], params: { radius: 0.85, tilt: 1, well: 0.65, sprigs: 8, roughness: 0.45, fissure: 0.13, gap: 0.3, turn: 0.09, chips: 6, throwSpeed: 3.1 }, speed: 0.92 },
  },
  build(fx) { split(fx, false); },
  reduced(fx) { split(fx, true); },
});
