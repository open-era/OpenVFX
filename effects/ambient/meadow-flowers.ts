import { defineEffect, keys, TAU, type Fx } from '../../core/index.ts';
import { meadowOrb, meadowPetals, meadowShine, meadowStem } from '../../shapes/meadow-flowers.ts';

type Params = 'count' | 'spread' | 'height' | 'radius' | 'petals' | 'beats' | 'halo' | 'heart' | 'leaves';

function meadow(fx: Fx<Params>, calm: boolean) {
  const { spread, height, radius, petals, beats, halo, heart, leaves } = fx.p;
  const count = Math.round(fx.p.count);
  const close = { size: keys([0, 1], [0.12, 0.94], [0.51, 0], [1, 0]) };
  const energy = Math.min(1.45, Math.sqrt(fx.intensity));

  // Interleave shorter stems in front of the taller ones.
  const flowers = Array.from({ length: count }, (_, i) => {
    const x = count === 1 ? 0 : i * 2 / (count - 1) - 1;
    const low = count === 4 ? i === 0 || i === 3 : i % 2 === 1;
    const y = low ? -0.1 : 0.08;
    const h = height * (count === 1 ? 1 : (low ? 0.67 : 1) + fx.rand.range(-0.11, 0.11) - 0.08 * x * x);
    const lean = x * 0.19 + fx.rand.range(-0.1, 0.1);
    const room = Math.sqrt(Math.min(1, 3.6 * spread / (count * radius * 2)));
    const size = radius * room * (count === 1 ? 1 : fx.rand.range(0.8, 1.09));
    const phase = x * 0.27 + fx.rand.range(-0.08, 0.08);
    const pulse = (u: number) => {
      const wave = 0.5 + 0.5 * Math.cos(TAU * (u * (calm ? 1 : Math.round(beats)) - phase));
      return calm ? 0.4 + wave * 0.22 : wave * wave;
    };
    const base = x * spread;
    const z = count === 1 ? 0 : (low ? 0.56 : -0.44) + (i < count / 2 ? -0.14 : 0.14);
    const pos = [base + lean * 0.55 * h, y + h, z + 0.05] as const;
    return { base, y, z, h, lean, pos, pulse, size, low, angle: fx.rand.angle() };
  }).sort((a, b) => b.h - a.h);

  // Stagger the flower patch across front and back rows in z while keeping blossoms slightly forward of stems; 2D ignores z/facing.
  for (const { base, y, z, h, lean } of flowers) {
    fx.shape(meadowStem, {
      name: 'stems', facing: 'upright', pos: [base, y + h / 2, z], size: h * 0.671,
      close: {
        p: { length: keys([0, 1], [0.51, 0], [1, 0]) },
        size: keys([0, 1], [0.48, 1], [0.54, 0], [1, 0]),
      },
      color: 'secondary', color2: 'primary', color3: 'accent', glow: 0,
      p: { lean, bend: fx.rand.range(-0.13, 0.13), leaves, length: 1 },
    });
  }
  for (const { pos, pulse, size, angle, low } of flowers) {
    const [px, py, pz] = pos;
    fx.shape(meadowPetals, {
      name: 'petals', facing: count === 1 ? 'upright' : [0, 0.28, 0.96], pos: [px, py, pz], size: u => size * (0.9 + 0.15 * pulse(u)), rot: angle, close,
      color: low ? 'accent' : 'primary', color2: 'secondary', color3: 'core', glow: 0.12,
      p: { petals: Math.round(petals), pulse },
    });
    fx.shape(meadowShine, {
      name: 'shine', facing: 'camera', pos: [px, py, pz + 0.04], size: u => size * halo * (0.38 + 0.81 * pulse(u) * energy),
      close: { alpha: keys([0, 1], [0.31, 0], [1, 0]), size: keys([0, 1], [0.35, 0], [1, 0]) },
      color: 'primary', color2: 'core', glow: 0.9, p: { pulse },
    });
    fx.shape(meadowOrb, {
      name: 'hearts', facing: 'camera', pos: [px, py, pz + 0.07], size: u => size * heart * (0.74 + 0.46 * pulse(u) * energy), close,
      color: 'accent', color2: 'secondary', color3: 'core', glow: 0.16, p: { pulse },
    });
  }
  fx.sound('sparkle', { volume: 0.18, pitch: 1.25 });
}

export default defineEffect({
  id: 'ambient.meadow-flowers',
  title: 'Pulsing meadow flowers',
  category: 'ambient',
  use: 'Place at ground level to send waves of light through a patch of wildflowers.',
  find: {
    en: ['meadow flowers pulsing light', 'glowing wildflowers', 'luminous daisies', 'enchanted flower patch'],
    zh: ['草地花朵脉动发光', '发光野花', '闪亮雏菊', '魔法花丛'],
  },
  events: ['ambient.fireflies'],
  timing: 'loop',
  attack: 0,
  duration: 4,
  release: 0.75,
  center: [0, 0.89],
  extent: 2.65,
  extentMax: 4.1,
  elemental: true,
  kind: 'wave',
  objects: ['stems', 'petals'],
  params: {
    count: { default: 4, min: 1, max: 4, about: 'Number of flowers across the patch, rounded to whole stems.' },
    spread: { default: 1.48, min: 1, max: 2.2, about: 'Distance from the centre to the outer roots.' },
    height: { default: 1.85, min: 1, max: 2.45, about: 'Height of the tallest row above the grass.' },
    radius: { default: 0.53, min: 0.32, max: 0.78, about: 'Size of each blossom and its light.' },
    petals: { default: 5, min: 4, max: 9, about: 'Number of rounded petals around each heart.' },
    beats: { default: 2, min: 1, max: 5, about: 'Whole waves of light per four seconds.' },
    halo: { default: 1.56, min: 0.85, max: 2.1, about: 'Reach of the rays relative to each flower.' },
    heart: { default: 0.38, min: 0.25, max: 0.95, about: 'Radius of the luminous bead relative to each flower.' },
    leaves: { default: 1, min: 0.65, max: 1.2, about: 'Length and breadth of the paired leaves.' },
  },
  variants: {
    lightBubble: {
      about: 'A single bubble of light pulses softly above the ground.',
      objects: false,
      colors: ['#69ccfb', '#4278c2', '#bdf8ff'],
      params: { count: 1, height: 1, radius: 0.78, heart: 0.95, halo: 1.65, beats: 1 },
    },
    buttercups: {
      about: 'A low drift of golden flowers with quick flickers of honey light.',
      colors: ['#ffca45', '#377864', '#ff9d35'],
      params: { count: 4, radius: 0.38, beats: 4, height: 1.4, spread: 1.05 },
    },
    moonGarden: {
      about: 'Three large violet daisies open slowly in the moonlight.',
      colors: ['#b1aaff', '#396a9b', '#ff9cdb'],
      params: { count: 3, petals: 9, radius: 0.72, beats: 1, spread: 1.32 },
    },
    waveBloom: {
      about: 'Glowing blossoms open in travelling waves of cool luminous light.',
      colors: ['#8dffdc', '#38b6ff', '#f4fff2'],
      glow: 1.6,
      params: { count: 4, spread: 1.85, height: 1.7, radius: 0.64, petals: 6, beats: 3, halo: 1.95, heart: 0.6, leaves: 1.05 },
    },
  },
  build(fx) { meadow(fx, false); },
  reduced(fx) { meadow(fx, true); },
});
