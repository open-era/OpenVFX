import { clamp01, defineEffect, ease, fade, keys, TAU } from '../../core/index.ts';
import { cragWall, iceStar } from '../../shapes/frozen-rock-face.ts';

type Params = 'width' | 'height' | 'glints' | 'glintSize' | 'twinkle' | 'frost' | 'icicles' | 'iceLength' | 'drift';

/** Three seconds: a whole number of drawings at 15 fps (toon) and 12 fps (pixel), so the loop never stutters. */
const PERIOD = 3;
const RELEASE = 0.65;
/** Layout of the crag in effect units at scale 1, with the foot of the cliff at y = 0. */
const HALF_W = 1.62;
const HALF_H = 1.08;
const MID_Y = 0.98;
/** The flat view looks down 30 degrees on ground meshes, so their heights project at cos(30). */
const FLAT_Z = Math.sqrt(0.75);

/** Ice crystal tufts on the crag, in effect units at scale 1: where the tuft grows, its share of the
 * crystal budget, and whether it hangs down from a ledge instead of standing on the ridge. */
const TUFTS: readonly { x: number; y: number; share: number; hang: boolean }[] = [
  { x: -0.36, y: 1.93, share: 0.24, hang: false },
  { x: 0.03, y: 1.79, share: 0.22, hang: false },
  { x: -1.0, y: 1.45, share: 0.2, hang: false },
  { x: 1.13, y: 1.27, share: 0.18, hang: false },
  { x: 0.68, y: 1.52, share: 0.16, hang: true },
];

/** Hero glints on the rock face: face uv, the point of the cycle they peak at, and their relative size. */
const SPARKS: readonly { ux: number; uy: number; at: number; scale: number }[] = [
  { ux: -0.3, uy: 0.36, at: 0.12, scale: 1.0 },
  { ux: 0.42, uy: 0.22, at: 0.38, scale: 0.86 },
  { ux: -0.66, uy: 0.06, at: 0.64, scale: 0.76 },
  { ux: 0.5, uy: 0.12, at: 0.89, scale: 0.94 },
];

/** A glint that opens, peaks and closes once per cycle, centred on `center` (0..1 of the cycle). */
function blink(u: number, center: number, span: number): number {
  const raw = Math.abs(u - center);
  const d = Math.min(raw, 1 - raw);
  return ease.smooth(clamp01(1 - 2 * d / span));
}

export default defineEffect({
  id: 'ice.frozen-rock-face',
  title: 'Sparkling frozen rock face',
  category: 'ice',
  use: 'Place on a frozen cliff or rock wall as rime crusts the stone and crystals sparkle across its face.',
  find: {
    en: ['sparkling frozen rock face', 'glittering ice cliff', 'frosted rock wall', 'frozen crag sparkle', 'icy cliff face glinting', 'rime crusted stone'],
    zh: ['闪光的冰冻岩面', '结霜的岩壁', '冰封崖壁闪烁', '覆霜峭壁', '冰晶岩面'],
  },
  events: ['ambient.fireflies'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  extent: 1.85,
  extentMax: 2.8,
  center: [0, 0.98],
  kind: 'glints',
  objects: ['rockFace', 'icicles'],
  elemental: true,
  params: {
    width: { default: 1, min: 0.72, max: 1.28, about: 'Width of the frozen rock face.' },
    height: { default: 1, min: 0.72, max: 1.28, about: 'Height of the frozen rock face.' },
    glints: { default: 26, min: 6, max: 48, about: 'How many crystal glints twinkle across the face.' },
    glintSize: { default: 0.15, min: 0.09, max: 0.2, about: 'Size of the twinkling glints and hero flashes.' },
    twinkle: { default: 1, min: 0.55, max: 1.7, about: 'How briskly the glints twinkle: faster and shorter at 1.7, slow and lingering at 0.55.' },
    frost: { default: 0.6, min: 0.2, max: 1, about: 'Thickness of the rime crust and the amount of frost dust in the air.' },
    icicles: { default: 10, min: 4, max: 18, about: 'How many ice crystals grow from the ridge and hang from its ledges.' },
    iceLength: { default: 0.5, min: 0.3, max: 0.72, about: 'Length of each ice crystal.' },
    drift: { default: 1, min: 0.35, max: 1.9, about: 'How fast the fine frost dust drifts in front of the face.' },
  },
  variants: {
    deepFreeze: {
      about: 'A thick rime crust seals the whole cliff under dense slow glitter and long crystals.',
      params: { frost: 1, glints: 42, glintSize: 0.16, twinkle: 0.6, icicles: 16, iceLength: 0.66, drift: 0.7 },
    },
    diamondDust: {
      about: 'A bare glassy face snaps with sharp fast glints and almost no rime.',
      params: { frost: 0.2, glints: 18, glintSize: 0.17, twinkle: 1.55, icicles: 5, iceLength: 0.32 },
    },
    moonlit: {
      about: 'Cold silver-blue moonlight glows over the ice with long slow reflections.',
      colors: ['#8fd4ff', '#1d3566', '#e6f7ff', '#ffffff'],
      glow: 1.5,
      params: { twinkle: 0.58, glintSize: 0.16, frost: 0.7, glints: 30, drift: 0.7 },
    },
    squall: {
      about: 'A blizzard drives thick frost dust across a taller cliff and whips the sparkles.',
      params: { drift: 1.8, frost: 0.85, glints: 22, twinkle: 1.3, height: 1.15, iceLength: 0.6 },
    },
  },
  build(fx) {
    const { width, height, glints, glintSize, twinkle, frost, icicles, iceLength, drift } = fx.p as Record<Params, number>;
    const k = Math.sqrt(fx.intensity);
    const soft = fx.look.edge > 0.2;
    const flat = fx.look.solid > 0;
    const pix = fx.look.theme.pixel > 0;
    const salt = fx.rand.range(0.06, 0.94);
    const cy = MID_Y * height;
    const vanish = keys([0, 1], [0.82, 0], [1, 0]);
    const shrinkOut = { size: keys([0, 1], [0.42, 0]) };

    // 1. The frozen cliff face: one upright slab of faceted rock under a rime crust, its sheen sweeping across.
    fx.shape(cragWall, {
      name: 'rockFace',
      pos: [0, cy],
      size: [HALF_W * width, HALF_H * height],
      color: 'primary',
      color2: 'secondary',
      color3: 'accent',
      glow: soft ? 0.08 : 0,
      p: { salt, frost },
      close: { size: vanish },
    });

    // 2. Ice crystals in space: tufts standing on the ridge and one hanging from a ledge, as ground meshes.
    const want = Math.max(TUFTS.length, Math.round(icicles * k));
    for (let i = 0; i < TUFTS.length; i++) {
      const tuft = TUFTS[i]!;
      const n = Math.max(1, Math.round(want * tuft.share));
      fx.mesh({
        name: 'icicles',
        geometry: 'spikes',
        count: n,
        pos: [tuft.x * width, 0, tuft.y * height],
        radius: 0.1 * width,
        size: iceLength * (tuft.hang ? 0.88 : 1) * (0.86 + 0.28 * salt),
        variation: 0.34,
        rot: 0.4 + i * 1.3,
        tilt: tuft.hang ? Math.PI : 0,
        speed: 0,
        lift: 0,
        gravity: 0,
        spin: 0,
        color: 'accent',
        color2: 'core',
        color3: 'primary',
        rim: 0.8,
        emissive: 0.2,
        fallback: 'none',
        close: { size: vanish },
      });
    }

    // 3. Crystal glints scattered through the space in front of the wall, twinkling in place.
    const glintGlow = flat ? 0.45 : 1;
    const glintCurve = keys([0, 0], [0.16, 0.72], [0.29, 1], [0.53, 0.84], [0.82, 0.28], [1, 0]);
    const glintAlpha = flat ? 1 : keys([0, 0], [0.16, 1], [0.52, 0.94], [1, 0]);
    fx.field({
      name: 'glints',
      sprite: 'flare',
      rate: Math.max(1, glints * twinkle * 1.35) * k,
      life: [0.5, 1],
      from3d: { shape: 'box', at: [0, MID_Y * height, 0.06], w: 2.92 * width, h: 1.72 * height, d: 0.5 },
      speed: 0,
      size: [glintSize * 0.55, glintSize * 1.05],
      sizeOver: glintCurve,
      rot: pix ? 0 : [0, TAU],
      spin: 0,
      color: ['core', 'primary', 'accent'],
      alphaOver: glintAlpha,
      glow: glintGlow,
      close: shrinkOut,
    });

    // 4. Hero glints: four tapered crystal stars that flash one after another across the face.
    const starSize = glintSize * 2.3;
    const span = 0.26 / twinkle;
    for (let i = 0; i < SPARKS.length; i++) {
      const spark = SPARKS[i]!;
      const jx = fx.rand.range(-0.05, 0.05);
      const jy = fx.rand.range(-0.04, 0.04);
      const tilt = fx.rand.range(-0.3, 0.3);
      fx.shape(iceStar, {
        name: 'glints',
        pos: [(spark.ux + jx) * HALF_W * width, cy + (spark.uy + jy) * HALF_H * height],
        size: u => starSize * (0.78 + 0.22 * spark.scale) * blink(u, spark.at, span),
        rot: tilt,
        color: 'core',
        color2: 'accent',
        color3: 'primary',
        glow: soft ? 0.85 : 0.4,
        close: { size: vanish },
      });
    }

    // 5. Fine frost dust drifting in front of the face in space, carrying the cold off the cliff.
    const dustRate = (7 + 11 * frost) * drift * k;
    fx.field({
      name: 'frostDust',
      sprite: 'mote',
      rate: dustRate,
      life: [0.5, 1],
      from3d: { shape: 'box', at: [0, MID_Y * height, 0.42], w: 3.4 * width, h: 1.85 * height, d: 0.85 },
      dir: Math.PI / 2,
      spread: 0.9,
      speed: [0.05 * drift, 0.2 * drift],
      gravity: -0.42 * drift,
      drag: 0.85,
      flow: { strength: 0.22 * drift, scale: 0.85, scroll: 0.75, z: 0.14 * drift },
      size: [0.042, 0.082 + 0.02 * frost],
      sizeOver: keys([0, 0], [0.22, 1], [0.72, 0.85], [1, 0]),
      alphaOver: flat ? 1 : fade(0.18, 0.34),
      rot: [0, TAU],
      spin: [-0.9, 0.9],
      color: ['core', 'primary', 'accent'],
      glow: flat ? 0.5 : 0.85,
      close: shrinkOut,
    });

    fx.sound('sparkle', { loop: true, volume: 0.3, pitch: 1.22 });
  },
});
