import { defineEffect, fade, TAU, type Fx, type Vec2 } from '../../core/index.ts';
import { hopscotchCourt, swingShadow } from '../../shapes/hopscotch-swing.ts';

type Control = 'swing' | 'cycles' | 'creep' | 'cell' | 'span' | 'seat' | 'rope' | 'chalk' | 'shade' | 'dust';

// The swing stands at the left end of the court; a low sun from the left throws its shadow rightwards across it.
const SW_X = -1.15;
const FRAME_H = 1.52;
const FRAME_OFF = 0.42;
const BEAM_H = 1.59;
const BEAM_HALF = 0.52;
const PIVOT_H = 1.54;
const ROPE_HALF = 0.26;
// The shadow quad on the floor: centre, half-width and half-height in world units.
const SH_CX = -0.3;
const SH_CY = 0;
const SH_HALF_W = 2;
const SH_HALF_H = 0.9;

function hopscotchSwing(fx: Fx<Control>, calm: boolean) {
  const { swing, cycles, creep, cell, span, seat, rope, chalk, shade, dust } = fx.p;
  const phase = fx.rand.range(0, TAU);
  const seed = fx.rand.range(0.3, 9.7);
  const shear = fx.rand.range(-0.1, 0.1);
  const k = Math.sqrt(fx.intensity);
  // Reduced motion keeps a slow, short sway so the shadow still breathes gently.
  const motion = calm ? 0.22 : 1;
  const swings = Math.max(1, Math.round(cycles));
  const angle = (u: number): number => swing * motion * Math.sin(phase + TAU * swings * u);
  // The low sun sinks and lifts once each loop, so the whole cast shadow creeps rightwards across the court and back.
  const wave = (u: number): number => 0.5 - 0.5 * Math.cos(TAU * u);
  const creepAmt = creep * (calm ? 0.32 : 1);
  const shadowK = (u: number): number => 0.45 + creepAmt * wave(u);
  const seatX = (u: number): number => rope * Math.sin(angle(u));
  const seatH = (u: number): number => PIVOT_H - rope * Math.cos(angle(u));
  const shut = { size: (u: number): number => Math.max(0, 1 - u * u) };

  // The chalked hopscotch court lies flat on the floor, its seven rows running left to right.
  const courtHalfW = 4 * cell + 0.08;
  const courtHalfH = cell + 0.09;
  fx.shape(hopscotchCourt, {
    name: 'hopscotch', space: 'ground', pos: [0, 0], size: [courtHalfW, courtHalfH],
    color: 'accent', color2: 'core', color3: 'primary', glow: 0, close: shut,
    p: { halfH: courtHalfH, cell, chalk, wobble: 1, seed },
  });

  // The swing set stands on the floor at the left of the court: two A-frames splaying left and right in space,
  // a top beam running from the near frame to the far frame, and two ropes holding a plank seat that swings
  // across the light so its shadow creeps along the squares.
  const af: Vec2[] = [
    [-span, -0.76], [-span + 0.13, -0.76], [0, 0.68],
    [span - 0.13, -0.76], [span, -0.76], [0.06, 0.76], [-0.06, 0.76],
  ];
  const frameGeo = { kind: 'extrude' as const, outline: af, depth: 0.1, bevel: 0.018 };
  for (const side of [-1, 1] as const) {
    fx.mesh({
      name: 'swing', geometry: frameGeo, size: 1, count: 1, variation: 0,
      pos: [SW_X, side * FRAME_OFF, FRAME_H / 2],
      color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.55, emissive: 0.14,
      fallback: 'none', close: shut,
    });
  }
  const beamOutline: Vec2[] = [[-0.065, -0.05], [0.065, -0.05], [0.065, 0.05], [-0.065, 0.05]];
  fx.mesh({
    name: 'swing', geometry: { kind: 'extrude', outline: beamOutline, depth: BEAM_HALF * 2, bevel: 0.016 },
    size: 1, count: 1, variation: 0, pos: [SW_X, 0, BEAM_H],
    color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.6, emissive: 0.16,
    fallback: 'none', close: shut,
  });
  const ropeProfile: Vec2[] = [[0.042, -rope], [0.042, 0]];
  for (const side of [-1, 1] as const) {
    fx.mesh({
      name: 'ropes', geometry: { kind: 'lathe', profile: ropeProfile, segments: 8 },
      size: 1, count: 1, variation: 0,
      pos: [SW_X, side * ROPE_HALF * seat, PIVOT_H],
      tilt: (u: number): number => -angle(u),
      color: 'accent', color2: 'primary', color3: 'core', rim: 0.5, emissive: 0.14,
      fallback: 'none', close: shut,
    });
  }
  const sw = 0.11 * seat;
  const seatOutline: Vec2[] = [[-sw, -0.028], [sw, -0.028], [sw, 0.028], [-sw, 0.028]];
  fx.mesh({
    name: 'seat', geometry: { kind: 'extrude', outline: seatOutline, depth: ROPE_HALF * 2 * seat, bevel: 0.009 },
    size: 1, count: 1, variation: 0,
    pos: (u: number): [number, number, number] => [SW_X + seatX(u), 0, seatH(u) - 0.032],
    color: 'accent', color2: 'primary', color3: 'core', rim: 0.6, emissive: 0.15,
    fallback: 'none', close: shut,
  });

  // The long shadow of the frame, ropes and seat lies flat on the floor and creeps across the hopscotch.
  fx.shape(swingShadow, {
    name: 'shadow', space: 'ground', pos: [SH_CX, SH_CY], size: [SH_HALF_W, SH_HALF_H],
    color: 'secondary', color2: 'primary', color3: 'accent', glow: 0, close: shut,
    p: {
      halfH: SH_HALF_H, cx: SH_CX, cy: SH_CY, k: shadowK, sx: seatX, sh: seatH, span, seat,
      shear, soft: 0.07, shade, seed: seed * 0.13,
    },
  });

  // Chalk dust shaken loose along the court as the shadow drags across the squares.
  fx.sprites({
    name: 'chalkDust', sprite: 'mote', rate: dust * fx.intensity * (calm ? 0.4 : 1),
    life: [0.55, 1], from: { shape: 'box', w: 7.4 * cell, h: 1.8 * cell, at: [0, 0] },
    flight: { from3d: { shape: 'sphere', at: [0, 0.22 * k, 0], r: 0.38 * k } },
    depthOffset: (p) => (p.r[3] - 0.5) * 1.1,
    dir: Math.PI / 2, spread: 1, speed: [0.03 * k, 0.22 * k * (calm ? 0.4 : 1)],
    gravity: -0.22, drag: 0.8, size: [0.035 * k, 0.075 * k], aspect: [1, 1.35],
    sizeOver: (u: number): number => 1 - 0.35 * u, alphaOver: fade(0.14, 0.55),
    wobble: { amp: 0.06, freq: 0.9 }, color: ['core', 'accent', 'primary'], glow: 0.6,
    close: { size: (u: number): number => Math.max(0, 1 - u * u) },
  });
  fx.sound('sweep', { loop: true, volume: 0.055, pitch: 0.6 });
}

export default defineEffect({
  id: 'shadow.hopscotch-swing',
  title: 'Swing shadow across hopscotch',
  category: 'shadow',
  use: 'Place over a chalked hopscotch court beside a playground swing so the long shadow of the frame, ropes and seat creeps across the squares as the sun sinks.',
  find: {
    en: [
      'swing shadow creeps across hopscotch', 'playground swing shadow on hopscotch court', 'swing shadow sweeps chalk hopscotch',
      'cast shadow of a swing seat and ropes over hopscotch', 'sunset swing shadow on chalk squares',
    ],
    zh: ['秋千影子爬过跳房子格子', '操场秋千投影扫过跳格子', '夕阳下秋千的影子', '秋千座椅和绳子的影子爬过粉笔格', '跳房子上的秋千长影'],
  },
  events: ['ambient.dust'],
  timing: 'loop', duration: 6, attack: 0, release: 0.55,
  center: [-0.4, 0.46], extent: 1.85, extentMax: 2.05,
  kind: 'shadow', objects: ['hopscotch', 'swing', 'ropes', 'seat'],
  params: {
    swing: { default: 0.42, min: 0.14, max: 0.62, about: 'Peak swing angle of the seat to either side in radians.' },
    cycles: { default: 1, min: 1, max: 3, about: 'Whole back-and-forth swings of the seat in each loop.' },
    creep: { default: 0.9, min: 0.35, max: 1.05, about: 'How far the long shadow creeps down the hopscotch each loop.' },
    cell: { default: 0.3, min: 0.24, max: 0.36, about: 'Height and width of one hopscotch square in world units.' },
    span: { default: 0.9, min: 0.7, max: 1.1, about: 'Half-width of the swing frame feet and of its cast shadow.' },
    seat: { default: 1, min: 0.75, max: 1.25, about: 'Scale of the swing seat plank and the spacing of the two ropes.' },
    rope: { default: 0.54, min: 0.4, max: 0.68, about: 'Length of the ropes from the top beam down to the seat.' },
    chalk: { default: 1, min: 0.6, max: 1.4, about: 'Thickness of the chalk square lines, numbers and sky arc.' },
    shade: { default: 0.9, min: 0.62, max: 1, about: 'Opacity and depth of the creeping cast shadow.' },
    dust: { default: 12, min: 0, max: 28, about: 'Chalk dust motes shaken loose along the court each second; 0 for none.' },
  },
  variants: {
    sunset: {
      about: 'A low red sun stretches the swing shadow all the way down the chalk court in a slow creep.',
      colors: ['#ff9b54', '#5c2a4a', '#ffe9b0'], speed: 0.82,
      params: { creep: 1.05, rope: 0.62, swing: 0.5, shade: 0.95, dust: 18 },
    },
    noon: {
      about: 'A high midday sun keeps the shadow short and crisp while the seat swings fast under a clear blue sky.',
      colors: ['#6fd0ff', '#1f3f6e', '#fff4c2'], speed: 1.25,
      params: { creep: 0.35, swing: 0.62, cycles: 2, shade: 1, dust: 22, cell: 0.34 },
    },
    rainy: {
      about: 'A grey wet day softens a slow empty swing and dims the chalk court with no dust in the air.',
      colors: ['#9db4c8', '#2f3d59', '#e9f2fb'], speed: 0.9,
      params: { swing: 0.18, creep: 0.55, shade: 0.68, dust: 0, chalk: 0.72, seat: 0.82 },
      parts: { chalkDust: { off: true } },
    },
    nightLamp: {
      about: 'A cool garden lamp throws a dark fast shadow across a smaller night court.',
      colors: ['#b49bff', '#171c45', '#ffe8a2'], speed: 1.3,
      params: { span: 1.05, creep: 0.98, swing: 0.52, cycles: 2, shade: 1, cell: 0.26, dust: 8 },
    },
  },
  build: (fx) => hopscotchSwing(fx, false),
  reduced: (fx) => hopscotchSwing(fx, true),
});
