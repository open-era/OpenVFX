import { clamp01, defineEffect, ease, fade, keys, ramp } from '../../core/index.ts';
import type { Fx, Vec3 } from '../../core/index.ts';
import { puddleMirror, puddlePool, puddleRings } from '../../shapes/puddle-reflection-focus.ts';

const DURATION = 3;
/** Puddle half-depth over half-width: a shallow oval lying on the ground. */
const DEPTH = 0.78;
/** Lantern x across the puddle in half-widths: it stands in the left half of the water. */
const LAMP_X = -0.45;
/** Height of the lamp head mesh above the post foot, in fractions of the lantern height. */
const HEAD_Y = 0.73;

/** Stout turned post: a wide plinth, a tapered shaft and a collar under the lamp. [radius, height] in lantern heights. */
const POST_PROFILE: readonly (readonly [number, number])[] = [
  [0.16, 0.0], [0.15, 0.02], [0.11, 0.05], [0.085, 0.14], [0.072, 0.42],
  [0.078, 0.64], [0.105, 0.69], [0.105, 0.73], [0.075, 0.742],
];
/** The lamp head: a rounded glowing housing narrowing into a small roof. [radius, height] in lantern heights. */
const HEAD_PROFILE: readonly (readonly [number, number])[] = [
  [0.09, 0.0], [0.17, 0.03], [0.215, 0.11], [0.20, 0.20], [0.135, 0.265], [0.06, 0.30], [0.0, 0.315],
];

type Controls = 'radius' | 'height' | 'focusTime' | 'hold' | 'blur' | 'wobble' | 'waves' | 'streak' | 'glints';

function stage(fx: Fx<Controls>, calm: boolean): void {
  const { radius, height, focusTime, hold, blur, wobble, waves, streak, glints } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const Rw = radius * k;
  const D = Rw * DEPTH;
  const H = height * k;
  const lx = LAMP_X * Rw;
  const soft = fx.look.edge > 0.2;
  const tFocus = Math.max(0.3, Math.min(focusTime, DURATION - 0.7));
  const tClose = Math.min(DURATION - 0.32, tFocus + hold);
  const closeSpan = Math.max(0.2, DURATION - tClose);
  const focusAt = (t: number): number => ease.smooth(clamp01(t / tFocus));
  // The whole picture closes together: puddle, reflection, rings and lantern shrink away as one.
  const shrinkAt = (u: number): number => 1 - ease.inCubic(clamp01((u * DURATION - tClose) / closeSpan));
  const focusU = (u: number): number => focusAt(u * DURATION);
  const sizeX = (u: number): number => Rw * shrinkAt(u);
  const sizeY = (u: number): number => D * shrinkAt(u);
  const Lw = Math.min(0.52, (0.8 * H) / Math.max(0.5, Rw));
  const roll = calm ? 0.35 : 1;

  // The wet puddle on the ground: dark water calming as the reflection settles.
  fx.shape(puddlePool, {
    name: 'puddle', space: 'ground', size: [sizeX, sizeY],
    color: 'secondary', color2: 'primary', color3: 'accent', glow: soft ? 0.08 : 0,
    p: { focus: focusU, waves, wobble: wobble * roll },
  });

  // The inverted lamp and its glow in the puddle, smeared and wavy at first and then sharp.
  fx.shape(puddleMirror, {
    name: 'reflection', space: 'ground', size: [sizeX, sizeY],
    color: 'core', color2: 'primary', color3: 'accent', glow: soft ? 0.5 : 0,
    p: { focus: focusU, blur, wobble: wobble * roll, waves, len: Lw, lampX: LAMP_X, streak },
  });

  // Rings spreading over the water from the foot of the lamp, damping out as it focuses.
  fx.shape(puddleRings, {
    name: 'ripples', space: 'ground', size: [sizeX, sizeY],
    color: 'core', color2: 'primary', color3: 'accent', glow: soft ? 0.3 : 0,
    p: {
      radius: ramp(0.22, 0.88, ease.outCubic), width: ramp(0.065, 0.008),
      focus: focusU, cx: LAMP_X, cy: 0,
    },
  });

  // The standing lantern whose light the puddle mirrors: a turned post and a glowing lamp head.
  fx.mesh({
    name: 'lantern', geometry: { kind: 'lathe', profile: POST_PROFILE, segments: 14 },
    size: (u: number) => H * shrinkAt(u),
    pos: (u: number): Vec3 => [lx * shrinkAt(u), 0, 0],
    color: 'secondary', color2: 'primary', color3: 'accent',
    rim: 0.55, emissive: 0.18, fallback: 'none',
  });
  fx.mesh({
    name: 'lantern', geometry: { kind: 'lathe', profile: HEAD_PROFILE, segments: 14 },
    size: (u: number) => H * shrinkAt(u),
    pos: (u: number): Vec3 => [lx * shrinkAt(u), 0, HEAD_Y * H * shrinkAt(u)],
    color: 'core', color2: 'accent', color3: 'primary',
    rim: 0.85, emissive: 0.85, fallback: 'none',
  });
  fx.light({
    name: 'lantern', color: 'core', radius: 2.4 * k, pos: [lx, (HEAD_Y + 0.12) * H, 0],
    intensity: (u: number) => 1.1 * shrinkAt(u) * (0.75 + 0.25 * focusU(u)),
  });

  // Small motes of light lifting off the water as the reflection comes into focus.
  const count = Math.max(1, Math.round(glints * fx.intensity));
  const span = Math.min(1.0, tFocus * 0.8);
  const emitAt = Math.max(0.05, tFocus * 0.12);
  fx.field({
    name: 'glints', sprite: 'mote', space: 'ground', at: emitAt, emit: span, count, life: [0.55, 0.95],
    from: { shape: 'disc', r: Rw * 0.52, at: [lx * 0.55, 0] },
    from3d: { shape: 'box', w: Rw * 1.05, h: D * 1.05, d: 0.06, at: [lx * 0.55, 0, 0.04] },
    dir: Math.PI / 2, spread: 0.9, tilt: 1.15, speed: [0.12 * k, 0.42 * k],
    drag: 1.4, dragZ: 1.0, gravity: -0.28, gravityZ: -0.34,
    size: [0.04 * k, 0.085 * k],
    sizeOver: keys([0, 0.45], [0.35, 1], [0.75, 0.85], [1, 0.1]),
    alphaOver: fade(0.14, 0.45),
    color: ['core', 'primary', 'accent'], glow: 0.85, spin: [-2, 2],
    flow: { strength: 0.06, scale: 0.4, scroll: 0.6, z: 0.05 },
  });

  fx.sound('drip', { at: 0.02, volume: 0.35 });
  fx.sound('shimmer', { at: tFocus, volume: 0.3 });
}

export default defineEffect({
  id: 'ambient.puddle-reflection-focus',
  title: 'Puddle reflection coming into focus',
  category: 'ambient',
  use: 'Place on a wet patch of ground beside a lamp when a blurry wavering reflection should settle into a sharp mirrored image.',
  find: {
    en: ['puddle reflection coming into focus', 'blurry reflection sharpening in a puddle', 'wet ground mirror resolving', 'lamp reflected in a rain puddle'],
    zh: ['水洼倒影清晰起来', '积水倒影聚焦', '雨后水坑的灯光倒影', '渐渐清晰的倒影'],
  },
  events: ['level.start', 'checkpoint'],
  timing: 'once',
  duration: DURATION,
  extent: 1.5,
  extentMax: 2.15,
  center: [-0.04, 0.22],
  kind: 'reflect',
  objects: ['lantern'],
  params: {
    radius: { default: 1.6, min: 1.3, max: 2.3, about: 'Half width of the puddle in world units.' },
    height: { default: 1.35, min: 1.05, max: 1.8, about: 'Height of the standing lamp on the puddle.' },
    focusTime: { default: 1.1, min: 0.5, max: 1.8, about: 'Seconds until the wavering reflection resolves into focus.' },
    hold: { default: 0.85, min: 0.35, max: 1.3, about: 'Seconds the reflection stays sharp before it fades.' },
    blur: { default: 0.55, min: 0.2, max: 0.95, about: 'How far the reflection smears sideways while it is out of focus.' },
    wobble: { default: 0.12, min: 0.03, max: 0.24, about: 'How strongly ripples bend the reflected image before it settles.' },
    waves: { default: 7, min: 3, max: 12, about: 'Number of ripple bands across the puddle.' },
    streak: { default: 0.55, min: 0.3, max: 0.9, about: 'Length of the light trail the lamp casts down the water.' },
    glints: { default: 16, min: 4, max: 36, about: 'How many motes of light lift off the water as focus settles.' },
  },
  variants: {
    rainPuddle: {
      about: 'A wide blue rain puddle that stays blurred and wavy longer before resolving.',
      colors: ['#4d84c7', '#1c3355', '#9fd0f2', '#f2fbff'],
      params: { radius: 1.9, height: 1.2, blur: 0.85, waves: 10, wobble: 0.2, focusTime: 1.45, hold: 0.5, glints: 24 },
    },
    quickGlance: {
      about: 'A small puddle that snaps into a clear reflection within a blink.',
      params: { radius: 1.35, height: 1.1, focusTime: 0.55, hold: 1.1, blur: 0.35, wobble: 0.06, waves: 4, glints: 8 },
    },
    stormPuddle: {
      about: 'A large storm puddle shivering in warm lamp light with many rings and glints.',
      colors: ['#ffb347', '#7a3d12', '#ffd98a', '#fff6dc'],
      params: { radius: 2.15, height: 1.65, waves: 11, wobble: 0.22, blur: 0.8, glints: 30, focusTime: 1.55, streak: 0.8 },
    },
    stillMirror: {
      about: 'A broad still puddle whose mirror settles almost at once and holds longest.',
      params: { blur: 0.25, wobble: 0.035, focusTime: 0.75, hold: 1.2, waves: 4, streak: 0.85, glints: 6, radius: 1.85 },
    },
  },
  build(fx) {
    stage(fx, false);
  },
  reduced(fx) {
    stage(fx, true);
  },
});
