import { clamp01, defineEffect, ease, fade, fall, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { disc, glow } from '../../shapes/basic.ts';
import { heartGlaze, heartRipple } from '../../shapes/ceramic-heart-press-ripple.ts';

type Control = 'size' | 'press' | 'rings' | 'rippleSpeed' | 'rippleWidth' | 'gloss' | 'chips' | 'gleams';

const DURATION = 1.9;
const RIPPLE_TIME = 1.45;
// Local heart units: the outline spans x in [-1, 1] and height in [0, 2], standing on its base cusp.
const THICK = 0.34;
const BEVEL = 0.09;
const FOOT_H = 0.55;
const SINK = 0.28;
// Height of the seated heart base above the floor, in heart sizes.
const HEART_BASE = FOOT_H - SINK;
const OUTRO_START = 1.46;
const OUTRO_LEN = 0.36;
const FOOT_OUTRO_START = 1.7;
const FOOT_OUTRO_LEN = 0.18;
// Share of the glaze quad the heart fills; must match SPAN in the shape file.
const SPAN = 0.86;

// Heart outline sampled from (x^2 + y^2 - 1)^3 - x^2 y^3 = 0, normalized to [-1, 1] wide and [0, 2] tall.
const HEART_OUTLINE: readonly (readonly [number, number])[] = [
  [0.918, 0.9838], [0.9691, 1.1401], [0.9976, 1.314], [0.9921, 1.4987], [0.9409, 1.6801],
  [0.8379, 1.8372], [0.6877, 1.9479], [0.5072, 1.9978], [0.3197, 1.986], [0.1459, 1.9217],
  [0, 1.7887], [-0.1459, 1.9217], [-0.3197, 1.986], [-0.5072, 1.9978], [-0.6877, 1.9479],
  [-0.8379, 1.8372], [-0.9409, 1.6801], [-0.9921, 1.4987], [-0.9976, 1.314], [-0.9691, 1.1401],
  [-0.918, 0.9838], [-0.8533, 0.8462], [-0.7804, 0.7255], [-0.7026, 0.6192], [-0.6211, 0.5242],
  [-0.5359, 0.438], [-0.4464, 0.358], [-0.351, 0.2821], [-0.2477, 0.2074], [-0.133, 0.1283],
  [0, 0], [0.133, 0.1283], [0.2477, 0.2074], [0.351, 0.2821], [0.4464, 0.358],
  [0.5359, 0.438], [0.6211, 0.5242], [0.7026, 0.6192], [0.7804, 0.7255], [0.8533, 0.8462],
];

// Turned ceramic pedestal profile [radius, height], bottom to top, resting on the floor.
const FOOT_PROFILE: readonly (readonly [number, number])[] = [
  [0, 0], [0.52, 0], [0.54, 0.035], [0.46, 0.06], [0.3, 0.1], [0.2, 0.16], [0.16, 0.24],
  [0.17, 0.32], [0.26, 0.38], [0.38, 0.43], [0.5, 0.47], [0.52, 0.5], [0.46, 0.53], [0.34, 0.55], [0, 0.55],
];

/** Shared builder for the plain play and the calm (reduced-motion) one. */
function make(fx: Fx<Control>, calm: boolean): void {
  const { size, press, rings, rippleSpeed, rippleWidth, gloss, chips, gleams } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const S = size * k;
  const zoom = S / 0.58;
  const calmAmp = calm ? 0.55 : 1;
  const calmSpeed = calm ? 0.55 : 1;
  const halfDepth = S * THICK * 0.5;
  const baseY = HEART_BASE * S;
  const pressX = fx.rand.range(-0.06, 0.06);
  const pressY = 0.22 + fx.rand.range(-0.05, 0.05);
  const spotX = -0.4 + fx.rand.range(-0.14, 0.14);
  const spotY = 0.5 + fx.rand.range(-0.12, 0.12);

  const pressIn = (time: number): number => ease.outCubic(clamp01(time / 0.09));
  const rebound = (time: number): number => {
    const d = Math.max(time - 0.09, 0);
    return pressIn(time) * Math.exp(-d * 4.2) * Math.cos(TAU * 2.4 * d);
  };
  const outroAt = (time: number): number => 1 - ease.smooth(clamp01((time - OUTRO_START) / OUTRO_LEN));
  const footOutroAt = (time: number): number => 1 - ease.smooth(clamp01((time - FOOT_OUTRO_START) / FOOT_OUTRO_LEN));
  const sizeAt = (time: number): number => S * (1 - 0.05 * press * calmAmp * rebound(time)) * outroAt(time);
  const heartSize = (u: number): number => sizeAt(u * DURATION);
  const dentAt = (u: number): number => press * calmAmp * rebound(u * DURATION);
  const pressPoint = [pressX * S, baseY + (1 + pressY) * S] as const;

  // ---- contact shadow on the floor under the pedestal
  fx.shape(disc, {
    name: 'shadow', space: 'ground', dur: DURATION,
    size: [(u: number): number => 0.56 * S * outroAt(u * DURATION), (u: number): number => 0.44 * S * outroAt(u * DURATION)],
    color: 'secondary', color2: 'secondary', glow: 0, alpha: 0.7,
    p: { radius: 0.94, hole: -0.1, bloom: 0 },
  });

  // ---- the ceramic heart itself: a solid extruded heart standing upright on its base cusp
  fx.mesh({
    name: 'heart', dur: DURATION,
    geometry: { kind: 'extrude', outline: HEART_OUTLINE, depth: THICK, bevel: BEVEL },
    size: heartSize, pos: [0, 0, baseY],
    color: 'primary', color2: 'secondary', color3: 'accent',
    rim: 0.7, emissive: 0.16, variation: 0, fallback: 'none',
  });

  // ---- the glazed front face on the heart, with bevel rim, sheen sweep and pressed dimple
  fx.shape(heartGlaze, {
    name: 'heart', dur: DURATION, size: (u: number): number => heartSize(u) / SPAN,
    pos: (u: number): [number, number, number] => [0, baseY + heartSize(u), halfDepth + 0.006],
    facing: 'upright', color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.1,
    p: {
      pressX, pressY, dent: dentAt, dentR: 0.26, bevel: BEVEL, gloss: gloss * (calm ? 0.85 : 1), spotX, spotY,
      shine: (u: number): number => -1.6 + 3.2 * ease.smooth(clamp01((u * DURATION - 0.12) / 1.05)),
    },
  });

  // ---- ripple crests running out from the press across the glaze
  const rt = (u: number): number => u * RIPPLE_TIME;
  const front = (u: number): number => 1.35 * rippleSpeed * calmSpeed * ease.outCubic(clamp01((rt(u) - 0.035) / 0.95));
  const reach = (u: number): number => 1.55 * (1 - ease.smooth(clamp01((rt(u) - 0.9) / 0.5)));
  const band = (u: number): number => 0.048 * rippleWidth * (1 - ease.smooth(clamp01((rt(u) - 0.98) / 0.44)));
  const rippleSize = (u: number): number => sizeAt(u * RIPPLE_TIME);
  fx.shape(heartRipple, {
    name: 'ripples', dur: RIPPLE_TIME, size: (u: number): number => rippleSize(u) / SPAN,
    pos: (u: number): [number, number, number] => [0, baseY + rippleSize(u), halfDepth + 0.012],
    facing: 'upright', color: 'core', color2: 'accent', color3: 'secondary', glow: 0.35,
    p: { pressX, pressY, front, gap: 1.12 / rings, reach, band, amp: press * calmAmp, bevel: BEVEL },
  });

  // ---- the turned ceramic pedestal the heart is seated in (covers the sunken base in flat views)
  fx.mesh({
    name: 'foot', dur: DURATION,
    geometry: { kind: 'lathe', profile: FOOT_PROFILE, segments: 18 },
    size: (u: number): number => S * footOutroAt(u * DURATION), pos: [0, 0, 0],
    color: 'primary', color2: 'secondary', color3: 'accent',
    rim: 0.55, emissive: 0.1, variation: 0, fallback: 'none',
  });

  // ---- warm dent pop under the press point
  const pressDur = 0.42;
  const pressGrow = (u: number): number => ease.outCubic(clamp01(u / 0.22));
  const pressFall = (u: number): number => ease.smooth(clamp01((u - 0.34) / 0.66));
  fx.shape(glow, {
    name: 'press', at: 0.04, dur: pressDur,
    size: (u: number): number => S * (0.16 + 0.06 * press) * pressGrow(u) * (1 - 0.3 * pressFall(u)),
    pos: (u: number): [number, number, number] => {
      const h = sizeAt(0.04 + u * pressDur);
      return [pressX * h, baseY + (1 + pressY) * h, halfDepth + 0.02];
    },
    facing: 'upright', color: 'core', color2: 'accent', glow: 0.8,
    alpha: (u: number): number => ease.outCubic(clamp01(u / 0.07)) * (1 - pressFall(u)),
    p: { radius: 0.95, power: 1.7 },
  });

  // ---- glaze sparkles sprung off the press, fanning through space and falling
  fx.sprites({
    name: 'gleams', sprite: 'mote', count: Math.round(gleams * fx.intensity), at: 0.06, emit: calm ? 0.26 : 0.38,
    from: { shape: 'disc', r: 0.16 * S, at: [pressPoint[0], pressPoint[1]] },
    flight: { from3d: { shape: 'sphere', at: [pressPoint[0], pressPoint[1], halfDepth + 0.03], r: 0.16 * S }, tilt: 0.35, dragZ: 1.9 },
    speed: [0.35 * zoom * (calm ? 0.45 : 1), 1.15 * zoom * (calm ? 0.45 : 1)],
    gravity: 1.4, drag: 1.9,
    life: [0.24, 0.48],
    size: [0.036 * zoom, 0.062 * zoom],
    sizeOver: keys([0, 0.7], [0.25, 1], [1, 0]),
    alphaOver: fade(0.08, 0.45),
    depthOffset: (p) => (p.r[3] - 0.5) * 0.26 * p.u,
    color: ['core', 'accent', 'primary'], glow: 0.9,
  });

  // ---- ceramic crumbs knocked loose by the press, falling back under gravity
  fx.sprites({
    name: 'chips', sprite: 'shard', count: Math.round(chips * fx.intensity), at: 0.05, emit: calm ? 0.05 : 0.11,
    from: { shape: 'disc', r: 0.12 * S, at: [pressPoint[0], pressPoint[1]] },
    flight: { from3d: { shape: 'sphere', at: [pressPoint[0], pressPoint[1], halfDepth + 0.02], r: 0.12 * S }, tilt: 0.55, dragZ: 1.5 },
    dir: Math.PI / 2, spread: 2.0,
    speed: [0.8 * zoom * (calm ? 0.5 : 1), 1.7 * zoom * (calm ? 0.5 : 1)],
    gravity: 5.2, drag: 1.5,
    life: [0.34, 0.62],
    size: [0.036 * zoom, 0.07 * zoom],
    sizeOver: fall(0.35),
    aspect: [1, 1.6],
    rot: [0, TAU], spin: [-7, 7],
    alphaOver: fade(0.05, 0.35),
    depthOffset: (p) => (p.r[3] - 0.5) * 0.34 * p.u,
    color: ['core', 'primary', 'secondary'], glow: 0.18,
  });

  if (!calm) fx.feel({ shake: 0.07 });
  fx.sound('click', { at: 0.04, volume: 0.45, pitch: 1.35 });
  fx.sound('sparkle', { at: 0.1, volume: 0.24, pitch: 1.25 });
}

export default defineEffect({
  id: 'ambient.ceramic-heart-press-ripple',
  title: 'Ceramic heart press ripples',
  category: 'ambient',
  use: 'Play when a finger or paw presses a glazed ceramic heart standing on a shelf or table, sending glaze ripples across its face and a few crumbs off the press.',
  find: {
    en: ['ceramic heart ripples when pressed', 'pressed glazed ceramic heart', 'heart shaped ceramic press ripple', 'finger press on glazed heart', 'porcelain heart dent ripples', 'heart glaze ripple press'],
    zh: ['按下陶瓷心泛起涟漪', '按压釉面心形波纹', '陶瓷爱心被按下起波纹', '釉面心形受压回弹', '捏一下瓷心出现涟漪'],
  },
  events: ['ui.select', 'hit.light'],
  timing: 'once',
  duration: DURATION,
  extent: 0.92,
  center: [0, 0.56],
  extentMax: 1.45,
  kind: 'rings',
  objects: ['heart', 'foot'],
  params: {
    size: { default: 0.58, min: 0.44, max: 0.76, about: 'Half-size of the ceramic heart and its pedestal in effect units.' },
    press: { default: 1, min: 0.3, max: 1.8, about: 'How hard the press dents the glaze: dimple depth, ripple strength and rebound.' },
    rings: { default: 4, min: 2, max: 7, about: 'Ripple rings between the press point and the heart edge.' },
    rippleSpeed: { default: 1, min: 0.55, max: 1.6, about: 'How fast and how far the ripples travel across the glaze.' },
    rippleWidth: { default: 1, min: 0.5, max: 1.6, about: 'Thickness of the glaze ripple crests.' },
    gloss: { default: 1, min: 0.25, max: 1.7, about: 'Strength of the glazed sheen and highlight on the heart.' },
    chips: { default: 14, min: 0, max: 28, about: 'Ceramic crumbs knocked loose by the press; 0 for none.' },
    gleams: { default: 12, min: 0, max: 24, about: 'Tiny glaze sparkles sprung off the press; 0 for none.' },
  },
  variants: {
    porcelain: {
      about: 'Cool blue and white porcelain with fine close rings, a glassy sheen and few crumbs.',
      colors: ['#7ba7d4', '#2b557f', '#eaf4ff', '#ffffff'],
      params: { rings: 6, rippleWidth: 0.65, gloss: 1.4, chips: 6, gleams: 12, press: 0.8 },
      speed: 1.05,
    },
    cracked: {
      about: 'A heavy press on a warm terracotta heart snaps broad ripples and scatters many crumbs.',
      colors: ['#d96f45', '#7c3420', '#ffd6a8', '#fff3e0'],
      params: { press: 1.6, rings: 3, rippleSpeed: 1.2, rippleWidth: 1.25, chips: 24, gleams: 8 },
      speed: 0.95,
    },
    hush: {
      about: 'A quiet gentle press barely dents the glaze: two soft rings, a soft sheen and no crumbs.',
      colors: ['#c9b8d8', '#6f5a8f', '#efe2ff', '#fff8ff'],
      params: { press: 0.45, rings: 2, rippleSpeed: 0.72, rippleWidth: 0.85, gloss: 0.55, chips: 0, gleams: 4 },
      speed: 0.9,
    },
    mini: {
      about: 'A small keepsake heart with compact rings, a few crumbs and quick sparkles.',
      scale: 0.78,
      speed: 1.12,
      params: { rings: 3, rippleWidth: 0.8, chips: 7, gleams: 6 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
