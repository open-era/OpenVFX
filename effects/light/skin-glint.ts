import { defineEffect } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { cheekProfile, cheekReflection, cheekStar } from '../../shapes/skin-glint.ts';

type Params = 'travel' | 'beam' | 'radius' | 'count' | 'arc' | 'linger' | 'gleam';

function smooth(t: number): number {
  const x = Math.min(1, Math.max(0, t));
  return x * x * (3 - 2 * x);
}

// The portrait is an upright plane fixed in the scene, turned off the camera axis, rather than a camera
// billboard: the reflected sheen lies just off the turned skin plane and every star glint floats further
// forward off the cheekbone. The 2D projection keeps the authored x and y.
const YAW = -0.28;
const PITCH = 0.26;
const FACE_Z = -0.05;
const SIN_YAW = Math.sin(YAW);
const COS_YAW = Math.cos(YAW);
const TAN_YAW = Math.tan(YAW);
const TAN_PITCH = Math.tan(PITCH);
const FACE_FACING: [number, number, number] = [SIN_YAW, TAN_PITCH, COS_YAW];
const faceZ = (x: number, y: number) => FACE_Z - TAN_YAW * x - (TAN_PITCH / COS_YAW) * y;
const SHEEN_LIFT = 0.04;
const GLINT_LIFT = 0.10;
const GLINT_STEP = 0.045;
const GLINT_POP = 0.10;

function portrait(fx: Fx<Params>, calm: boolean): void {
  const { travel, beam, radius, count, arc, linger, gleam } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const n = Math.round(count);
  const dur = fx.duration;
  const tilt = fx.rand.range(-0.19, 0.17);
  const level = fx.rand.range(-0.05, 0.02);
  const pass = (u: number) => smooth((u - 0.08) / 0.77);
  const span = travel * (1 - 0.165 * (n - 1));
  const slide = (u: number) => (pass(u) - 0.5) * span * (calm ? 0.14 : 1);
  const reveal = (u: number) => smooth(u / 0.2) * smooth((0.97 - u) / 0.24);
  const envelope = (u: number) => smooth((u - 0.08) / 0.27) * smooth((0.79 - u) / 0.245);
  const height = (x: number) => level - 0.14 * x - arc * x * x;

  fx.shape(cheekProfile, {
    name: 'face', dur, size: k, color: 'secondary', color2: 'primary', color3: 'accent', glow: 0,
    pos: [0, 0, FACE_Z], facing: FACE_FACING,
    alpha: reveal, p: { lightX: slide, beam, strength: envelope },
  });
  fx.shape(cheekReflection, {
    name: 'sheen', dur, color: 'accent', color2: 'primary', color3: 'gold', glow: 0.36,
    pos: u => {
      const x = k * slide(u), y = k * height(slide(u));
      return [x, y, faceZ(x, y) + k * SHEEN_LIFT];
    },
    facing: FACE_FACING,
    size: [u => k * beam * 1.44 * envelope(u), u => k * beam * 0.72 * envelope(u)],
    rot: u => Math.atan(-0.14 - 2 * arc * slide(u)), p: { bend: arc },
  });

  // Successive catches are offset along the ridge, not particles free to drift off the skin.
  for (let i = 0; i < n; i++) {
    const offset = i - (n - 1) * 0.5;
    const peak = 0.465 + offset * 0.155;
    const pulse = (u: number) => smooth(1 - Math.abs(u - peak) / (linger * (calm ? 1.24 : 1))) * envelope(u);
    const point = (u: number) => slide(u) + offset * 0.13;
    const reach = (u: number) => radius * k * pulse(u) / (1 + 0.17 * (n - 1));
    fx.shape(cheekStar, {
      name: 'glint', dur, color: 'gold', color2: fx.recoloured('glint') ? 'core' : 'light', glow: 0.42,
      pos: u => {
        const x = k * point(u), y = k * (height(point(u)) + 0.027 + offset * 0.075);
        return [x, y, faceZ(x, y) + k * (GLINT_LIFT + GLINT_STEP * i + GLINT_POP * pulse(u))];
      },
      size: [reach, u => reach(u) * gleam], rot: u => tilt + (calm ? 0 : (u - peak) * 1.8),
    });
    fx.sound('sparkle', { at: dur * peak, volume: 0.12 / n, pitch: 1.15 + offset * 0.18 });
  }
}

export default defineEffect({
  id: 'light.skin-glint',
  title: 'Passing lamp glint on skin',
  category: 'light', kind: 'sweep', objects: ['face'],
  use: 'Place the origin on a cheekbone as a character passes a lamp, hiding the face part for an existing portrait.',
  find: {
    en: ['passing lamp glint on skin', 'cheekbone highlight', 'light across face', 'skin sheen', 'streetlight reflection on cheek'],
    zh: ['路灯掠过脸颊', '皮肤反光', '面部光影', '颧骨高光', '脸颊闪光'],
  },
  events: ['level.start'], timing: 'once', duration: 1.12, extent: 1.04, extentMax: 1.18,
  params: {
    travel: { default: 0.82, min: 0.35, max: 1.04, about: 'Distance across the cheek covered by the reflection.' },
    beam: { default: 0.32, min: 0.15, max: 0.46, about: 'Half-width of the light falling on the face.' },
    radius: { default: 0.245, min: 0.09, max: 0.36, about: 'Reach of each glint along the cheekbone.' },
    count: { default: 1, min: 1, max: 3, about: 'Number of distinct catches of light along the skin.' },
    arc: { default: 0.44, min: 0.1, max: 0.9, about: 'How sharply the reflection curves down at the temples.' },
    linger: { default: 0.24, min: 0.13, max: 0.33, about: 'Fraction of the pass on either side of a glint when it is visible.' },
    gleam: { default: 1.18, min: 0.55, max: 1.65, about: 'Vertical stretch of each point of light.' },
  },
  variants: {
    twinSkip: {
      about: 'Two tiny glints skip across the skin in quick succession under a narrow light.',
      params: { count: 2, radius: 0.13, linger: 0.2, beam: 0.18, arc: 0.72 }, speed: 1.18,
      colors: ['#d67c67', '#542441', '#ffc786', '#fffbdc'],
    },
    moonlit: {
      about: 'A broad silver reflection rolls slowly over a cheek in moonlight.',
      colors: ['#777bd6', '#1c1944', '#74cfff', '#f8fbff'], speed: 0.74,
      params: { beam: 0.44, travel: 0.52, radius: 0.33, gleam: 0.58, linger: 0.32 },
    },
    marquee: {
      about: 'Three sharp pink catches run along a face passing a bright theatre sign.',
      colors: ['#f04c84', '#480b49', '#f79fdf', '#fff5ce'], speed: 1.32,
      params: { count: 3, gleam: 1.6, radius: 0.19, travel: 0.68, linger: 0.15 },
    },
  },
  build(fx) { portrait(fx, false); },
  reduced(fx) { portrait(fx, true); },
});
