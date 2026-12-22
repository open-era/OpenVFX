import { defineEffect, fade, keys, type Fx } from '../../core/index.ts';
import { clothWave, wovenCloth } from '../../shapes/cloth-ripples.ts';

type Params = 'radius' | 'folds' | 'weave' | 'width' | 'spacing' | 'count' | 'reach';

function illuminate(fx: Fx<Params>, calm: boolean) {
  const { radius, folds, weave, width, spacing, count, reach } = fx.p;
  const size = radius * Math.sqrt(fx.intensity);
  const phase = fx.rand.angle();
  const turn = fx.rand.range(-0.12, 0.12);
  const opening = keys([0, 0], [0.11, size], [0.67, size], [0.91, 0]);
  // Lay the woven cloth on the floor with slight slab thickness and raise the expanding ripple crests above it.
  for (let i = 0; i < 4; i++) {
    const top = i === 3;
    fx.shape(wovenCloth, {
      name: 'cloth', space: 'ground', pos: u => [0, 0, (0.015 + i * 0.021) * opening(u)],
      dur: 1.65, size: opening, rot: turn,
      color: 'secondary', color2: 'primary', color3: 'accent',
      ...(top ? {} : { glow: 0 }),
      p: { folds, phase, weave },
    });
  }

  const n = Math.round(count);
  for (let i = 0; i < n; i++) {
    const f = i / (n - 1);
    const end = reach * (1 - 0.31 * f);
    const at = 0.08 + spacing * f;
    fx.shape(clothWave, {
      name: i === 0 ? 'crest' : 'echoes', space: 'ground',
      at, dur: 0.91, size: u => opening((at + 0.91 * u) / 1.65),
      pos: u => [0, 0, (0.1 + 0.09 * (1 - f * 0.5) * (1 - 0.45 * u)) * opening((at + 0.91 * u) / 1.65)],
      rot: turn,
      color: i === 0 ? 'primary' : 'accent', color2: 'secondary',
      color3: 'core', glow: 0.52, alpha: fade(0.09, 0.36),
      p: {
        phase, folds,
        radius: u => end * (calm ? 0.82 + 0.18 * u : 0.06 + 0.94 * u * (1.65 - 0.65 * u)),
        width: u => width * (1 - 0.27 * f) * (1.25 - 0.63 * u),
      },
    });
  }
  fx.sound('sparkle', { at: 0.08, volume: 0.45, pitch: 0.78 });
  fx.sound('sparkle', { at: 0.08 + spacing, volume: 0.28, pitch: 1.12 });
}

export default defineEffect({
  id: 'light.cloth-ripples',
  title: 'Expanding light rings on cloth',
  category: 'light',
  use: 'Place this at the centre of an enchanted fabric panel when its stitching comes alive.',
  find: {
    en: ['expanding light rings on cloth', 'glowing fabric ripples', 'light waves on folded silk'],
    zh: ['布料上扩散的光环', '发光的织物波纹', '丝绸光波'],
  },
  events: ['ui.ready', 'checkpoint'],
  kind: 'rings',
  objects: ['cloth'],
  timing: 'once',
  duration: 1.65,
  extent: 2,
  extentMax: 2.8,
  params: {
    radius: { default: 1.9, min: 1.2, max: 2.7, about: 'Scales the whole patch and its light waves.' },
    folds: { default: 0.73, min: 0, max: 1, about: 'Depth of the drape, with 0 for a pressed flat surface.' },
    weave: { default: 22, min: 8, max: 34, about: 'Thread pairs across the fabric from coarse to fine.' },
    width: { default: 0.078, min: 0.04, max: 0.1, about: 'Thickness of the bright bands across the cloth.' },
    spacing: { default: 0.36, min: 0.22, max: 0.5, about: 'Seconds between the first crest and the last echo.' },
    count: { default: 3, min: 2, max: 5, about: 'Number of rings sent out from the centre.' },
    reach: { default: 0.65, min: 0.43, max: 0.69, about: 'How far the outer crest travels towards the hem.' },
  },
  variants: {
    paleInner: {
      about: 'Pale inner rings expand inside a marker or sigil over existing art.',
      parts: { cloth: { off: true } }, colors: ['#bcdcff', '#6482bd', '#d5edf6', '#fffbe9'],
      params: { folds: 0, reach: 0.58, width: 0.074, count: 4 },
    },
    brocade: {
      about: 'Thick amber waves roll across deep crimson folds for a royal banner.',
      colors: ['#ff962d', '#941638', '#ffe48a'], params: { folds: 1, count: 2, width: 0.1 },
    },
    gauze: {
      about: 'Thin, quick echoes trace a fine green weave for a light spell.',
      colors: ['#16f9be', '#13567a', '#e4ffb8'], speed: 1.4,
      params: { weave: 33, count: 5, width: 0.04, folds: 0.34 },
    },
    poolSoundwave: {
      about: 'Crisp aqua and white soundwave rings expand smoothly across pool water.',
      parts: { cloth: { off: true }, echoes: { speed: 1.2, brightness: 0.72 } },
      colors: ['#2ee8ff', '#0777b3', '#9cfaff', '#ffffff'],
      speed: 1.25, glow: 0.75,
      params: { folds: 0, radius: 2.55, reach: 0.69, width: 0.044, count: 2, spacing: 0.22 },
    },
    redCloth: {
      about: 'A folded red woven cloth stirs softly in the breeze with a faint crimson ripple.',
      parts: { echoes: { off: true }, crest: { brightness: 0.55, colors: ['#c92424', '#7a0c12', '#d62828'] } },
      colors: ['#ff3830', '#a8131a', '#d62828'],
      speed: 0.75, glow: 0.05, stretch: [1.28, 0.72],
      params: { folds: 1, weave: 28, radius: 1.75, width: 0.04, reach: 0.52 },
    },
    chipFelt: {
      about: 'A red poker chip impact flashes at the centre of two ripples spreading across flat green felt.',
      colors: ['#6abf86', '#06482f', '#53ab7d', '#a0d196'],
      parts: {
        cloth: { colors: ['#228653', '#08613c', '#318059'] },
        crest: { size: 0.22, speed: 1.25, colors: ['#ff3a31', '#9b1519', '#e73727', '#fff4dc'] },
        echoes: { brightness: 0.78 },
      },
      speed: 1.8, glow: 0, stretch: [1.2, 0.74],
      params: { folds: 0, weave: 34, radius: 1.85, width: 0.082, spacing: 0.25, count: 3, reach: 0.69 },
    },
    rainCanopy: {
      about: 'Quick silver raindrop ripples spread across a taut, rain-dark woven canopy.',
      colors: ['#c6e2f2', '#153243', '#e6f3fa', '#f0f8fc'],
      parts: {
        cloth: { colors: ['#446d84', '#112635', '#668ca1'], brightness: 0.9, glow: 0.2 },
        crest: { brightness: 1.08 },
        echoes: { brightness: 0.82, glow: 0.45 },
      },
      glow: 0.34, speed: 1.35,
      params: { folds: 0.48, weave: 30, radius: 2.15, width: 0.04, spacing: 0.22, count: 5, reach: 0.69 },
    },
    hitRipple: {
      about: 'A sharp red hit ripple snaps outward across taut crimson cloth as if the torso was struck.',
      colors: ['#ff3228', '#8c1016', '#ffd2bd', '#fff6ec'],
      parts: {
        cloth: { colors: ['#a81f1b', '#56080c', '#c93a2e'], brightness: 0.94 },
        crest: { brightness: 1.2, colors: ['#ff4636', '#b01717', '#ff9c82', '#fff2e4'] },
        echoes: { brightness: 0.96, colors: ['#ff2b22', '#8f0d12', '#ffb39c'] },
      },
      speed: 1.4, glow: 0.48, stretch: [0.96, 1.1],
      params: { folds: 0.16, weave: 30, radius: 1.85, width: 0.09, spacing: 0.23, count: 4, reach: 0.66 },
    },
    silkCocoon: {
      about: 'A taut ivory silk shell answers a touch with three soft golden ripples spreading from the touch point.',
      colors: ['#fff4dc', '#efdcb8', '#ffdf9e', '#ffffff'],
      parts: {
        cloth: { colors: ['#fffdf6', '#f0dfbf', '#ffe9bd'], brightness: 1.06, glow: 0.2 },
        crest: { brightness: 1.1, colors: ['#fff6e0', '#edd19b', '#ffe7b4', '#ffffff'] },
        echoes: { brightness: 0.86, glow: 0.55 },
      },
      speed: 1.15, glow: 0.55, stretch: [1.14, 0.88],
      params: { folds: 0.26, weave: 34, radius: 1.8, width: 0.058, spacing: 0.24, count: 3, reach: 0.64 },
    },
  },
  build(fx) { illuminate(fx, false); },
  reduced(fx) { illuminate(fx, true); },
});
