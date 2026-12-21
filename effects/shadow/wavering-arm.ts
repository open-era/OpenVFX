import { defineEffect, fade, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { armCast, fireGlow, hearthFlame } from '../../shapes/wavering-arm.ts';

type Controls = 'radius' | 'length' | 'sway' | 'softness' | 'flicker' | 'spread' | 'flame' | 'embers' | 'tempo';

/** Shared builder for the full and reduced-motion plays so the two cannot drift apart. */
function draw(fx: Fx<Controls>, calm: boolean) {
  const { radius, length, sway, softness, flicker, spread, flame, embers, tempo } =
    fx.p as Record<Controls, number>;
  const k = Math.sqrt(fx.intensity);
  const R = radius * k;
  const phase = fx.rand.angle();
  const swing = fx.rand.range(0.82, 1.18);
  const motion = calm ? 0.22 : 1;
  const beats = calm ? 1 : Math.max(1, Math.round(2 * tempo));
  const t = (u: number) => u * TAU * beats;
  const dance = (u: number) => 0.55 * Math.sin(t(u) + phase) + 0.28 * Math.sin(2 * t(u) - phase)
    + 0.17 * Math.sin(3 * t(u) + phase * 0.5);
  const pulse = (u: number) => 1 + motion * flicker * 0.14 * dance(u);
  const fireX = -0.60 * R;
  const flameHalf = 0.32 * R * flame;
  const flameHalfW = 0.32 * R * (0.8 + 0.2 * flame);
  const flameMid = 0.03 * R + 0.86 * flameHalf;
  const close = { size: keys([0, 1], [0.72, 0], [1, 0]) };
  const snuff = { size: keys([0, 1], [0.55, 0], [1, 0]) };
  const cast = {
    reach: length, sway: sway * swing, spread, phase, motion, boil: 0.012 + 0.10 * sway, time: t,
  };
  const soft = fx.look.edge > 0.2;

  // 1. Flickering pool of firelight thrown across the floor from the hearth.
  fx.shape(fireGlow, {
    name: 'firelight', space: 'ground', pos: [0.08 * R, 0.02 * R], size: [0.88 * R, 0.90 * R],
    color: 'secondary', color2: 'primary', color3: 'core', glow: 0.42, close,
    p: { reach: 0.84, pulse, core: 0.5, phase, time: t, motion },
  });

  // 2. Soft penumbra around the cast arm, offset away from the fire.
  fx.shape(armCast, {
    name: 'penumbra', space: 'ground', pos: [0.10 * R, 0.0], size: [0.78 * R, 0.86 * R],
    color: 'accent', color2: 'primary', glow: 0, close,
    p: { ...cast, soft: 0.035 + 0.16 * softness, shift: 0.012 + 0.025 * softness, shade: 0.66 },
  });

  // 3. The wavering arm and open hand silhouette itself.
  fx.shape(armCast, {
    name: 'shadow', space: 'ground', pos: [0.10 * R, 0.0], size: [0.78 * R, 0.86 * R],
    color: 'secondary', color2: 'primary', glow: 0, close,
    p: { ...cast, soft: 0.012, shift: 0, shade: 0.3 },
  });

  // 4. The small flame rising from the hearth, a real volume in three.js.
  fx.volume({
    name: 'flame', material: 'fire', fallback: hearthFlame,
    pos: [fireX, flameMid], size: [flameHalfW, flameHalf], thickness: 0.7,
    density: 1, turbulence: 0.5, flow: 0.6,
    color: 'core', color2: 'primary', color3: 'secondary', glow: soft ? 0.72 : 0,
    p: { width: 0.56, sway: 0.55 + 0.55 * flicker, phase, time: t, motion }, close: snuff,
  });

  // 5. Embers drifting up from the fire in depth.
  fx.field({
    name: 'embers', sprite: 'spark', rate: embers * fx.intensity, life: [0.5, 1],
    from3d: { shape: 'sphere', r: 0.09 * R, at: [fireX, 0.14 * R, 0] },
    dir: Math.PI / 2, spread: 1.15, tilt: 0.4,
    speed: [0.18 * R, 0.55 * R], gravity: -0.8 * R, drag: 0.5,
    flow: { strength: 0.18, z: 0.22, scale: 0.6 },
    size: [0.035 * R, 0.065 * R], aspect: [1.2, 2.2], alphaOver: fade(0.08, 0.3),
    color: ['core', 'accent', 'primary'], glow: 0.85,
    close: { size: keys([0, 1], [0.55, 0], [1, 0]) },
  });

  fx.sound('fire', { loop: true, volume: 0.22, pitch: 0.9 });
}

export default defineEffect({
  id: 'shadow.wavering-arm',
  title: 'Wavering arm shadow in firelight',
  category: 'shadow',
  use: 'Place on a hearth-lit floor when a low fire throws the wavering shadow of an arm and open hand across the room.',
  find: {
    en: ['wavering arm shadow in firelight', 'hand shadow cast by fire', 'arm silhouette flickering on floor', 'fireside hand shadow', 'hearth shadow of an arm'],
    zh: ['火光中摇曳的手臂影子', '炉火前伸出的手影', '柴火映出的手臂投影', '壁炉边晃动的臂影', '火焰旁的手影'],
  },
  events: ['fire.burn'],
  timing: 'loop',
  duration: 3,
  release: 0.6,
  extent: 2.5,
  extentMax: 3.2,
  kind: 'shadow',
  objects: [],
  elemental: true,
  params: {
    radius: { default: 2.5, min: 1.8, max: 3.2, about: 'Half-size of the firelit floor patch and everything in it.' },
    length: { default: 0.84, min: 0.62, max: 0.96, about: 'Stretch of the arm shadow toward the fingertips.' },
    sway: { default: 0.34, min: 0.04, max: 0.5, about: 'How far the arm and fingers waver in the firelight, in radians.' },
    softness: { default: 0.45, min: 0.1, max: 1, about: 'Width of the soft half-shadow rim around the arm silhouette.' },
    flicker: { default: 0.6, min: 0.15, max: 1, about: 'Depth of the firelight guttering and the bend of the flame.' },
    spread: { default: 1, min: 0.45, max: 1.5, about: 'Fan of the spread fingers of the hand shadow.' },
    flame: { default: 1, min: 0.55, max: 1.4, about: 'Height of the flame rising from the hearth.' },
    embers: { default: 18, min: 4, max: 26, about: 'Embers drifting up from the fire per second.' },
    tempo: { default: 1, min: 0.6, max: 1.6, about: 'Speed of the wavering and the firelight dance.' },
  },
  variants: {
    bonfire: {
      about: 'A roaring bonfire throws a long arm shadow that whips wide above a tall licking flame.',
      speed: 1.2,
      params: { radius: 3.05, length: 0.94, sway: 0.48, softness: 0.3, flicker: 1, spread: 1.3, flame: 1.3, embers: 26, tempo: 1.45 },
    },
    candle: {
      about: 'A single candle guttering in a quiet room barely stirs a short, soft arm shadow.',
      scale: 0.85, speed: 0.82,
      params: { radius: 1.95, length: 0.66, sway: 0.07, softness: 0.75, flicker: 0.22, spread: 0.6, flame: 0.6, embers: 4, tempo: 0.62 },
    },
    banked: {
      about: 'Banked red embers cast a wide soft shadow with deep slow flicker and only a few drifting sparks.',
      speed: 0.74,
      colors: ['#ff5a3c', '#5a1f2e', '#ffb36b', '#ffe6c2'],
      params: { flicker: 0.92, flame: 0.62, softness: 0.92, sway: 0.38, embers: 7, spread: 1.4, length: 0.94, tempo: 0.75 },
    },
  },
  build(fx) { draw(fx, false); },
  reduced(fx) { draw(fx, true); },
});
