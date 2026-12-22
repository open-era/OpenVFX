import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx, Vec3 } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { headBeam, headLamp, headlightHead, headlightOwl, headlightWing, headPool } from '../../shapes/owl-headlight-takeoff.ts';

type Param = 'size' | 'span' | 'beats' | 'climb' | 'reach' | 'windup' | 'beamWidth' | 'motes' | 'feathers';

const DURATION = 2.9;
const PERCH = 0.66;
const LAMP_X = -2.6;
const LAMP_Z = 0.55;
const LAMP_Y = 0.42;
const BEAM_CX = LAMP_X + 2.05;
const BEAM_CY = 1.50;
const BEAM_HH = 1.35;
const POOL_CX = -0.50;
const POST_PROFILE: [number, number][] = [
  [0.17, 0], [0.16, 0.05], [0.125, 0.12], [0.12, 0.52], [0.14, 0.57], [0.165, 0.62], [0.15, 0.655], [0, 0.66],
];

function build(fx: Fx<Param>, calmInput: boolean) {
  const { size, span, beats, climb, reach, windup, beamWidth, motes, feathers } = fx.p as Record<Param, number>;
  const calm = calmInput || fx.reduced;
  const soft = fx.look.edge > 0.2;
  const s = size * Math.pow(fx.intensity, 0.18);
  const seed = fx.rand.range(0.86, 1.14);

  const rot = (dx: number, dy: number, a: number): [number, number] => [
    dx * Math.cos(a) - dy * Math.sin(a), dx * Math.sin(a) + dy * Math.cos(a),
  ];
  const f = (u: number) => clamp01((u - windup) / (1 - windup));
  const dep = (u: number) => 1 - ease.smooth(clamp01((u - 0.84) / 0.115));
  const spreadT = (u: number) => ease.smooth(clamp01((u - windup * 0.30) / (windup * 0.78 + 0.07)));
  const crouch = (u: number) => (u < windup ? Math.pow(Math.sin(Math.PI * clamp01(u / windup)), 0.7) : 0);
  const look = (u: number) =>
    ease.smooth(clamp01(u / (windup * 0.55))) * (1 - ease.smooth(clamp01((u - windup * 0.85) / (windup * 0.30 + 0.05))));
  const flapAmp = (u: number) => clamp01(f(u) * 5) * (calm ? 0.22 : 1);
  const flap = (u: number) => Math.cos(TAU * beats * f(u));
  const wingBob = (u: number) => (1 - flap(u)) * flapAmp(u);
  const travel = calm ? 0.55 : 1;
  const climbK = calm ? 0.6 : 1;

  // ---- Flight path through space: up first, then across to the right and forward toward the beams.
  const bx = (u: number) => reach * travel * Math.pow(f(u), 1.35);
  const by = (u: number) =>
    PERCH + 0.575 * s + climb * climbK * (1 - Math.pow(1 - f(u), 1.7)) + 0.05 * s * wingBob(u);
  const bz = (u: number) => 0.85 * s * travel * (1 - Math.pow(1 - f(u), 1.5));
  const bodyRot = (u: number) => -0.26 * ease.smooth(clamp01((f(u) - 0.04) / 0.42));
  const legs = (u: number) => 1 - 0.82 * ease.smooth(clamp01((f(u) - 0.06) / 0.28));
  const open = (u: number) => 0.08 + 0.92 * spreadT(u);
  const tail = (u: number) => 0.35 + 0.55 * spreadT(u);
  const wRot = (u: number, side: number) => side * (0.22 * spreadT(u) + 0.62 * flap(u) * flapAmp(u));
  const wBeat = (u: number) => -Math.sin(TAU * beats * f(u)) * clamp01(f(u) * 5) * (calm ? 0.25 : 1);
  const ws = (u: number) => 0.68 * s * span * dep(u);

  const wingAt = (u: number, side: number): { pos: Vec3; angle: number; w: number } => {
    const r = bodyRot(u);
    const c = crouch(u);
    const [sx, sy] = rot(side * 0.27 * s, (0.10 - 0.088 * c) * s, r);
    const angle = wRot(u, side);
    const w = ws(u);
    const [cx, cy] = rot(0.5 * side * w, -0.06 * w, angle);
    const sweepZ = 0.09 * s * wingBob(u) * (calm ? 0.5 : 1);
    return {
      pos: [bx(u) + sx + cx, by(u) + sy + cy, bz(u) + side * 0.24 * s + sweepZ],
      angle, w,
    };
  };
  const headAt = (u: number): Vec3 => {
    const r = bodyRot(u);
    const c = crouch(u);
    const [ox, oy] = rot(0.03 * s, (0.48 - 0.088 * c) * s, r);
    return [bx(u) + ox, by(u) + oy, bz(u) + 0.15 * s];
  };

  // ---- 1. The wooden perch: a short weathered post standing on the floor.
  fx.mesh({
    name: 'perch', geometry: { kind: 'lathe', profile: POST_PROFILE, segments: 14 },
    size: keys([0, 1], [0.84, 1], [0.95, 0]), pos: [0, 0, 0], color: 'secondary', color2: 'primary', color3: 'accent',
    rim: 0.55, emissive: 0.08, fallback: 'none',
  });

  // ---- 2. The two headlight cones, at separate depths so they read as a pair in space.
  const beamAlpha = keys([0, 0], [0.05, 1], [0.86, 1], [0.96, 0]);
  const beamFold = keys([0, 0.55], [0.08, 1], [0.84, 1], [0.94, 0.1]);
  const beamPower = keys([0, 0.35], [0.08, 1], [0.85, 1], [0.96, 0]);
  const lampAlpha = keys([0, 0], [0.04, 1], [0.88, 1], [0.96, 0]);
  const lampFlare = keys([0, 0.5], [0.08, 1], [0.86, 1], [0.95, 0.25]);
  const poolAlpha = keys([0, 0], [0.06, 1], [0.86, 1], [0.96, 0]);
  for (const side of [-1, 1]) {
    fx.shape(headBeam, {
      name: 'beams', dur: DURATION, pos: [BEAM_CX, BEAM_CY, side * LAMP_Z], facing: 'upright',
      size: [2.05, BEAM_HH], color: 'primary', color2: 'secondary', color3: 'core', glow: 0.55,
      alpha: beamAlpha,
      p: { aperture: 0.03, width: 0.42 * beamWidth, rise: 1.02, drop: -0.80, fold: beamFold, power: beamPower },
    });
  }
  for (const side of [-1, 1]) {
    fx.shape(headLamp, {
      name: 'lamps', dur: DURATION, pos: [LAMP_X, LAMP_Y, side * LAMP_Z], facing: 'upright',
      size: [0.52, 0.52], color: 'primary', color2: 'accent', color3: 'core', glow: 0.85,
      alpha: lampAlpha, p: { flare: lampFlare, power: 1 },
    });
  }

  // ---- 3. Light spread across the ground in front of the lamps.
  fx.shape(headPool, {
    name: 'pools', dur: DURATION, space: 'ground', pos: [POOL_CX, 0, 0.004], size: [2.45, 1.15],
    color: 'primary', color2: 'accent', color3: 'core', glow: 0.35, alpha: poolAlpha, p: { spread: 1 },
  });

  // ---- 4. The owl's ground shadow, cast away from the lamps and shrinking as it climbs.
  const shadowAlpha = keys([0, 0], [0.06, 0.6], [0.86, 0.46], [0.95, 0]);
  const shadowLift = (u: number) => 1 - 0.35 * clamp01(f(u));
  fx.shape(disc, {
    name: 'shadow', dur: DURATION, space: 'ground',
    pos: (u: number): Vec3 => [bx(u) * 0.92, bz(u) * 0.92, 0.008],
    size: [(u: number) => 0.46 * s * shadowLift(u) * dep(u), (u: number) => 0.28 * s * shadowLift(u) * dep(u)],
    color: 'secondary', color2: 'dark', glow: 0, alpha: shadowAlpha, p: { radius: 0.82, hole: -0.1, bloom: 0.6 },
  });

  // ---- 5. The owl itself: four drawn cards at distinct depths (far wing, body, head, near wing).
  for (const side of [-1, 1]) {
    if (side === 1) {
      fx.shape(headlightOwl, {
        name: 'owl', dur: DURATION, facing: 'upright',
        pos: (u: number): Vec3 => [bx(u), by(u), bz(u)],
        rot: bodyRot,
        size: [(u: number) => 0.80 * s * dep(u), (u: number) => 0.68 * s * dep(u)],
        color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
        p: { crouch, legs, tail },
      });
      fx.shape(headlightHead, {
        name: 'owl', dur: DURATION, facing: 'upright',
        pos: headAt,
        rot: (u: number) => bodyRot(u) * 0.55,
        size: [(u: number) => 0.42 * s * dep(u), (u: number) => 0.42 * s * dep(u)],
        color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
        p: { turn: (u: number) => -0.95 * look(u) * seed, tufts: (u: number) => 0.96 + 0.08 * spreadT(u) },
      });
    }
    fx.shape(headlightWing, {
      name: 'owl', dur: DURATION, facing: 'upright',
      pos: (u: number) => wingAt(u, side).pos,
      rot: (u: number) => wingAt(u, side).angle,
      size: (u: number) => wingAt(u, side).w,
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      p: { side, open, beat: wBeat, spread: 1 },
    });
  }

  // ---- 6. Dust kicked off the perch and hanging in the shafts of light.
  const takeoff = windup * DURATION;
  fx.field({
    name: 'dust', sprite: 'mote', at: takeoff, emit: 0.16,
    count: Math.round(motes * fx.intensity * (calm ? 0.6 : 1)), life: [0.55, 1.15],
    from3d: { shape: 'sphere', at: [0, PERCH + 0.06, 0], r: 0.26 * s },
    speed: calm ? [0.2, 0.7] : [0.5, 1.9], gravity: 1.5, drag: 1.5,
    flow: { strength: 0.25, z: 0.1, scale: 0.5, scroll: 1.2 },
    size: [0.03 * s, 0.07 * s], sizeOver: (u: number) => 1 - u * u, alphaOver: keys([0, 0.08], [0.85, 0.4], [1, 0]),
    color: ['core', 'accent', 'primary'], glow: 0.8,
  });
  fx.field({
    name: 'dust', sprite: 'mote', at: 0, emit: 1.25,
    count: Math.round(motes * 0.9 * fx.intensity), life: [0.7, 1.35],
    from3d: { shape: 'box', at: [-0.55, 1.15, 0], w: 3.6, h: 1.35, d: 1.5 },
    speed: [0.04, 0.22], gravity: 0.25, drag: 0.6,
    flow: { strength: 0.22, z: 0.12, scale: 0.55, scroll: 0.9 },
    size: [0.022 * s, 0.052 * s], sizeOver: keys([0, 0.5], [0.15, 1], [1, 0.75]),
    alphaOver: keys([0, 0.2], [0.78, 0.7], [1, 0]), color: ['core', 'accent', 'primary'], glow: 0.85,
  });

  // ---- 7. Loose down feathers shaken off as the wings open.
  fx.sprites({
    name: 'feathers', sprite: 'shard', at: takeoff,
    count: Math.round(feathers * fx.intensity),
    from: { shape: 'disc', at: [0, PERCH + 0.16], r: 0.26 * s },
    speed: calm ? [0.25, 0.7] : [0.7, 1.9], gravity: 1.5, drag: 1.5,
    life: [0.8, 1.5], size: [0.05 * s, 0.09 * s], aspect: [0.5, 0.85], spin: [-5, 5],
    wobble: { amp: 0.18, freq: 2.4 },
    sizeOver: keys([0, 0.5], [0.1, 1], [1, 0.72]), alphaOver: keys([0, 0.06], [0.7, 0.7], [1, 0]),
    color: ['core', 'primary', 'secondary'], glow: 0.15,
    depthOffset: (p) => (p.r[3] - 0.5) * 0.9 * p.u * s,
  });

  // ---- 8. The twin headlights throw real light onto the post, owl and ground.
  fx.light({
    name: 'beams', at: 0, dur: DURATION, pos: [LAMP_X + 1.2, LAMP_Y + 0.55, 0.35],
    color: 'accent', intensity: keys([0, 0], [0.08, 1.1], [0.85, 0.9], [0.96, 0]),
    radius: 4.2,
  });

  fx.sound('sweep', { at: 0, volume: 0.22, pitch: 0.62 });
  fx.sound('whoosh', { at: takeoff, volume: 0.4, pitch: 1.25 * (calm ? 0.85 : 1) });
  fx.sound('wind', { at: takeoff + 0.45, volume: 0.2, pitch: 1.3 });
  if (!soft) fx.sound('sparkle', { at: takeoff + 0.05, volume: 0.12, pitch: 1.5 });
}

export default defineEffect({
  id: 'nature.owl-headlight-takeoff',
  title: 'Owl taking flight in headlights',
  category: 'nature',
  use: 'Place at a perched owl on a low post beside a road when twin headlights catch it and it launches off into the night.',
  find: {
    en: [
      'owl taking flight in headlights',
      'perched owl launches off a post into car lights',
      'owl startles off a fence post in beams',
      'night owl lifting off in headlight beams',
      'owl taking off in twin headlights',
    ],
    zh: ['车灯下起飞的猫头鹰', '被车灯照到的猫头鹰飞起', '猫头鹰从木桩上起飞', '夜幕车灯里的猫头鹰', '受惊起飞的猫头鹰'],
  },
  events: ['spawn', 'jump'],
  timing: 'once',
  duration: DURATION,
  center: [-0.15, 1.95],
  extent: 3.05,
  extentMax: 3.1,
  kind: 'figure',
  objects: ['perch', 'owl'],
  elemental: true,
  params: {
    size: { default: 1, min: 0.8, max: 1.2, about: 'Scale of the owl relative to the perch.' },
    span: { default: 1, min: 0.75, max: 1.25, about: 'Wing length relative to the body when spread.' },
    beats: { default: 2.3, min: 1.2, max: 3.8, about: 'Wing strokes during the climb.' },
    climb: { default: 1.65, min: 1.0, max: 2.1, about: 'Height the owl gains above its perch.' },
    reach: { default: 1.45, min: 0.6, max: 1.9, about: 'Distance the owl flies to the right.' },
    windup: { default: 0.27, min: 0.18, max: 0.38, about: 'Fraction of the play spent crouching and looking before the leap.' },
    beamWidth: { default: 1, min: 0.65, max: 1.3, about: 'Widening of the twin headlight cones.' },
    motes: { default: 24, min: 8, max: 46, about: 'Dust motes kicked up and hanging in the beams.' },
    feathers: { default: 10, min: 3, max: 20, about: 'Loose down feathers shaken off at takeoff.' },
  },
  variants: {
    snowy: {
      about: 'A pale snowy owl glides up on broad wings through cold blue-white beams.',
      colors: ['#9fc7ef', '#2d4566', '#e6f6ff', '#ffffff'],
      speed: 0.9,
      params: { size: 1.08, span: 1.18, beats: 1.8, climb: 1.85 },
    },
    fogBank: {
      about: 'Wide foggy amber beams fill with motes as a slow owl labors upward.',
      colors: ['#ffd77a', '#9a5a2e', '#fff0c2', '#ffffff'],
      speed: 0.85,
      params: { beamWidth: 1.28, motes: 44, feathers: 6, climb: 1.45 },
    },
    swift: {
      about: 'The owl springs away in a fast low dart with a burst of feathers.',
      speed: 1.25,
      params: { windup: 0.19, reach: 1.88, climb: 1.2, beats: 3.5, feathers: 18, motes: 12 },
    },
  },
  build(fx) { build(fx, false); },
  reduced(fx) { build(fx, true); },
});
