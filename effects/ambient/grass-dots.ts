import { defineEffect, keys, type Fx } from '../../core/index.ts';
import { grassFan, grassLight } from '../../shapes/grass-dots.ts';

type Params = 'count' | 'spread' | 'radius' | 'height' | 'sway' | 'pulse' | 'beats' | 'tufts';

function patch(fx: Fx<Params>, calm: boolean) {
  const p = fx.p;
  const half = p.spread * 0.5;
  const beats = Math.round(p.beats);
  const pulse = p.pulse * (calm ? 0.15 : 1);
  const count = Math.max(3, Math.round(p.count * Math.sqrt(fx.intensity)));
  const tufts = Math.round(p.tufts);
  const close = { size: keys([0, 1], [0.72, 0]) };

  function grass(front: boolean) {
    const name = front ? 'blades' : 'tallGrass';
    const painted = fx.recoloured(name);
    const rows = front ? tufts - 1 : tufts;
    const height = p.height * (front ? 0.39 : 1);
    const seed = fx.rand.next();
    const planes: readonly [number, number][] = front ? [[0, 0.3], [1, 0.46]] : [[0, -0.46], [1, -0.24]];
    for (const [slot, z] of planes) {
      fx.shape(grassFan, {
        name, facing: 'upright', pos: [0, 0, z], size: [half + 0.68, 1.32 + height * 0.5],
        color: painted ? 'secondary' : 'good', color2: painted ? (front ? 'primary' : 'accent') : 'good',
        color3: painted ? 'primary' : 'gold', glow: 0,
        p: {
          bend: p.sway * (calm ? 0.1 : 1), height, half, rows, base: front ? -0.96 : -0.61,
          shade: front ? 0.76 : 0.48, seed, slot, slots: planes.length,
        },
        close: { size: keys([0, 1], [0.88, 0]) },
      });
    }
  }

  grass(false);
  const dots = { count, half, radius: p.radius, pulse, beats, seed: fx.rand.next(), calm: calm ? 1 : 0 };
  const size = [half + 0.68, 1.36] as const;
  const dotPlanes: readonly [number, number][] = [[0, -0.16], [1, 0.03], [2, 0.22]];
  for (const [slot, z] of dotPlanes) {
    fx.shape(grassLight, {
      name: 'dots', facing: 'upright', pos: [0, 0, z], size, p: { ...dots, slot, slots: dotPlanes.length },
      color: fx.recoloured('dots') ? 'primary' : 'good', color2: 'core',
      color3: fx.recoloured('dots') ? 'accent' : 'good', glow: 0.18, close,
    });
  }
  const rippleColor = fx.recoloured('ripples') ? 'accent' : 'good';
  for (const [slot, z] of dotPlanes) {
    fx.shape(grassLight, {
      name: 'ripples', facing: 'upright', pos: [0, 0, z + 0.015], size, loop: false, dur: 1.1,
      p: { ...dots, intro: 1, slot, slots: dotPlanes.length },
      color: rippleColor, color2: 'core', color3: rippleColor, glow: 0.2, close,
    });
  }
  grass(true);
  fx.sound('sparkle', { volume: 0.22 });
}

export default defineEffect({
  id: 'ambient.grass-dots',
  title: 'Green dots in grass',
  category: 'ambient',
  kind: 'glints',
  objects: ['tallGrass', 'blades'],
  use: 'Mark a patch of grass with little pulsing green lights by playing this at the centre of the patch.',
  find: {
    en: ['green dots in grass', 'meadow lights', 'glowing dots', 'green fireflies', 'sparkling grass', 'lawn'],
    zh: ['草丛中的绿点', '草地光点', '绿色萤火虫', '发光草丛'],
  },
  events: ['ambient.dust'],
  timing: 'sustained',
  duration: 3,
  release: 0.46,
  extent: 2.7,
  extentMax: 3.9,
  params: {
    count: { default: 10, min: 4, max: 15, about: 'Number of green dots in the patch.' },
    spread: { default: 4.4, min: 3.3, max: 6, about: 'Width of the patch in world units.' },
    radius: { default: 0.14, min: 0.09, max: 0.19, about: 'Radius of a resting dot in world units.' },
    height: { default: 1.65, min: 1.2, max: 2.2, about: 'Height of the tallest tufts behind the dots.' },
    sway: { default: 0.19, min: 0, max: 0.31, about: 'Sideways bend at the blade tips, with 0 for still grass.' },
    pulse: { default: 0.6, min: 0, max: 0.95, about: 'Strength of the pulse, with 0 for steady dots.' },
    beats: { default: 2, min: 1, max: 4, about: 'Whole pulses per three seconds.' },
    tufts: { default: 8, min: 6, max: 12, about: 'Number of tufts across the back of the patch.' },
  },
  variants: {
    mapReady: {
      about: 'Circles contract into steady green markers over a map as locations come online.',
      colors: ['#23df65', '#09643f', '#75ff88', '#edffd9'],
      parts: { tallGrass: { off: true }, blades: { off: true }, ripples: { colors: ['#ffb331', '#ffb331', '#ffdf8c'] } },
      params: { pulse: 0, count: 7, radius: 0.17 },
    },
    moonlit: {
      about: 'Tall blue grass holds a few large, slowly pulsing lights for a moonlit clearing.',
      colors: ['#58edff', '#26297f', '#4672cf', '#edffff'],
      params: { height: 2.1, radius: 0.19, beats: 1, count: 6 },
    },
    wildflowers: {
      about: 'A dense strip of short grass dotted with small golden lights for a summer meadow.',
      parts: { dots: { colors: '#ffbe34' }, ripples: { off: true } },
      params: { tufts: 12, height: 1.26, radius: 0.11, count: 15, pulse: 0.3 },
    },
    frostRime: {
      about: 'Crisp white rime crystals sparkle briskly across a stiff patch of frosted grass.',
      colors: ['#e8f6ff', '#5d7d7c', '#c7e6f5', '#ffffff'],
      glow: 1.2,
      parts: {
        dots: { colors: ['#ffffff', '#dff5ff', '#ffffff'] },
        ripples: { colors: ['#e8f8ff', '#ffffff', '#c7e8ff'] },
      },
      params: { count: 15, radius: 0.09, pulse: 0.9, beats: 4, sway: 0.06, tufts: 10 },
    },
  },
  build(fx) { patch(fx, false); },
  reduced(fx) { patch(fx, true); },
});
