import { defineEffect, ease, keys } from '../../core/index.ts';
import { rippleGaze } from '../../shapes/ripple-split-eyes.ts';

type Control = 'radius' | 'span' | 'spacing' | 'tilt' | 'slit' | 'depth' | 'split' | 'count' | 'travel' | 'crest';

export default defineEffect({
  id: 'water.ripple-split-eyes',
  title: 'Ripples split reflected glowing eyes',
  category: 'water',
  use: 'Place at the waterline below a watching creature when a disturbance breaks its reflected stare into streaks.',
  find: {
    en: ['ripples split reflected glowing eyes', 'eyes reflected in rippling water', 'shattered eyeshine on a pond', 'glowing gaze broken by waves', 'monster eyes in a puddle'],
    zh: ['涟漪打碎发光的眼睛倒影', '水面上的眼睛倒影', '波纹扭曲发光双眼', '池塘里的怪物眼睛'],
  },
  events: ['hit.heavy'],
  timing: 'once', duration: 2.4, extent: 2.2, extentMax: 2.7,
  kind: 'rings', objects: ['eyes'], elemental: true,
  params: {
    radius: { default: 2.2, min: 1.6, max: 2.7, about: 'Half-width of the reflecting water in world units.' },
    span: { default: 0.29, min: 0.22, max: 0.33, about: 'Half-width of each eye relative to the pool radius.' },
    spacing: { default: 0.4, min: 0.36, max: 0.49, about: 'Distance from the centre to each pupil in pool radii.' },
    tilt: { default: 0.24, min: 0.04, max: 0.4, about: 'Upward slope of the outer eye corners.' },
    slit: { default: 0.14, min: 0.08, max: 0.24, about: 'Half-width of the pupil as a fraction of the eye.' },
    depth: { default: 0.51, min: 0.38, max: 0.66, about: 'Front-to-back reach of the water relative to its width.' },
    split: { default: 0.12, min: 0.055, max: 0.18, about: 'Displacement of the reflection on either side of a crest.' },
    count: { default: 3, min: 2, max: 5, about: 'Number of successive ripples crossing the eyes.' },
    travel: { default: 0.68, min: 0.54, max: 0.76, about: 'Share of the play occupied by the spreading wave train.' },
    crest: { default: 0.034, min: 0.021, max: 0.055, about: 'Thickness of each bright water rim in surface coordinates.' },
  },
  variants: {
    crocodile: { about: 'A low, widely spaced green stare breaks into two lazy rings in a swamp.',
      colors: ['#bcf953', '#247455', '#69dcb4'], speed: 0.78, params: { spacing: 0.49, tilt: 0.06, count: 2, depth: 0.39, split: 0.065 } },
    ambush: { about: 'Fierce amber slits flare above five fast ripples before an attack.',
      colors: ['#ff942e', '#9f2135', '#ffe789'], speed: 1.34, params: { tilt: 0.39, slit: 0.085, span: 0.33, count: 5, travel: 0.56 } },
    moonPool: { about: 'Broad silver crests scatter a small blue gaze into long shards of light.',
      colors: ['#80eafa', '#4976cf', '#d1baff'], params: { span: 0.23, depth: 0.65, split: 0.175, crest: 0.05, travel: 0.76 } },
  },
  build(fx) {
    const { radius, span, spacing, tilt, slit, depth, split, count, travel, crest } = fx.p as Record<Control, number>;
    const r = radius * Math.sqrt(fx.intensity);
    const calm = fx.reduced;
    const flat = fx.look.solid > 0;
    const gaze = fx.rand.range(-0.12, 0.12);
    const origin = fx.rand.range(-0.13, 0.13);
    const phase = fx.rand.range(0, Math.PI * 2);
    const open = keys([0, 0], [0.14, 1], [0.29, 0.95], [0.7, 1], [0.81, 0.85], [0.94, 0]);
    const reveal = (u: number) => ease.out(Math.min(1, open(u) * 2.1));
    const reach = (u: number) => r * reveal(u);
    const waves = calm ? 2 : Math.round(count);
    const gap = 0.68 / waves;
    const front = (u: number) => {
      const t = Math.min(1, Math.max(0, (u - 0.16) / travel));
      return calm ? 0.53 + 0.22 * ease.smooth(t) : (0.94 + gap * (waves - 0.4)) * (0.64 * t + 0.36 * ease.out(t)) - 0.06;
    };
    const profile = { span, spacing, tilt, slit, open, gaze };
    const water = { ...profile, origin, phase, front, gap, count: waves, split: calm ? split * 0.36 : split, crest };
    const surface = { space: 'ground' as const, pos: [0, -0.15 * r] as const, size: [reach, (u: number) => reach(u) * depth] as const };
    fx.shape(rippleGaze, { ...surface, name: 'glints', color: 'primary', color2: 'secondary',
      p: { ...water, plane: 3 }, glow: 0.27, alpha: flat ? 1 : u => 0.65 * reveal(u) });
    fx.shape(rippleGaze, { ...surface, name: 'reflection', color: 'primary', color2: 'secondary', color3: 'accent',
      p: { ...water, plane: 1 }, glow: 0.36, alpha: flat ? 1 : u => 0.88 * reveal(u) });
    fx.shape(rippleGaze, { ...surface, name: 'ripples', color: 'secondary', color2: 'accent', color3: 'core',
      p: { ...water, plane: 2 }, glow: 0.53, alpha: flat ? 1 : reveal });
    fx.shape(rippleGaze, { name: 'eyes', pos: [0, 0.29 * r], size: [reach, u => reach(u) * 0.83],
      color: 'primary', color2: 'accent', color3: 'core', glow: 0.59, alpha: flat ? 1 : reveal, p: profile });
    fx.sound('hit', { at: 0.39, volume: 0.12, pitch: 0.68 });
  },
});
