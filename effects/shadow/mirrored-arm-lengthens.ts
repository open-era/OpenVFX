import { clamp01, defineEffect, ease, fade } from '../../core/index.ts';
import type { Fx, MeshSpec, Vec2 } from '../../core/index.ts';
import { armShadow, mirrorGlass } from '../../shapes/mirrored-arm-lengthens.ts';

type Controls = 'length' | 'growth' | 'lift' | 'spread' | 'sway' | 'size' | 'soft' | 'motes' | 'sheen';

const duration = 3.0;
const smooth = (x: number) => ease.smooth(clamp01(x));

// Mirror placement at size 1: centre height, quad half-axes (the painted oval fills 86% of them), and the slab that
// stands in space behind the glass.
const CENTER_Y = 1.42;
const GLASS_RX = 0.64;
const GLASS_RY = 0.953;
const SLAB_RX = 0.70;
const SLAB_RY = 1.10;
const SLAB_DEPTH = 0.10;
// Flat hosts draw a ground solid's height at cos 30 while an upright shape keeps full height. The slab's away
// offset lifts its flat silhouette back to the glass, and the glass takes the negative offset so both sit at the
// same spot in three.js. Stand height still overlaps the frame in both views.
const FLAT_DROP = 2 - Math.sqrt(3);
const SLAB_AWAY = FLAT_DROP * CENTER_Y;
const STAND_AWAY = 0.08;
const STAND_TOP = 0.62;

/** The oval outline of the mirror frame in its own [right, up] plane. */
function ovalOutline(): Vec2[] {
  const pts: Vec2[] = [];
  const edge = 44;
  for (let i = 0; i < edge; i += 1) {
    const a = (i / edge) * Math.PI * 2;
    pts.push([Number((SLAB_RX * Math.cos(a)).toFixed(5)), Number((SLAB_RY * Math.sin(a)).toFixed(5))]);
  }
  return pts;
}

const SLAB_SOLID: MeshSpec['geometry'] = { kind: 'extrude', outline: ovalOutline(), depth: SLAB_DEPTH, bevel: 0.028 };
const STAND_SOLID: MeshSpec['geometry'] = {
  kind: 'lathe',
  profile: [[0.34, 0], [0.34, 0.055], [0.21, 0.10], [0.115, 0.17], [0.08, 0.34], [0.072, 0.50], [0.135, 0.56], [STAND_TOP, 0.59]],
  segments: 16,
};

// Where the arm root sits in each shadow quad's round coordinates, and the length scale of each shadow.
const GLASS_ROOT: [number, number] = [0.52, -0.62 * (GLASS_RY / GLASS_RX)];
const GLASS_LEN = 2.14;
const FLOOR_RX = 1.0;
const FLOOR_RY = 0.78;
const FLOOR_ROOT: [number, number] = [-0.62, 0.45];
const FLOOR_LEN = 1.45;
const FLOOR_X = 0.62;
const FLOOR_Y = -0.45;

/** Shared builder for the full and reduced-motion plays so the two cannot drift apart. */
function draw(fx: Fx<Controls>, calm: boolean) {
  const { length, growth, lift, spread, sway, size, soft, motes, sheen } = fx.p as Record<Controls, number>;
  const R = size * Math.sqrt(fx.intensity);
  const motion = calm ? 0.3 : 1;
  const clock = (u: number) => u * duration * (calm ? 0.6 : 1);
  // The stage opens out of the mirror's foot, holds while the shadow stretches, and shrinks back before the end.
  const open = (u: number) => smooth(u / 0.09) * (1 - smooth((u - 0.87) / 0.10));
  const alphaFade = (u: number) => 1 - smooth((u - 0.84) / 0.08);
  const growSpan = Math.max(0.16, growth * 0.68);
  const grow = (u: number) => smooth((u - 0.11) / growSpan);
  const scaleOf = (u: number) => R * open(u);
  const hcOf = (u: number) => CENTER_Y * scaleOf(u);
  const awayOf = (u: number) => SLAB_AWAY * scaleOf(u);
  const glassW = (u: number) => GLASS_RX * scaleOf(u);
  const glassH = (u: number) => GLASS_RY * scaleOf(u);
  const floorW = (u: number) => FLOOR_RX * scaleOf(u);
  const floorH = (u: number) => FLOOR_RY * scaleOf(u);

  // 1. The solid slab of the mirror: an oval frame that stands upright in space with real thickness.
  fx.mesh({
    name: 'mirror', geometry: SLAB_SOLID, size: scaleOf, variation: 0, pos: u => [0, awayOf(u), hcOf(u)],
    color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.5, emissive: 0.06, fallback: 'none',
  });
  // 2. Its turned pedestal, standing on the floor below the frame.
  fx.mesh({
    name: 'mirror', geometry: STAND_SOLID, size: scaleOf, variation: 0, pos: u => [0, STAND_AWAY * scaleOf(u), 0],
    color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.45, emissive: 0.04, fallback: 'none',
  });
  // 3. The oval glass face on the front of the frame, its sheen sliding across as the shadow stretches.
  fx.shape(mirrorGlass, {
    name: 'mirror', pos: u => [0, hcOf(u), -awayOf(u) + (SLAB_DEPTH / 2 + 0.018) * scaleOf(u)], facing: 'upright',
    size: [glassW, glassH], alpha: alphaFade,
    color: 'accent', color2: 'primary', color3: 'core', glow: 0,
    p: { slide: u => 0.06 + 0.9 * smooth((u - 0.05) / 0.76), sheen: Math.min(1.5, sheen) },
  });

  // 4. The reflected arm shadow inside the glass: it lengthens from a stub to the top of the mirror.
  const glassFinal = 2.55 * length;
  const glassReach = (u: number) => glassFinal * (0.55 + 0.45 * grow(u));
  const glassThick = (u: number) => 0.14 * Math.sqrt(glassReach(u) / GLASS_LEN);
  const glassAngle = (u: number) => 2.16 - 0.62 * lift * (0.15 + 0.85 * grow(u));
  fx.shape(armShadow, {
    name: 'reflection', pos: u => [0, hcOf(u), -awayOf(u) + (SLAB_DEPTH / 2 + 0.03) * scaleOf(u)], facing: 'upright',
    size: [glassW, glassH], alpha: alphaFade,
    color: 'secondary', color2: 'primary', glow: 0,
    p: {
      rootx: GLASS_ROOT[0], rooty: GLASS_ROOT[1], angle: glassAngle, reach: glassReach, thick: glassThick,
      spread, bend: 0.16, sway: sway * motion, soft, time: clock, clip: 1, shade: 0.6,
    },
  });

  // 5. The cast shadow on the floor: the same arm and hand laid flat, reaching away from the mirror's foot.
  const floorFinal = 1.45 * (length / 0.84);
  const floorReach = (u: number) => floorFinal * (0.55 + 0.45 * grow(u));
  const floorThick = (u: number) => 0.14 * Math.sqrt(floorReach(u) / FLOOR_LEN);
  const floorAngle = (u: number) => -0.92 + 0.55 * lift * (0.15 + 0.85 * grow(u));
  fx.shape(armShadow, {
    name: 'floorShadow', space: 'ground', pos: u => [FLOOR_X * scaleOf(u), FLOOR_Y * scaleOf(u), 0],
    size: [floorW, floorH], alpha: alphaFade,
    color: 'secondary', color2: 'primary', glow: 0,
    p: {
      rootx: FLOOR_ROOT[0], rooty: FLOOR_ROOT[1], angle: floorAngle, reach: floorReach, thick: floorThick,
      spread, bend: 0.18, sway: sway * motion, soft: soft * 0.85, time: clock, clip: 0, shade: 0.78,
    },
  });

  // 6. Dust motes drifting in the light shaft around the mirror and the stretched shadow, in depth.
  const emitTo = 1.35;
  fx.field({
    name: 'motes', sprite: 'mote', count: Math.round(motes * fx.intensity * 1.3), emit: emitTo,
    life: [0.5, 1.1],
    from3d: { shape: 'box', w: 1.5 * R, h: 1.25 * R, d: 0.7 * R, at: [0.35 * R, 0.95 * R, 0.2 * R] },
    dir: Math.PI / 2, spread: 1.8, speed: [0.04 * R, 0.14 * R], gravity: -0.035 * R, drag: 0.7,
    flow: { strength: 0.05 * R, z: 0.06 * R, scale: 0.8 * R, scroll: 0.7 },
    size: [0.035 * R, 0.075 * R], aspect: [1, 1.5], alphaOver: fade(0.16, 0.34),
    color: ['core', 'accent', 'primary'], glow: 0.8,
    close: { size: fade(0.55, 0.3) },
  });

  fx.sound('rise', { at: duration * 0.14, volume: 0.24, pitch: 0.72 });
  fx.sound('shimmer', { at: duration * 0.52, volume: 0.12, pitch: 1.12 });
}

export default defineEffect({
  id: 'shadow.mirrored-arm-lengthens',
  title: 'Mirrored arm shadow lengthens',
  category: 'shadow',
  use: 'Place on a standing mirror in a dim room when a cast arm shadow appears in the glass and grows longer as the light sinks.',
  find: {
    en: ['mirrored arm shadow grows longer', 'mirrored arm shadow', 'arm shadow lengthening in a mirror', 'growing shadow in a looking glass', 'mirror reflection arm shadow stretches'],
    zh: ['镜中手臂影子变长', '镜子里拉长的手臂影子', '镜像手臂影子越来越长', '镜中臂影伸长', '镜面倒影手臂阴影'],
  },
  events: ['spell.cast'],
  timing: 'once',
  duration,
  extent: 2.0,
  extentMax: 2.7,
  center: [0.25, 0.85],
  kind: 'shadow',
  objects: ['mirror'],
  params: {
    length: { default: 0.84, min: 0.55, max: 0.92, about: 'Final length of the mirrored arm shadow across the glass, as a share of the mirror.' },
    growth: { default: 0.78, min: 0.3, max: 1, about: 'Share of the play over which the arm shadows lengthen.' },
    lift: { default: 0.3, min: 0.05, max: 0.62, about: 'How far both shadows swing upward as they stretch, in radians.' },
    spread: { default: 1, min: 0.45, max: 1.5, about: 'Fan of the spread fingers at the end of each shadow.' },
    sway: { default: 0.16, min: 0.02, max: 0.38, about: 'How far the arm and fingers waver in the dim light, in radians.' },
    size: { default: 1, min: 0.75, max: 1.35, about: 'Scale of the standing mirror and the shadows around it.' },
    soft: { default: 0.5, min: 0.1, max: 1, about: 'Softness of the penumbra around both arm shadows.' },
    motes: { default: 20, min: 0, max: 36, about: 'Dust motes drifting in the light shaft; 0 for none.' },
    sheen: { default: 1, min: 0.25, max: 1.5, about: 'Strength of the light sheen sliding across the glass.' },
  },
  variants: {
    candlelit: {
      about: 'A small parlor mirror in candlelight where a short, soft arm shadow creeps out and stops.',
      colors: ['#f0b070', '#5c3526', '#ffd9a8', '#fff2dc'],
      speed: 0.8,
      params: { size: 0.84, length: 0.62, growth: 0.9, lift: 0.08, spread: 0.7, sway: 0.06, soft: 0.9, motes: 6, sheen: 0.7 },
    },
    tallHall: {
      about: 'A grand full-height mirror in a cold hall where the shadow races to the very rim with long spread fingers.',
      colors: ['#bfe4ff', '#2c3a6a', '#8fe8ff', '#f2fbff'],
      speed: 1.15,
      params: { size: 1.3, length: 0.92, growth: 0.34, lift: 0.55, spread: 1.35, sway: 0.2, soft: 0.22, motes: 34, sheen: 1.4 },
    },
    dustyAttic: {
      about: 'Slow and hazy in a dusty attic: a wide-fingered arm shadow drifts outward through soft worn light.',
      colors: ['#d8c4ff', '#3c2e70', '#f4e4ff', '#fff4e0'],
      speed: 0.74,
      params: { size: 0.95, length: 0.74, growth: 1, lift: 0.05, spread: 1.5, sway: 0.34, soft: 1, motes: 36, sheen: 0.5 },
    },
    moonlit: {
      about: 'Only the looking glass: a cool blue arm shadow unrolls inside a dark pane with no cast shadow on the floor.',
      colors: ['#a9c8ff', '#24346a', '#d6e8ff', '#ffffff'],
      speed: 0.9,
      parts: { floorShadow: { off: true } },
      params: { length: 0.9, growth: 0.55, lift: 0.4, soft: 0.7, sway: 0.1, motes: 10 },
    },
  },
  build(fx) { draw(fx, false); },
  reduced(fx) { draw(fx, true); },
});
