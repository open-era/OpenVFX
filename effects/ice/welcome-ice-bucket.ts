import { bump, defineEffect, ease, fade, fall, keys, ramp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import { settledIcePile, silverBucket } from '../../shapes/ice-welcome-ice-bucket.ts';

type Params =
  | 'cubeCount'
  | 'settleSpeed'
  | 'frostGain'
  | 'bucketSize'
  | 'glints'
  | 'pourHeight'
  | 'mist'
  | 'shimmer';

const DOWN = -Math.PI / 2;
const DURATION = 1.3;

/** Shared builder for both normal and reduced-motion versions. */
function make(fx: Fx<Params>, calm: boolean): void {
  const B = fx.p.bucketSize;
  const settleSpd = fx.p.settleSpeed;
  const frost = fx.p.frostGain;
  const shimmer = fx.p.shimmer;
  const pourH = fx.p.pourHeight;
  const k = Math.sqrt(fx.intensity);
  const chunk = fx.look.chunk;
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;

  // How quickly the cubes finish sliding and the bucket goes still (0.32..0.72 of DURATION).
  const settleEnd = Math.max(0.28, Math.min(0.76, 0.56 / settleSpd));
  const bucketExit = (u: number): number => {
    if (!flat) return 1;
    if (u >= 0.86) return 0;
    if (u <= 0.7) return 1;
    return 1 - ease.in((u - 0.7) / 0.16);
  };

  // ---- 1. Perspective tabletop chill ring beneath the bucket foot (`chillRing`) ----
  // Elliptical aspect reads as a flat chilled tabletop frost ring even in 2D front view, never a vertical hoop.
  const ringQuad = B * (0.94 + 0.16 * frost);
  const ringY = -0.68 * B;
  const ringWBase = Math.max(0.088 * (0.7 + 0.3 * frost) * (flat ? Math.sqrt(chunk) : 1), pix ? 0.165 : 0);
  if (flat) {
    fx.shape(solidRing, {
      name: 'chillRing', space: 'ground', at: 0.12, dur: DURATION * 0.72, pos: [0, ringY],
      size: [(u) => ringQuad * (u >= 0.88 ? 0 : 1), (u) => ringQuad * 0.44 * (u >= 0.88 ? 0 : 1)],
      color: 'accent', color2: 'primary', glow: 0,
      p: {
        radius: ramp(0.32, 0.88, ease.outCubic),
        width: keys([0, 0], [0.14, ringWBase], [0.62, ringWBase * 0.78], [0.86, 0], [1, 0]),
      },
    });
  } else {
    fx.shape(ring, {
      name: 'chillRing', space: 'ground', at: 0.12, dur: DURATION * 0.76, pos: [0, ringY],
      size: [ringQuad, ringQuad * 0.44],
      color: 'accent', color2: 'primary', glow: 0.72,
      alpha: (u) => Math.min(0.92, (0.58 + 0.25 * frost) * keys([0, 0], [0.18, 0.92], [0.68, 0.55], [1, 0])(u)),
      p: {
        radius: ramp(0.28, 0.88, ease.outCubic),
        width: ramp(ringWBase, 0.025, ease.out),
        bloom: Math.min(1.2, 0.72 * frost),
      },
    });
  }

  // ---- 2. Faceted mound of ice cubes sliding and settling atop the bucket rim (`iceMound`) ----
  const vesselQuad = B * 1.04;
  fx.shape(settledIcePile, {
    name: 'iceMound', at: 0.06, dur: DURATION * 0.86, pos: [0, 0.15 * B],
    size: (u) => vesselQuad * bucketExit(u),
    color: 'primary', color2: 'accent', color3: 'core', glow: soft ? 0.72 : 0,
    alpha: flat ? 1 : keys([0, 0], [0.1, 0.96], [0.74, 0.9], [0.96, 0], [1, 0]),
    p: {
      settle: (u) => (calm ? 0.85 : ease.outCubic(Math.min(1, u / settleEnd))),
      // Shimmer peaks while cubes slide against each other and stills once settled.
      shimmer: (u) => shimmer * (calm ? 0.5 : keys([0, 1.35], [settleEnd * 0.7, 1.1], [settleEnd, 0.45], [1, 0.25])(u)),
      scale: 1,
    },
  });

  // ---- 3. Polished silver hotel ice bucket with moving metal wall glint & creeping frost (`bucket`) ----
  fx.shape(silverBucket, {
    name: 'bucket', dur: DURATION * 0.92,
    size: (u) => vesselQuad * (flat ? bucketExit(u) * (0.78 + 0.22 * ease.outCubic(Math.min(1, u / 0.1))) : 0.78 + 0.22 * ease.outCubic(Math.min(1, u / 0.1))),
    color: 'secondary', color2: 'primary', color3: 'core', glow: soft ? 0.58 : 0,
    alpha: flat ? 1 : keys([0, 0.38], [0.08, 0.98], [0.74, 0.9], [0.96, 0], [1, 0]),
    p: {
      // Specular highlight glides across the polished silver walls while ice settles, then rests still.
      sweep: (u) => (calm ? 0.52 : 0.15 + 0.65 * ease.outCubic(Math.min(1, u / (settleEnd + 0.12)))),
      shimmer: (u) => shimmer * (calm ? 0.55 : keys([0, 0.6], [0.16, 1.25], [settleEnd, 0.9], [0.85, 0.45], [1, 0.2])(u)),
      frost: (u) => frost * ease.outCubic(Math.min(1, u / 0.6)),
      scale: 1,
    },
  });

  // ---- 4. Poured crushed ice cubes tumbling into the bucket (`cubes`) ----
  // Real downward gravity drops the angular ice shards cleanly into the bucket mouth.
  const cubeCount = Math.round(fx.p.cubeCount * k);
  const pourEmit = Math.max(0.14, Math.min(0.38, 0.28 / settleSpd));
  const cubeLifeMax = Math.max(0.28, Math.min(0.46, 0.38 / Math.sqrt(settleSpd)));
  const cubeSizeOver = pix
    ? keys([0, 0.85], [0.2, 1], [0.72, 0.82], [0.82, 0], [1, 0])
    : flat
      ? keys([0, 0.8], [0.2, 1], [0.74, 0.75], [0.86, 0], [1, 0])
      : keys([0, 0.7], [0.2, 1], [0.78, 0.85], [1, 0.25]);
  const cubeAlpha = flat ? undefined : fade(0.06, 0.25);

  fx.sprites({
    name: 'cubes', at: 0.01, sprite: 'shard', count: cubeCount, emit: pourEmit,
    life: [cubeLifeMax * 0.65, cubeLifeMax],
    from: { shape: 'line', from: [-0.36 * B, 0.42 * B + pourH], to: [0.36 * B, 0.42 * B + pourH] },
    dir: DOWN, spread: calm ? 0.15 : 0.34,
    speed: [0.8 * pourH, 1.6 * pourH], gravity: 4.6, drag: 0.55,
    size: pix ? [0.075, 0.115] : [0.08, 0.13], aspect: pix ? [1.0, 1.35] : [1.05, 1.55],
    rot: pix ? 0 : [0, 6.283], spin: calm || pix ? 0 : [-7, 7],
    sizeOver: cubeSizeOver, alphaOver: cubeAlpha,
    color: ['core', 'primary', 'accent'], glow: soft ? 0.85 : 0,
  });

  // ---- 5. Specular wall glints flashing as the cubes clink and settle (`glints`) ----
  const glintCount = Math.round(fx.p.glints * k);
  const glintEmit = Math.max(0.22, Math.min(0.62, 0.48 / settleSpd));
  const glintSizeOver = pix
    ? keys([0, 0.45], [0.32, 1], [0.72, 0.75], [0.82, 0], [1, 0])
    : flat
      ? keys([0, 0.35], [0.35, 1], [0.72, 0.55], [0.82, 0], [1, 0])
      : bump(0.35);
  fx.sprites({
    name: 'glints', at: 0.08, sprite: 'flare', count: glintCount, emit: glintEmit,
    life: [0.18, 0.32],
    from: { shape: 'box', w: 1.02 * B, h: 0.96 * B, at: [0, 0.05 * B] },
    speed: calm ? 0 : [0.05, 0.22], drag: 3,
    size: pix ? [0.105, 0.165] : [0.14, 0.25], rot: pix ? 0 : [0, 1.57], spin: calm || pix ? 0 : [-2.5, 2.5],
    sizeOver: glintSizeOver, alphaOver: flat ? undefined : bump(0.35),
    color: ['core', 'accent', 'primary'], glow: soft ? 1 : 0,
  });
  fx.light({
    name: 'glints', at: 0.06, dur: DURATION * 0.72, pos: [0, 0.2 * B], color: 'accent', radius: B * 2.8,
    intensity: (u) => (0.55 + 0.65 * shimmer) * keys([0, 0.3], [0.22, 1], [0.68, 0.5], [1, 0])(u),
  });

  // ---- 6. Chilled vapour wisps spilling gently over the outer silver lip (`coldMist`) ----
  // Spills past the side rim shoulders and sinks subtly under real gravity so the ice mound stays crisp and clear.
  const mistCount = Math.round(fx.p.mist * k);
  const mistSizeOver = pix
    ? keys([0, 0.5], [0.25, 1], [0.72, 0.8], [0.8, 0], [1, 0])
    : flat
      ? keys([0, 0.45], [0.25, 1], [0.72, 0.75], [0.84, 0], [1, 0])
      : keys([0, 0.35], [0.25, 1], [0.75, 1.15], [1, 0.25]);
  fx.sprites({
    name: 'coldMist', at: 0.18, sprite: 'puff', count: mistCount, emit: 0.24,
    life: [0.34, 0.52],
    from: { shape: 'line', from: [-0.64 * B, 0.28 * B], to: [0.64 * B, 0.28 * B] },
    dir: DOWN, spread: calm ? 0.6 : 1.75,
    speed: calm ? [0.2, 0.45] : [0.45, 0.92], gravity: 0.95, drag: 1.35,
    size: flat ? [0.072, 0.115] : [0.15, 0.24], rot: pix ? 0 : [0, 6.283], spin: calm || pix ? 0 : [-1.4, 1.4],
    sizeOver: mistSizeOver, alphaOver: flat ? undefined : fade(0.15, 0.4),
    wobble: calm ? undefined : { amp: 0.08, freq: 1.8 },
    color: ['core', 'accent', 'secondary'], glow: soft ? 0.45 : 0,
  });

  // ---- Audio and crisp tactile feel ----
  fx.sound('coin', { at: 0.08, pitch: 1.45, volume: 0.45 });
  fx.sound('sparkle', { at: 0.18, pitch: 1.3, volume: 0.52 });
  fx.sound('coin', { at: 0.3 / Math.sqrt(settleSpd), pitch: 1.6, volume: 0.35 });

  if (!calm) {
    fx.feel({ at: 0.12, shake: Math.min(0.14, 0.045 * B) });
  }
}

export default defineEffect({
  id: 'ice.welcome-ice-bucket',
  title: 'Hotel Welcome Ice Bucket',
  category: 'ice',
  kind: 'grains',
  objects: ['bucket'],
  use: 'Crushed ice pours into a polished silver hotel bucket, clinking and flashing specular glints across the metal walls before settling quietly in a chilled frost mist.',
  find: {
    en: ['ice bucket', 'silver bucket', 'ice cubes', 'ice pour', 'champagne bucket', 'hotel welcome', 'ice clink', 'frost bucket'],
    zh: ['冰桶', '银冰桶', '碎冰入桶', '酒店欢迎冰桶', '冰块闪光'],
  },
  events: ['pickup.item', 'ui.confirm', 'water.splash'],
  timing: 'once',
  duration: DURATION,
  extent: 1.9,
  center: [0, 0.18],
  // At max bucketSize (1.65), frostGain (2) and pourHeight (1.6), the elliptical chillRing and high pour stay inside 2.9 units.
  extentMax: 2.9,
  elemental: true,
  source: 'welcome-ice-bucket/welcome-bucket-cube-settle',
  params: {
    cubeCount: {
      default: 18, min: 4, max: 40,
      about: 'Number of poured crushed-ice cubes tumbling down into the silver bucket.',
    },
    settleSpeed: {
      default: 1, min: 0.5, max: 1.8,
      about: 'How briskly the poured cubes slide, clink and settle still inside the bucket.',
    },
    frostGain: {
      default: 1, min: 0.3, max: 2,
      about: 'Strength of the chilled frost sheen creeping across the bucket walls and the cold table ring below.',
    },
    bucketSize: {
      default: 1.05, min: 0.65, max: 1.65,
      about: 'Scale of the polished silver ice bucket, its side ring handles and the mound of settled cubes.',
    },
    glints: {
      default: 12, min: 0, max: 28,
      about: 'Specular star glints flashing across the metal walls and ice facets as cubes shift; 0 for none.',
    },
    pourHeight: {
      default: 1, min: 0.5, max: 1.6,
      about: 'Height above the bucket rim from which the crushed ice cubes pour in, in units.',
    },
    mist: {
      default: 10, min: 0, max: 24,
      about: 'Chilled cold-air vapour wisps curling over the silver rim as the ice settles; 0 for none.',
    },
    shimmer: {
      default: 1, min: 0.3, max: 2,
      about: 'Width and brightness of the moving specular reflection sweeping across the polished metal walls.',
    },
  },
  variants: {
    champagneGold: {
      about: 'Gilded lobby champagne bucket: warm gold walls with sweeping bright reflections and abundant sparkling glints.',
      colors: ['#f5d76e', '#9e7424', '#fff9db'],
      params: { glints: 22, shimmer: 1.7, bucketSize: 1.25 },
    },
    arcticFrost: {
      about: 'Deeply frosted glacier bucket: icy cyan rime, wide cold table ring, dense falling cubes and thick spilling mist.',
      colors: ['#7fe7ff', '#28527a', '#e8fbff'],
      params: { frostGain: 1.9, mist: 22, cubeCount: 30 },
      speed: 0.85,
    },
    quickClink: {
      about: 'Brisk table-side ice refill: compact bucket with fast settling clinks and no spilling mist.',
      params: { bucketSize: 0.72, settleSpeed: 1.65, cubeCount: 10, mist: 0 },
      speed: 1.3, volume: 0.7,
    },
    crystalPour: {
      about: 'Grand high-pour arrival: a tall shower of sparkling ice cubes cascading into a large gleaming silver bucket.',
      params: { pourHeight: 1.55, cubeCount: 36, glints: 24, bucketSize: 1.35 },
    },
    cleanSilver: {
      about: 'Minimalist polished silver bucket and faceted ice mound with crisp wall shimmer and no mist or table ring.',
      params: { mist: 0, glints: 14 },
      parts: { chillRing: { off: true } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
