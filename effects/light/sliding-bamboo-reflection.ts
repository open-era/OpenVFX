import { defineEffect, ease, keys, type Fx } from '../../core/index.ts';
import { bambooCanes, bambooLeaves, dialCoin, jointGlints, slidingReflection } from '../../shapes/sliding-bamboo-reflection.ts';

type Control =
  | 'count' | 'spread' | 'girth' | 'joints' | 'frond' | 'bands' | 'width' | 'gap'
  | 'angle' | 'bend' | 'travel' | 'dial' | 'glint';

// Height of the scene's centre above the floor in effect units: the canes' feet sit at uv -0.84 of the default
// 2.4 size (the dial's rim at -0.86), and the play's declared centre moves with it so the flat 2D framing stays put.
const LIFT = 0.85 * 2.4;
// Total depth the grove's canes are spread over across the scene, in effect units.
const LANE_SPREAD = 0.9;
// The dial's reflection sheet sits just in front of its drawn face; the grove's bands ride each cane's own lane.
const REFLECT_Z = 0.4;
const DIAL_FACE_Z = 0.06;
// The solid dial body fades out just before its drawn face starts to fade, so the flat 2D view stays identical.
const solidFade = keys([0, 1], [0.80, 1], [0.85, 0], [1, 0]);

function draw(fx: Fx<Control>, calm: boolean) {
  const p = fx.p as Record<Control, number>;
  const n = Math.round(p.count);
  const nb = Math.max(1, Math.min(3, Math.round(p.bands)));
  const dial = p.dial > 0.5 ? 1 : 0;
  const size = 2.4 * Math.sqrt(fx.intensity);
  const dur = fx.duration;
  const phase = fx.rand.range(-0.05, 0.05);
  // The whole band train enters just off one side and leaves past the other, halo included.
  const low = -(1.12 + (nb - 1) * p.gap + p.travel);
  const high = 1.12 + p.travel;
  const sweep = (u: number) => {
    const drift = phase * Math.sin(Math.PI * u);
    if (calm) return -0.18 + 0.36 * ease.smooth(u) + drift - (nb - 1) * 0.5 * p.gap;
    return low + (high - low) * u + drift;
  };
  const bandEnv = keys([0, 0], [0.09, 1], [0.72, 1], [1, 0]);
  const fade = keys([0, 1], [0.85, 1], [0.975, 0], [1, 0]);
  const rig = {
    count: n, spread: p.spread, girth: p.girth, joints: Math.round(p.joints), dial,
  };
  const light = {
    ...rig, bands: nb, gap: p.gap, width: (u: number) => p.width * (calm ? bandEnv(u) : 1),
    angle: p.angle, bend: p.bend, sweep,
  };

  // Everything stands upright in space from the floor (pos y = LIFT): the grove's canes are a plant, so each cane
  // and its leaves keep their original drawing on their own upright plane at its own depth lane; the dial gains a
  // solid round body behind its drawn face. Flat 2D hosts read only x and y, so the 2D picture is unchanged.
  const laneOf = (i: number): number => (n > 1 ? (i / (n - 1) - 0.5) * LANE_SPREAD : 0);
  if (dial) {
    fx.mesh({
      name: 'bamboo', geometry: dialCoin, size, fallback: 'none', variation: 0, alpha: solidFade,
      pos: [0, 0.268 * LIFT, LIFT], color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.5, emissive: 0.06,
    });
    fx.shape(bambooCanes, {
      name: 'bamboo', dur, size, glow: 0, color: 'secondary', color2: 'primary', color3: 'accent',
      alpha: fade, p: rig, pos: [0, LIFT, DIAL_FACE_Z], facing: 'upright',
    });
    fx.shape(bambooLeaves, {
      name: 'leaves', dur, size, glow: 0, color: 'secondary', color2: 'primary', color3: 'accent',
      alpha: fade, p: { ...rig, frond: p.frond }, pos: [0, LIFT, DIAL_FACE_Z + 0.03], facing: 'upright',
    });
    fx.shape(slidingReflection, {
      name: 'reflection', dur, size, glow: 0.78, color: 'secondary', color2: 'accent', color3: 'core',
      alpha: fade, p: light, pos: [0, LIFT, REFLECT_Z], facing: 'upright',
    });
  } else {
    for (let i = 0; i < n; i += 1) {
      fx.shape(bambooCanes, {
        name: 'bamboo', dur, size, glow: 0, color: 'secondary', color2: 'primary', color3: 'accent',
        alpha: fade, p: { ...rig, only: i }, pos: [0, LIFT, laneOf(i)], facing: 'upright',
      });
    }
    for (let i = 0; i < n; i += 1) {
      fx.shape(bambooLeaves, {
        name: 'leaves', dur, size, glow: 0, color: 'secondary', color2: 'primary', color3: 'accent',
        alpha: fade, p: { ...rig, frond: p.frond, only: i }, pos: [0, LIFT, laneOf(i) + 0.04], facing: 'upright',
      });
    }
    for (let i = 0; i < n; i += 1) {
      fx.shape(slidingReflection, {
        name: 'reflection', dur, size, glow: 0.78, color: 'secondary', color2: 'accent', color3: 'core',
        alpha: fade, pos: [0, LIFT, laneOf(i) + 0.07], facing: 'upright',
        p: { ...light, stripLo: (2 * i) / n - 1, stripHi: (2 * (i + 1)) / n - 1 },
      });
    }
  }
  fx.shape(jointGlints, {
    name: 'glints', dur, size, glow: 0.85, color: 'core', color2: 'accent', color3: 'primary',
    alpha: fade, p: { ...light, glint: p.glint }, pos: [0, LIFT, dial ? DIAL_FACE_Z + 0.06 : 0], facing: 'upright',
  });
  fx.sound('shimmer', { at: dur * 0.42, volume: 0.34, pitch: 1.05 });
  fx.sound('sparkle', { at: dur * 0.52, volume: 0.15, pitch: 1.28 });
}

export default defineEffect({
  id: 'light.sliding-bamboo-reflection',
  title: 'Pale reflections across bamboo',
  category: 'light',
  use: 'Place over a bamboo grove or a clock face to sweep pale reflected bands of light across the canes or the dial.',
  find: {
    en: [
      'pale reflections sliding across bamboo', 'reflected light bands over bamboo canes', 'moving light bands across bamboo',
      'bamboo joint reflections sweep', 'pale glints sliding on bamboo', 'warped reflection sliding across clock',
    ],
    zh: ['滑过竹子的浅色倒影', '竹竿上的反光带', '竹节反光', '光线滑过竹林', '钟面倒影滑过'],
  },
  events: ['checkpoint', 'victory'],
  timing: 'once',
  duration: 3.2,
  extent: 2.4,
  center: [0, LIFT],
  kind: 'sweep',
  objects: ['bamboo', 'leaves'],
  params: {
    count: { default: 3, min: 2, max: 5, about: 'Number of bamboo canes standing in the grove, rounded to a whole number.' },
    spread: { default: 0.46, min: 0.3, max: 0.72, about: 'Half-width across which the canes stand, as a share of the effect size.' },
    girth: { default: 0.1, min: 0.06, max: 0.14, about: 'Half-thickness of each cane, as a share of the effect size.' },
    joints: { default: 4, min: 2, max: 6, about: 'Number of joint rings along each cane, rounded to a whole number.' },
    frond: { default: 0.42, min: 0.28, max: 0.58, about: 'Length of the leaf sprays on the canes, as a share of the effect size.' },
    bands: { default: 2, min: 1, max: 3, about: 'Number of pale reflection bands sliding across, rounded to a whole number.' },
    width: { default: 0.13, min: 0.07, max: 0.21, about: 'Half-width of each reflected band, as a share of the effect size.' },
    gap: { default: 0.62, min: 0.35, max: 1, about: 'Distance between one reflected band and the next, as a share of the effect size.' },
    angle: { default: 0.12, min: -0.35, max: 0.35, about: 'Slant of the reflected bands in radians.' },
    bend: { default: 0.12, min: 0, max: 1, about: 'How far each reflected band bows: 0 for straight bands, 1 for a deep curve.' },
    travel: { default: 0.2, min: 0, max: 0.8, about: 'How far past the frame edge the bands start and finish, making the slide longer and faster; 0 enters right at the edge.' },
    dial: { default: 0, min: 0, max: 1, about: 'Choose the surface: 0 for upright bamboo canes, 1 for a round clock dial.' },
    glint: { default: 0.55, min: 0.25, max: 1, about: 'Size of the bright glints on the bamboo joints or the clock marks.' },
  },
  variants: {
    clockDial: {
      about: 'A pale reflection bends in a deep arc as it slides across a round brass clock dial with moving hands.',
      colors: ['#f0c060', '#8a5b2f', '#bfe8ff', '#fffbe6'],
      params: { dial: 1, bend: 0.9, gap: 0.7, width: 0.14, angle: -0.08, glint: 0.65 },
    },
    duskGrove: {
      about: 'Four thick dark canes catch two broad amber bands of reflected dusk light.',
      colors: ['#ff9c4a', '#5b2f55', '#ffd98a', '#fff6d8'],
      speed: 0.78,
      params: { count: 4, spread: 0.72, girth: 0.12, bands: 2, width: 0.17, bend: 0.32, frond: 0.48 },
    },
    moonMist: {
      about: 'Three slim silver-blue canes carry long leaves as thin moonlit bands drift past.',
      colors: ['#9fc9ff', '#3c4f8c', '#d9ecff', '#ffffff'],
      speed: 0.85,
      params: { count: 3, girth: 0.08, bands: 3, gap: 0.52, width: 0.1, frond: 0.55, glint: 0.7, angle: 0.2 },
    },
    quickStreak: {
      about: 'A single narrow bright band flashes quickly across a dense grove of five thick canes.',
      params: { count: 5, bands: 1, width: 0.09, gap: 0.5, travel: 0.6, bend: 0.08, glint: 0.4 },
      speed: 1.35,
    },
  },
  build(fx) { draw(fx, false); },
  reduced(fx) { draw(fx, true); },
});
