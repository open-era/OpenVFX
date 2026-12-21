import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import type { Curve, Fx, Vec2 } from '../../core/index.ts';
import { clockGear, clockRime, clockWings, coldMist, groundCreep, iceCrystal } from '../../shapes/clockwork-rime.ts';

type Control =
  | 'wingSpan'
  | 'feathers'
  | 'openAngle'
  | 'frostReach'
  | 'creepTime'
  | 'gearTeeth'
  | 'gearTurn'
  | 'groundRadius'
  | 'crystals'
  | 'motes'
  | 'mist';

const DURATION = 3;
const OPEN = 0.55;
const SHOULDER_Y = 1.02;
/** Centre of the wing frame and its half height as a share of the wing span, shared with the wing shaders. */
const WING_CY = 1.72;
const HALF_F = 0.92;
const ASPECT = 2.35;
const MELT_TO = 2.86;
const CLOSE_FROM = 2.46;
const CLOSE_TO = 2.94;
/** Outer feather root fraction used for the timing envelope. */
const ARRIVE_S = 0.93;

const smooth = (a: number, b: number, x: number): number => {
  const t = clamp01((x - a) / Math.max(b - a, 1e-4));
  return t * t * (3 - 2 * t);
};

/** Both the full build and the calm reduced-motion build share this builder so the two cannot drift apart. */
function make(fx: Fx<Control>, calm: boolean): void {
  const p = fx.p as Record<Control, number>;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const span = p.wingSpan * k;
  const nFeather = Math.max(4, Math.round(p.feathers));
  const gearR = 0.44 * (0.72 + 0.28 * span / 1.75);
  const shoulderX = gearR;
  const creep = p.creepTime;
  const frost = clamp01(p.frostReach);
  const arriveAt = (s: number): number => 0.18 + creep * (0.22 + 0.72 * s);
  const meltFrom = Math.max(2.12, arriveAt(ARRIVE_S) + 0.54);
  const tOf = (u: number): number => u * DURATION;
  const meltAt = (ut: number): number => smooth(meltFrom, MELT_TO, ut);
  const shrinkAt = (ut: number): number => 1 - ease.inOut(clamp01((ut - CLOSE_FROM) / (CLOSE_TO - CLOSE_FROM)));
  const openAt = (ut: number): number => ease.outCubic(clamp01(ut / OPEN));
  const betaAt = (ut: number): number => 0.14 + (p.openAngle - 0.14) * openAt(ut);
  const sides: readonly number[] = [-1, 1];
  const halfH = span * HALF_F;
  const wingPhase = fx.rand.range(0, 1);
  const rimePhase = fx.rand.range(0, 1);
  const groundPhase = fx.rand.range(0, 1);
  const gearPhase = fx.rand.range(0, Math.PI * 2);
  const wingInputs = {
    beta: (u: number): number => betaAt(tOf(u)),
    frost,
    creep,
    melt: meltFrom,
    shx: gearR / halfH,
    shy: (SHOULDER_Y - WING_CY) / halfH,
    feathers: nFeather,
    arm: 1 / HALF_F,
  };
  const wingSize: readonly [Curve, Curve] = [
    (u: number) => halfH * ASPECT * shrinkAt(tOf(u)),
    (u: number) => halfH * shrinkAt(tOf(u)),
  ];

  // ---- 1. Frost creep on the floor: a ground-plane shape and upright 3D ice crystals around the wings -------
  const groundQuad = p.groundRadius * k / 0.86;
  const groundSpread = (ut: number): number => smooth(0.46, 0.46 + creep * 0.9, ut) * (1 - smooth(meltFrom - 0.06, MELT_TO, ut));
  fx.shape(groundCreep, {
    name: 'groundFrost', space: 'ground', dur: DURATION,
    size: (u) => groundQuad * (1 - smooth(MELT_TO - 0.1, MELT_TO + 0.02, tOf(u))),
    color: 'primary', color2: 'secondary', color3: 'core',
    glow: soft ? 0.35 : 0.08,
    p: { spread: (u) => groundSpread(tOf(u)), arms: 10, rough: 0.62, phase: groundPhase },
  });
  const crystalCount = Math.max(3, Math.round(p.crystals));
  const g0 = 0.45 + creep * 0.32;
  const crystalGrow = (ut: number): number => smooth(g0, g0 + 0.62, ut) * (1 - smooth(meltFrom, MELT_TO - 0.04, ut));
  const crystalScale = 0.75 + 0.25 * p.groundRadius / 1.75;
  fx.mesh({
    name: 'groundFrost', geometry: 'spikes', dur: DURATION,
    count: crystalCount,
    radius: p.groundRadius * k * 0.68,
    size: (u) => 0.34 * k * crystalGrow(tOf(u)) * crystalScale,
    variation: 0.42,
    color: 'accent', color2: 'primary', color3: 'core',
    rim: 0.55, emissive: 0.22, alpha: 1,
    fallback: {
      shape: iceCrystal,
      spec: {
        at: 0, dur: DURATION,
        pos: (u): Vec2 => [0, 0.22 * k * crystalScale * crystalGrow(tOf(u))],
        size: [(u) => 0.26 * k * crystalScale * crystalGrow(tOf(u)), (u) => 0.46 * k * crystalScale * crystalGrow(tOf(u))] as readonly [Curve, Curve],
        color: 'accent', color2: 'primary', color3: 'core',
        glow: soft ? 0.3 : 0.08,
        p: { lean: 0.08, gloss: 0.65 },
      },
    },
  });

  // ---- 2. Cold mist banks: upright 3D volumes with their cold-cloud fallback, rising behind each wing -------
  const mistHalf = p.mist * 0.95 * k;
  const mistX = 0.42 * span;
  const mistEnd = MELT_TO + 0.06;
  for (const d of sides) {
    fx.volume({
      name: 'mist', material: 'ice', fallback: coldMist,
      at: 0.1, dur: mistEnd - 0.1,
      pos: (u): Vec2 => [d * (mistX + 0.16 * ease.outCubic(u)) + (calm ? 0 : 0.06 * Math.sin(u * 4.6)), 0.98 + 0.5 * ease.outCubic(u)],
      size: (u) => mistHalf * (0.5 + 0.68 * ease.outCubic(Math.min(1, u * 1.7))) * (1 - smooth(0.84, 0.995, u)),
      density: (u) => 1 - smooth(0.86, 0.98, u),
      thickness: 0.72, turbulence: 0.85, flow: 0.5,
      color: 'core', color2: 'accent', color3: 'secondary', glow: soft ? 0.12 : 0,
      p: { age: (u) => u, wisp: 0.55, drift: 0.4 },
    });
  }

  // ---- 3. Shoulder gears: two meshing clockwork wheels at the wing roots --------------------------------
  const spinRate = p.gearTurn * (calm ? 0.35 : 1);
  const gearFrost = (u: number): number => {
    const ut = tOf(u);
    const front = smooth(0.12, Math.min(meltFrom - 0.12, 0.12 + 0.7 * creep), ut);
    return frost * front * (1 - meltAt(ut));
  };
  for (const d of sides) {
    fx.shape(clockGear, {
      name: 'gears', dur: DURATION,
      pos: [d * shoulderX, SHOULDER_Y],
      rot: (u) => -d * (gearPhase + spinRate * tOf(u)),
      size: (u) => gearR * shrinkAt(tOf(u)),
      color: 'secondary', color2: 'primary', color3: 'accent',
      glow: soft ? 0.28 : 0.06,
      p: { teeth: Math.round(p.gearTeeth), spin: 0, frost: gearFrost, phase: 0.31 + d * 0.17 },
    });
  }

  // ---- 4. Wings: the articulated arm spars and fanned feather plates in one mirrored shape ---------------
  fx.shape(clockWings, {
    name: 'wings', dur: DURATION,
    pos: [0, WING_CY],
    size: wingSize,
    color: 'secondary', color2: 'primary', color3: 'accent',
    glow: soft ? 0.26 : 0.05,
    p: { ...wingInputs, phase: wingPhase },
  });

  // ---- 5. Hoarfrost fans sprouting on the arms and glints winking on the outer tips, riding the same frame -
  fx.shape(clockRime, {
    name: 'rime', dur: DURATION,
    pos: [0, WING_CY],
    size: wingSize,
    color: 'core', color2: 'primary', color3: 'accent',
    glow: soft ? 0.5 : 0.12,
    p: { ...wingInputs, phase: rimePhase },
  });

  // ---- 6. Frost motes: a 3D box emission drifting off the wings, pushed by gravity, wind and flow -------
  const emitSpan = Math.min(1.28, 0.55 + creep * 0.48);
  fx.field({
    name: 'motes', sprite: 'mote', at: 0.16, emit: emitSpan,
    count: Math.round(p.motes * fx.intensity),
    life: [0.55, 1.0],
    from3d: { shape: 'box', w: 2.0 * span * 0.92, h: 1.85 * k, d: 0.8, at: [0, SHOULDER_Y + 0.45, 0] },
    dir: Math.PI / 2, spread: 1.45,
    speed: [0.12 * k, 0.82 * k], gravity: 0.34, drag: 1.15,
    flow: { strength: 0.2, scale: 0.65, scroll: 0.9, z: 0.2 },
    size: [0.05 * k, 0.105 * k],
    sizeOver: keys([0, 0.35], [0.16, 1], [0.72, 0.82], [1, 0]),
    alphaOver: keys([0, 0], [0.14, 0.95], [0.72, 0.85], [1, 0]),
    color: ['core', 'primary', 'accent'],
    glow: soft ? 0.55 : 0.15,
  });

  fx.sound('click', { at: 0.05, pitch: 1.25, volume: 0.2 });
  fx.sound('sweep', { at: 0.12, pitch: 1.55, volume: 0.3 });
  fx.sound('sparkle', { at: Math.min(2.35, 0.55 + creep * 0.8), pitch: 1.5, volume: 0.36 });
}

export default defineEffect({
  id: 'ice.frost-clockwork-wings',
  title: 'Frost on clockwork wings',
  category: 'ice',
  use: 'Play on an automaton, statue or enemy whose wings are clockwork as rime creeps from the shoulder gears out to the feather tips and glazes the floor beneath.',
  find: {
    en: ['frost spreading on clockwork wings', 'frost on clockwork wings', 'rime on clockwork wings', 'mechanical wing frost', 'freezing clockwork wings', 'gears and feathers freezing over', 'clockwork wings frozen'],
    zh: ['发条翅膀结霜', '机械翅膀冰霜蔓延', '齿轮翅膀结冰', '霜冻机械翼', '冰霜爬满发条羽翼'],
  },
  events: ['spell.cast'],
  timing: 'once',
  duration: DURATION,
  extent: 3.2,
  center: [0, 0.35],
  extentMax: 4.45,
  kind: 'creep',
  objects: ['wings', 'gears'],
  elemental: true,
  params: {
    wingSpan: { default: 1.75, min: 1.25, max: 2.3, about: 'Reach of each wing arm from its shoulder to the tip, in units.' },
    feathers: { default: 7, min: 4, max: 8, about: 'Articulated feather plates on each wing; rounded to a whole number.' },
    openAngle: { default: 0.92, min: 0.6, max: 1.2, about: 'How far the wings fan open from the folded pose, in radians.' },
    frostReach: { default: 0.78, min: 0.42, max: 1, about: 'Share of the rime front that finally coats each feather and gear; 1 glazes it fully.' },
    creepTime: { default: 1.5, min: 0.9, max: 1.9, about: 'Seconds the frost takes to creep from the shoulder gears out to the feather tips.' },
    gearTeeth: { default: 12, min: 8, max: 16, about: 'Teeth cut into each shoulder gear; rounded to a whole number.' },
    gearTurn: { default: 1.1, min: 0.3, max: 2.2, about: 'Radians per second the meshing shoulder gears turn.' },
    groundRadius: { default: 1.3, min: 0.9, max: 2, about: 'Radius of the frost patch creeping across the floor beneath the wings, in units.' },
    crystals: { default: 12, min: 4, max: 22, about: 'Ice crystals standing up out of the frozen floor; rounded to a whole number.' },
    motes: { default: 46, min: 12, max: 90, about: 'Frost motes drifting off the wings; scaled by intensity.' },
    mist: { default: 0.72, min: 0.25, max: 1.2, about: 'Size and depth of the cold mist bank rising behind the wings.' },
  },
  variants: {
    hoarfrost: {
      about: 'A pale, delicate hoarfrost that clings only to the inner feathers with a small patch of floor frost.',
      colors: ['#e2f6ff', '#8fb6cf', '#ffffff', '#f6fdff'],
      params: { frostReach: 0.5, crystals: 5, motes: 16, mist: 0.3, groundRadius: 1 },
    },
    gale: {
      about: 'A fast freezing gale: wings snap wide, gears race and rime flashes out under thick blowing motes.',
      params: { openAngle: 1.16, creepTime: 0.95, gearTurn: 2.05, motes: 88, mist: 1.15, groundRadius: 1.8 },
      pitch: 1.15,
    },
    brass: {
      about: 'Warm brass clockwork wings with many fine feathers, slow fine gears and a thin precise frost crust.',
      colors: ['#f0ac4f', '#5c2f1f', '#ffe1a0', '#fff7df'],
      params: { feathers: 8, gearTeeth: 16, gearTurn: 0.45, creepTime: 1.8, frostReach: 0.9, groundRadius: 1.05, mist: 0.45, motes: 26 },
      speed: 0.86,
    },
    frozenGuard: {
      about: 'A compact pair of wings glazed in thick rime above a wide ring of standing ice crystals.',
      params: { wingSpan: 1.32, feathers: 5, openAngle: 0.68, frostReach: 0.96, groundRadius: 1.95, crystals: 20, mist: 0.55, motes: 30 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
