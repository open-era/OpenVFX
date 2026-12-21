import { defineEffect, ease, fade, keys, ramp } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { disc, ring } from '../../shapes/basic.ts';

type Params = 'size' | 'puffs' | 'grains' | 'rise' | 'spread' | 'holeSize' | 'puffSize';

const DURATION = 0.7;

function make(fx: Fx<Params>, calm: boolean): void {
  const S = fx.p.size * Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const chunk = fx.look.chunk;
  const P = S / Math.sqrt(chunk);
  const holeR = 0.28 * fx.p.holeSize * S;
  const dust: readonly Role[] = ['accent', 'primary', 'accent', 'core', 'secondary'];
  const rise = fx.p.rise;
  const spread = fx.p.spread;

  // 1. The hole: a small dark mouth in the floor that the dust comes out of (an object).
  fx.shape(disc, {
    name: 'hole', space: 'ground', dur: DURATION * 0.9, size: holeR * 1.5,
    color: fx.recoloured('hole') ? 'secondary' : 'dark',
    alpha: keys([0, 0.9], [0.7, 0.9], [1, 0]),
    p: { radius: 0.62, hole: -0.1, bloom: 0 },
  });

  // 2. A thin ring of dust on the rim, kicked out as the first puff leaves.
  fx.shape(ring, {
    name: 'rim', space: 'ground', dur: 0.3, size: holeR * 3.2 * spread,
    color: 'accent', color2: 'core',
    alpha: keys([0, 0.45], [0.4, 0.3], [1, 0]), glow: soft ? 0.3 : 0,
    p: { radius: ramp(0.3, 0.9, ease.outCubic), width: ramp(0.1, 0.02, ease.out), bloom: 0 },
  });

  // 3. Soft puffs rising out of the hole one after another, drifting up and thinning.
  const waves = 3;
  for (let i = 0; i < waves; i++) {
    fx.sprites({
      name: 'puffs', sprite: 'puff', at: 0.02 + i * 0.09,
      count: fx.p.puffs * fx.intensity * (i === 1 ? 1.2 : 1) / waves + 1, emit: 0.05, life: [0.32, 0.5],
      from: { shape: 'disc', r: holeR * 0.6 },
      dir: Math.PI / 2, spread: 0.3 * spread,
      speed: [1.5 * S * rise * (1 - i * 0.12), 2.6 * S * rise * (1 - i * 0.12)], drag: 2.6, gravity: -0.5 * S,
      size: soft ? [0.17 * fx.p.puffSize * P, 0.26 * fx.p.puffSize * P] : [0.14 * fx.p.puffSize * P, 0.22 * fx.p.puffSize * P],
      sizeOver: keys([0, 0.4], [0.3, 1.1], [0.75, 1.3], [1, 0]),
      rot: [0, 6.28], spin: calm ? 0 : [-1.6, 1.6],
      color: fx.recoloured('puffs') ? ['primary', 'secondary', 'accent'] : dust,
      alpha: soft ? 0.95 : 0.95, alphaOver: fade(0.08, 0.55), glow: 0.3,
    });
  }

  // 4. Fine grains flicked up and out of the hole, falling back under real gravity.
  fx.sprites({
    name: 'grains', sprite: 'mote', at: 0.01,
    count: fx.p.grains * fx.intensity, emit: 0.1, life: [0.3, 0.55],
    from: { shape: 'disc', r: holeR * 0.7 },
    dir: Math.PI / 2, spread: 0.7 * spread,
    speed: [2 * S * rise, 4 * S * rise], drag: 1.6, gravity: 3.2 * S,
    size: [0.04 * Math.max(0.8, Math.sqrt(S)), 0.075 * Math.max(0.8, Math.sqrt(S))],
    sizeOver: keys([0, 0.8], [0.6, 1], [1, 0]),
    color: ['accent', 'accent', 'primary', 'core'], alpha: 1, alphaOver: fade(0.05, 0.5), glow: 0.2,
  });

  fx.sound('hit', { volume: 0.16, pitch: 1.5 });
  fx.sound('whoosh', { at: 0.03, volume: 0.14, pitch: 1.6 });
}

export default defineEffect({
  id: 'earth.hole-dust-puff',
  title: 'Hole dust puff',
  category: 'earth',
  use: 'A small hole in the floor, wall or ground coughs out a few soft puffs and grains of dust: place it on the hole, a tack tapped in, a burrow mouth or a crack.',
  find: {
    en: ['small dust puff from hole', 'dust puffing from a hole', 'tapped tacks puffing dust', 'hole dust puff', 'burrow dust', 'tack tap dust', 'dust out of a crack', 'puff of dust'],
    zh: ['æ´žå£å†’å‡ºç°å°˜', 'å°æ´žå–·å°˜', 'æ•²é’‰æ‰¬å°˜', 'ä¸€ç¼•å°˜åœŸ', 'åœ°æ´žçƒŸå°˜'],
  },
  events: ['footstep', 'spawn'],
  timing: 'once',
  duration: DURATION,
  extent: 1.2,
  extentMax: 6.5,
  kind: 'vapour',
  objects: ['hole'],
  params: {
    size: { default: 1, min: 0.5, max: 2, about: 'Overall scale of the hole and its puffs; 1 is a small hole about a third of a character wide.' },
    puffs: { default: 6, min: 2, max: 18, about: 'How many soft puffs rise out of the hole.' },
    puffSize: { default: 1, min: 0.5, max: 1.8, about: 'Size of each puff: 0.5 is thin wisps, 1.8 is round clouds.' },
    grains: { default: 8, min: 2, max: 24, about: 'How many fine grains are flicked out and fall back.' },
    rise: { default: 1, min: 0.5, max: 1.8, about: 'How fast and how high the dust is pushed up out of the hole.' },
    spread: { default: 1, min: 0.5, max: 1.8, about: 'How widely the dust fans out sideways around the rim.' },
    holeSize: { default: 1, min: 0.5, max: 2, about: 'Width of the hole the dust comes out of.' },
  },
  variants: {
    chalk: {
      about: 'Pale chalky plaster dust: many fine light puffs that hang and drift.',
      colors: ['#f4f1e8', '#c9c4b6', '#ffffff'],
      params: { puffs: 12, puffSize: 0.75, grains: 16, rise: 0.8 },
    },
    sand: {
      about: 'Warm ochre sand spitting out wide and low from a burrow.',
      colors: ['#e6bc78', '#a87b3c', '#fff0cf'],
      params: { spread: 1.6, rise: 0.7, grains: 22, holeSize: 1.4 },
    },
    geyser: {
      about: 'A hard, tall jet of dark soil from a pinhole, with few big puffs.',
      colors: ['#8a6a4c', '#4e3822', '#c9a57d'],
      params: { rise: 1.8, puffs: 4, puffSize: 1.5, spread: 0.55, holeSize: 0.6 },
    },
    mini: {
      about: 'A tiny tack-sized puff: a barely-there flick of dust.',
      colors: ['#ffd24a', '#c96a1e', '#fff6d6'],
      params: { size: 0.7, puffs: 4, grains: 5, puffSize: 1.3, holeSize: 0.8 },
    },
    clawed: {
      about: 'Dark soil clawed up around a burrow mouth: heavy clods of dirt flung wide around the rim with only a thin wisp of dust.',
      colors: ['#9a6a3a', '#5a3a20', '#e8c9a0'],
      params: { grains: 24, spread: 1.55, rise: 0.9, puffs: 2, puffSize: 0.65, holeSize: 1.25, size: 1 },
      parts: { grains: { size: 1.4 } },
      glow: 0.65,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
