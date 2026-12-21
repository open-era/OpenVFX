import { bump, defineEffect, keys, pulse } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { barkPanel } from '../../shapes/nature-bark.ts';

type Params = 'width' | 'height' | 'ridges' | 'climb' | 'sun' | 'sunFill' | 'crook' | 'sway' | 'flakes' | 'motes';

// The panel's own half-extent in its quad: 0.85 across and 0.92 up (see the shape).
const HALF_X = 0.85;
const HALF_Y = 0.92;

/** The reduced-motion version holds the ridges still and drops the falling flakes; the rest is the same. */
function bark(fx: Fx<Params>, calm: boolean): void {
  const { width, height, sun, sunFill, ridges, climb, crook, sway, flakes, motes } = fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const W = width * k;
  const H = height * k;
  const side = sun < 0 ? -1 : 1;
  const flat = fx.look.solid > 0;

  // The cliff of bark. Its ridges slide down the panel as the camera climbs; when the game stops it the panel
  // narrows, bends and shrinks to a crooked stripe and is gone.
  const phase = fx.rand.next();
  const slope = 0.39 + 0.16 * crook;
  const crown = W * slope / Math.hypot(1, slope);
  // Both faces share an unbroken grain coordinate at the forward ridge.
  for (const flank of [-1, 1]) {
    fx.shape(barkPanel, {
      name: 'bark', size: [W / HALF_X, H / HALF_Y], color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.1,
      facing: [flank * slope, 0, 1], pos: [0, H, crown],
      p: {
        span: HALF_X, ridges, climb: calm ? 0 : climb, bend: 0.01 + crook * 0.1, sun,
        fill: sunFill, phase, sway, flank,
      },
      close: {
        size: keys([0, 1], [0.75, 1], [1, 0]),
        alpha: keys([0, 1], [0.8, 1], [1, 0]),
        p: { span: keys([0, 1], [0.7, 0.05]), bend: keys([0, 1], [0.7, 5]) },
      },
    });
  }

  // Low sun spilling in from its side, over the top corner of the face. Soft light only: a flat style draws the
  // furrows' own light instead.
  if (!flat && fx.look.edge > 0.2) {
    fx.shape(glow, {
      name: 'sun', pos: [side * W * 0.9, H * 1.55, crown * 0.22], size: 1.3 * Math.max(W, H * 0.6), color: 'core', color2: 'accent',
      alpha: 0.45, glow: 1, p: { power: 1.6 }, close: { alpha: keys([0, 1], [0.6, 0]) },
    });
  }

  // Flakes of bark let go and drift down the face. Their longest life (1 s) divides the 2 s period.
  if (!calm && flakes >= 1) {
    fx.sprites({
      name: 'flakes', sprite: 'shard', rate: flakes * fx.intensity, life: [0.6, 1], from: { shape: 'box', w: W * 0.9, h: H * 0.8, at: [0, H] },
      depthOffset: p => crown - Math.abs(p.x) * slope + W * (0.03 + p.u * (0.15 + 0.45 * p.r[3]!)),
      speed: [0.05, 0.3], dir: -Math.PI / 2, spread: 3, drag: 1.5, gravity: 1.4, size: [0.05, 0.1], aspect: [1, 1.8], rot: [0, 6.28], spin: [-2, 2],
      sizeOver: keys([0, 0.4], [0.2, 1], [0.8, 1], [1, 0]), color: ['secondary', 'primary', 'accent'], glow: 0.2,
      close: { size: keys([0, 1], [0.3, 0]) },
    });
  }

  // Motes of dust turning gold where the low sun crosses the face. Their longest life is the whole period.
  if (motes >= 1) {
    fx.sprites({
      name: 'motes', sprite: 'mote', rate: motes * fx.intensity, life: [1, 2], from: { shape: 'box', w: W * 0.8, h: H * 0.8, at: [0, H] },
      depthOffset: p => crown + W * (0.12 + 0.52 * p.r[3]! + 0.1 * Math.sin(p.u * Math.PI * 2)),
      dir: Math.PI / 2, spread: 2.5, speed: [0.05, 0.25], gravity: -0.1, drag: 0.5, size: [0.04, 0.08], sizeOver: bump(0.4),
      alphaOver: bump(0.4), color: ['core', 'accent'], glow: 1, close: { size: keys([0, 1], [0.3, 0]) },
    });
  }

  fx.light({ name: 'light', color: 'core', intensity: (u) => 0.35 + 0.3 * pulse(1)(u), radius: 3 * Math.max(W, H * 0.6), close: { alpha: keys([0, 1], [0.5, 0]) } });
  fx.sound('whoosh', { volume: 0.3 });
}

export default defineEffect({
  id: 'nature.ancient-trees',
  title: 'Ladder of Bark',
  category: 'nature',
  kind: 'deform',
  objects: ['bark', 'sun', 'flakes', 'motes'],
  center: [0, 2],
  use: 'A giant trunk fills a part of the view: a cliff of fissured bark with low sun in its furrows, climbing past as the camera rises. Place it at the foot of a huge tree, as a backdrop panel or an intro, and stop it to let the face shrink away.',
  find: {
    en: ['ancient tree', 'giant trunk', 'bark', 'redwood', 'sequoia', 'tree bark', 'climbing', 'old forest', 'tree trunk'],
    zh: ['古树', '巨木', '树皮', '红杉', '树干', '攀爬'],
  },
  events: ['ambient.dust', 'buff.defense'],
  timing: 'sustained',
  duration: 2,
  release: 0.7,
  attack: 0.3,
  extent: 2.2,
  // Allow for the tallest trunk rising from its foot and the sun spilling past its upper corner.
  extentMax: 6.5,
  source: 'ancient-trees/ladder-of-bark',
  params: {
    width: { default: 1.1, min: 0.6, max: 2.2, about: 'Half-width of the trunk face in units.' },
    height: { default: 2, min: 1.2, max: 3.4, about: 'Half-height of the trunk face in units: how much of the cliff is in view.' },
    ridges: { default: 8, min: 4, max: 14, about: 'How many ridges of bark run across the face: few is bold and deep, many is fine and furrowed. Rounded.' },
    climb: { default: 1, min: -3, max: 3, about: 'Furrow lengths the ridges slide down every 2 s as the camera climbs; 0 holds them still, negative climbs the other way. Rounded.' },
    sun: { default: 0.7, min: -1, max: 1, about: 'Where the low sun comes from: -1 from the left, 1 from the right, 0 straight on and the ridges unlit.' },
    sunFill: { default: 0.8, min: 0, max: 1.5, about: 'How much sunlight fills the furrows; 0 for none.' },
    crook: { default: 0.3, min: 0, max: 1, about: 'How crooked the trunk leans; 0 is nearly straight. It also sets how crooked the stripe is when the face closes.' },
    sway: { default: 0.5, min: 0.1, max: 1, about: 'How wavy the fissures are along their length: 0.1 almost straight, 1 twisting.' },
    flakes: { default: 6, min: 0, max: 24, about: 'Flakes of bark that drift down the face each second; 0 for none.' },
    motes: { default: 5, min: 0, max: 16, about: 'Motes of sunlit dust drifting in front of the face each second; 0 for none.' },
  },
  variants: {
    redwood: {
      about: 'A red redwood trunk in low evening sun, with tall deep furrows and a slow climb.',
      colors: { primary: '#a0482a', secondary: '#4a1c12', accent: '#ffb35c', core: '#fff0c8' },
      params: { ridges: 6, sunFill: 1.2, climb: 1, sun: 0.9 },
    },
    birch: {
      about: 'A pale birch trunk with fine ridges, still and lit straight on.',
      colors: { primary: '#e8e4da', secondary: '#6b665c', accent: '#b9d0a0', core: '#ffffff' },
      params: { ridges: 12, sway: 0.2, sun: 0.2, sunFill: 0.3, climb: 0, flakes: 12 },
    },
    cliff: {
      about: 'A wide, tall, cold grey cliff of bark climbing fast, with no flakes and long dark furrows.',
      colors: ['#8a97a6', '#2a3038', '#d5e4f5', '#ffffff'], params: { width: 2, height: 3, ridges: 5, climb: 3, flakes: 0, crook: 0.1 },
    },
    twisted: {
      about: 'A gnarled, twisting old trunk with a crooked lean and wavy fissures, lit from the left.',
      params: { sway: 1, crook: 1, ridges: 9, sun: -0.8, motes: 10 },
    },
  },
  build(fx) {
    bark(fx, false);
  },
  reduced(fx) {
    bark(fx, true);
  },
});
