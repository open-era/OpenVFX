import { defineEffect, keys, type Fx } from '../../core/index.ts';
import { coolingCrust } from '../../shapes/cooling-ember-cracks.ts';

type Param = 'radius' | 'grain' | 'width' | 'heat' | 'ripple' | 'embers' | 'cooling';
const duration = 2.2;

function paint(fx: Fx<Param>, calm: boolean) {
  const { radius, grain, width, heat, ripple, embers, cooling } = fx.p;
  const span = radius * Math.sqrt(fx.intensity);
  const size = keys([0, span], [0.8, span], [0.9, 0]);
  const reach = keys([0, 0.18], [0.09, 0.94], [0.14, 1], [0.62, 1], [0.76, 0.72], [0.87, 0]);
  const energy = keys([0, 0.45], [0.09, heat], [cooling, 0.54], [0.86, -0.32], [0.94, -0.7]);
  const p = { grain, width, heat: energy, wave: calm ? 0 : ripple, reach, shift: fx.rand.next() * 9 };
  fx.shape(coolingCrust, {
    name: 'stone', dur: duration, space: 'ground', size, glow: 0,
    color: 'secondary', color2: 'primary', color3: 'accent',
    p: { ...p, stone: 1, tone: fx.recoloured('stone') ? 1 : 0 },
  });
  const toned = fx.recoloured('seams') || fx.look.element;
  fx.shape(coolingCrust, {
    name: 'seams', dur: duration, space: 'ground', size, glow: 0.46,
    color: toned ? 'primary' : 'gold', color2: toned ? 'secondary' : 'bad',
    color3: fx.look.backdrop === 'light' && !toned ? 'light' : 'core', p,
  });
  fx.sprites({
    name: 'embers', at: 0.16, emit: 0.96, sprite: 'mote', count: fx.intensity * embers,
    from: { shape: 'line', from: [-0.53 * span, 0], to: [0.53 * span, 0] },
    life: [0.31, 0.66], speed: [0.08, 0.37],
    gravity: calm ? -0.48 : -3.8, drag: 1.3, size: [0.06, 0.12],
    sizeOver: keys([0, 0], [0.12, 1], [0.7, 0.54], [1, 0]),
    color: fx.recoloured('embers') || fx.look.element ? ['core', 'accent', 'secondary'] : ['core', 'gold', 'bad'],
    glow: 0.85,
  });
  fx.sound('heavy', { volume: 0.32, pitch: 0.76 });
  fx.sound('sparkle', { at: 0.32, volume: 0.22, pitch: 0.66 });
}

export default defineEffect({
  id: 'earth.cooling-ember-cracks',
  title: 'Cooling ember cracks on stone',
  category: 'earth',
  use: 'Place on the ground after a fiery impact to let the heat recede into the deepest stone cracks.',
  find: {
    en: ['cooling ember cracks on stone', 'lava crust cooling', 'smouldering rock fissures'],
    zh: ['岩石裂缝中的余烬', '熔岩冷却', '石缝余火'],
  },
  events: ['hit.heavy'],
  timing: 'once',
  duration,
  extent: 2.2,
  extentMax: 3.2,
  kind: 'branch',
  objects: [],
  elemental: true,
  params: {
    radius: { default: 2.2, min: 1.5, max: 3.2, about: 'Radius of the fractured ground in units.' },
    grain: { default: 2.65, min: 1.7, max: 4.1, about: 'Higher values break the stone into smaller plates.' },
    width: { default: 0.112, min: 0.04, max: 0.16, about: 'Width of the fissures between plates.' },
    heat: { default: 1.25, min: 0.85, max: 1.7, about: 'Peak heat at the centre of the stone.' },
    ripple: { default: 0.09, min: 0, max: 0.58, about: 'Strength of outward light waves, 0 for still seams.' },
    embers: { default: 23, min: 0, max: 54, about: 'Number of rising cinders, 0 for none.' },
    cooling: { default: 0.54, min: 0.3, max: 0.72, about: 'Fraction of the duration before only buried heat remains.' },
  },
  variants: {
    ripple: {
      about: 'Bands of blue light ripple through the cracks of an enchanted stone floor.',
      colors: ['#29bfea', '#243864', '#83ffdd', '#ecfffa'],
      params: { ripple: 0.58, embers: 0, cooling: 0.72, grain: 3.5, heat: 1.02 },
      speed: 0.72,
    },
    magma: {
      about: 'Broad rivers of molten rock break through a fresh lava crust.',
      colors: ['#ff7318', '#702537', '#ffbc26', '#fff5a6'],
      params: { width: 0.14, grain: 1.9, embers: 46, heat: 1.58 },
    },
    ash: {
      about: 'Fine ruby veins wink out quickly under a layer of spent ash.',
      colors: ['#ec4527', '#483441', '#ff8e57'],
      params: { width: 0.052, grain: 3.7, cooling: 0.32, embers: 7 },
      speed: 1.35,
    },
    spreadingAshVeins: {
      about: 'Fine red veins spread outward through a bed of grey ash.',
      reverse: true,
      colors: ['#f71823', '#850c18', '#ff4531', '#ff5a42'],
      parts: { stone: { colors: ['#565356', '#454347', '#666265'] } },
      params: { radius: 2.6, grain: 4.1, width: 0.071, heat: 1.55, ripple: 0, embers: 0, cooling: 0.41 },
      speed: 0.76,
      glow: 0.65,
    },
    oilySheen: {
      about: 'An iridescent oily sheen shimmers and fades across dark stone.',
      colors: ['#3fd4b8', '#221c30', '#c850d8', '#d8f478'],
      params: { width: 0.16, grain: 1.7, heat: 1.15, ripple: 0.52, embers: 0, cooling: 0.46 },
      glow: 0.65,
      speed: 0.85,
    },
    coolingWax: {
      about: 'Fine cracks open in a pool of melted beeswax as its warm sheen fades.',
      colors: ['#ffda87', '#ffedb8', '#fff7d8', '#fff1c4'],
      params: { radius: 1.7, grain: 1.75, width: 0.04, heat: 1.53, ripple: 0, embers: 0, cooling: 0.53 },
      glow: 0.25,
      speed: 0.65,
    },
    sulphurVeins: {
      about: 'Hairline cracks glow lemon yellow through a crust of sulphur.',
      colors: ['#ffea39', '#947611', '#ffdb34', '#ffffed'],
      params: { grain: 3.85, width: 0.046, heat: 1.62, ripple: 0, embers: 0, cooling: 0.72 },
      glow: 1.1,
      speed: 0.8,
    },
    fusedSand: {
      about: 'Fine glowing cracks branch through a patch of fused sandy ground as the heat dies.',
      colors: ['#ffd45e', '#c95f1a', '#fff2b0', '#fffce8'],
      parts: { stone: { colors: ['#8a6b43', '#c9aa78', '#eed8a6'] } },
      params: { radius: 2.45, grain: 4.0, width: 0.068, heat: 1.68, ripple: 0, embers: 0, cooling: 0.66 },
      glow: 1.35,
      speed: 0.9,
    },
    stoneToSkin: {
      about: 'Grey stone seams fade and warm into soft skin tones as the hairline fracture closes back up.',
      reverse: true,
      colors: ['#9d8d95', '#e8b69c', '#f8d7c2', '#f4e2dc'],
      parts: {
        stone: { colors: ['#f0c1a6', '#d9a084', '#fbe1cd'] },
        seams: { colors: ['#8a7c85', '#f6d8cc'] },
      },
      params: { radius: 2.3, grain: 4.1, width: 0.048, heat: 1.12, ripple: 0, embers: 0, cooling: 0.67 },
      glow: 0.32,
      speed: 0.85,
    },
    coolingCeramic: {
      about: 'Hairline blue-grey crack lines cool and settle across a pale glazed ceramic surface.',
      colors: ['#63b3d2', '#cbbfa9', '#efe7d6', '#f2fdff'],
      parts: {
        stone: { colors: { primary: '#fffaf0', secondary: '#ded6c6', accent: '#f2ebdd' } },
      },
      params: { radius: 2.35, grain: 3.8, width: 0.062, heat: 1.3, ripple: 0, embers: 0, cooling: 0.5 },
      glow: 0.7,
      speed: 0.75,
    },
    blueJointFlash: {
      about: 'A sharp electric-blue flash races along broad cooling joints and dies quickly to dark seams.',
      colors: ['#2f8fff', '#1b3a66', '#70c8ff', '#eaf9ff'],
      parts: {
        stone: { colors: ['#5a6a80', '#2e3a4a', '#8a9eb8'] },
      },
      params: { radius: 2.6, grain: 1.8, width: 0.15, heat: 1.7, ripple: 0, embers: 0, cooling: 0.3 },
      glow: 1.25,
      speed: 1.35,
    },
  },
  build(fx) { paint(fx, false); },
  reduced(fx) { paint(fx, true); },
});
