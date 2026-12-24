import { clamp01, defineEffect, ease, fade, fall, ramp, TAU } from '../../core/index.ts';
import type { Fx, Vec3 } from '../../core/types.ts';
import { disc, ring } from '../../shapes/basic.ts';
import { insectBody, insectWing } from '../../shapes/insect-wings-takeoff.ts';

type Params = 'size' | 'span' | 'beats' | 'arc' | 'blur' | 'lift' | 'drift' | 'windup' | 'grit' | 'motes';

/** Total play length in seconds. */
const DURATION = 2.1;
/** Play fraction when the climb is done and the insect starts to recede. */
const U_GONE = 0.865;
/** Play fraction at which the insect has shrunk away completely. */
const U_END = 0.975;

function build(fx: Fx<Params>) {
  const { size, span, beats, arc, blur, lift, drift, windup, grit, motes } = fx.p as Record<Params, number>;
  const calm = fx.reduced === true;
  const k = Math.pow(fx.intensity, 0.22);
  const S = size * fx.rand.range(0.95, 1.05) * k;
  const phase0 = fx.rand.range(-0.45, 0.45);
  const sideBias = fx.rand.range(-0.015, 0.015) * S;
  const beatTotal = beats * (calm ? 0.42 : 1);
  const arcAmp = arc * (calm ? 0.82 : 1);
  const uLift = clamp01(windup);

  // Time curves over the play, shared by every layer so the pose and the contact marks stay in step.
  const vanish = (u: number) => 1 - ease.smooth(clamp01((u - U_GONE) / (U_END - U_GONE)));
  const flight = (u: number) => clamp01((u - uLift) / (U_GONE - uLift));
  const climbT = (u: number) => 1 - Math.pow(1 - flight(u), 2.2);
  const q = (u: number) => clamp01(u / 0.97);
  const phase = (u: number) => TAU * beatTotal * Math.pow(q(u), 2.05) + phase0 * 0.6;
  const sweep = (u: number) => arcAmp * Math.cos(phase(u));
  const smear = (u: number) => ease.smooth(clamp01((q(u) - 0.09) / 0.34));
  const dip = (u: number) => 0.07 * S * Math.sin(Math.PI * clamp01(u / Math.max(0.06, uLift)));
  const tuck = (u: number) => ease.smooth(clamp01((flight(u) - 0.02) / 0.24));

  // The insect stands on the ground at the origin and arcs up and to the right, toward the viewer in 3D.
  const pos = (u: number): Vec3 => {
    const f = flight(u);
    const ct = climbT(u);
    const sway = calm ? 0 : 0.028 * S * Math.sin(TAU * 1.15 * f) * Math.sin(Math.PI * f);
    return [
      drift * Math.pow(f, 1.65) + sideBias + sway,
      0.385 * S + lift * ct - dip(u),
      0.42 * S * Math.pow(f, 1.7) * (0.45 + 0.55 * ct),
    ];
  };
  const pitch = (u: number) => {
    const f = flight(u);
    const tremble = calm ? 0 : 0.014 * Math.sin(TAU * 11 * u) * (1 - clamp01(f * 4));
    return -0.035 + 0.34 * Math.sin(Math.PI * clamp01(f * 1.08)) * (calm ? 0.72 : 1) + tremble;
  };
  const hinge = (u: number, side: number): Vec3 => {
    const [x, y, z] = pos(u);
    const a = pitch(u);
    const sh = vanish(u);
    const lx = 0.012 * S * sh;
    const ly = 0.130 * S * sh;
    return [x + lx * Math.cos(a) - ly * Math.sin(a), y + lx * Math.sin(a) + ly * Math.cos(a), z + side * 0.105 * S * sh];
  };
  const wingLength = 0.88 * S * span;

  // Ground contact shadow: shrinks and pulls toward the feet as the insect climbs.
  fx.shape(disc, {
    name: 'shadow', space: 'ground', dur: DURATION, glow: 0,
    pos: (u: number) => [pos(u)[0] * 0.9 + 0.01, 0.0],
    size: [(u: number) => S * (0.60 * (1 - 0.74 * climbT(u)) + 0.03), (u: number) => S * (0.20 * (1 - 0.62 * climbT(u)) + 0.012)],
    color: 'secondary', color2: 'secondary',
    alpha: (u: number) => 0.62 * (1 - 0.9 * climbT(u)) * (1 - ease.smooth(clamp01((u - 0.80) / 0.12))),
    p: { radius: 0.92, hole: -0.1, bloom: 0 },
  });

  // Ring of dust thrown out flat along the floor as the feet shove off.
  fx.shape(ring, {
    name: 'dust', space: 'ground', at: uLift * DURATION + 0.02, dur: 0.5, glow: 0.4,
    pos: [0.02, 0.04], size: 0.66 * S,
    color: 'accent', color2: 'core', alpha: fall(0.22, ease.out),
    p: { radius: ramp(0.12, 0.92, ease.outCubic), width: ramp(0.20, 0.02, ease.outCubic), bloom: 0.9 },
  });

  // Loose dust puffs kicked up off the floor as it pushes off, each fanned out in depth.
  fx.sprites({
    name: 'dust', sprite: 'puff', at: uLift * 0.94 * DURATION, count: Math.round(grit * fx.intensity),
    from: { shape: 'disc', r: 0.12 * S, at: [0.03, 0.12] },
    dir: Math.PI / 2, spread: 2.5, speed: [0.6 * k, 2.2 * k], gravity: 1.8, drag: 1.7,
    life: [0.32, 0.62], size: [0.065 * S, 0.13 * S], sizeOver: (u: number) => 0.58 + 0.42 * (1 - u) ** 0.65,
    alphaOver: fade(0.05, 0.30), color: ['primary', 'secondary', 'accent'], glow: 0.2,
    depthOffset: (p) => (p.r[3] - 0.5) * 0.7 * S * (0.25 + 0.75 * p.u),
  });

  // Far wing, hinged behind the thorax and turned away from the near side.
  fx.shape(insectWing, {
    name: 'wings', dur: DURATION, glow: 0.35,
    pos: (u: number) => hinge(u, -1), facing: [-0.42, 0.10, 0.90], rot: (u: number) => 1.46 + pitch(u) + 0.05,
    size: (u: number) => (wingLength * 0.94 * vanish(u)) / 0.9,
    color: 'secondary', color2: 'primary', color3: 'core',
    p: {
      sweep: (u: number) => sweep(u), fan: (u: number) => Math.min(1.45, arcAmp * blur * smear(u)),
      smear: (u: number) => smear(u), length: 0.9, chord: 0.21, bend: 0.08,
    },
  });

  // The insect body upright in the scene at the centre plane.
  fx.shape(insectBody, {
    name: 'body', dur: DURATION, glow: 0.08, facing: 'upright',
    pos: (u: number) => pos(u), rot: (u: number) => pitch(u),
    size: [(u: number) => 0.52 * S * vanish(u), (u: number) => 0.42 * S * vanish(u) * (1 - dip(u) / S)],
    color: 'primary', color2: 'secondary', color3: 'accent',
    p: { tuck: (u: number) => tuck(u) },
  });

  // Near wing in front of the thorax, turned toward the viewer.
  fx.shape(insectWing, {
    name: 'wings', dur: DURATION, glow: 0.40,
    pos: (u: number) => hinge(u, 1), facing: [0.42, 0.10, 0.90], rot: (u: number) => 1.46 + pitch(u) - 0.03,
    size: (u: number) => (wingLength * vanish(u)) / 0.9,
    color: 'accent', color2: 'primary', color3: 'core',
    p: {
      sweep: (u: number) => sweep(u), fan: (u: number) => Math.min(1.45, arcAmp * blur * smear(u)),
      smear: (u: number) => smear(u), length: 0.9, chord: 0.21, bend: 0.08,
    },
  });

  // Loose motes lifted into the air in the downwash, spread through a 3D volume around the launch spot.
  fx.field({
    name: 'motes', sprite: 'mote', at: 0.86 * uLift * DURATION, count: Math.round(motes * fx.intensity),
    life: [0.5, 0.9], speed: [0.2 * k, 0.9 * k], gravity: -0.32, drag: 1.1, dragZ: 1.0,
    from3d: { shape: 'sphere', r: 0.40 * S, at: [0.04, 0.34 * S, 0.02] },
    flow: { strength: 0.22, scale: 0.55, scroll: 0.8, z: 0.16 },
    size: [0.03 * S, 0.065 * S], sizeOver: (u: number) => 0.4 + 0.6 * Math.sin(Math.PI * clamp01(u)),
    alphaOver: fade(0.10, 0.35), color: ['core', 'accent', 'primary'], glow: 1,
  });

  fx.sound('whoosh', { at: 0.09 * DURATION, pitch: 1.7, volume: 0.14 });
  fx.sound('whoosh', { at: uLift * DURATION, pitch: 1.15, volume: 0.32 });
  fx.signal('takeoff', uLift * DURATION);
}

export default defineEffect({
  id: 'nature.insect-wings-takeoff',
  title: 'Blurred insect wings at takeoff',
  category: 'nature',
  use: 'Place on the ground where a small fly-like insect rests, as its wingbeats accelerate into a blur and it kicks off into the air.',
  find: {
    en: ['blurred insect wings at takeoff', 'fly lifting off', 'wingbeat blur', 'bug launching into flight', 'insect takeoff dust', 'moth flurry lift-off'],
    zh: ['昆虫振翅起飞', '翅膀模糊起飞', '飞虫突然起飞', '振翅残影', '昆虫起飞扬尘'],
  },
  events: ['jump'],
  timing: 'once',
  duration: DURATION,
  center: [0.24, 1.14],
  extent: 1.82,
  extentMax: 2.6,
  kind: 'figure',
  objects: ['body', 'wings'],
  elemental: true,
  params: {
    size: { default: 1, min: 0.76, max: 1.2, about: 'Overall scale of the insect and its wing fan.' },
    span: { default: 1, min: 0.72, max: 1.2, about: 'Reach of each wing from its hinge on the thorax.' },
    beats: { default: 7, min: 4, max: 10, about: 'Number of wing strokes as the beat accelerates into the blur.' },
    arc: { default: 0.8, min: 0.55, max: 1.02, about: 'Half-angle of the wingbeat arc in radians.' },
    blur: { default: 1, min: 0.45, max: 1.5, about: 'Spread of the wing smear relative to the beat arc.' },
    lift: { default: 1.45, min: 0.85, max: 1.7, about: 'Height climbed after leaving the ground.' },
    drift: { default: 0.7, min: 0.15, max: 1.05, about: 'Sideways travel to the right during the climb.' },
    windup: { default: 0.24, min: 0.14, max: 0.38, about: 'Share of the play spent perched before it lifts off.' },
    grit: { default: 22, min: 5, max: 36, about: 'Loose dust puffs kicked up from the ground at takeoff.' },
    motes: { default: 16, min: 5, max: 34, about: 'Tiny motes shaken into the air around the launch.' },
  },
  variants: {
    moth: {
      about: 'A pale, broad-winged moth flaps slowly and rises on a wide, soft blur.',
      colors: ['#ffe9b8', '#7a4a24', '#ffc454'], speed: 0.88,
      params: { span: 1.2, beats: 4.4, arc: 0.95, blur: 1.35, lift: 1.25, drift: 0.45, windup: 0.3, grit: 24, motes: 24 },
    },
    midge: {
      about: 'A tiny midge whips its narrow wings to a tight blur and darts off quickly.',
      colors: ['#a6ffe8', '#135e66', '#37d9c4'], speed: 1.12,
      params: { size: 0.78, span: 0.86, beats: 9.4, arc: 0.66, blur: 0.78, lift: 0.95, drift: 1.05, windup: 0.16, grit: 9, motes: 10 },
    },
    bumble: {
      about: 'A heavy, round-bodied insect beats broad wings into a low dusty blur before lumbering up.',
      colors: ['#ffd23f', '#4a2340', '#fff0a8'],
      params: { size: 1.2, span: 1.1, beats: 5.2, arc: 0.9, blur: 1.2, lift: 1.7, drift: 0.28, windup: 0.34, grit: 32, motes: 26 },
    },
  },
  build,
  reduced: build,
});
