import { defineEffect, fade, keys, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { sunFur } from '../../shapes/sliding-sun-fur.ts';

type Controls = 'span' | 'height' | 'locks' | 'patchSize' | 'slide' | 'slant' | 'dapple' | 'halo' | 'motes';

function make(fx: Fx<Controls>, calm: boolean): void {
  const { span, height, locks, patchSize, slide, slant, dapple, halo, motes } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const seed = fx.rand.next();
  const phase = fx.rand.range(0, TAU);
  const salt = fx.rand.next();
  const soft = fx.look.edge > 0.2;
  const slideAmt = slide * (calm ? 0.32 : 1);
  const sx = span * k;
  const sy = height * k;
  // Unrecoloured, sunlight is gold and its crests cream; given colours, the parts follow the game's palette.
  const own = (part: string, role: Role, plain: Role): Role => (fx.recoloured(part) ? role : plain);

  const p = {
    locks: Math.round(locks),
    slant,
    seed,
    phase,
    slideX: slideAmt / span,
    slideY: calm ? 0.04 : 0.1,
    patchW: patchSize * 1.1 / span,
    patchH: patchSize * 0.88 / height,
    patchY: fx.rand.range(-0.08, 0.06),
    salt,
    dapple,
    halo,
  };
  const close = { size: keys([0, 1], [0.24, 1], [0.8, 0], [1, 0]) };

  // The coat the sunlight falls on: an object part, switch it off to lay the moving light over your own fur.
  fx.shape(sunFur, {
    name: 'coat', size: [sx, sy],
    color: 'secondary', color2: 'primary', color3: own('coat', 'accent', 'gold'), glow: 0,
    p: { ...p, pass: 0 }, close,
  });

  // The sliding patch of sunlight itself: the lit strands it crosses.
  fx.shape(sunFur, {
    name: 'sunPatch', size: [sx, sy],
    color: own('sunPatch', 'accent', 'gold'), color2: own('sunPatch', 'primary', 'core'), color3: 'core',
    glow: soft ? 0.42 : 0.08,
    p: { ...p, pass: 1 }, close,
  });

  // Bright specks where the lit crests catch the sun.
  fx.shape(sunFur, {
    name: 'glints', size: [sx, sy],
    color: 'core', color2: own('glints', 'primary', 'core'), color3: 'primary',
    glow: soft ? 0.88 : 0.35,
    p: { ...p, pass: 2 }, close,
  });

  // Dust motes drifting above the sunlit coat.
  fx.sprites({
    name: 'motes', sprite: 'mote',
    rate: Math.max(0, motes) * fx.intensity,
    life: [0.5, 1],
    from: { shape: 'box', w: span * 1.45, h: height * 1.3 },
    speed: [0.04, 0.14], drag: 0.6,
    wobble: calm ? undefined : { amp: 0.06, freq: 1.4 },
    size: [0.035 * k, 0.065 * k],
    sizeOver: fade(0.2, 0.45), alphaOver: fade(0.18, 0.4),
    color: fx.recoloured('motes') ? ['core', 'primary', 'accent'] : ['core', 'gold', 'primary'],
    glow: soft ? 0.9 : 0.5,
    close: { size: keys([0, 1], [0.24, 1], [0.8, 0], [1, 0]) },
  });

  fx.sound('wind', { loop: true, volume: 0.09, pitch: 1.04 });
}

export default defineEffect({
  id: 'light.sliding-sun-patch-on-fur',
  title: 'Sliding sun patch across fur',
  category: 'light',
  kind: 'lightcast',
  objects: ['coat'],
  use: 'Place over a cat’s flank or a resting animal’s coat when a shifting gap in the leaves sends a warm patch of sunlight sliding across the fur.',
  find: {
    en: [
      'sliding sun patch on fur',
      'sunlight sliding across cat fur',
      'moving sun patch on animal coat',
      'dappled sunlight sliding over fur strands',
      'shifting patch of sun on pelt',
      'warm sun spot travelling over fur',
    ],
    zh: ['毛上滑动的阳光光斑', '阳光在猫毛上移动', '滑动光斑照在毛皮上', '兽毛上的移动日斑', '毛皮上的阳光滑过'],
  },
  events: ['ambient.dust'],
  timing: 'loop',
  duration: 4,
  release: 0.7,
  attack: 0.25,
  extent: 1.45,
  extentMax: 1.8,
  params: {
    span: { default: 1.4, min: 1.05, max: 1.75, about: 'Half-width of the patch of fur in game units.' },
    height: { default: 1.0, min: 0.75, max: 1.25, about: 'Half-height of the patch of fur.' },
    locks: { default: 18, min: 10, max: 30, about: 'Number of fur locks across the coat, rounded to whole locks.' },
    patchSize: { default: 0.56, min: 0.34, max: 0.78, about: 'Radius of the sliding patch of sunlight in units.' },
    slide: { default: 0.68, min: 0.14, max: 0.9, about: 'How far the sunlight slides sideways across the fur each way.' },
    slant: { default: 0.26, min: -0.3, max: 0.45, about: 'Lean of the fur locks to the left or right.' },
    dapple: { default: 0.42, min: 0, max: 1, about: 'How broken and blotchy the edges and holes of the sun patch are; 0 for a smooth oval patch.' },
    halo: { default: 1, min: 0.4, max: 1.6, about: 'How soft and wide the penumbra around the sun patch spreads.' },
    motes: { default: 9, min: 0, max: 18, about: 'Dust motes drifting in the light each second; 0 for none.' },
  },
  variants: {
    goldenHour: {
      about: 'Broad honey-gold light slides slowly over a deep russet coat in late afternoon sun.',
      colors: ['#ffb347', '#7a3f22', '#ffe2a0', '#fff6e0'],
      params: { patchSize: 0.66, slide: 0.58, locks: 14, dapple: 0.24, halo: 1.25, motes: 6 },
      speed: 0.72,
    },
    moonlit: {
      about: 'A cool silver-blue moon patch glides over a dark sleek coat with only a few faint motes.',
      colors: ['#9ccaff', '#2b3a6a', '#dff1ff', '#ffffff'],
      params: { patchSize: 0.42, slide: 0.55, locks: 26, dapple: 0.55, halo: 0.9, motes: 4, slant: 0.12 },
      speed: 0.68,
    },
    dappled: {
      about: 'Leaf-broken green-gold flecks skitter quickly across shaggy fur with a crowd of motes.',
      colors: ['#c9f26d', '#2d6b3e', '#f7e07a', '#fffbe0'],
      params: { dapple: 1, patchSize: 0.46, slide: 0.85, locks: 22, motes: 14, halo: 0.7 },
      speed: 1.45,
    },
    bigRuff: {
      about: 'A large close view of a thick coat with a few huge locks and a wide warm sun patch.',
      params: { span: 1.72, height: 1.22, locks: 10, patchSize: 0.7, slide: 0.8, slant: 0.4, halo: 1.35, motes: 12 },
      speed: 0.85,
    },
    reptileSunspot: {
      about: 'A clean oval sunspot with broad ridged bands glides over bare scaly skin, with the fur coat switched off.',
      colors: ['#ffc84a', '#3f5b2e', '#e6e2a0', '#fff8d8'],
      params: { locks: 12, slant: 0.08, dapple: 0.22, patchSize: 0.44, slide: 0.72, halo: 0.5, motes: 5 },
      parts: { coat: { off: true } },
      speed: 0.9,
    },
    studioCanvas: {
      about: 'A broad warm window sun patch drifts slowly across a bare stretched canvas with the fur coat switched off.',
      colors: ['#f7c873', '#b59b7a', '#ffe7b0', '#fffdf6'],
      params: { span: 1.75, height: 1.16, locks: 16, slant: 0.24, dapple: 0.3, patchSize: 0.68, slide: 0.9, halo: 0.68, motes: 6 },
      parts: { coat: { off: true } },
      speed: 0.62,
    },
  },
  build(fx) { make(fx, false); },
  reduced(fx) { make(fx, true); },
});
