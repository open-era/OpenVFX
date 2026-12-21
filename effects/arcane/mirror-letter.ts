import { defineEffect, keys } from '../../core/index.ts';
import type { Vec3 } from '../../core/index.ts';
import { mirrorLetter } from '../../shapes/mirror-letter.ts';

const duration = 1.65;
type Builder = Parameters<typeof defineEffect>[0]['build'];

// 3D-first: the reversed letter is an upright glyph plate standing in space, gently turned and leaned back
// toward the high camera. Its ghost reflections hang on separate depth planes that fan out in yaw behind and
// in front of it, and as the blur settles (focus -> 1) they slide through depth onto the sharp letter's plane.
// Flat 2D hosts project the same layers at z = 0 and skip the facings, so the 2D sheet is the unchanged drawing.
const BASE_YAW = -0.24;
const BASE_LEAN = 0.14;
const ECHO_YAW = 0.3;
const ECHO_LEAN = 0.1;
const ECHO_DEPTH = 1.75;
const IMPRINT_DEPTH = 0.11;
function plate(yaw: number, lean: number): Vec3 {
  const c = Math.cos(lean);
  return [Math.sin(yaw) * c, Math.sin(lean), Math.cos(yaw) * c];
}

function reveal(fx: Parameters<Builder>[0], calm: boolean) {
  const { size, weight, spread, focusTime, drift, slant, copies } = fx.p as Record<'size' | 'weight' | 'spread' | 'focusTime' | 'drift' | 'slant' | 'copies', number>;
  const flat = fx.look.solid > 0;
  const phase = fx.rand.range(0, Math.PI * 2);
  const focus = (u: number) => {
    const t = Math.min(1, u / focusTime);
    return t * t * (3 - 2 * t);
  };
  const scale = size * Math.sqrt(fx.intensity);
  const exit = keys([0, 1], [0.73, 1], [0.84, 0.87], [0.94, 0.28], [0.98, 0], [1, 0]);
  const sweep = (u: number) => 0.91 - 1.82 * Math.min(1, Math.max(0, (u - focusTime + 0.15) / 0.32));
  const enter = (u: number) => 1 - (1 - Math.min(1, u / 0.14)) ** 3;
  const body = (u: number) => scale * exit(u) * (flat ? enter(u) : 1);
  const calmK = calm ? 0.3 : 1;
  const letterFacing = plate(BASE_YAW, BASE_LEAN);
  const imprintFacing = plate(BASE_YAW + 0.07, BASE_LEAN - 0.035);
  const imprintPos = (u: number): Vec3 => [0, 0, -IMPRINT_DEPTH * scale * (1 + 0.4 * (1 - focus(u)))];
  const letterPos = (u: number): Vec3 => [0, 0, 0.06 * scale * (1 - focus(u))];
  const count = Math.round(copies);
  for (let i = count; i >= 1; --i) {
    const side = i % 2 ? -1 : 1;
    const depth = 0.46 + 0.54 * i / count;
    const offset = (u: number) => side * spread * depth * (calm ? 0.26 : 1) * (1 - focus(u));
    const driftX = (u: number) => calm ? 0 : drift * Math.sin(9 * u + phase + i * 1.8);
    const zSway = (u: number) => calm ? 0 : 0.25 * spread * Math.cos(9 * u + phase + i * 1.8) * (1 - focus(u));
    const echoPos = (u: number): Vec3 => [
      0, 0,
      side * spread * depth * (calm ? 0.26 : 1) * (1 - focus(u)) * ECHO_DEPTH * (1 + 0.4 * driftX(u)) + zSway(u),
    ];
    const echoFacing = plate(BASE_YAW + side * ECHO_YAW * depth * calmK, BASE_LEAN + ECHO_LEAN * depth * calmK);
    fx.shape(mirrorLetter, {
      name: side < 0 ? 'leftEcho' : 'rightEcho', dur: duration,
      pos: echoPos, facing: echoFacing,
      size: u => body(u) * (0.97 + 0.03 * focus(u)),
      color: side < 0 ? 'secondary' : 'accent', color2: side < 0 ? 'accent' : 'primary', color3: 'core',
      glow: flat ? 0 : 0.32,
      alpha: u => (flat ? 1 : 0.48) * Math.min(1, u * 12) * (1 - focus(u) ** 4),
      p: {
        width: weight, slant, focus, sweep, ghost: i > 2 ? 1 : 0,
        // Reserve room for the slanted foot on the left and the stem serifs on the right.
        shift: u => offset(u) * (0.85 + 0.67 * driftX(u)) * (side < 0 ? 0.76 : 0.87),
        rise: u => offset(u) * (0.23 + 0.6 * driftX(u + 0.18)),
      },
    });
  }
  fx.shape(mirrorLetter, {
    name: 'imprint', dur: duration, size: body, pos: imprintPos, facing: imprintFacing,
    color: 'secondary', color2: 'accent', color3: 'primary', glow: 0,
    alpha: flat ? 1 : keys([0, 0], [0.12, 0.95], [0.71, 0.95], [0.94, 0], [1, 0]),
    p: { width: weight, slant, shift: 0.024, rise: -0.037, focus, sweep },
  });
  fx.shape(mirrorLetter, {
    name: 'letter', dur: duration, size: body, pos: letterPos, facing: letterFacing,
    color: 'primary', color2: 'accent', color3: 'core', glow: 0.1,
    alpha: flat ? 1 : keys([0, 0], [0.13, 0.46], [focusTime, 1], [0.74, 1], [0.97, 0], [1, 0]),
    p: { width: weight, slant, focus, sweep },
  });
  fx.sound('chime' as Parameters<typeof fx.sound>[0], { at: focusTime * duration });
}

export default defineEffect({
  id: 'arcane.mirror-letter',
  title: 'Reversed letter coming into focus',
  category: 'arcane',
  use: 'Place over a hidden message as its blurry reflections align into a crisp backwards R.',
  find: {
    en: ['reversed letter ghost sharpening', 'mirrored letter reveal', 'backwards R', 'ghostly lettering', 'double exposure glyph'],
    zh: ['反写字母逐渐清晰', '镜像字母显现', '重影对焦', '倒写的R'],
  },
  events: ['spell.cast'],
  timing: 'once', duration, extent: 1.65, extentMax: 2.1,
  kind: 'echo', objects: [],
  params: {
    size: { default: 1.52, min: 1.1, max: 1.95, about: 'Scale of the letter and its reflections in units.' },
    weight: { default: 0.155, min: 0.105, max: 0.2, about: 'Stroke thickness of the serif letter.' },
    spread: { default: 0.31, min: 0.12, max: 0.39, about: 'Distance between the displaced impressions before focus.' },
    focusTime: { default: 0.48, min: 0.25, max: 0.68, about: 'Fraction of the reveal before the letter becomes sharp.' },
    drift: { default: 0.19, min: 0.04, max: 0.46, about: 'Sideways sway of the out-of-register shadows.' },
    slant: { default: 0.035, min: -0.15, max: 0.18, about: 'Lean of the letter from upright to italic in either direction.' },
    copies: { default: 3, min: 2, max: 5, about: 'Number of ghost impressions drawn behind the central letter.' },
  },
  variants: {
    shiftingShadows: {
      about: 'Violet letter shadows wander across one another before a slow reveal.',
      colors: ['#b4b0fe', '#453582', '#8174d7'], speed: 0.78,
      params: { drift: 0.46, focusTime: 0.68, spread: 0.37, copies: 4 },
    },
    copperStamp: {
      about: 'A heavy copper imprint snaps into register for a seal or stamp.',
      colors: ['#ea8342', '#863227', '#ffdf85'], speed: 1.35,
      params: { weight: 0.2, spread: 0.15, copies: 2, focusTime: 0.28 },
    },
    fineScript: {
      about: 'A narrow slanted letter emerges from finely spaced turquoise outlines.',
      colors: ['#80fff1', '#2478af', '#41ceaf'], stretch: [0.8, 1],
      params: { slant: 0.18, weight: 0.11, copies: 5, spread: 0.23 },
    },
  },
  build(fx) { reveal(fx, false); },
  reduced(fx) { reveal(fx, true); },
});
