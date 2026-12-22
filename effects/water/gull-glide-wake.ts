import { clamp01, defineEffect, ease, fade, keys, TAU } from '../../core/index.ts';
import type { Curve, Fx, Vec3 } from '../../core/index.ts';
import { gullBody, gullShadow, gullWing, wakeFoam, WING_FRAME } from '../../shapes/gull-wake.ts';

type Params = 'length' | 'angle' | 'foam' | 'spray' | 'glints' | 'span' | 'height' | 'dip';

/** Whole play: the boat's wake streams out, the gull glides across it and both settle away. */
const D = 3.5;
/** Where the bow of the boat sits in the frame: the V-wake opens aft toward -x. */
const BOW = 0.15;
/** Play fraction where the gull starts to bank away and climb out. */
const EXIT = 0.85;
/** Play fraction where the wake has thinned out completely. */
const GONE = 0.94;
/** Length of the wing shape in its own p-space units (root to wingtip). */
const WING_SPAN = 1.98;
/** Root of the wing shape inside its card, in card half-sizes from the centre. */
const WING_ROOT_U = (0 - WING_FRAME.ox) / WING_FRAME.kx;
const WING_ROOT_V = (0 - WING_FRAME.oy) / WING_FRAME.ky;

/**
 * The scene stands in space. The boat wake lies on the water plane (ground space: x along the run, y across the
 * wake, z the height of the foam above the water) with its crest ribbons lifted a little off the surface. The
 * seagull is drawn upright in the air above it: two long wing cards and a body card, each at its own depth, so it
 * turns in space as it glides from behind the wake to the front. Its shadow is a gull seen from above lying flat on
 * the water directly beneath it, and the spray fans out through the depth of the scene.
 */
function make(fx: Fx<Params>, calm: boolean): void {
  const { length, angle, foam, spray, glints, span, height, dip } = fx.p;
  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;
  const k = Math.sqrt(fx.intensity);
  const tanA = Math.tan(angle);
  const rock = calm ? 0.28 : 1;
  const phase = fx.rand.range(0, TAU);
  const wingPhase = fx.rand.range(0, TAU);
  const heightJit = fx.rand.range(-0.07, 0.07);
  const startJit = fx.rand.range(-0.1, 0.1);

  // Wake growth and thinning over the play.
  const grow = (u: number): number => ease.outCubic(clamp01(u / 0.13));
  const thickAt = keys([0, 0.12], [0.1, 1], [0.68, 1], [GONE, 0], [1, 0]);
  const fadeAt = keys([0, 1], [0.72, 1], [GONE, 0], [1, 0]);
  const crestAlpha = keys([0, 0], [0.05, 1], [0.68, 1], [GONE, 0], [1, 0]);

  // Gull glide: across the frame, dipping over the wake, from behind it to the front.
  const f = (u: number): number => clamp01(u / EXIT);
  const exitAt = (u: number): number => ease.in(clamp01((u - EXIT) / (0.99 - EXIT)));
  const closeAt = (u: number): number => 1 - ease.in(clamp01((u - 0.87) / 0.12));
  const gx = (u: number): number => {
    const c = 0.5 - 0.5 * Math.cos(Math.PI * f(u));
    return -1.7 + 2.95 * c + startJit * (1 - c) + 0.35 * exitAt(u);
  };
  const gy = (u: number): number => {
    const c = f(u);
    const dive = dip * Math.sin(Math.PI * c) ** 1.4;
    return height * (0.98 + 0.05 * Math.sin(Math.PI * c)) + 0.09 + heightJit - dive + 0.28 * exitAt(u);
  };
  const gz = (u: number): number => -0.7 + 1.4 * ease.smooth(f(u));
  const rockAt = (u: number): number => rock * 0.085 * Math.sin(TAU * 1.6 * f(u) + wingPhase);
  const farRot = (u: number): number => -0.95 + rockAt(u) - 0.15 * exitAt(u);
  const nearRot = (u: number): number => 0.62 + rockAt(u) - 0.22 * exitAt(u);
  const pitchAt = (u: number): number =>
    rock * 0.04 * Math.sin(TAU * 1.6 * f(u) + wingPhase + 1.1) + 0.20 * exitAt(u);

  // A wing card is sized from its wing length; its shoulder root is held at the shoulder whatever its tilt.
  const wingHalf = (len: number, u: number): [number, number] => {
    const s = (len * span * closeAt(u)) / WING_SPAN;
    return [WING_FRAME.kx * s, WING_FRAME.ky * s];
  };
  const wingPos = (len: number, rotAt: Curve, dx: number, dy: number, dz: number) =>
    (u: number): Vec3 => {
      const [w, h] = wingHalf(len, u);
      const lx = WING_ROOT_U * w;
      const ly = WING_ROOT_V * h;
      const rot = typeof rotAt === 'function' ? rotAt(u) : rotAt;
      const c = Math.cos(rot);
      const s = Math.sin(rot);
      return [
        gx(u) + dx * span - (c * lx - s * ly),
        gy(u) + dy * span - (s * lx + c * ly),
        gz(u) + dz * span,
      ];
    };
  const wingSize = (len: number): readonly [Curve, Curve] => [
    (u: number): number => wingHalf(len, u)[0],
    (u: number): number => wingHalf(len, u)[1],
  ];

  // ---- 1. The boat wake on the water plane: foaming V arms, churned centre and a curl at the bow.
  const L = length;
  const pad = 0.45;
  const W = (L + pad + 0.32) / 2;
  const H = L * tanA + 0.5;
  const cx = BOW + 0.32 - W;
  fx.shape(wakeFoam, {
    name: 'wake', space: 'ground', dur: D,
    pos: [cx, 0, 0], size: [W, H],
    color: 'primary', color2: 'secondary', color3: 'accent',
    alpha: fadeAt,
    glow: soft ? 0.22 : 0,
    p: {
      frameW: W, frameH: H, cx, bowX: BOW, tanA,
      reach: (u: number): number => L * grow(u),
      thick: (u: number): number => foam * thickAt(u),
      churn: (u: number): number => Math.sqrt(foam) * thickAt(u),
      phase: (u: number): number => phase + (calm ? 0 : u * 7),
    },
  });

  // ---- 2. Raised foam crests running down both arms of the V, lifted off the water in space.
  for (const side of [-1, 1] as const) {
    fx.ribbon({
      name: 'wake', space: 'ground', dur: D, segments: 24,
      path: (s: number, u: number): Vec3 => {
        const r = L * grow(u);
        const x = BOW - r * (1 - s);
        const aft = BOW - x;
        const wob = Math.sin(aft * 4.6 + phase + side * 1.3 + u * 5) * 0.055 * (0.25 + 0.75 * s);
        const z = 0.03 + 0.07 * Math.sin(Math.PI * clamp01(0.12 + 0.8 * s)) * thickAt(u) * Math.sqrt(foam);
        return [x, side * (aft * tanA) + wob, z];
      },
      width: (u: number): number => 0.17 * thickAt(u) * Math.sqrt(foam) * k,
      taper: (s: number): number => Math.pow(s, 0.55) * Math.pow(1 - s, 0.18),
      color: ['secondary', 'primary', 'core'],
      alpha: crestAlpha,
      glow: soft ? 0.35 : 0,
    });
  }

  // ---- 3. Foam clumps and bright specks streaming aft from the stern, fanning out along both V arms.
  const foamAmt = Math.max(0.4, foam);
  fx.sprites({
    name: 'foam', space: 'ground', sprite: 'puff', at: 0.03,
    count: Math.round(44 * foamAmt * fx.intensity), emit: 1.7,
    life: [0.65, 1.25],
    from: { shape: 'box', w: 0.24, h: 0.13, at: [-0.05, 0] },
    dir: Math.PI, spread: Math.min(1.2, angle * 2 + 0.2),
    speed: [1.0 * (0.9 + 0.1 * k), 2.3 * (0.9 + 0.1 * k)], drag: 0.85,
    wobble: { amp: calm ? 0.02 : 0.06, freq: 1.7 },
    size: [0.075 * foamAmt * k, 0.16 * foamAmt * k],
    sizeOver: flat ? keys([0, 0.2], [0.35, 1], [0.72, 0.72], [1, 0]) : keys([0, 0.25], [0.35, 1], [0.7, 0.85], [1, 0.1]),
    rot: [-3, 3], spin: calm ? 0 : [-0.7, 0.7],
    alpha: soft ? 0.62 : 1,
    alphaOver: flat ? undefined : fade(0.1, 0.42),
    color: ['core', 'primary', 'secondary'],
    glow: soft ? 0.3 : 0,
  });

  fx.sprites({
    name: 'foam', space: 'ground', sprite: 'mote', at: 0.03,
    count: Math.round(34 * foamAmt * fx.intensity), emit: 1.6,
    life: [0.55, 1.05],
    from: { shape: 'box', w: 0.28, h: 0.15, at: [-0.06, 0] },
    dir: Math.PI, spread: Math.min(1.1, angle * 2 + 0.22),
    speed: [1.3 * (0.9 + 0.1 * k), 2.8 * (0.9 + 0.1 * k)], drag: 1.0,
    wobble: { amp: calm ? 0.01 : 0.04, freq: 2.0 },
    size: [0.045 * k, 0.085 * k],
    sizeOver: keys([0, 0.18], [0.4, 1], [0.75, 0.7], [1, 0]),
    alpha: soft ? 0.92 : 1,
    alphaOver: flat ? undefined : fade(0.08, 0.36),
    color: ['core', 'primary', 'accent'],
    glow: soft ? 0.72 : 0,
  });

  // ---- 4. Bow spray: droplets flicking up off the bow as the wake opens, fanned through the water's depth.
  fx.sprites({
    name: 'spray', sprite: 'drop', at: 0.02,
    count: Math.round(spray * fx.intensity), emit: 0.3,
    life: [0.3, 0.55],
    from: { shape: 'disc', r: 0.12 * k, at: [0.06, 0.05] },
    dir: Math.PI * 0.56, spread: 1.1,
    speed: [1.7 * k, 3.6 * k], gravity: 7.2, drag: 0.85,
    size: [0.05 * k, 0.10 * k],
    sizeOver: keys([0, 0.45], [0.2, 1], [0.72, 0.7], [1, 0]),
    aspect: [1.1, 1.8], rot: 'velocity',
    alpha: soft ? 0.95 : 1,
    alphaOver: flat ? undefined : fade(0.06, 0.3),
    color: ['core', 'accent', 'primary'],
    glow: soft ? 0.8 : 0,
    depthOffset: (p) => (p.r[3] - 0.5) * 1.1 * k * (0.3 + 0.7 * p.u),
  });

  // ---- 5. Sunlit glints twinkling just above the water across the wake.
  fx.field({
    name: 'glints', sprite: 'mote', at: 0.06,
    count: Math.round(glints * fx.intensity), emit: 1.7,
    life: [0.5, 1.1],
    from3d: {
      shape: 'box', w: L + 0.5, h: 0.06, d: Math.min(1.7, L * tanA * 2 + 0.35),
      at: [BOW - (L + 0.5) / 2, 0.07, 0],
    },
    dir: Math.PI, spread: 1.4, speed: [0.05, 0.2], drag: 1.2,
    size: [0.022 * k, 0.048 * k],
    sizeOver: keys([0, 0.15], [0.35, 1], [0.7, 0.7], [1, 0]),
    alphaOver: flat ? keys([0, 0.08], [0.15, 1], [0.6, 0.55], [1, 0]) : keys([0, 0], [0.2, 1], [0.62, 0.75], [1, 0]),
    color: ['core', 'accent', 'primary'],
    glow: soft ? 0.95 : 0,
  });

  // ---- 6. The gull's shadow, a bird seen from above, lies flat on the water directly beneath it.
  {
    fx.shape(gullShadow, {
      name: 'gull', space: 'ground', dur: D,
      pos: (u: number): Vec3 => [gx(u), gz(u), 0.018],
      size: (u: number): number => 0.75 * span * closeAt(u),
      rot: (u: number): number => rock * 0.04 * Math.sin(TAU * 1.2 * f(u) + wingPhase),
      color: 'dark',
      alpha: flat ? 1 : 0.5,
      glow: 0,
      p: { spread: 1 },
    });
  }

  // ---- 7. The seagull: far wing, body and near wing, upright cards at three depths, gliding with only a gentle rock.
  const foldAt = (u: number): number => 0.55 * exitAt(u);
  fx.shape(gullWing, {
    name: 'gull', facing: 'upright', dur: D,
    pos: wingPos(0.98, farRot, 0.06, 0.05, -0.28),
    size: wingSize(0.98),
    rot: farRot,
    color: 'secondary', color2: 'primary', color3: 'accent',
    p: { spread: 0.2, fold: foldAt },
    glow: soft ? 0.06 : 0,
  });
  fx.shape(gullBody, {
    name: 'gull', facing: 'upright', dur: D,
    pos: (u: number): Vec3 => [gx(u), gy(u), gz(u)],
    size: (u: number): number => 0.78 * span * closeAt(u),
    rot: pitchAt,
    color: 'core', color2: 'primary', color3: 'accent',
    p: { spread: (u: number): number => 0.25 + 0.6 * exitAt(u) },
    glow: soft ? 0.08 : 0,
  });
  fx.shape(gullWing, {
    name: 'gull', facing: 'upright', dur: D,
    pos: wingPos(1.06, nearRot, 0.09, -0.02, 0.28),
    size: wingSize(1.06),
    rot: nearRot,
    color: 'primary', color2: 'secondary', color3: 'accent',
    p: { spread: 0.2, fold: foldAt },
    glow: soft ? 0.06 : 0,
  });

  // Audio: the bow churning water, the spray, then the gull's pass overhead.
  fx.sound('water', { at: 0.04, volume: 0.27, pitch: 0.86 });
  fx.sound('splash', { at: 0.06, volume: 0.24, pitch: 1.22 });
  fx.sound('whoosh', { at: 0.52, volume: calm ? 0.14 : 0.2, pitch: 1.06 });
}

export default defineEffect({
  id: 'water.gull-glide-wake',
  title: 'Seagull gliding over boat wake',
  category: 'water',
  use: 'Place at the bow of a boat moving along +x to trail a foaming V-wake on the water while a seagull glides low across it, its shadow sliding over the foam.',
  find: {
    en: [
      'seagull gliding over boat wake',
      'gull soaring over a ship wake',
      'seabird gliding above foam trail',
      'seagull shadow across boat wake',
      'bird gliding low over water wake',
    ],
    zh: ['海鸥掠过船尾浪', '海鸥滑翔在船的尾迹上', '海鸥飞过水面航迹', '海鸥与船尾波纹', '船后浪上的海鸥'],
  },
  events: ['water.splash'],
  timing: 'once',
  duration: D,
  center: [-0.2, 0.5],
  extent: 2.85,
  extentMax: 3.4,
  kind: 'trail',
  objects: ['gull'],
  elemental: true,
  params: {
    length: { default: 2.4, min: 1.5, max: 3.2, about: 'How far aft the V-wake and foam stream behind the bow in units.' },
    angle: { default: 0.34, min: 0.2, max: 0.5, about: 'Half-angle of the V-wake in radians; wider angles spread a broader bow wave.' },
    foam: { default: 1, min: 0.5, max: 1.6, about: 'Thickness and density of the foaming wake arms and churned centre.' },
    spray: { default: 24, min: 0, max: 48, about: 'Bow spray droplets flicking off the bow at the start (0 for none).' },
    glints: { default: 90, min: 0, max: 180, about: 'Sunlit water glints twinkling just above the wake (0 for none).' },
    span: { default: 1.1, min: 0.85, max: 1.4, about: 'Size of the seagull and its wingspan.' },
    height: { default: 0.95, min: 0.68, max: 1.35, about: 'Glide height of the seagull above the water in units.' },
    dip: { default: 0.18, min: 0, max: 0.3, about: 'How far the seagull swoops down mid-glide (0 for a level glide).' },
  },
  variants: {
    gale: {
      about: 'A rough squall: a long wide wake churning thick foam with heavy bow spray and the gull riding high over it.',
      colors: ['#d6e9f5', '#1d4a66', '#eef9ff'],
      params: { length: 3.1, angle: 0.47, foam: 1.55, spray: 46, glints: 130, span: 1.3, height: 1.28, dip: 0.06 },
    },
    lull: {
      about: 'A calm morning: a short narrow wake with light foam, few glints and a small gull gliding low and slow.',
      colors: ['#e9fff8', '#3a847e', '#fff2b3'],
      params: { length: 1.7, angle: 0.22, foam: 0.6, spray: 8, glints: 36, span: 0.9, height: 0.74 },
    },
    brightDay: {
      about: 'A bright midday coast: sparkling sun glints all over a clean pale wake under a big white gull.',
      colors: ['#fbfdff', '#3f7fa6', '#ffd24a'],
      params: { glints: 170, foam: 0.9, spray: 34, span: 1.35, height: 1.05, dip: 0.26 },
    },
    dusk: {
      about: 'A warm dusk passage: amber and rose light on the wake, the gull low and a scatter of glowing glints.',
      colors: ['#ffb37a', '#7a2f5a', '#ffe9c2'],
      glow: 1.5,
      params: { glints: 140, height: 0.88, dip: 0.28, span: 1.15 },
    },
  },
  build(fx) { make(fx, false); },
  reduced(fx) { make(fx, true); },
});
