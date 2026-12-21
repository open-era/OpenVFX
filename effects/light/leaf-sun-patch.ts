// A distinct leaf-shaped patch of sunlight lying on a stone slab: the slab (`stone`), the warm penumbra around the
// leaf (`glow`), the bright leaf-shaped patch itself (`patch`) and the dust motes drifting through the beam (`motes`).
// The patch sways a little as the canopy moves, so the loop runs on sine curves of its own period and closes exactly.
import { defineEffect, fade, keys, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { leafGlow, leafSun, stoneSlab } from '../../shapes/leaf-sun-stone.ts';

type Params = 'patchSize' | 'leafWidth' | 'veins' | 'angle' | 'glow' | 'motes' | 'sway' | 'stoneGrain';

/** One slow sway of the canopy: 2 s is 30 drawings at 15 a second and 24 at 12, so stepped themes loop cleanly. */
const PERIOD = 2;
/** Release after stop(): the slab, patch and halo contract to nothing together. */
const RELEASE = 0.6;
/** The patch quad's half-size in effect units at patchSize 1. */
const PATCH_W = 1.45;
const PATCH_H = 0.9;
/** The stone slab quad's half-size in effect units. */
const SLAB_W = 2.15;
const SLAB_H = 1.5;

/** Size curve for the standing layers when the effect is stopped: hold, then contract smoothly to nothing. */
const closeSize = keys([0, 1], [0.22, 1], [0.68, 0.62], [0.95, 0]);

function make(fx: Fx<Params>, calm: boolean): void {
  const p = fx.p;
  const P = p.patchSize;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const swayAmt = p.sway * (calm ? 0.25 : 1);

  // One seed-driven phase, curve and grain salt for the whole play; every layer sways from the same numbers.
  const phase = fx.rand.range(0, TAU);
  const bendBase = fx.rand.range(0.11, 0.2) * fx.rand.sign();
  const grainSalt = fx.rand.range(0, 1);
  const angle = p.angle + fx.rand.range(-0.08, 0.08);

  // Unrecoloured, sunlight is gold and its shade is the theme's own; given colours, the roles follow the game's palette.
  const own = (part: string, role: Role, plain: Role): Role => (fx.recoloured(part) ? role : plain);

  // The halo quad is sized to hug the leaf plus its spread, so the rotated quad stays close to the light it draws.
  const spreadC = 0.3 * p.glow;
  const bendPeak = Math.abs(bendBase) * (1 + 0.3 * swayAmt);
  const halfPeak = 0.6 * p.leafWidth * 0.93 * (1 + 0.1 * p.veins);
  const haloW = 1.48 + spreadC;
  const haloH = Math.max(PATCH_H, halfPeak + 0.5 * bendPeak + spreadC + 0.08);

  const patchPos = (u: number): [number, number] => [
    0.075 * swayAmt * P * Math.sin(TAU * u + phase),
    0.035 * swayAmt * P * Math.cos(TAU * u + phase * 0.7),
  ];
  const patchRot = (u: number): number => angle + 0.11 * swayAmt * Math.sin(TAU * u + phase * 0.6);
  const patchBend = (u: number): number => bendBase * (1 + 0.3 * swayAmt * Math.sin(TAU * u + phase + 0.9));

  // The stone slab the light falls on. An object part: switch it off to lay the light over your own floor.
  fx.shape(stoneSlab, {
    name: 'stone', space: 'ground', pos: [0, 0], size: [SLAB_W, SLAB_H],
    color: 'secondary', color2: 'primary', color3: 'accent', glow: 0,
    p: { grain: p.stoneGrain, salt: grainSalt },
    close: { size: closeSize },
  });

  // The warm penumbra around the leaf, drawn under the patch. Soft themes get a fading halo; flat themes a solid rim.
  const haloColor: Role = soft ? own('glow', 'accent', 'gold') : own('glow', 'accent', 'accent');
  fx.shape(leafGlow, {
    name: 'glow', space: 'ground', pos: patchPos, rot: patchRot,
    size: [haloW * P, haloH * P],
    color: haloColor, color2: 'core', color3: haloColor,
    glow: soft ? 0.9 : 0,
    p: {
      width: p.leafWidth, bend: patchBend, veins: p.veins, phase,
      spread: spreadC, strength: soft ? Math.min(1, 0.68 + 0.2 * p.glow) : Math.min(1, 0.72 + 0.18 * p.glow),
      halfX: haloW, halfY: haloH,
    },
    close: { size: closeSize },
  });

  // The leaf-shaped patch of sunlight itself: hot core, bright veins, serrated margin and a short stem.
  fx.shape(leafSun, {
    name: 'patch', space: 'ground', pos: patchPos, rot: patchRot,
    size: [PATCH_W * P, PATCH_H * P],
    color: own('patch', 'primary', 'gold'), color2: 'core', color3: own('patch', 'accent', 'secondary'),
    glow: soft ? 0.16 : 0,
    p: {
      width: p.leafWidth, bend: patchBend, veins: p.veins, phase,
      grain: 0.45 + 0.22 * p.stoneGrain, salt: grainSalt, breath: Math.min(1.2, p.sway),
    },
    close: { size: closeSize },
  });

  // Dust motes glinting in the sunbeam above the patch. Buoyant gravity lets the game switch the rise off.
  const moteColors: readonly Role[] = fx.recoloured('motes') ? ['core', 'primary', 'accent'] : ['core', 'gold', 'secondary'];
  fx.sprites({
    name: 'motes', sprite: 'mote', rate: 15 * p.motes * k, life: [0.5, 1],
    from: { shape: 'box', w: 2.4 * P, h: 1.3 * P, at: [0, 0.05] },
    dir: Math.PI / 2, spread: 2.4, speed: [0.05, 0.22], gravity: -0.12, drag: 0.6,
    wobble: calm ? undefined : { amp: 0.07, freq: 1.4 },
    size: [0.05, 0.095], sizeOver: keys([0, 0], [0.2, 1], [1, 0]),
    alphaOver: fade(0.12, 0.32), color: moteColors, glow: soft ? 1 : 0.8,
    close: { size: keys([0, 1], [0.28, 1], [0.7, 0.5], [0.92, 0]) },
  });

  // A soft warm light at the patch for hosts that light the scene.
  fx.light({
    name: 'patch', color: own('patch', 'primary', 'gold'),
    intensity: (u) => 0.55 + 0.14 * Math.sin(TAU * u + phase), radius: 2.4 * P,
    close: { alpha: keys([0, 1], [0.2, 1], [0.85, 0]) },
  });

  fx.sound('shimmer', { loop: true, volume: 0.14 });
}

export default defineEffect({
  id: 'light.leaf-sun-patch',
  title: 'Leaf-shaped sunlight on stone',
  category: 'light',
  kind: 'lightcast',
  objects: ['stone'],
  use: 'Place it at the centre of a courtyard flagstone or forest slab when a gap in the canopy throws a distinct leaf-shaped patch of warm sunlight onto the stone.',
  find: {
    en: [
      'leaf shaped sunlight on stone',
      'leaf sun patch on stone',
      'leaf shaped patch of sunlight',
      'sunlight through leaves on stone',
      'leaf gobo sunlight',
      'sunlit leaf shadow on paving',
      'dappled leaf light on slab',
      'canopy gap sunlight leaf',
    ],
    zh: ['石头上叶形阳光', '叶形光斑', '阳光透过树叶照在石板上', '叶子形状的光影', '树荫下的叶形阳光'],
  },
  events: ['ambient.dust'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.25,
  extent: 1.95,
  extentMax: 2.9,
  params: {
    patchSize: { default: 1, min: 0.65, max: 1.35, about: 'How big the leaf-shaped patch of sunlight is; the halo and the dust follow it.' },
    leafWidth: { default: 1, min: 0.62, max: 1.42, about: 'How broad the leaf silhouette is across its length.' },
    veins: { default: 1, min: 0, max: 1.3, about: 'How strongly the veins and serrated margin show; 0 for a plain, smooth leaf.' },
    angle: { default: 0.38, min: -1, max: 1, about: 'Angle of the leaf patch on the stone, in radians from the x axis.' },
    glow: { default: 1, min: 0.35, max: 1.8, about: 'How widely and strongly the warm light spills around the leaf patch.' },
    motes: { default: 1, min: 0, max: 2.2, about: 'How many dust motes glint in the sunbeam; 0 for none.' },
    sway: { default: 1, min: 0, max: 2, about: 'How far the canopy lets the patch sway and turn; 0 for a still patch.' },
    stoneGrain: { default: 1, min: 0.2, max: 1.6, about: 'How rough, mottled and cracked the stone slab looks.' },
  },
  variants: {
    dawn: {
      about: 'Low amber morning light with a wide soft halo over a warm slab, swaying very slowly.',
      colors: ['#ffb347', '#b85c2e', '#ffe7a8', '#fff6dc'],
      params: { glow: 1.65, sway: 0.55, veins: 0.7, angle: 0.22, stoneGrain: 1.15 },
      speed: 0.65,
    },
    breeze: {
      about: 'A lively gust shakes the patch back and forth and sends a crowd of dust motes through it.',
      params: { sway: 2, motes: 2.1, leafWidth: 1.28, veins: 1.25, angle: 0.7 },
      speed: 1.35,
    },
    bare: {
      about: 'Just the leaf of sunlight, its halo and drifting dust over your own stone floor.',
      parts: { stone: { off: true } },
      params: { glow: 1.35 },
    },
    moonlit: {
      about: 'A cool blue moonlit leaf patch with a tight halo and only a few faint motes.',
      colors: ['#9fd8ff', '#3d5fc4', '#e6f7ff', '#ffffff'],
      params: { glow: 0.55, motes: 0.45, veins: 0.7, angle: -0.5, stoneGrain: 0.7 },
    },
  },
  build(fx) { make(fx, false); },
  reduced(fx) { make(fx, true); },
});
