import { clamp01, defineEffect, ease } from '../../core/index.ts';
import { lizardHead } from '../../shapes/lizard-head.ts';

type Controls = 'size' | 'bob' | 'pitch' | 'copies' | 'lag' | 'fade' | 'crest' | 'jaw' | 'motes' | 'spread';
type LizardBuilder = Parameters<Parameters<typeof defineEffect>[0]['build']>[0];

const DURATION = 1.2;
// The neck hinge sits low and to the left of the head's middle, in the shape's own coordinates.
const PIVOT_X = -0.55;
const PIVOT_Y = -0.42;

interface Pose {
  x: number;
  y: number;
  angle: number;
}

/** The head's nod: a quick dip, a rebound past rest, then a settle. Zero at the ends. */
function nodAt(t: number, skew: number): number {
  const x = Math.max(0, t) * skew;
  if (x <= 0.16) return -ease.outCubic(clamp01(x / 0.16));
  if (x <= 0.37) return -1 + 1.58 * ease.outCubic((x - 0.16) / 0.21);
  if (x <= 0.80) return 0.58 * (1 - ease.inOut((x - 0.37) / 0.43));
  return 0;
}

/** Appears quickly, holds while the nod plays, then melts away evenly. */
function envelope(t: number): number {
  const inn = ease.outCubic(clamp01(t / 0.11));
  const p = clamp01((t - 0.86) / 0.27);
  return inn * (1 - p) * (1 - p);
}

/** The quad centre and rotation that turn the head about the neck hinge for the nod at time t. */
function poseAt(t: number, size: number, bob: number, pitch: number, tilt: number, skew: number): Pose {
  const n = nodAt(t, skew);
  const angle = tilt + pitch * n;
  const px = PIVOT_X * size;
  const py = PIVOT_Y * size;
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  return { x: px - (c * px - s * py), y: py - (s * px + c * py) + bob * n, angle };
}

function posOf(p: Pose): readonly [number, number] {
  return [p.x, p.y];
}

/** Where the snout tip is in the effect, so the flecks come off it. */
function snoutAt(t: number, size: number, bob: number, pitch: number, tilt: number, skew: number): readonly [number, number] {
  const p = poseAt(t, size, bob, pitch, tilt, skew);
  const c = Math.cos(p.angle);
  const s = Math.sin(p.angle);
  const lx = 0.86 * size;
  const ly = -0.10 * size;
  return [p.x + c * lx - s * ly, p.y + s * lx + c * ly];
}

function lizard(fx: LizardBuilder, calm: boolean) {
  const { size, bob, pitch, copies, lag, fade, crest, jaw, motes, spread } = fx.p as Record<Controls, number>;
  const tilt = fx.rand.range(-0.11, 0.11);
  const skew = fx.rand.range(0.93, 1.07);
  const crestScale = crest * fx.rand.range(0.92, 1.08);
  const amp = calm ? 0.34 : Math.sqrt(fx.intensity);
  const bobA = bob * amp;
  const pitchA = pitch * amp;
  const total = Math.max(2, Math.round(copies));
  const count = calm ? Math.max(2, Math.min(total, 3)) : total;
  const alpha = (u: number) => envelope(u * DURATION);
  const jawAt = (delay: number) => (u: number) => jaw * clamp01(-nodAt(u * DURATION - delay, skew));
  const poseAt0 = (u: number) => poseAt(u * DURATION, size, bobA, pitchA, tilt, skew);

  // Fading copies trail the nod: each sits at the pose the head held a little earlier and fades with its distance.
  for (let j = count; j >= 1; j--) {
    const delay = j * lag;
    const decay = 1 - 0.55 * ((j - 1) / Math.max(1, count - 1));
    const strength = fade * decay;
    const pose = (u: number) => poseAt(u * DURATION - delay, size, bobA, pitchA, tilt, skew);
    fx.shape(lizardHead, {
      name: 'echoes',
      pos: (u: number) => posOf(pose(u)),
      rot: (u: number) => pose(u).angle,
      size,
      color: 'accent', color2: 'secondary', color3: 'core',
      alpha: (u: number) => strength * alpha(u),
      glow: 0.5,
      p: { piece: 3, crest: crestScale, jaw: jawAt(delay) },
    });
  }

  // The solid head: crest spines behind the skull, then the head, then the eye on top.
  const frame = {
    pos: (u: number) => posOf(poseAt0(u)),
    rot: (u: number) => poseAt0(u).angle,
    size,
    alpha,
  };
  fx.shape(lizardHead, {
    ...frame, name: 'head',
    color: 'accent', color2: 'secondary', color3: 'core',
    glow: 0.2,
    p: { piece: 1, crest: crestScale, jaw: 0 },
  });
  fx.shape(lizardHead, {
    ...frame, name: 'head',
    color: 'primary', color2: 'secondary', color3: 'accent',
    glow: 0.14,
    p: { piece: 0, jaw: jawAt(0), crest: crestScale },
  });
  fx.shape(lizardHead, {
    ...frame, name: 'head',
    color: 'core', color2: 'accent', color3: 'primary',
    glow: 0.55,
    p: { piece: 2, crest: crestScale, jaw: 0 },
  });

  // Loose scale flecks flicked off the snout when the nod hits the bottom.
  const dipAt = 0.16 / skew;
  const snout = snoutAt(dipAt, size, bobA, pitchA, tilt, skew);
  fx.sprites({
    name: 'motes',
    sprite: 'mote',
    count: Math.round(motes * fx.intensity),
    at: dipAt,
    emit: 0.05,
    life: [0.22, 0.46],
    from: { shape: 'disc', r: 0.10 * size, at: snout },
    dir: calm ? 0.55 : 0.2,
    spread,
    speed: [0.55, 1.55],
    gravity: 3.4,
    drag: 1.3,
    size: [0.045, 0.08],
    sizeOver: (u: number) => 1 - 0.85 * u,
    alphaOver: (u: number) => Math.min(1, 12 * u) * (1 - u) * (1 - u),
    color: ['core', 'accent', 'primary'],
    glow: 0.55,
  });

  fx.sound('hiss', { at: 0.04, volume: 0.42, pitch: 1.06 });
  fx.sound('whoosh', { at: dipAt, volume: 0.34, pitch: 1.3 });
}

export default defineEffect({
  id: 'nature.lizard-head-bob',
  title: 'Lizard head bob afterimage',
  category: 'nature',
  use: 'Play at the head of a lizard or other reptile when it snaps a quick nod, leaving fading copies trailing behind the motion.',
  find: {
    en: ['lizard head bob afterimage', 'reptile head nod', 'lizard nod echo', 'gecko head bob', 'lizard afterimage', 'reptile head gesture', 'chameleon nod', 'iguana head bob'],
    zh: ['蜥蜴点头残影', '爬行动物头部晃动', '蜥蜴点头重影', '壁虎抬头', '爬行动物残影', '变色龙点头'],
  },
  events: ['spawn', 'enemy.alert'],
  timing: 'once',
  duration: DURATION,
  extent: 1.25,
  extentMax: 2.5,
  center: [0, -0.08],
  kind: 'echo',
  objects: ['head'],
  params: {
    size: { default: 0.72, min: 0.5, max: 0.98, about: 'Half-width of the lizard head in units.' },
    bob: { default: 0.38, min: 0.16, max: 0.62, about: 'Vertical travel of the nod in units.' },
    pitch: { default: 0.42, min: 0.14, max: 0.72, about: 'How far the snout tips up and down during the nod, in radians.' },
    copies: { default: 4, min: 2, max: 7, about: 'Number of fading afterimage copies trailing the head.' },
    lag: { default: 0.062, min: 0.032, max: 0.105, about: 'Seconds each afterimage trails behind the head.' },
    fade: { default: 0.62, min: 0.34, max: 0.92, about: 'Strength of the nearest afterimage before the copies dwindle.' },
    crest: { default: 1, min: 0.4, max: 1.5, about: 'Length of the dorsal crest spines.' },
    jaw: { default: 0.35, min: 0, max: 1, about: 'How far the mouth opens at the bottom of the nod; 0 for a closed mouth.' },
    motes: { default: 10, min: 0, max: 24, about: 'Number of loose scale flecks flicked off by the snap; 0 for none.' },
    spread: { default: 0.85, min: 0.3, max: 1.5, about: 'Angle of the fan the flecks scatter through, in radians.' },
  },
  variants: {
    strike: {
      about: 'A sharp spring-green snap with a tall crest and a tight trio of bright echoes.',
      colors: ['#8fe04a', '#1f7a3c', '#ffef5c'],
      params: { bob: 0.5, pitch: 0.62, copies: 3, lag: 0.055, crest: 1.25, jaw: 0.7, motes: 16 },
      speed: 1.25,
    },
    heavy: {
      about: 'A slow, broad nod from a large sunset-coloured lizard with long trailing echoes.',
      colors: ['#ff9b3d', '#7a2d1f', '#ffe45c'],
      params: { size: 0.86, bob: 0.46, pitch: 0.3, copies: 6, lag: 0.09, fade: 0.55, crest: 1.45, jaw: 0.25, motes: 6 },
      speed: 0.72,
    },
    mini: {
      about: 'A tiny fast pale-blue flick with a short crest for small critters.',
      colors: ['#59d8ff', '#2546b8', '#ff8ae0'],
      scale: 0.62,
      speed: 1.35,
      params: { copies: 3, lag: 0.04, bob: 0.3, pitch: 0.5, crest: 0.7, motes: 4 },
    },
  },
  build(fx) { lizard(fx, false); },
  reduced(fx) { lizard(fx, true); },
});
