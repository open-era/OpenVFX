import { defineEffect, ease, fade, fall, clamp01 } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { armBody, armCrest, armVeins } from '../../shapes/arm-vein-pulse.ts';

type Params = 'length' | 'spread' | 'girth' | 'travel' | 'wake' | 'thickness' | 'capillaries' | 'motes';

/** Play length in seconds: a whole number of drawings at 15 fps and 12 fps, so the stepped themes never stutter. */
const DUR = 1.6;
/** When the pulse leaves the shoulders, and how much of `travel` it spends crossing the arms. */
const START = 0.04;
const SWEEP = 0.88;
/** Front position in arm-local height: from just above the shoulders to well below the fingertips. */
const FRONT_TOP = 0.94;
const FRONT_BOTTOM = -1.24;
const FRONT_RANGE = FRONT_TOP - FRONT_BOTTOM;
/** Where a finger vein ends, so the motes are shed when the crest reaches the hands. */
const ARRIVE_Y = -0.86;
const ARRIVE_X = 1 - Math.sqrt((1 - (FRONT_TOP - ARRIVE_Y) / FRONT_RANGE) / 2);

function make(fx: Fx<Params>, calm: boolean): void {
  const { length, spread, girth, travel, wake, thickness, capillaries, motes } = fx.p;
  const L = length * Math.sqrt(fx.intensity);
  const fronts = calm
    ? -1.35
    : (u: number) => FRONT_TOP - FRONT_RANGE * ease.inOut(clamp01((u - START) / (SWEEP * travel)));
  const arriveU = calm ? 0.5 : START + SWEEP * travel * ARRIVE_X;
  const tArrive = DUR * arriveU;

  // The arms stay present like the body they belong to, then dissolve once the pulse has reached the hands.
  const armsAlpha = (u: number) => ease.smooth(clamp01((0.97 - u) / 0.16));
  const veinsAlpha = (u: number) => ease.smooth(clamp01((0.99 - u) / 0.17));
  const crestAlpha = (u: number) => clamp01((0.97 - u) / 0.10);

  // Body silhouette: the object the effect runs over.
  fx.shape(armBody, {
    name: 'arms', dur: DUR, size: L,
    color: 'secondary', color2: 'primary', color3: 'accent',
    p: { girth, tilt: spread },
    alpha: armsAlpha, glow: 0.08,
  });

  // Capillary network: dim everywhere, bright behind the advancing front with a lingering wake.
  fx.shape(armVeins, {
    name: 'veins', dur: DUR, size: L,
    color: 'primary', color2: 'accent', color3: 'core',
    p: { girth, tilt: spread, front: fronts, wake: calm ? 2.6 : wake, width: thickness, cap: capillaries },
    alpha: veinsAlpha, glow: 0.55,
  });

  // The bright crest sweeping down each arm; in reduced motion the veins glow steadily instead.
  if (!calm) {
    fx.shape(armCrest, {
      name: 'pulse', dur: DUR, size: L,
      color: 'accent', color2: 'core', color3: 'primary',
      p: { girth, tilt: spread, front: fronts, band: 0.05 * (0.8 + 0.3 * thickness) },
      alpha: crestAlpha, glow: 0.9,
    });
  }

  // Motes shed from both hands as the pulse arrives.
  const cos = Math.cos(spread);
  const sin = Math.sin(spread);
  const hand = (side: 1 | -1): [number, number] => {
    const lx = 0.010, ly = -0.720;
    const mx = 0.465 + lx * cos - ly * sin;
    const my = lx * sin + ly * cos;
    return [side * mx * L, my * L];
  };
  const perHand = Math.round((motes * fx.intensity) / 2);
  if (perHand > 0) {
    for (const side of [1, -1] as const) {
      fx.sprites({
        name: 'motes', sprite: 'mote', at: tArrive, count: perHand, emit: 0.05,
        from: { shape: 'disc', r: 0.12 * L * girth, at: hand(side) },
        life: [0.34, 0.6], speed: calm ? [0.12, 0.34] : [0.3, 0.85],
        gravity: -0.5, drag: 2.2,
        size: [0.045, 0.085], sizeOver: fall(0.25),
        color: ['core', 'accent', 'primary'], glow: 0.9, alphaOver: fade(0.08, 0.6),
      });
    }
  }

  fx.sound('charge', { volume: 0.45, pitch: 0.95 });
  fx.sound('sparkle', { at: tArrive, volume: 0.5 });
  if (!calm) fx.feel({ shake: 0.05 });
}

export default defineEffect({
  id: 'buff.arm-vein-pulse',
  title: 'Arm vein pulse',
  category: 'buff',
  use: 'Play on a character whose arms flush with light: glowing veins light from the shoulders and pulse down both arms into the hands.',
  find: {
    en: ['glowing veins pulse down arms', 'glowing arm veins', 'vein pulse down arms', 'energy running down arms', 'power surge through arms', 'vein glow arms buff'],
    zh: ['手臂血管发光', '手臂脉络脉冲', '能量顺手臂流下', '血管发光涌动', '强化手臂光效'],
  },
  events: ['levelup', 'charge.release'],
  timing: 'once',
  duration: DUR,
  extent: 2.2,
  extentMax: 2.75,
  elemental: true,
  kind: 'branch',
  objects: ['arms'],
  params: {
    length: { default: 1.55, min: 1.25, max: 1.9, about: 'Size of each arm from shoulder to fingertips.' },
    spread: { default: 0.17, min: 0.04, max: 0.34, about: 'Outward tilt of the arms, from parallel to wide spread, in radians.' },
    girth: { default: 1, min: 0.78, max: 1.22, about: 'Thickness of both arms and the vein network inside them.' },
    travel: { default: 0.58, min: 0.4, max: 0.72, about: 'Share of the play the pulse takes to run from shoulders to fingertips.' },
    wake: { default: 0.42, min: 0.2, max: 0.8, about: 'Length of the glowing trail left behind the pulse along each arm.' },
    thickness: { default: 1, min: 0.7, max: 1.4, about: 'Weight of the glowing vein lines.' },
    capillaries: { default: 1, min: 0, max: 1, about: 'Density of the fine vessels branching off the main veins; 0 for trunks only.' },
    motes: { default: 16, min: 0, max: 32, about: 'Bright motes shed from the hands as the pulse arrives; 0 for none.' },
  },
  variants: {
    rage: {
      about: 'A hot red-orange surge racing down the arms with thick veins and a shower of shed sparks.',
      colors: ['#ff7b33', '#7a1d24', '#ffd66b', '#fff2cc'],
      speed: 1.1,
      params: { travel: 0.42, wake: 0.56, thickness: 1.28, motes: 26 },
    },
    frost: {
      about: 'A slow icy blue pulse creeping down the arms with a long pale afterglow and only a few motes.',
      colors: ['#7ad8ff', '#1d3c78', '#d8f4ff', '#f4ffff'],
      speed: 0.82,
      params: { travel: 0.72, wake: 0.8, thickness: 0.85, motes: 6 },
    },
    toxin: {
      about: 'A sickly green surge with heavy vein lines, a short bright afterglow and drifting spores.',
      colors: ['#8cff5a', '#15552a', '#e8ff8a', '#f8ffe0'],
      params: { travel: 0.5, wake: 0.32, thickness: 1.38, motes: 30 },
    },
    quiet: {
      about: 'A faint violet mark of glowing veins alone, with the sweeping crest and hand motes switched off.',
      colors: ['#b388ff', '#3c2a78', '#e8d8ff', '#fff6ff'],
      params: { wake: 0.75, thickness: 0.9 },
      parts: { pulse: { off: true }, motes: { off: true } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
