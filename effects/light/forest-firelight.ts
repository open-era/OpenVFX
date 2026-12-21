import { defineEffect, ease, fade, keys, type Fx, type Role } from '../../core/index.ts';
import { forestCanopy, forestDapple, forestFire, forestShafts, treeTrunks } from '../../shapes/forest-firelight.ts';

type Controls = 'clearing' | 'trees' | 'tall' | 'cast' | 'rays' | 'pulses' | 'pulse' | 'leafiness' | 'leaves' | 'embers' | 'smoke' | 'sway';

// One pulse swells quickly and settles slowly; `calm` softens the rhythm for reduced motion.
function painter(fx: Fx<Controls>, calm: boolean) {
  const p = fx.p;
  const k = Math.sqrt(fx.intensity);
  const beats = Math.max(1, Math.round(p.pulses));
  const beat = (u: number): number => {
    const ph = (u * beats) % 1;
    if (ph < 0.26) return ease.outCubic(ph / 0.26);
    return 1 - ease.smooth((ph - 0.26) / 0.74);
  };
  const heat = (u: number): number => 1 - (calm ? 0.45 : 1) * p.pulse * (1 - beat(u));
  // One full cycle per loop: every harmonic in the shapes is a whole multiple of this, so the loop closes.
  const phase = (u: number): number => (calm ? 0.3 * Math.sin(2 * Math.PI * u) : 2 * Math.PI * u);
  const motion = calm ? 0.3 : 1;
  const themed = (part: string) => fx.look.element !== null || fx.recoloured(part);
  const role = (part: string, themedRole: Role, plain: Role): Role => (themed(part) ? themedRole : plain);
  const deep = (part: string): Role => role(part, 'secondary', 'bad');
  const main = (part: string): Role => role(part, 'primary', 'gold');
  const hot = (part: string): Role => role(part, 'accent', 'core');
  // Trees are scenery: an element recolours the light, only a recolour of the play repaints the wood and leaves.
  const wood = (part: string, themedRole: Role, plain: Role): Role => (fx.recoloured(part) ? themedRole : plain);
  const reach = p.cast * k;
  const swirl = p.sway * motion;

  // Forest floor: dappled firelight lying on the ground beneath the clearing.
  fx.shape(forestDapple, {
    name: 'dapple', space: 'ground', pos: [0, 0], size: [2.3 * reach, 1.75 * reach],
    color: deep('dapple'), color2: main('dapple'), color3: hot('dapple'), glow: 0.3,
    p: { heat, phase, leaf: p.leafiness },
  });

  // Shafts of light fanning out through the gaps between the trunks.
  fx.shape(forestShafts, {
    name: 'shafts', pos: [0, 0.12 * k], size: 2.55 * reach,
    color: deep('shafts'), color2: main('shafts'), color3: hot('shafts'), glow: 0.6,
    p: { heat, phase, rays: Math.round(p.rays), leaf: p.leafiness, sway: swirl },
  });

  // The fire heart at the middle of the clearing, with a light that lights the trunks and the floor.
  fx.shape(forestFire, {
    name: 'fire', pos: [0, 0.69 * k], size: [0.68 * k, 0.82 * k],
    color: deep('fire'), color2: main('fire'), color3: hot('fire'), glow: 0.55,
    p: { heat, phase, sway: swirl, tall: 1 },
  });
  fx.light({
    name: 'fire', color: main('fire'), radius: 2.3 * reach, pos: [0, 0.35 * k],
    intensity: u => fx.intensity * (0.55 + 0.75 * heat(u)) * (calm ? 0.8 : 1),
  });

  // Warm smoke rising from the fire in three dimensions, catching the pulse on its way up through the trees.
  if (p.smoke > 0) {
    fx.field({
      name: 'smoke', sprite: 'puff', rate: p.smoke * fx.intensity, life: [1.0, 1.5],
      from3d: { shape: 'cone', r: 0.36 * k, h: 0.8 * k, at: [0, 0.25 * k, 0] },
      speed: [0.16, 0.5], gravity: -0.34, gravityZ: 0.04, drag: 0.8, dragZ: 0.8,
      flow: { strength: 0.5, scale: 0.9, scroll: 1.1, z: 0.22 },
      size: [0.26 * k, 0.52 * k], sizeOver: keys([0, 0.42], [0.3, 1.0], [1, 1.45]),
      alphaOver: keys([0, 0], [0.16, 0.52], [0.62, 0.34], [1, 0]),
      color: fx.recoloured('smoke') ? ['secondary', 'primary', 'accent'] : ['bad', 'gold', 'core'],
      glow: 0.28, close: { size: keys([0, 1], [0.45, 0], [1, 0]) },
    });
  }

  // A ring of trunks standing round the fire: real columns on the ground in 3D, plain silhouettes in 2D.
  const count = Math.round(p.trees);
  // Even rings turn so a gap stands in front of the fire and one behind it; odd rings keep the front gap.
  const turn = (count % 2 === 0 ? Math.PI / 2 : 3 * Math.PI / 2) - Math.PI / count + fx.rand.range(-0.05, 0.05);
  const trunk = { heat, phase, count, spread: p.clearing / 1.6 };
  fx.mesh({
    name: 'trunks', geometry: 'spikes', count,
    pos: [0, 0, 0], radius: p.clearing * k, size: p.tall * k,
    variation: 0.24, rot: turn,
    color: wood('trunks', 'secondary', 'dark'), color2: wood('trunks', 'primary', 'bad'), color3: wood('trunks', 'accent', 'gold'),
    rim: 0.6, emissive: 0.06,
    close: { size: keys([0, 1], [0.3, 0], [1, 0]) },
    fallback: {
      shape: treeTrunks,
      spec: {
        name: 'trunks', pos: [0, 1.05 * k], size: [2.35 * k, 1.35 * k],
        color: wood('trunks', 'secondary', 'dark'), color2: wood('trunks', 'primary', 'bad'), color3: wood('trunks', 'accent', 'gold'),
        p: trunk,
      },
    },
  });

  // Foliage hanging over the clearing, its lower edges catching the fire.
  fx.shape(forestCanopy, {
    name: 'canopy', pos: [0, 2.15 * k], size: [2.55 * k, 0.95 * k],
    color: wood('canopy', 'secondary', 'dark'), color2: wood('canopy', 'primary', 'bad'), color3: wood('canopy', 'accent', 'gold'),
    glow: 0.35,
    p: { heat, phase, cover: p.leaves, sway: swirl },
  });

  // Embers lifted from the fire, drifting up through the trunks in three dimensions.
  if (p.embers > 0) {
    fx.field({
      name: 'embers', sprite: 'mote', rate: p.embers * fx.intensity, life: [0.75, 1.5],
      from3d: { shape: 'cone', r: 0.2 * k, h: 0.6 * k, at: [0, 0.3 * k, 0] },
      speed: [0.3, 0.85], gravity: -0.4, gravityZ: -0.18, drag: 0.35, dragZ: 0.55,
      flow: { strength: 0.42, scale: 0.9, scroll: 1.35, z: 0.22 },
      size: [0.032 * k, 0.07 * k], sizeOver: keys([0, 0.3], [0.25, 1], [0.7, 0.72], [1, 0]),
      alphaOver: fade(0.12, 0.35),
      color: fx.recoloured('embers') ? ['core', 'accent', 'primary', 'secondary'] : ['core', 'gold', 'bad'],
      glow: 0.9, close: { size: keys([0, 1], [0.35, 0], [1, 0]) },
    });
  }

  fx.sound('fire', { loop: true, volume: calm ? 0.16 : 0.26, pitch: 0.85 });
}

export default defineEffect({
  id: 'light.forest-firelight',
  title: 'Pulsing firelight through trees',
  category: 'light',
  use: 'Place at the centre of a forest clearing when a fire pulses and throws flickering shafts of warm light between dark trunks.',
  find: {
    en: ['pulsing firelight through trees', 'firelight between tree trunks', 'campfire glow in the woods', 'flickering forest firelight', 'warm light through a grove', 'pulsing woodland fire glow'],
    zh: ['林间脉动火光', '树林里闪烁的火光', '林间篝火映照', '火光穿过树干', '幽林火光'],
  },
  events: ['fire.burn'],
  timing: 'loop',
  duration: 3,
  release: 0.6,
  attack: 0,
  extent: 2.7,
  extentMax: 3.2,
  center: [0, 0.35],
  kind: 'lightcast',
  objects: ['trunks', 'canopy'],
  elemental: true,
  needs: ['light'],
  params: {
    clearing: { default: 1.7, min: 1, max: 2, about: 'Radius of the ring of trunks around the fire.' },
    trees: { default: 6, min: 4, max: 10, about: 'Number of trunks standing round the clearing.' },
    tall: { default: 1.8, min: 1.25, max: 2.1, about: 'Height of the trunks in game units.' },
    cast: { default: 1, min: 0.75, max: 1.25, about: 'Reach of the shafts and the pool of light on the floor.' },
    rays: { default: 8, min: 4, max: 12, about: 'Number of shafts fanning out through the trunks.' },
    pulses: { default: 2, min: 1, max: 4, about: 'Firelight pulses in each loop.' },
    pulse: { default: 0.45, min: 0.15, max: 0.7, about: 'How far the firelight dims between pulses.' },
    leafiness: { default: 0.8, min: 0.1, max: 1.15, about: 'How strongly the foliage breaks the shafts and dapples, 0.1 for a smooth wash.' },
    leaves: { default: 0.95, min: 0.4, max: 1, about: 'How much of the clearing the canopy of foliage covers.' },
    embers: { default: 20, min: 0, max: 44, about: 'Embers rising per second, 0 for none.' },
    smoke: { default: 7, min: 0, max: 16, about: 'Smoke puffs rising through the light per second, 0 for none.' },
    sway: { default: 1, min: 0, max: 1.6, about: 'How far the shafts and foliage sway in the breeze.' },
  },
  variants: {
    wildfire: {
      about: 'A roaring bonfire throws wide bright shafts and a thick column of smoke through the grove.',
      colors: ['#ff9a24', '#c22d0c', '#ffea94'], speed: 1.25,
      params: { cast: 1.2, rays: 11, pulse: 0.3, pulses: 3, embers: 40, smoke: 15, leafiness: 1.05, sway: 1.2 },
    },
    spiritGrove: {
      about: 'Cold blue spirit firelight pulses slowly between pale trunks and drifting mist.',
      colors: ['#7fd2ff', '#2a4ec4', '#eefcff'], speed: 0.7,
      params: { pulses: 1, pulse: 0.35, rays: 6, smoke: 11, embers: 8, leafiness: 0.55, sway: 0.6, cast: 0.95 },
    },
    kindling: {
      about: 'A small low fire in a tight ring of close trees, with only a few embers drifting up.',
      colors: ['#ffac3c', '#a32f12', '#ffe6a8'],
      params: { clearing: 1.05, trees: 6, tall: 1.3, cast: 0.78, rays: 5, pulse: 0.3, embers: 6, smoke: 3, leaves: 0.5, sway: 0.5 },
    },
    gale: {
      about: 'A gale whips tall shafts and heavy leaves sideways as the fire flares.',
      colors: ['#ffb64a', '#d2481b', '#fff3c2'], speed: 1.45,
      params: { clearing: 1.8, tall: 2.05, cast: 1.18, rays: 9, leafiness: 1.12, leaves: 0.95, sway: 1.6, embers: 26, smoke: 8 },
    },
  },
  build(fx) { painter(fx, false); },
  reduced(fx) { painter(fx, true); },
});
