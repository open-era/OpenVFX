import { defineEffect, ease, fade, keys, type Fx } from '../../core/index.ts';
import { billow } from '../../shapes/matter.ts';
import { whiteCliff } from '../../shapes/white-cliff.ts';

type Param =
  | 'beds'
  | 'width'
  | 'height'
  | 'crumble'
  | 'split'
  | 'count'
  | 'size'
  | 'gravity'
  | 'spin'
  | 'dust'
  | 'powder';

const DURATION = 2.6;
/** Where the crumbling front starts and ends along the cliff layer's life, and how fast it sweeps the bite field. */
const FRONT_START = 0.06;
const FRONT_END = 0.82;
const FRONT_LEAD = 0.15;
const BITE_SPAN = 2.05;
const BASE_UV = -0.88;
const TOP_UV = 0.88;
const VIEW_SQUASH = 0.866;

/** Break zones on the cliff face in shape uv, weighted for how many blocks each sheds. */
const SITES: readonly { ux: number; uy: number; w: number }[] = [
  { ux: 0.55, uy: 0.6, w: 1.25 },
  { ux: 0.68, uy: 0.1, w: 1.0 },
  { ux: -0.25, uy: 0.55, w: 1.25 },
  { ux: 0.2, uy: -0.3, w: 1.0 },
  { ux: -0.5, uy: -0.1, w: 1.0 },
];

/** The bite value of the cliff shader at a face point, so blocks break as the front passes them. */
function biteOf(ux: number, uy: number): number {
  const gx = Math.min(1, Math.max(0, (ux + 1) * 0.5));
  const gy = Math.min(1, Math.max(0, (uy - BASE_UV) / (TOP_UV - BASE_UV)));
  return 0.55 * (1 - gx) + 0.45 * (1 - gy);
}

function make(fx: Fx<Param>, calm: boolean): void {
  const p = fx.p;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const halfW = p.width;
  const halfH = p.height;
  const cy = 0.12;
  const baseY = cy - halfH * -BASE_UV;

  // 1. The cliff itself: stacked pale beds whose front eats in from the top right as the bite field passes.
  const progress = keys([0, 0], [FRONT_START, FRONT_LEAD], [FRONT_END, 1], [1, 1]);
  const splitCurve = keys([0, 0.35], [0.1, 1], [1, 1]);
  const salt = fx.rand.range(0, 1);
  fx.shape(whiteCliff, {
    name: 'cliff',
    dur: DURATION,
    pos: [0, cy],
    size: [halfW, halfH],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    alpha: keys([0, 1], [0.76, 1], [0.86, 0], [1, 0]),
    glow: 0,
    p: {
      beds: Math.round(p.beds),
      progress,
      crumble: p.crumble,
      split: u => p.split * splitCurve(u),
      salt,
    },
  });

  // 2. Heavy stone blocks break off the face as the front passes each zone, then crumble into dust where they land.
  const totalW = SITES.reduce((s, q) => s + q.w, 0);
  const want = Math.max(1, Math.round(p.count * fx.intensity));
  const raw = SITES.map(q => (want * q.w) / totalW);
  const counts = raw.map(r => Math.floor(r));
  const left = want - counts.reduce((a, b) => a + b, 0);
  const rank = raw.map((r, i) => ({ i, frac: r - Math.floor(r) })).sort((a, b) => b.frac - a.frac);
  for (let j = 0; j < left; j++) {
    const at = rank[j % rank.length];
    if (at) counts[at.i] = (counts[at.i] ?? 0) + 1;
  }
  for (let i = 0; i < SITES.length; i++) {
    const n = counts[i] ?? 0;
    const site = SITES[i]!;
    if (n > 0) {
      const bite = biteOf(site.ux, site.uy);
      const p0 = Math.min(1, Math.max(FRONT_LEAD, (bite + 0.5) / BITE_SPAN));
      const u0 = FRONT_START + ((p0 - FRONT_LEAD) / (1 - FRONT_LEAD)) * (FRONT_END - FRONT_START);
      const at = Math.max(0.2, u0 * DURATION + 0.04 + fx.rand.range(-0.03, 0.03));
      const x = site.ux * halfW;
      const y = cy + site.uy * halfH;
      fx.mesh({
        name: 'blocks',
        geometry: 'chunks',
        at,
        dur: 1.0,
        count: n,
        pos: [x, 0, y / VIEW_SQUASH],
        radius: 0.24 * halfW,
        size: u => p.size * k * (1 - 0.15 * u),
        speed: (calm ? 0.55 : 1.1) * k,
        lift: (calm ? 0.4 : 0.7) * k,
        gravity: p.gravity,
        drag: 0.7,
        spin: (calm ? 0.35 : 1) * p.spin,
        variation: 0.4,
        erode: keys([0, 0], [0.2, 0], [0.62, 1], [1, 1]),
        color: 'primary',
        color2: 'secondary',
        color3: 'accent',
        rim: 0.45,
        emissive: 0,
        fallback: 'none',
      });
    }
  }

  // 3. Smaller shards shed from the cracking beds and tumble down the face.
  fx.sprites({
    name: 'shards',
    sprite: 'shard',
    at: 0.24,
    emit: 1.0,
    count: Math.max(2, Math.round(p.count * 2.4 * fx.intensity)),
    from: { shape: 'box', at: [0, cy - 0.05], w: halfW * 0.8, h: halfH * 0.9 },
    dir: -Math.PI / 2,
    spread: 2.25,
    speed: [0.35 * (calm ? 0.6 : 1), 1.6 * (calm ? 0.55 : 1)],
    gravity: p.gravity * 0.6,
    drag: 0.95,
    life: [0.36, 0.72],
    size: [0.05 * k, 0.11 * k],
    aspect: [1.3, 2.4],
    sizeOver: u => 1 - u * u,
    rot: [-3.2, 3.2],
    spin: [-7 * (calm ? 0.4 : 1), 7 * (calm ? 0.4 : 1)],
    color: ['primary', 'secondary', 'accent'],
    glow: soft ? 0.14 : 0,
  });

  // 4. Chalk dust puffs billow out of the break and hang in the air.
  fx.sprites({
    name: 'dust',
    sprite: soft ? 'mote' : 'puff',
    at: 0.18,
    emit: 1.15,
    count: Math.max(2, Math.round(p.dust * (soft ? 2.4 : 1) * fx.intensity)),
    from: { shape: 'box', at: [0, cy], w: halfW * 1.15, h: halfH * 1.1 },
    dir: Math.PI / 2,
    spread: 2.2,
    speed: [0.38 * (calm ? 0.6 : 1), 1.2 * (calm ? 0.55 : 1)],
    gravity: -0.28,
    drag: 1.65,
    life: [0.68, 1.05],
    size: soft ? [0.04 * k, 0.11 * k] : [0.09 * k, 0.22 * k],
    sizeOver: keys([0, 0.4], [0.22, 0.85], [0.62, 1.06], [1, 1]),
    alpha: soft ? 0.45 : 0.88,
    alphaOver: fade(0.1, 0.42),
    rot: [-0.9, 0.9],
    color: ['core', 'primary', 'secondary'],
    glow: soft ? 0.22 : 0,
  });

  // 5. Low rolling dust banks spread along the foot of the cliff where the blocks come down.
  const span = halfW / 1.3;
  for (let i = 0; i < 3; i++) {
    const side = i === 0 ? -1 : i === 1 ? 1 : 0;
    const reach = (i === 2 ? 0.15 : 0.88 + 0.14 * i) * span;
    const bank = (0.62 - 0.06 * i) * k;
    fx.shape(billow, {
      name: 'dust',
      at: 0.72 + i * 0.13,
      dur: 1.45 - i * 0.08,
      pos: u => [side * reach * ease.out(u), baseY + 0.18 + 0.08 * i + 0.22 * ease.out(u)],
      rot: u => side * 0.55 * u + (i - 1) * 0.2,
      size: u => bank * keys([0, 0.32], [0.2, 0.84], [0.62, 1.06], [1, 1])(u),
      color: 'core',
      color2: 'primary',
      color3: 'secondary',
      p: { age: u => 0.12 + 0.84 * u, light: u => 2.0 * (1 - 0.8 * u) },
      alpha: keys([0, 0], [0.1, 1], [0.6, 1], [0.92, 0]),
    });
  }

  // 6. Fine chalk powder trickles down the face as it breaks away.
  fx.field({
    name: 'powder',
    sprite: 'mote',
    at: 0.16,
    emit: 1.2,
    count: Math.max(20, Math.round(p.powder * fx.intensity)),
    from: { shape: 'box', at: [0, cy], w: halfW * 1.05, h: halfH * 1.1 },
    dir: -Math.PI / 2,
    spread: 0.55,
    speed: [0.2, 0.95],
    gravity: 2.6,
    drag: 0.65,
    life: [0.55, 0.95],
    size: [0.02 * k, 0.05 * k],
    sizeOver: u => 1 - 0.5 * u,
    alphaOver: fade(0.06, 0.3),
    color: ['primary', 'secondary', 'accent'],
    glow: soft ? 0.05 : 0,
  });

  fx.feel({ at: 0.28, shake: 0.15 });
  fx.feel({ at: 0.8, shake: 0.09 });
  fx.sound('heavy', { at: 0.28, pitch: 0.66, volume: 0.55 });
  fx.sound('hiss', { at: 0.34, pitch: 0.8, volume: 0.3 });
  fx.sound('boom', { at: 0.62, pitch: 0.7, volume: 0.42 });
  fx.sound('hit', { at: 0.88, pitch: 0.78, volume: 0.34 });
}

export default defineEffect({
  id: 'earth.chalk-cliff-crumble',
  title: 'Layered white cliff crumbling',
  category: 'earth',
  use: 'Place on the face of a pale layered cliff or chalk ledge when a section cracks, breaks off and crumbles down in blocks and dust.',
  find: {
    en: [
      'layered white cliff crumbling',
      'chalk cliff collapse',
      'stratified cliff giving way',
      'limestone ledges crumbling',
      'white rock face breaking',
      'cliff strata breaking away',
    ],
    zh: ['层状白崖崩塌', '白色悬崖碎裂', '岩层剥落', '白垩崖坍塌', '分层岩壁崩落'],
  },
  events: ['break.stone'],
  timing: 'once',
  duration: DURATION,
  extent: 2.6,
  extentMax: 3.0,
  center: [0, 0.1],
  kind: 'debris',
  objects: ['cliff'],
  elemental: true,
  params: {
    beds: { default: 6, min: 4, max: 9, about: 'Number of horizontal rock beds in the cliff face.' },
    width: { default: 1.42, min: 1.1, max: 1.78, about: 'Half width of the cliff face in units.' },
    height: { default: 1.35, min: 1.0, max: 1.75, about: 'Half height of the cliff face in units.' },
    crumble: { default: 0.62, min: 0.2, max: 1, about: 'How ragged the crumbling front is: low a clean sweep, high deep bites and loose ledges.' },
    split: { default: 0.55, min: 0, max: 1, about: 'How far the block joints and bed partings open: 0 for hairline seams.' },
    count: { default: 12, min: 5, max: 22, about: 'How many heavy stone blocks break off and tumble down.' },
    size: { default: 0.26, min: 0.16, max: 0.4, about: 'Size of the tumbling blocks.' },
    gravity: { default: 8.5, min: 4.5, max: 11, about: 'Downward pull on the falling stone, in units per second squared.' },
    spin: { default: 6, min: 2, max: 12, about: 'How fast the tumbling blocks turn, in radians per second.' },
    dust: { default: 30, min: 8, max: 48, about: 'How many chalk dust puffs billow out of the break.' },
    powder: { default: 520, min: 200, max: 1000, about: 'How many fine chalk grains trickle down the face.' },
  },
  variants: {
    heavyCollapse: {
      about: 'Big blocks fall fast and hard from thick broken beds with only a thin veil of dust.',
      params: { beds: 5, crumble: 0.85, count: 21, size: 0.38, gravity: 10.8, spin: 11, dust: 12, powder: 230 },
      speed: 1.15,
    },
    chalkDrift: {
      about: 'A slow pale chalk face wears away in a dense drift of fine powder and small stones.',
      colors: ['#f3f0e4', '#9fb0ba', '#e6d5ac'],
      params: { beds: 8, height: 1.7, crumble: 0.32, split: 0.3, count: 6, size: 0.18, gravity: 5, spin: 2.5, dust: 46, powder: 950 },
      speed: 0.8,
    },
    ochreMesa: {
      about: 'Warm ochre sandstone beds split into wide slabs and fall in a dry ravine.',
      colors: ['#e0a062', '#8a4a32', '#f6cc88'],
      params: { beds: 8, width: 1.72, height: 1.22, crumble: 0.92, split: 0.96, count: 17, size: 0.32, dust: 32, powder: 560 },
    },
    wideSlide: {
      about: 'A low wide grey face gives way along long parting lines in one broad sideways slide.',
      colors: ['#dfe8ef', '#6e7f8f', '#f0d9a8'],
      params: { beds: 4, width: 1.76, height: 1.05, crumble: 0.4, split: 0.85, count: 14, size: 0.2, gravity: 6, spin: 4, dust: 42, powder: 760 },
      speed: 0.9,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
