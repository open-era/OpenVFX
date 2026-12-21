import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { stickNymphRow, stickNymphShadowRow } from '../../shapes/stick-nymph-ranks.ts';

type Params = 'rows' | 'perRow' | 'height' | 'spacing' | 'depth' | 'sway' | 'waves' | 'jitter' | 'flecks';

/** Seconds in one loop: a whole number of drawings in toon (15 fps) and pixel (12 fps), and the longest fleck life
 * (2 s) divides it, so the ranks and the drifting flecks close seamlessly. */
const PERIOD = 4;
const RELEASE = 2;

/**
 * Builds the formation in space: each rank is an upright card of twig-shaped nymphs standing on the floor, placed at
 * its own depth (z) behind the front rank. Contact shadows for every rank lie flat on the floor in ground space at the
 * ranks' real depth. In the 2D projection the ranks stagger across x and shrink with distance so every rank still
 * reads; in 3D they occupy real depth and rotate with the camera. Pale flecks drift through the ranks in 3D.
 */
function compose(fx: Fx<Params>, calm: boolean): void {
  const { rows, perRow, height, spacing, depth, sway, waves, jitter, flecks } = fx.p;
  const k = Math.sqrt(Math.min(1.5, Math.max(0.5, fx.intensity)));
  const R = Math.max(2, Math.min(4, Math.round(rows * k)));
  const C = Math.max(1, Math.min(8, Math.round(perRow * fx.intensity)));
  const sp = spacing * k;
  const H0 = height * k;
  const depthK = depth * k;
  const swayAmp = sway * (calm ? 0.18 : 1);
  const jit = jitter * (calm ? 0.5 : 1);
  const waveN = Math.max(1, Math.round(waves));
  const twitch = calm ? 0.35 : 1;
  const zStep = depthK / Math.max(R - 1, 1);
  const shadowRole: Role = fx.recoloured('shadows') ? 'secondary' : 'dark';
  const salt0 = fx.rand.next();
  const phase0 = fx.rand.next();

  // Behind the front rank the rows recede in depth and stand a touch smaller, so the ranks read in both views.
  const ranks = Array.from({ length: R }, (_, r) => ({
    xOff: ((r + 0.5) / R - 0.5) * sp,
    z: -r * zStep,
    scale: 1 - 0.14 * (R > 1 ? r / (R - 1) : 0) * (depth / 1.2),
    phase: (phase0 + (R - 1 - r) * 0.16) % 1,
    salt: (salt0 + r * 0.137 + fx.rand.range(0, 0.05)) % 1,
  }));

  // On stop every rank draws together into its own ground centre: the cards shrink, so nothing clips or lingers.
  const close = { size: keys([0, 1], [0.3, 1], [0.92, 0], [1, 0]) };

  // Back to front: each rank's contact shadows on the floor, then the upright nymphs standing above them.
  for (let r = R - 1; r >= 0; r--) {
    const rk = ranks[r]!;
    const H = H0 * rk.scale;
    const hMax = H * (1 + 0.16 * jit) * (1 + 0.06 * (swayAmp / 0.24));

    // Contact shadows under the rank's feet: the front rank's lie flat on the floor in ground space; the ranks
    // behind carry their shadow on the ground line of their own plane at their depth, so it reads in 2D and 3D.
    const rx = 0.21 * H;
    const ry = 0.045 * H;
    const halfWSh = (C - 1) * 0.5 * sp + 0.34 * H;
    const front = r === 0;
    const halfHSh = (front ? 0.07 : 0.11) * H;
    fx.shape(stickNymphShadowRow, {
      name: 'shadows',
      ...(front ? { space: 'ground' as const, pos: [rk.xOff, 0, 0] as const } : { pos: [rk.xOff, 0, rk.z] as const, facing: 'camera' as const }),
      size: [halfWSh, halfHSh],
      color: shadowRole,
      color2: shadowRole,
      color3: shadowRole,
      glow: 0,
      close,
      p: {
        count: C,
        spacing: sp / halfWSh,
        rx: rx / halfWSh,
        ry: ry / halfHSh,
        lift: front ? 0 : 0.045 * H / halfHSh,
        shift: 0.03 * H / halfWSh,
        waves: waveN,
        phase: rk.phase,
      },
    });

    // The upright rank of nymphs, drawn relative to the card's half-size so its feet stay on the ground line.
    const halfH = 1.42 * hMax;
    const halfW = (C - 1) * 0.5 * sp + (0.148 + 1.84 * swayAmp + 0.07) * hMax;
    fx.shape(stickNymphRow, {
      name: 'nymphs',
      pos: [rk.xOff, 0, rk.z],
      facing: 'camera',
      size: [halfW, halfH],
      color: 'primary',
      color2: 'secondary',
      color3: 'accent',
      glow: 0.28,
      close,
      p: {
        count: C,
        spacing: sp / halfH,
        height: H / halfH,
        sway: swayAmp,
        waves: waveN,
        phase: rk.phase,
        jitter: jit,
        salt: rk.salt,
        twitch,
      },
    });
  }

  // ---- 3. Pale flecks drifting through the ranks on the breeze, spread in depth and height across the formation.
  if (flecks >= 0.5) {
    const width = 2 * ((C - 1) * 0.5 * sp + 0.36 * H0);
    fx.field({
      name: 'flecks',
      sprite: 'petal',
      rate: flecks * fx.intensity,
      life: [1, 2],
      from3d: { shape: 'box', at: [0, 0.78 * H0, -depthK * 0.5], w: width, h: 1.5 * H0, d: depthK + 0.5 },
      dir: 0.35,
      spread: 0.85,
      speed: [0.1 * k, 0.32 * k],
      gravity: 0.24,
      drag: 1.4,
      size: [0.028 * k, 0.052 * k],
      aspect: [1.25, 1.8],
      rot: [0, TAU],
      spin: [-1.6, 1.6],
      sizeOver: keys([0, 0], [0.15, 1], [0.82, 0.9], [1, 0]),
      alphaOver: keys([0, 0], [0.12, 0.85], [0.72, 0.72], [1, 0]),
      color: ['primary', 'accent', 'secondary'],
      glow: 0.45,
      close: { size: keys([0, 1], [0.4, 1], [0.95, 0], [1, 0]) },
    });
  }

  fx.sound('wind', { loop: true, volume: 0.22, pitch: 1.42 });
}

export default defineEffect({
  id: 'nature.stick-nymph-ranks',
  title: 'Young stick bugs in standing rows',
  category: 'nature',
  kind: 'wave',
  objects: [],
  use: 'Play over a garden patch, terrarium or forest floor for ranks of upright twig-shaped stick insect nymphs swaying in a rolling wave.',
  find: {
    en: ['young stick bugs standing rows', 'stick insect nymphs in rows', 'upright twig bugs standing in ranks', 'young stick bugs lined up', 'twig-shaped nymph rows', 'stick bugs standing in formation'],
    zh: ['幼年竹节虫站成排', '小竹节虫站列', '竹节虫幼体排排站', '成排站立的竹节虫', '细枝状若虫成行', '竹节虫站立队列'],
  },
  events: ['ambient.fireflies'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  extent: 2.0,
  center: [0, 0.74],
  extentMax: 4.3,
  params: {
    rows: { default: 3, min: 2, max: 4, about: 'Number of ranks standing behind one another in depth.' },
    perRow: { default: 5, min: 3, max: 7, about: 'Nymphs standing side by side in each rank.' },
    height: { default: 1.0, min: 0.72, max: 1.28, about: 'Body height of a nymph in units.' },
    spacing: { default: 0.66, min: 0.48, max: 0.95, about: 'Distance between neighbouring nymphs in a rank, in units.' },
    depth: { default: 1.2, min: 0.5, max: 2.2, about: 'Distance between the front rank and the back rank on the ground; deeper formations stand the far ranks smaller.' },
    sway: { default: 0.14, min: 0, max: 0.24, about: 'How far each nymph leans in the passing wave as a share of its height; 0 holds the rows still.' },
    waves: { default: 1, min: 1, max: 3, about: 'How many sway waves roll across the ranks in one loop, rounded to a whole number so the loop joins up.' },
    jitter: { default: 0.5, min: 0, max: 1, about: 'How much nymph heights, leans and antennae vary from one to the next; 0 makes every nymph identical.' },
    flecks: { default: 16, min: 0, max: 34, about: 'Pale flecks drifting through the ranks per second; 0 for none.' },
  },
  variants: {
    dryTwigs: {
      about: 'Brown twiggy nymphs stand in taller, sparser ranks that barely stir in a dry breeze.',
      colors: ['#b98a4f', '#7a5228', '#f2d29b'],
      params: { rows: 3, perRow: 4, height: 1.08, spacing: 0.74, depth: 1.4, sway: 0.08, jitter: 0.7, flecks: 8 },
    },
    leafGreen: {
      about: 'Fresh green young nymphs press together in dense ranks with a lively double wave and many drifting flecks.',
      colors: ['#7fd85a', '#3f8f45', '#e6ff9a'],
      params: { rows: 4, perRow: 6, height: 0.95, spacing: 0.6, depth: 1.6, sway: 0.2, waves: 2, jitter: 0.4, flecks: 26 },
    },
    stillSentry: {
      about: 'A perfectly still line of nymphs stands at attention in crisp wide ranks, with no wave and no flecks.',
      params: { rows: 4, perRow: 5, height: 1.12, spacing: 0.72, depth: 1.8, sway: 0, waves: 1, jitter: 0.15, flecks: 0 },
    },
    quickShiver: {
      about: 'A fast, tight triple ripple shakes small nymphs in three close ranks.',
      params: { rows: 3, perRow: 5, height: 0.82, spacing: 0.6, depth: 0.9, sway: 0.2, waves: 3, jitter: 0.8, flecks: 20 },
      speed: 1.3,
    },
  },
  build(fx) {
    compose(fx, false);
  },
  reduced(fx) {
    compose(fx, true);
  },
});
