import { clamp01, defineEffect, keys, lerp, TAU } from '../../core/index.ts';
import type { Fx, Vec3 } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { mothBody, mothWing, wingPrint } from '../../shapes/moth-powder-imprint.ts';

type Param = 'span' | 'hover' | 'beats' | 'powder' | 'grain' | 'tilt' | 'dusty' | 'linger';
type Knob = Record<Param, number>;

// The moth flutters down out of the air, presses its dusty wings flat above the surface and lifts away, leaving the
// powder of its wings printed on the floor. It is built in space: the moth is an upright figure whose left and right
// wings sit at separate depths either side of the body and beat forward and back, the wing imprint and the contact
// shadow lie flat on the ground plane, and the loose powder and dust puffs are born in a volume over the floor.
const LAND = 0.27; // share of the play when the moth settles over the surface
const PRESS = 0.45; // share when it lifts off again
const OUT = 0.93; // share when the moth has faded away
const REVEAL_A = 0.46; // the print starts to show as the wings lift
const REVEAL_B = 0.66;

const sm = (x: number): number => {
  const t = clamp01(x);
  return t * t * (3 - 2 * t);
};

// A soft fade in over `up` and out over `down` of a particle's life, never above 1.
const overLife = (up: number, down: number) => (u: number): number => Math.min(1, u / up, (1 - u) / down);

function buildLayers(fx: Fx<Param>, calm: boolean): void {
  const { span, hover, beats, powder, grain, tilt, dusty, linger } = fx.p as Knob;
  const D = fx.duration;
  const k = Math.sqrt(fx.intensity);
  const wingSize = 0.88 * span;
  const landY = 1.18 * wingSize + 0.10 * span; // hovers the moth just above the print, clear of the floor
  const phase = fx.rand.range(0, TAU);
  const beatCount = Math.max(1, Math.round(beats));
  const flapAmp = calm ? 0.45 : 1;

  // Body centre in space: x right, y height above the floor, z depth toward the viewer.
  const bodyAt = (u: number): Vec3 => {
    if (u < LAND) {
      const t = sm(u / LAND);
      const sway = 0.06 * span * (calm ? 0.4 : 1) * Math.sin(t * 5.2 + phase) * t;
      return [lerp(-0.22 * span, 0, t) + sway, lerp(hover, landY, t), lerp(0.30 * span, 0.13 * span, t)];
    }
    if (u < PRESS) {
      const t = clamp01((u - LAND) / (PRESS - LAND));
      return [0.025 * span * Math.sin(Math.PI * t), landY - 0.035 * span * Math.sin(Math.PI * t), 0.13 * span];
    }
    const t = sm((u - PRESS) / (OUT - PRESS));
    const sway = 0.07 * span * (calm ? 0.4 : 1) * Math.sin(t * 5.2 + phase) * t;
    return [lerp(0, 0.50 * span, t) + sway, lerp(landY, hover * 1.02, t), lerp(0.13 * span, 0.32 * span, t)];
  };

  // 1 while the moth is pressing flat on the surface, 0 while it is in the air.
  const flatness = (u: number): number => sm((u - 0.20) / 0.085) * (1 - sm((u - 0.40) / 0.085));
  const beat = (u: number): number => Math.sin(TAU * beatCount * u + phase) * flapAmp;
  const wingRot = (u: number): number => {
    const lift = flatness(u);
    return lerp(0.20 + 0.42 * beat(u), 0.035 + 0.02 * Math.sin(TAU * 2.5 * u + phase), lift);
  };
  const wingSpanScale = (u: number): number => {
    const lift = flatness(u);
    return lerp(1 - 0.12 * Math.max(0, beat(u)), 1, lift);
  };
  // The wings swing forward and back through depth as they beat, and settle close to the body when pressed.
  const wingDepth = (u: number): number => {
    const lift = flatness(u);
    return 0.17 * span * (0.30 + 0.70 * Math.sin(TAU * beatCount * u + phase)) * (1 - 0.85 * lift);
  };
  const mothAlpha = (u: number): number => sm(u / 0.035) * (1 - sm((u - 0.81) / 0.11));
  const bodyRot = (u: number): number => {
    const lift = flatness(u);
    const lean = u > PRESS ? 0.09 * sm((u - PRESS) / (OUT - PRESS)) : 0;
    return (1 - lift) * (0.09 * Math.sin(TAU * 0.5 * beatCount * u + phase * 0.5) + lean);
  };

  // Contact shadow on the floor: a flat ellipse that tightens as the moth comes down to the surface.
  const nearFloor = (u: number): number => 1 - clamp01((bodyAt(u)[1] - landY) / Math.max(hover - landY, 0.14));
  fx.shape(disc, {
    name: 'shadow',
    space: 'ground',
    pos: (u): Vec3 => [bodyAt(u)[0], 0, 0.008],
    rot: tilt * 0.5,
    size: [
      (u): number => span * (0.30 + 0.26 * nearFloor(u)),
      (u): number => span * (0.15 + 0.15 * nearFloor(u)),
    ],
    color: 'secondary',
    color2: 'secondary',
    alpha: (u): number => 0.22 * (0.28 + 0.72 * nearFloor(u)) * sm(u / 0.04) * (1 - sm((u - 0.78) / 0.14)),
    p: { hole: -0.1 },
    glow: 0,
  });

  // The powdery wing imprint lies flat on the floor and is revealed outward from the body as the moth lifts.
  const fadeStart = 0.55 + 0.35 * linger;
  const progress = (u: number): number => sm((u - REVEAL_A) / (REVEAL_B - REVEAL_A));
  const dissolve = (u: number): number => clamp01((u - fadeStart) / Math.max(0.06, 0.95 - fadeStart));
  fx.shape(wingPrint, {
    name: 'imprint',
    space: 'ground',
    pos: [0, 0, 0.014],
    size: span / 1.06,
    rot: tilt,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    alpha: (u): number => 1 - sm((u - 0.94) / 0.04),
    p: { progress, fade: dissolve, grain: grain / 0.052, dusty },
    glow: 0.04,
  });

  // The moth itself: two wings hinged either side of an upright body, their depths apart so they beat in space.
  for (const side of [-1, 1] as const) {
    fx.shape(mothWing, {
      name: 'moth',
      facing: 'upright',
      pos: (u): Vec3 => {
        const b = bodyAt(u);
        return [
          b[0] + side * 0.045 * span,
          b[1] + 0.01 * span * (1 - 0.4 * flatness(u)),
          b[2] + side * wingDepth(u) + 0.02 * span,
        ];
      },
      size: [(u): number => wingSize * wingSpanScale(u), (u): number => wingSize * wingSpanScale(u) * 0.8],
      rot: (u): number => side * wingRot(u),
      color: 'primary',
      color2: 'secondary',
      color3: 'accent',
      alpha: mothAlpha,
      p: { side, dust: 1 },
      glow: 0.08,
    });
  }
  fx.shape(mothBody, {
    name: 'moth',
    facing: 'upright',
    pos: (u): Vec3 => {
      const b = bodyAt(u);
      return [b[0], b[1] + 0.078 * span, b[2] + 0.07 * span];
    },
    size: 0.56 * span,
    rot: bodyRot,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    alpha: (u): number => mothAlpha(u) * 0.98,
    p: { sway: (u): number => (calm ? 0.12 : 0.5) * Math.sin(TAU * 1.6 * u + phase), dust: 1 },
    glow: 0.08,
  });

  // Loose powder shaken off the wings as the moth presses and lifts, born in a volume over the print.
  const grains = Math.max(6, Math.round(powder * fx.intensity));
  fx.sprites({
    name: 'powder',
    sprite: 'mote',
    at: 0.27 * D,
    emit: 0.20 * D,
    count: Math.max(3, Math.round(grains * 0.36)),
    life: [0.6, 1.05],
    from: { shape: 'disc', r: 0.55 * span, at: [0, 0.12] },
    flight: { from3d: { shape: 'sphere', at: [0, 0.14, 0], r: 0.55 * span } },
    dir: Math.PI / 2,
    spread: 1.1,
    speed: [0.12, 0.65],
    drag: 2.2,
    gravity: 0.15,
    depthOffset: (p): number => (p.r[3] - 0.5) * 0.55 * span,
    size: [0.55 * grain * k, grain * 1.2 * k],
    sizeOver: keys([0, 0], [0.12, 1], [0.68, 0.72], [1, 0]),
    alphaOver: overLife(0.12, 0.4),
    color: ['core', 'primary', 'accent'],
    glow: 0.3,
  });
  fx.sprites({
    name: 'powder',
    sprite: 'mote',
    at: 0.43 * D,
    emit: 0.20 * D,
    count: Math.max(4, Math.round(grains * 0.64)),
    life: [0.55, 1.0],
    from: { shape: 'box', w: 1.1 * span, h: 0.6 * span, at: [0, 0.14] },
    flight: { from3d: { shape: 'sphere', at: [0, 0.16, 0], r: 0.62 * span } },
    dir: Math.PI / 2,
    spread: 1.9,
    speed: [0.15, 0.9],
    drag: 1.5,
    gravity: -0.45,
    depthOffset: (p): number => (p.r[3] - 0.5) * 0.6 * span,
    size: [0.5 * grain * k, grain * 1.3 * k],
    sizeOver: keys([0, 0], [0.12, 1], [0.68, 0.72], [1, 0]),
    alphaOver: overLife(0.12, 0.42),
    color: ['accent', 'primary', 'secondary'],
    glow: 0.28,
  });

  // A fine cloud of dust lifting off the print as the wings leave the surface, filled through the volume above it.
  fx.field({
    name: 'powder',
    sprite: 'mote',
    at: 0.32 * D,
    emit: 0.85,
    count: Math.round(powder * 6 * fx.intensity),
    life: [0.8, 1.15],
    from: { shape: 'box', w: 1.2 * span, h: 0.7 * span, at: [0, 0.14] },
    from3d: { shape: 'box', w: 1.25 * span, h: 0.1, d: 0.9 * span, at: [0, 0.1, 0] },
    dir: Math.PI / 2,
    spread: 1.6,
    tilt: 0.15,
    speed: [0.05, 0.38],
    drag: 2.0,
    gravity: -0.12,
    flow: { strength: 0.14, scale: 0.5, scroll: 0.45, z: 0.1 },
    size: [0.35 * grain * k, 0.85 * grain * k],
    sizeOver: keys([0, 0], [0.14, 1], [0.66, 0.78], [1, 0]),
    alphaOver: overLife(0.16, 0.38),
    color: ['core', 'primary', 'accent'],
    glow: 0.22,
  });

  // Soft puffs of powder rolling up off the surface at lift-off.
  fx.sprites({
    name: 'dust',
    sprite: 'puff',
    at: 0.42 * D,
    emit: 0.18 * D,
    count: Math.max(4, Math.round(grains * 0.2)),
    life: [0.55, 1.0],
    from: { shape: 'disc', r: 0.6 * span, at: [0, 0.1] },
    flight: { from3d: { shape: 'sphere', at: [0, 0.12, 0], r: 0.55 * span } },
    dir: Math.PI / 2,
    spread: 1.5,
    speed: [0.1, 0.45],
    drag: 2.0,
    gravity: -0.5,
    depthOffset: (p): number => (p.r[3] - 0.5) * 0.45 * span,
    size: [0.10 * span * k, 0.19 * span * k],
    sizeOver: keys([0, 0], [0.18, 1], [0.7, 0.74], [1, 0]),
    alphaOver: overLife(0.15, 0.45),
    color: ['primary', 'secondary', 'accent'],
    glow: 0.1,
  });

  fx.sound('shimmer', { at: REVEAL_B * D, volume: 0.24, pitch: 1.3 });
  fx.sound('whoosh', { at: PRESS * D, volume: 0.2, pitch: 1.45 });
}

export default defineEffect({
  id: 'nature.moth-powder-imprint',
  title: 'Powdery moth wing imprint',
  category: 'nature',
  use: 'Place on a ledge or tabletop when a dusty moth settles and lifts away, leaving the powder of its wings printed on the surface.',
  find: {
    en: ['moth leaves powdery wing imprint', 'powdery moth wing print', 'dust wing mark on surface', 'moth scale dust print', 'butterfly powder imprint'],
    zh: ['飞蛾留下粉状翅印', '蛾翼鳞粉印记', '表面上的蛾翅粉印', '蝴蝶鳞粉印痕', '飞蛾拓印'],
  },
  events: ['spawn'],
  timing: 'once',
  duration: 3,
  extent: 1.8,
  extentMax: 2.35,
  center: [0, 0.96],
  kind: 'creep',
  objects: ['moth'],
  elemental: true,
  params: {
    span: { default: 1.15, min: 0.85, max: 1.45, about: 'Half-width of the spread wings and of the powder imprint.' },
    hover: { default: 1.8, min: 1.7, max: 2.1, about: 'Height the moth hovers above the surface before landing and after lift-off.' },
    beats: { default: 7, min: 4, max: 11, about: 'Whole wingbeats across the flutter.' },
    powder: { default: 44, min: 16, max: 88, about: 'Loose powder grains shaken off the wings.' },
    grain: { default: 0.052, min: 0.032, max: 0.082, about: 'Size of the largest grains of powder.' },
    tilt: { default: 0.18, min: -0.6, max: 0.6, about: 'Turn of the wing imprint on the surface in radians.' },
    dusty: { default: 0.85, min: 0.45, max: 1, about: 'How thick and speckled the powder imprint is.' },
    linger: { default: 0.62, min: 0.45, max: 0.75, about: 'Share of the play the imprint holds before it scatters.' },
  },
  variants: {
    paleHawk: {
      about: 'A large cream hawk moth presses wide wings and leaves a heavy, powdery ochre print.',
      colors: ['#f2e2b8', '#b17c48', '#ffe9a8', '#fffaf0'],
      speed: 0.9,
      params: { span: 1.38, dusty: 1, powder: 68, grain: 0.062, hover: 1.95, linger: 0.64 },
    },
    emberMoth: {
      about: 'A small copper moth scatters warm golden flakes in a quick, busy flutter.',
      colors: ['#ff9c3a', '#a6411f', '#ffe07a', '#fff6cc'],
      speed: 1.15,
      params: { span: 0.92, powder: 76, grain: 0.072, beats: 10, hover: 1.74, linger: 0.5 },
    },
    nightViolet: {
      about: 'A deep violet moth leaves a fine silvery print that lingers long on the surface.',
      colors: ['#a08cff', '#3d2f8f', '#d8dcff', '#ffffff'],
      speed: 0.78,
      params: { span: 1.2, dusty: 1, powder: 28, grain: 0.042, linger: 0.74, tilt: 0.42 },
    },
    ghostPrint: {
      about: 'Only the powdery print blooms and scatters, with the moth itself unseen.',
      colors: ['#bfe3ff', '#3f6a9e', '#e8f7ff'],
      params: { powder: 62, grain: 0.05, linger: 0.62, dusty: 0.95 },
      parts: { moth: { off: true }, shadow: { off: true }, dust: { off: true } },
    },
  },
  build(fx) {
    buildLayers(fx, false);
  },
  reduced(fx) {
    buildLayers(fx, true);
  },
});
