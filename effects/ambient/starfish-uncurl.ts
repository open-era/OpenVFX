import { defineEffect, fall } from '../../core/index.ts';
import type { Vec3 } from '../../core/index.ts';
import { seaLanterns, seaStar } from '../../shapes/starfish-uncurl.ts';

function smooth(x: number) {
  const t = Math.max(0, Math.min(1, x));
  return t * t * (3 - 2 * t);
}

export default defineEffect({
  id: 'ambient.starfish-uncurl',
  title: 'Glowing starfish slowly uncurls',
  category: 'ambient',
  use: 'Place at the centre of a tide pool as a luminous sea star wakes and slowly straightens its five hooked arms.',
  find: {
    en: ['glowing starfish arms slowly uncurl', 'bioluminescent sea star', 'five curled rays unfolding', 'starfish waking up', 'underwater creature unfurling'],
    zh: ['发光海星缓慢舒展腕足', '海星苏醒', '海底生物发光', '海星卷曲的五臂展开'],
  },
  events: ['spawn'],
  timing: 'once',
  duration: 3.6,
  extent: 2,
  extentMax: 2.65,
  kind: 'figure',
  objects: ['starfish'],
  elemental: true,
  params: {
    radius: { default: 1.92, min: 1.25, max: 2.52, about: 'Reach of the light around the open star in effect units.' },
    curl: { default: 3.65, min: 1.95, max: 4.05, about: 'Initial bend of each coiled tip in radians.' },
    girth: { default: 1, min: 0.74, max: 1.26, about: 'Thickness of the fleshy arms and central disc.' },
    unfold: { default: 0.62, min: 0.38, max: 0.73, about: 'Fraction of the play taken to straighten the arms.' },
    spots: { default: 7, min: 4, max: 10, about: 'Intervals between luminous beads on each arm.' },
    pearl: { default: 1, min: 0.62, max: 1.32, about: 'Diameter multiplier for the glowing pearls.' },
    count: { default: 19, min: 6, max: 38, about: 'Number of drifting plankton lights around the star.' },
  },
  variants: {
    cushionStar: { about: 'A broad coral star extends short, thick arms dotted with large lights.', colors: ['#ff9860', '#a33265', '#ffde82'], params: { girth: 1.26, radius: 1.47, spots: 4, pearl: 1.27, curl: 2.55 } },
    brittleStar: { about: 'A slender violet star unrolls tightly wound tips in the deep.', colors: ['#916be9', '#39317b', '#55ecff'], params: { girth: 0.75, spots: 10, curl: 4, radius: 2.38, unfold: 0.72 }, speed: 0.85 },
    lagoon: { about: 'A mint green star wakes quickly in a bright cloud of plankton.', colors: ['#33d8ad', '#126a85', '#e0fc67'], params: { count: 38, unfold: 0.4, pearl: 0.77, curl: 3.1 }, speed: 1.3 },
    moonlitOutline: {
      about: 'Moonlight traces a fine silver rim around the five arms of a slowly opening sea star.',
      colors: ['#0c1423', '#060d1e', '#e7f1ff'], glow: 0.22,
      params: { girth: 0.95, spots: 4, curl: 2.1, unfold: 0.44 },
      parts: { pearls: { off: true }, plankton: { off: true } },
    },
  },
  build(fx) {
    const { radius, curl, girth, unfold, spots, pearl, count } = fx.p as Record<'radius' | 'curl' | 'girth' | 'unfold' | 'spots' | 'pearl' | 'count', number>;
    const span = radius * Math.sqrt(fx.intensity);
    const phase = fx.rand.range(0, 2 * Math.PI);
    const rot = Math.PI / 2 + fx.rand.range(-0.25, 0.25);
    const calm = fx.reduced;
    const progress = (u: number) => smooth((u - 0.075) / unfold);
    const bend = (u: number) => 0.08 + curl * (calm ? 0.33 : 1) * (1 - progress(u));
    const size = (u: number) => span * smooth(u / 0.09) * (1 - smooth((u - 0.8) / 0.175));
    const arm = { bend, girth, phase, spots: Math.round(spots) };
    // The sea star is an organic figure, so it keeps its drawing on a plate standing upright in space: it leans
    // back toward the front camera and turns a little to one side, lifting slightly toward the viewer as the arms
    // open. Its pearl lights ride on a plane just in front of the skin so they sit proud of it in depth.
    const yaw = -0.34;
    const pitch = 0.36;
    const facing: Vec3 = [Math.cos(pitch) * Math.sin(yaw), Math.sin(pitch), Math.cos(pitch) * Math.cos(yaw)];
    const bodyZ = (u: number) => (0.05 + 0.04 * progress(u)) * size(u);
    const pearlZ = (u: number) => bodyZ(u) + (0.04 + 0.02 * progress(u)) * size(u);
    fx.shape(seaStar, {
      name: 'starfish', dur: 3.6, size, rot, pos: u => [0, 0, bodyZ(u)], facing,
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.16,
      p: arm,
    });
    fx.shape(seaLanterns, {
      name: 'pearls', dur: 3.6, size, rot, pos: u => [0, 0, pearlZ(u)], facing,
      color: 'core', color2: 'accent', glow: 0.82,
      p: { ...arm, pearl, front: u => calm ? 0.65 : 1.14 * progress(u) },
    });
    fx.sprites({
      name: 'plankton', sprite: 'mote', at: 0.18, emit: 2.34, life: [0.46, 0.86], count: count * fx.intensity,
      from: { shape: 'ring', r: 0.59 * span }, speed: [0.08 * span, 0.25 * span], spread: 0.55,
      gravity: -0.36, drag: 1.4, size: [0.023 * span, 0.049 * span], sizeOver: fall(0.18),
      depthOffset: p => (p.r[3] - 0.5) * 1.1 * span * (0.35 + 0.65 * p.u),
      color: ['core', 'accent', 'primary'], glow: 0.82,
    });
    fx.sound('sparkle', { at: 0.28 + 1.8 * unfold, pitch: 0.83, volume: 0.27 });
  },
});
