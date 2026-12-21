import { defineEffect, ease, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { glow as softGlow, ring } from '../../shapes/basic.ts';
import { broadLeaf, hatchling } from '../../shapes/hatchling-huddle-glow.ts';

type Param =
  | 'leaves'
  | 'leafSize'
  | 'hatchlings'
  | 'huddleSpread'
  | 'bodySize'
  | 'radius'
  | 'pulseDepth'
  | 'motes'
  | 'rise';

/** One breath per period; a whole number of drawings at 15 fps (30) and 12 fps (24), and every particle life divides it. */
const PERIOD = 2;
const RELEASE = 0.7;

// Standing parts shrink away early in the release so nothing lingers as a ghost in the flat themes.
const CLOSE_SIZE = keys([0, 1], [0.52, 0.58], [0.80, 0]);
const CLOSE_GLOW = keys([0, 1], [0.48, 0.66], [0.84, 0]);

interface LeafLayer {
  x: number;
  y: number;
  s: number;
  rot: number;
  bend: number;
  phase: number;
  width: number;
  veins: number;
  leafGlow: number;
}

function buildHuddle(fx: Fx<Param>): void {
  const { leaves, leafSize, hatchlings, huddleSpread, bodySize, radius, pulseDepth, motes, rise } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const spread = huddleSpread * k;
  const leafN = Math.max(3, Math.round(leaves));
  const hatchN = Math.max(1, Math.round(hatchlings));

  // One slow breath per period: 0 at rest, 1 at the peak of the inhale.
  const breathAt = (u: number, ph: number): number => 0.5 - 0.5 * Math.cos(TAU * (u + ph));
  const pulseAt = (u: number, ph: number): number => 1 - pulseDepth + pulseDepth * breathAt(u, ph);

  // Lay out the leaf bed: broad leaves spread flat on the ground around the huddle, warmed from the centre.
  // The ones on the far side sit under the huddle; the near-side ones tuck in front of it.
  const leafRing = 0.14 + 0.94 * leafSize + 0.16 * huddleSpread;
  const a0 = fx.rand.angle();
  const backLeaves: LeafLayer[] = [];
  const frontLeaves: LeafLayer[] = [];
  for (let i = 0; i < leafN; i += 1) {
    const ang = a0 + (i / leafN) * TAU + (fx.rand.next() - 0.5) * 0.56;
    const dist = leafRing * k * (0.76 + 0.40 * fx.rand.next());
    const layer: LeafLayer = {
      x: Math.cos(ang) * dist,
      y: Math.sin(ang) * dist,
      s: leafSize * k * (0.74 + 0.44 * fx.rand.next()),
      rot: ang + (fx.rand.next() - 0.5) * 0.42,
      bend: (fx.rand.next() - 0.5) * 0.42,
      phase: fx.rand.next(),
      width: 0.34 + 0.06 * fx.rand.next(),
      veins: 4 + Math.floor(fx.rand.next() * 3),
      leafGlow: 0.72 + 0.25 * fx.rand.next(),
    };
    if (Math.sin(ang) < -0.18) frontLeaves.push(layer);
    else backLeaves.push(layer);
  }
  const drawLeaf = (lf: LeafLayer): void => {
    const pos: [number, number] = [lf.x, lf.y];
    fx.shape(broadLeaf, {
      name: 'leaves', space: 'ground', dur: PERIOD,
      pos,
      rot: (u) => lf.rot + 0.025 * Math.sin(TAU * (u + lf.phase)),
      size: lf.s,
      color: 'primary', color2: 'secondary', color3: 'core',
      glow: soft ? 0.12 : 0,
      p: {
        width: lf.width,
        veins: lf.veins,
        bend: (u) => lf.bend + 0.10 * lf.bend * Math.sin(TAU * (u + lf.phase)),
        glow: (u) => pulseAt(u, lf.phase * 0.15) * lf.leafGlow,
      },
      close: { size: CLOSE_SIZE },
    });
  };

  // 1. The soft halo of light around the huddle, breathing in time with the creatures.
  if (soft) {
    fx.shape(softGlow, {
      name: 'glow', dur: PERIOD,
      pos: [0, bodySize * 1.15],
      size: (u) => radius * k * (0.86 + 0.10 * pulseAt(u, 0)),
      color: 'accent', color2: 'primary',
      alpha: (u) => 0.20 + 0.42 * pulseAt(u, 0),
      glow: 0.9,
      p: { radius: 0.98, power: 3.0 },
      close: { size: CLOSE_GLOW },
    });
  }

  // 2. The far-side leaves of the bed.
  for (const lf of backLeaves) drawLeaf(lf);

  // 3. The hatchling huddle: young glowing creatures nestled in a tight mound, drawn back to front.
  // A mound of slots in units of the huddle spread: back-centre, a pair at the sides, a front pair, then the flanks.
  const slots: readonly (readonly [number, number])[] = [
    [0, 0.24], [-0.74, 0.05], [0.74, 0.05], [-0.40, -0.24], [0.40, -0.24], [-1.02, -0.16], [1.02, -0.16],
  ];
  const crew: { x: number; y: number; s: number; rot: number; ph: number; seed: number }[] = [];
  for (let i = 0; i < hatchN; i += 1) {
    const slot = slots[i % slots.length] as readonly [number, number];
    const jit = i < 3 ? 0 : (fx.rand.next() - 0.5) * 0.18;
    const x = slot[0] * spread * (1 + jit);
    const lift = slot[1] * spread + (fx.rand.next() - 0.5) * 0.04;
    const s = bodySize * k * (i === 0 ? 1.05 : 0.82 + 0.22 * fx.rand.next());
    const y = s * 0.93 + lift + (i === 0 ? 0.03 : 0);
    const rot = x * 0.34 + (fx.rand.next() - 0.5) * 0.12;
    const ph = 0.03 + 0.10 * fx.rand.next();
    const seed = fx.rand.next();
    crew.push({ x, y, s, rot, ph, seed });
  }
  crew.sort((a, b) => b.y - a.y);
  for (const h of crew) {
    const pos: [number, number] = [h.x, h.y];
    fx.shape(hatchling, {
      name: 'hatchlings', dur: PERIOD,
      pos,
      size: (u) => h.s * (1 + 0.014 * breathAt(u, h.ph)),
      rot: (u) => h.rot + 0.035 * Math.sin(TAU * (u + h.ph)),
      color: 'accent', color2: 'core', color3: 'secondary',
      glow: soft ? 0.3 : 0,
      p: {
        glow: (u) => 0.22 + 0.78 * pulseAt(u, h.ph),
        breath: (u) => breathAt(u, h.ph),
        seed: h.seed,
      },
      close: { size: CLOSE_SIZE },
    });
  }

  // 4. The near-side leaves tuck in front of the huddle.
  for (const lf of frontLeaves) drawLeaf(lf);

  // 5. A ring of warmth rolling out over the leaves once per breath.
  fx.shape(ring, {
    name: 'glow', space: 'ground', dur: PERIOD,
    size: radius * k,
    color: 'accent', color2: 'primary',
    glow: soft ? 0.55 : 0,
    p: {
      radius: ramp(0.24, 0.92, ease.outCubic),
      width: ramp(0.11, 0.025),
      bloom: 0.6,
    },
    alpha: keys([0, 0], [0.16, 0.85], [0.62, 0.45], [0.90, 0], [1, 0]),
    close: { size: CLOSE_GLOW },
  });

  // 6. Glowing motes lifting off the huddle in 3D, buoyant and slow.
  const moteRate = motes * fx.intensity;
  if (moteRate > 0) {
    fx.field({
      name: 'motes', sprite: 'mote', dur: PERIOD,
      rate: moteRate,
      life: [0.6, 1],
      from3d: { shape: 'sphere', at: [0, bodySize * 1.2, 0], r: spread * 0.70 },
      speed: [0.05, 0.30],
      gravity: -rise * k,
      drag: 1.1,
      size: [0.04 * k, 0.075 * k],
      sizeOver: keys([0, 0.2], [0.25, 1], [0.70, 0.85], [1, 0]),
      color: ['core', 'accent', 'primary'],
      alphaOver: keys([0, 0], [0.15, 1], [0.65, 0.85], [1, 0]),
      glow: 1,
      close: { size: keys([0, 1], [0.45, 0]) },
    });
  }

  // A quiet hum loops with the huddle; the core stops it when the play ends.
  fx.sound('chime', { loop: true, pitch: 1.62, volume: 0.22 });
}

export default defineEffect({
  id: 'nature.hatchling-huddle-glow',
  title: 'Hatchling huddle glow',
  category: 'nature',
  use: 'Place a warm breathing huddle of newly hatched glowing creatures nestled on a bed of leaves, as a nest or critter that holds until the game stops it.',
  find: {
    en: [
      'huddled hatchlings glowing on leaves',
      'glowing baby creatures on leaves',
      'hatchling huddle glow',
      'nest of glowing hatchlings',
      'luminous young creatures nestled together',
    ],
    zh: ['叶子上依偎发光的幼崽', '窝在一起的发光幼崽', '幼崽在树叶上微光', '发光的雏鸟挤在一起', '幼崽团簇叶片微光'],
  },
  events: ['ambient.fireflies'],
  timing: 'sustained',
  duration: PERIOD,
  attack: 0.35,
  release: RELEASE,
  extent: 1.45,
  extentMax: 1.85,
  kind: 'glow',
  objects: ['hatchlings', 'leaves'],
  params: {
    leaves: { default: 6, min: 4, max: 7, about: 'Number of broad leaves in the bed beneath the huddle.' },
    leafSize: { default: 0.52, min: 0.42, max: 0.70, about: 'Half-length of each leaf.' },
    hatchlings: { default: 5, min: 3, max: 6, about: 'Number of young creatures huddled together.' },
    huddleSpread: { default: 0.44, min: 0.30, max: 0.62, about: 'How wide the huddle is spread.' },
    bodySize: { default: 0.35, min: 0.22, max: 0.42, about: 'Half-size of each hatchling.' },
    radius: { default: 1.10, min: 0.75, max: 1.50, about: 'Reach of the glow around the huddle and across the leaves.' },
    pulseDepth: { default: 0.45, min: 0, max: 0.90, about: 'How deeply the huddle glow breathes; 0 for a steady light.' },
    motes: { default: 8, min: 0, max: 20, about: 'Glowing motes lifting from the huddle per second; 0 for none.' },
    rise: { default: 0.60, min: 0.25, max: 0.80, about: 'Buoyant lift of the motes in units per second squared.' },
  },
  variants: {
    dusk: {
      about: 'A cool blue hush with a dim slow breath, for a resting nest at night.',
      colors: ['#2f6f83', '#1c3f55', '#bfe8ff', '#ffffff'],
      params: { radius: 1.25, pulseDepth: 0.25, motes: 4, rise: 0.45 },
      speed: 0.8,
    },
    lush: {
      about: 'A broad bed of extra large green leaves holding a larger golden huddle, for a forest shrine.',
      colors: ['#5fae4a', '#2b6b3f', '#ffd166', '#fff7d6'],
      params: { leaves: 7, leafSize: 0.70, hatchlings: 6, huddleSpread: 0.52, radius: 1.35, motes: 14 },
    },
    mini: {
      about: 'A tiny tight group of hatchlings on a small leaf bed, for small critters or icons.',
      params: { leaves: 4, leafSize: 0.42, hatchlings: 3, huddleSpread: 0.30, bodySize: 0.22, radius: 0.78, motes: 4 },
    },
    radiant: {
      about: 'A bright rapid pulse with a wide halo and many rising motes, for a blessed or awakened nest.',
      colors: ['#e8a33a', '#c06a2a', '#fff0b8', '#ffffff'],
      params: { radius: 1.48, pulseDepth: 0.88, bodySize: 0.38, huddleSpread: 0.50, motes: 20, rise: 0.78 },
      speed: 1.3,
    },
  },
  build(fx) {
    buildHuddle(fx);
  },
});
