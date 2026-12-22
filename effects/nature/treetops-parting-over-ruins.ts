import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { canopyShade, leafyCrown, sunPool, sunShaft } from '../../shapes/treetops-parting-over-ruins.ts';

type Controls = 'opening' | 'height' | 'crownSize' | 'boughs' | 'travel' | 'sun' | 'leaves' | 'motes' | 'ruins' | 'sway';

const DURATION = 3.4;
const smooth = (x: number) => ease.smooth(clamp01(x));

/** Broken round pillar profile: wide plinth, tapering shaft and a flared broken capital (height 0.88). */
const PILLAR: readonly [number, number][] = [
  [0.36, 0], [0.36, 0.06], [0.28, 0.09], [0.22, 0.14],
  [0.19, 0.32], [0.17, 0.64], [0.18, 0.76], [0.27, 0.81], [0.26, 0.88],
];
const PILLAR_SOLID = { kind: 'lathe' as const, profile: PILLAR, segments: 10 };

/** A toppled stone lintel with a ragged broken end. */
const LINTEL_OUTLINE: readonly [number, number][] = [
  [-1.0, 0], [0.05, 0], [0.28, 0.09], [0.22, 0.2], [0.02, 0.18], [-0.2, 0.24], [-0.52, 0.22], [-1.0, 0.24],
];
const LINTEL_SOLID = { kind: 'extrude' as const, outline: LINTEL_OUTLINE, depth: 0.46, bevel: 0.03 };

/**
 * Two leafy treetops slide apart above a broken stone gateway: the canopy opens, a slanting shaft of
 * sunlight and its dappled pool spread over the ruins, and loose leaves and lit dust fall through the gap.
 */
function make(fx: Fx<Controls>, calm: boolean): void {
  const { opening, height, crownSize, boughs, travel, sun, leaves, motes, ruins, sway } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const rs = ruins * k;
  const tPart = 0.2;
  const tExit = DURATION - 0.68;
  const appear = (u: number) => ease.outCubic(clamp01((u * DURATION) / 0.16));
  const leave = (u: number) => 1 - ease.inCubic(clamp01((u * DURATION - tExit) / 0.64));
  const env = (u: number) => appear(u) * leave(u);
  const part = (u: number) => smooth(clamp01((u * DURATION - tPart) / Math.max(0.24, travel)));
  const open = (u: number) => smooth(clamp01((u * DURATION - tPart - 0.1) / Math.max(0.3, travel * 1.08)));
  const windPhase = fx.rand.angle();

  // ---- 1. Canopy shadow and warm light pool lying on the floor of the ruins.
  const shadeR = 1.86 * rs;
  fx.shape(canopyShade, {
    name: 'shadows', space: 'ground', pos: [0.04 * rs, 0, 0.012],
    size: [u => shadeR * (1.12 - 0.44 * part(u)) * env(u), u => shadeR * 0.72 * (1.1 - 0.4 * part(u)) * env(u)],
    color: 'secondary', color2: 'primary', glow: 0,
    alpha: u => (0.95 - 0.35 * part(u)) * leave(u),
    p: { open, phase: windPhase, lobes: 7 },
  });
  const poolR = 1.55 * sun * k;
  fx.shape(sunPool, {
    name: 'sunPool', space: 'ground', pos: [0, 0, 0.02],
    size: [u => poolR * (0.55 + 0.55 * open(u)) * env(u), u => poolR * 0.68 * (0.55 + 0.55 * open(u)) * env(u)],
    color: 'core', color2: 'primary', color3: 'secondary', glow: soft ? 0.45 : 0.15,
    alpha: u => clamp01(open(u) * 1.6) * leave(u),
    p: { open, phase: windPhase, spots: 6 },
  });

  // ---- 2. The treetops: three camera-facing leafy crowns anchored at different depths above the ruins.
  const ch = height * k;
  const cw = 1.704 * crownSize * k;
  const chh = 1.176 * crownSize * k;
  const restX = 0.62 * crownSize * k + 0.06 * k;
  const slide = opening * 1.05 * k * (calm ? 0.78 : 1);
  const swayAmp = calm ? sway * 0.3 : sway;
  const crownSway = (u: number) => swayAmp * (0.7 * Math.sin(u * 7 + windPhase) + 0.3 * Math.sin(u * 13 + windPhase * 1.7));
  const wander = (u: number) => crownSway(u) * 0.5;
  const nBoughs = Math.round(boughs);

  // Back crown sits high behind the opening; it lifts and slides aside as the canopy parts.
  fx.shape(leafyCrown, {
    name: 'crowns',
    pos: u => [(0.1 - 0.5 * part(u)) * k, ch + 0.5 * crownSize * k + 0.14 * k * part(u), -1.35],
    size: [u => cw * 1.08 * env(u), u => chh * 0.8 * env(u)],
    color: 'accent', color2: 'primary', color3: 'secondary', glow: 0,
    rot: u => 0.08 * part(u) + crownSway(u) * 0.25,
    p: { boughs: nBoughs, side: 1, fullness: 0.96, part, sway: u => crownSway(u) * 0.8, phase: windPhase + 3.1, spread: 0.94 },
  });

  // ---- 3. The sun shaft pouring down behind the ruins through the gap.
  const shaftH = (ch + 0.42 * k) / 1.8;
  fx.shape(sunShaft, {
    name: 'sunShaft', pos: [0.05 * k, 0.94 * shaftH, -0.25],
    size: [u => 1.15 * sun * k * (0.6 + 0.4 * open(u)) * env(u), u => shaftH * env(u)],
    color: 'core', color2: 'primary', color3: 'secondary', glow: soft ? 0.45 : 0.15,
    alpha: u => clamp01(open(u) * 1.5) * leave(u),
    p: { open, slant: 0.55 + 0.05 * Math.sin(windPhase), rays: 5, phase: windPhase, sway: u => crownSway(u) * 0.8, bright: 0.95 },
  });

  // ---- 4. Stone ruins: two broken pillars, a fallen lintel and scattered rubble, real solids on the floor.
  const erode = (u: number) => keys([0, 1], [0.045, 0], [0.79, 0], [0.97, 1], [1, 1])(u);
  fx.mesh({
    name: 'ruins', geometry: PILLAR_SOLID, pos: [-0.78 * rs, 0, 0], size: u => 2.5 * rs * appear(u),
    rot: 0, spin: 0, erode, variation: 0, fallback: 'none',
    color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.55, emissive: soft ? 0.2 : 0.1,
  });
  fx.mesh({
    name: 'ruins', geometry: PILLAR_SOLID, pos: [0.66 * rs, 0.06 * rs, 0], size: u => 1.6 * rs * appear(u),
    rot: 0.5, tilt: 0.07, spin: 0, erode, variation: 0, fallback: 'none',
    color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.5, emissive: soft ? 0.16 : 0.08,
  });
  fx.mesh({
    name: 'ruins', geometry: LINTEL_SOLID, pos: [0.02 * rs, 0.06 * rs, 1.42 * rs], size: u => 1.45 * rs * appear(u),
    rot: 0.03, spin: 0, erode, variation: 0, fallback: 'none',
    color: 'accent', color2: 'primary', color3: 'secondary', rim: 0.6, emissive: soft ? 0.18 : 0.09,
  });
  fx.mesh({
    name: 'ruins', geometry: 'chunks', count: Math.max(2, Math.round(7 * fx.intensity)),
    radius: u => 1.38 * rs, size: u => 0.2 * rs * env(u), pos: [0.04 * rs, 0.02 * rs, 0.02 * rs],
    speed: 0, lift: 0, gravity: 0, spin: 0, rot: 0.7, variation: 0.5, erode, fallback: 'none',
    color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.45, emissive: soft ? 0.14 : 0.07,
  });

  // ---- 5. Right crown (mid depth) and left crown (nearest), sliding outward.
  fx.shape(leafyCrown, {
    name: 'crowns',
    pos: u => [restX + slide * part(u) + wander(u) * 0.4, ch + 0.06 * part(u), -0.12],
    size: [u => cw * env(u), u => chh * env(u)],
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
    rot: u => -0.1 * part(u) - 0.3 * crownSway(u),
    p: { boughs: nBoughs, side: -1, part, sway: u => crownSway(u), phase: windPhase + 2.1 },
  });
  fx.shape(leafyCrown, {
    name: 'crowns',
    pos: u => [-(restX + slide * part(u)) + wander(u) * 0.4, ch + 0.1 * part(u), 0.5],
    size: [u => cw * env(u), u => chh * env(u)],
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
    rot: u => 0.1 * part(u) + 0.3 * crownSway(u),
    p: { boughs: nBoughs, side: 1, part, sway: u => crownSway(u), phase: windPhase + 0.6 },
  });

  // ---- 6. Loose leaves tumbling through the opening and lit dust motes hanging in the shaft.
  const leafCount = Math.max(4, Math.round(leaves * fx.intensity));
  const leafEmit = Math.max(0.25, Math.min(1.6, travel * 0.92));
  fx.field({
    name: 'leaves', sprite: 'shard', at: tPart, emit: leafEmit, count: leafCount, life: [0.82, 1.35],
    from3d: { shape: 'box', at: [0, height * k, 0.1], w: 2.4 * k, h: 0.95 * k, d: 1.5 * k },
    dir: -Math.PI / 2, spread: 3.1, speed: [0.12 * k, 0.55 * k],
    gravity: (calm ? 0.7 : 1.9) * k, drag: 1.4,
    rot: [-3, 3], spin: calm ? [-1, 1] : [-6, 6],
    size: [0.055 * k, 0.105 * k], aspect: [1.3, 2.2],
    flow: { strength: 0.14 * k * (calm ? 0.3 : 1), scale: 1.3, z: 0.06 * k },
    sizeOver: keys([0, 0], [0.12, 1], [0.78, 0.86], [1, 0]),
    alphaOver: keys([0, 0], [0.1, 1], [0.7, 0.9], [1, 0]),
    color: ['accent', 'primary', 'secondary'], glow: soft ? 0.15 : 0,
    path: 'flutter', pathScale: 0.9,
  });
  const moteCount = Math.max(3, Math.round(motes * fx.intensity));
  const moteEmit = Math.min(1.08, 0.4 + travel * 0.8);
  fx.field({
    name: 'motes', sprite: 'mote', at: 0.36, emit: moteEmit, count: moteCount, life: [0.8, 1.45],
    from3d: { shape: 'box', at: [0, 1.65 * k, 0.15], w: 1.3 * sun * k, h: 2.1 * k, d: 1.05 * k },
    speed: [0.02 * k, 0.16 * k], drag: 0.5, gravity: 0.05,
    size: [0.04 * k, 0.085 * k], aspect: [1.1, 2.1], rot: [-1, 1], spin: calm ? [-0.5, 0.5] : [-1.5, 1.5],
    flow: { strength: 0.07 * k * (calm ? 0.2 : 1), scale: 0.8, scroll: 0.6, z: 0.04 * k },
    sizeOver: keys([0, 0.2], [0.2, 1], [0.75, 0.85], [1, 0]),
    alphaOver: keys([0, 0], [0.16, 1], [0.7, 0.8], [1, 0]),
    color: ['core', 'accent', 'primary'], glow: soft ? 0.8 : 0.25,
  });

  // ---- 7. Stray point light from the opening, for hosts that light the scene.
  fx.light({
    name: 'sunShaft', at: 0.45, dur: DURATION - 0.9, pos: [0, 1.7 * k, 0.3],
    color: 'core', radius: 3.2 * sun * k,
    intensity: keys([0, 0], [0.22, 1], [0.62, 0.85], [0.94, 0], [1, 0]),
  });

  fx.sound('wind', { at: 0.08, volume: 0.26, pitch: 0.88 });
  fx.sound('whoosh', { at: tPart + 0.18, volume: 0.22, pitch: 0.78 });
  fx.sound('shimmer', { at: tPart + 0.52, volume: 0.34, pitch: 1.04 });
}

export default defineEffect({
  id: 'nature.treetops-parting-over-ruins',
  title: 'Treetops parting over stone ruins',
  category: 'nature',
  use: 'Place at the foot of a ruined stone gateway as the overhead treetops part and let a shaft of sunlight fall through onto the broken pillars.',
  find: {
    en: ['treetops parting over stone ruins', 'canopy opening above ruins', 'treetops parting', 'branches part over stone pillars', 'sunlight through parted canopy on ruins', 'overgrown ruins clearing'],
    zh: ['树梢分开露出石头废墟', '树冠在废墟上方打开', '枝叶分开阳光照在石柱遗迹上', '密林中的石柱废墟见到天光', '树梢分开'],
  },
  events: ['spawn', 'level.start'],
  timing: 'once',
  duration: DURATION,
  center: [0, 2.1],
  extent: 4.05,
  extentMax: 5,
  kind: 'peel',
  objects: ['crowns', 'ruins'],
  params: {
    opening: { default: 0.95, min: 0.55, max: 1.3, about: 'How far each treetop slides away from the centre in units.' },
    height: { default: 2.7, min: 2.2, max: 3.2, about: 'Height of the canopy above the ground in units.' },
    crownSize: { default: 1.15, min: 0.82, max: 1.3, about: 'Size of each leafy crown relative to the opening.' },
    boughs: { default: 6, min: 3, max: 8, about: 'Number of leafy boughs in each crown.' },
    travel: { default: 1.15, min: 0.65, max: 1.75, about: 'Seconds for the treetops to part.' },
    sun: { default: 1, min: 0.55, max: 1.45, about: 'Width and strength of the sunlight shaft and its pool.' },
    leaves: { default: 34, min: 12, max: 64, about: 'Number of loose leaves tumbling down through the opening.' },
    motes: { default: 26, min: 8, max: 52, about: 'Number of dust motes lit in the sunbeam.' },
    ruins: { default: 1, min: 0.72, max: 1.32, about: 'Scale of the standing stone ruins.' },
    sway: { default: 0.1, min: 0.02, max: 0.22, about: 'How much the crowns sway in the breeze in radians.' },
  },
  variants: {
    summerCanopy: {
      about: 'Thick green crowns pull slowly apart over the ruins to let a narrow shaft of noon sun through.',
      colors: ['#3f8f46', '#18492f', '#d9ef8a', '#fff7d0'],
      params: { opening: 0.62, crownSize: 1.26, boughs: 8, travel: 1.6, sun: 0.72, leaves: 24, motes: 16, sway: 0.14, ruins: 0.94 },
    },
    blazingNoon: {
      about: 'Torn-open canopy and a wide golden shaft flood the broken pillars while dusty motes swarm.',
      colors: ['#ffd35c', '#b26a1f', '#fff3b8', '#fffdf0'],
      params: { opening: 1.22, crownSize: 0.86, boughs: 4, travel: 0.68, sun: 1.42, leaves: 56, motes: 50, ruins: 0.9, sway: 0.12 },
    },
    moonlitRuins: {
      about: 'Pale blue moonbeams slip through thin, slow violet boughs and pool cold light over the fallen stones.',
      colors: ['#6f8fe8', '#25245c', '#b9d9ff', '#f2fbff'],
      params: { opening: 0.74, crownSize: 1.04, boughs: 5, travel: 1.62, sun: 0.68, leaves: 12, motes: 14, sway: 0.06, ruins: 1 },
      speed: 0.82,
    },
    autumnGust: {
      about: 'Copper leaves tear away in a brisk gust as the crowns wrench apart over dark stones.',
      colors: ['#e8642a', '#6b2a1e', '#ffca55', '#fff2c2'],
      params: { opening: 1.08, crownSize: 1.06, boughs: 5, travel: 0.95, sun: 1.08, leaves: 64, motes: 30, sway: 0.2, ruins: 1.08 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
