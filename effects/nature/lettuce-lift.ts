import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { bareSoil, lettuceHead, wrapperLeaves } from '../../shapes/lettuce-lift.ts';

type Params = 'radius' | 'headSize' | 'height' | 'liftTime' | 'open' | 'tilt' | 'looseLeaves' | 'crumbs' | 'dust';

const DURATION = 1.8;
/** Seconds before the head starts to pull free. */
const PULL_AT = 0.14;
/** Seconds when the head starts being carried up out of frame and shrinks away. */
const CARRY_AT = 1.32;
/** Seconds the carried head takes to shrink away. */
const CARRY_TIME = 0.42;
/** Seconds when the bare soil circle starts to fade out. */
const SOIL_OUT_AT = 1.42;
/** Seconds the bare soil circle takes to close. */
const SOIL_OUT_TIME = 0.35;

/** Shared builder for full motion and reduced motion (`calm`). */
function make(fx: Fx<Params>, calm: boolean): void {
  const { radius, headSize, height, liftTime, open, tilt, looseLeaves, crumbs, dust } = fx.p;
  const D = fx.duration;
  const vigor = Math.pow(fx.intensity, 0.35);
  const fluff = vigor * (1 - fx.look.solid * 0.22);
  const motion = calm ? 0.35 : 1;
  const push = calm ? 0.55 : 1;
  const phase = fx.rand.next() * TAU;
  const lean = fx.rand.range(-1, 1);
  const ruffle = 0.72 + 0.55 * fx.rand.next();
  const scale = headSize * (0.97 + 0.06 * fx.rand.next());

  const pull = (u: number) => ease.outCubic(clamp01((u * D - PULL_AT) / liftTime));
  const carry = (u: number) => ease.inCubic(clamp01((u * D - CARRY_AT) / CARRY_TIME));
  const headVanish = (u: number) => 1 - carry(u);
  const soilVanish = (u: number) => 1 - ease.inCubic(clamp01((u * D - SOIL_OUT_AT) / SOIL_OUT_TIME));
  const soilReveal = (u: number) => 0.55 + 0.45 * ease.outCubic(clamp01((u * D - 0.08) / (liftTime * 1.15)));

  // Seated on the soil, then lifted straight up as the hand pulls; tips and sways on the way.
  const seatedY = 0.88 * scale;
  const yHead = (u: number) => seatedY + (height - seatedY) * pull(u) + 0.2 * carry(u);
  const swayX = (u: number) => motion * 0.05 * Math.sin(u * D * 5.2 + phase) * pull(u) * (1 - 0.4 * pull(u));
  const depthZ = (u: number) => 0.2 * pull(u);
  const stretch = (u: number) => Math.sin(Math.PI * clamp01(pull(u) * 1.12));
  const tip = tilt * (lean >= 0 ? 1 : -1) * (0.78 + 0.22 * Math.abs(lean));
  const headRot = (u: number) => tip * pull(u) + motion * 0.05 * Math.sin(u * D * 4.4 + phase) * pull(u) * (1 - pull(u));
  const leafOpen = (u: number) => open * (0.28 + 0.72 * ease.outCubic(clamp01((u * D - 0.2) / 0.85)));
  const leafFlut = (u: number) => motion * (1.4 + 2.6 * u);

  // 1. Round bare soil circle left behind, lying on the floor and opening as the head comes out.
  fx.shape(bareSoil, {
    name: 'soil',
    space: 'ground',
    pos: [0, 0],
    size: u => radius * soilReveal(u) * soilVanish(u),
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: 0,
    p: { radius: 0.9 },
  });

  // 2. Raised ring of pushed-up earth around the bare circle, a solid torus on the floor.
  fx.mesh({
    name: 'soilRim',
    geometry: 'ring3',
    count: 1,
    pos: [0, 0, 0.005],
    size: u => radius * 0.87 * soilReveal(u) * soilVanish(u),
    variation: 0,
    color: 'secondary',
    color2: 'primary',
    color3: 'primary',
    rim: 0.25,
    emissive: 0.02,
    fallback: 'none',
  });

  // 3. Back wrapper leaves, behind the head at a deeper z, splaying open as the head clears the ground.
  fx.shape(wrapperLeaves, {
    name: 'outerLeaves',
    facing: 'upright',
    pos: u => [swayX(u) * 0.6, yHead(u) - 0.07 * scale, depthZ(u) - 0.19],
    rot: u => -0.12 * pull(u) + headRot(u) * 0.35,
    size: u => scale * 1.28 * headVanish(u),
    color: 'accent',
    color2: 'primary',
    color3: 'core',
    glow: 0,
    p: { open: leafOpen, flut: leafFlut },
  });

  // 4. The lettuce head itself, standing upright in space and rising out of the soil.
  fx.shape(lettuceHead, {
    name: 'lettuce',
    facing: 'upright',
    pos: u => [swayX(u), yHead(u), depthZ(u)],
    rot: headRot,
    size: [
      u => scale * headVanish(u) * (1 - 0.045 * stretch(u) * push),
      u => scale * headVanish(u) * (1 + 0.085 * stretch(u) * push),
    ],
    color: 'accent',
    color2: 'primary',
    color3: 'core',
    glow: 0,
    p: { ruffle },
  });

  // 5. Front wrapper leaves, in front of the head at a nearer z, loosening outward.
  fx.shape(wrapperLeaves, {
    name: 'outerLeaves',
    facing: 'upright',
    pos: u => [swayX(u) * 0.6, yHead(u) - 0.1 * scale, depthZ(u) + 0.19],
    rot: u => 0.11 * pull(u) + headRot(u) * 0.35,
    size: u => scale * 1.24 * headVanish(u),
    color: 'accent',
    color2: 'primary',
    color3: 'core',
    glow: 0,
    p: { open: leafOpen, flut: leafFlut },
  });

  // 6. Soil clods shaken loose off the roots and rim, tumbling away under gravity.
  fx.mesh({
    name: 'crumbs',
    at: 0.2,
    dur: 0.46,
    geometry: 'chunks',
    count: Math.round(crumbs * fx.intensity),
    pos: [0, 0, 0.05],
    radius: radius * 0.46,
    size: u => 0.105 * vigor * (1 - u ** 3),
    speed: 1.3 * push,
    lift: 1.8 * push,
    gravity: 9.5 * push,
    drag: 0.85,
    spin: 8.5 * push,
    variation: 0.12,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    rim: 0.4,
    emissive: 0.05,
    fallback: 'none',
  });

  // 7. Puffs of dust kicked out around the circle as the head comes free.
  fx.field({
    name: 'dust',
    at: 0.16,
    count: Math.round(dust * fx.intensity),
    sprite: 'puff',
    from3d: { shape: 'box', at: [0, 0.07, 0], w: radius * 1.45, h: 0.12, d: radius * 1.1 },
    emit: 0.3,
    life: [0.5, 0.95],
    dir: Math.PI / 2,
    spread: 3,
    tilt: 0.32 * Math.sin(phase),
    speed: [0.6 * push, 1.9 * push],
    gravity: -0.35,
    drag: 2.5,
    flow: { strength: 0.18 * motion, z: 0.38, scale: 0.6 },
    size: [0.14 * fluff, 0.3 * fluff],
    sizeOver: keys([0, 0.32], [0.26, 1], [0.6, 0.82], [1, 0]),
    alphaOver: u => 0.85 * (1 - u * u),
    color: ['secondary', 'accent', 'core'],
    glow: 0.18,
  });

  // 8. Loose outer leaves shed as the head is pulled, fluttering down around the bare circle.
  fx.field({
    name: 'looseLeaves',
    at: 0.26,
    count: Math.round(looseLeaves * fx.intensity),
    sprite: 'petal',
    from3d: { shape: 'box', at: [0, 0.92, 0.14], w: scale * 1.15, h: 0.55, d: scale * 0.75 },
    emit: 0.34,
    life: [0.7, 1.05],
    speed: [0.45, 1.2],
    gravity: 1.75,
    drag: 1.35,
    spin: calm ? [-1.5, 1.5] : [-5.5, 5.5],
    flow: { strength: 0.4 * motion, z: 0.22, scale: 0.5 },
    size: [0.12 * fluff, 0.2 * fluff],
    aspect: [1.35, 1.85],
    sizeOver: keys([0, 0.55], [0.15, 1], [0.7, 0.86], [1, 0.4]),
    alphaOver: keys([0, 0], [0.08, 1], [0.7, 0.95], [1, 0]),
    color: ['accent', 'primary', 'secondary'],
    glow: 0.08,
  });

  fx.sound('whoosh', { at: 0.12, volume: 0.22, pitch: 1.2 });
  fx.sound('pop', { at: 0.2, volume: 0.42, pitch: 0.95 });
  fx.sound('pickup', { at: 0.56, volume: 0.5 });
}

export default defineEffect({
  id: 'nature.lettuce-lift',
  category: 'nature',
  title: 'Lettuce lifted from round bare soil',
  use: 'Play in a vegetable bed when a lettuce head is pulled up out of the ground, leaving a round patch of bare soil with loose leaves and clods settling around it.',
  find: {
    en: ['lettuce harvest leaves soil circle', 'lettuce head lifted from garden soil', 'pulling a lettuce out of the ground leaving bare dirt', 'harvesting lettuce with leaves and soil crumbs', 'round bare soil patch after picking lettuce'],
    zh: ['生菜收获 叶子 泥土 圆圈', '拔出生菜留下圆形光秃泥土', '摘生菜 松土 落叶', '菜地里拔起一颗生菜', '收获生菜 泥土飞溅'],
  },
  events: ['pickup.item'],
  timing: 'once',
  duration: DURATION,
  extent: 1.45,
  extentMax: 2.4,
  center: [0, 0.72],
  kind: 'growth',
  objects: ['lettuce', 'outerLeaves'],
  params: {
    radius: { default: 0.78, min: 0.55, max: 0.98, about: 'Half-width of the bare soil circle left in the bed.' },
    headSize: { default: 0.62, min: 0.46, max: 0.78, about: 'Half-height of the lettuce head in units.' },
    height: { default: 1.3, min: 0.94, max: 1.68, about: 'How high the lifted head hovers above the ground.' },
    liftTime: { default: 0.6, min: 0.42, max: 0.9, about: 'Seconds the head takes to pull clear of the soil.' },
    open: { default: 0.92, min: 0.62, max: 1.28, about: 'Angle in radians the wrapper leaves splay open as they loosen.' },
    tilt: { default: 0.32, min: 0.1, max: 0.76, about: 'Radians the lifted head tips over to one side.' },
    looseLeaves: { default: 6, min: 2, max: 9, about: 'Loose outer leaves shed and fluttering down.' },
    crumbs: { default: 12, min: 4, max: 18, about: 'Soil clods shaken loose off the roots.' },
    dust: { default: 22, min: 8, max: 34, about: 'Dust puffs kicked out around the bare circle.' },
  },
  variants: {
    butterhead: {
      about: 'A pale green butterhead rosette, broad and round, lifting from dark crumbly loam.',
      params: { headSize: 0.7, radius: 0.72, open: 1.06, height: 1.18, tilt: 0.26 },
      parts: {
        soil: { colors: { primary: '#6f4a2b', secondary: '#3a2416', accent: '#b98052' } },
        soilRim: { colors: { primary: '#6f4a2b', secondary: '#3a2416', accent: '#b98052' } },
        crumbs: { colors: { primary: '#7a5230', secondary: '#46301c', accent: '#c79a68' } },
        dust: { colors: { secondary: '#8a5c36', accent: '#c9966a', core: '#f0dcc0' } },
        lettuce: { colors: { accent: '#7cbf3f', primary: '#2f6b2a', core: '#eef7b8' } },
        outerLeaves: { colors: { accent: '#5fa832', primary: '#2c5e24', core: '#e4f2a4' } },
        looseLeaves: { colors: { accent: '#86c948', primary: '#3d7a2c', secondary: '#255221' } },
      },
    },
    romaine: {
      about: 'A taller, looser green head that opens wide and sheds plenty of leaves as it is pulled.',
      speed: 1.08,
      params: { height: 1.54, headSize: 0.58, open: 1.24, tilt: 0.56, looseLeaves: 8, crumbs: 12 },
      parts: {
        soil: { colors: { primary: '#5d4126', secondary: '#2f1d11', accent: '#a9774a' } },
        soilRim: { colors: { primary: '#5d4126', secondary: '#2f1d11', accent: '#a9774a' } },
        crumbs: { colors: { primary: '#684a2c', secondary: '#382415', accent: '#b98a5c' } },
        dust: { colors: { secondary: '#7a5433', accent: '#b98c62', core: '#ecd8ba' } },
        lettuce: { colors: { accent: '#55a83a', primary: '#23622a', core: '#e8f6a6' } },
        outerLeaves: { colors: { accent: '#3f8f30', primary: '#1d5224', core: '#d9f193' } },
        looseLeaves: { colors: { accent: '#6cbe44', primary: '#2f732c', secondary: '#1d4a20' } },
      },
    },
    golden: {
      about: 'A quick, tidy harvest: a small sun-warmed golden head snapped up with few clods.',
      speed: 1.36,
      params: { radius: 0.58, headSize: 0.55, height: 1.16, liftTime: 0.42, tilt: 0.2, looseLeaves: 3, crumbs: 6, dust: 11, open: 0.78 },
      parts: {
        soil: { colors: { primary: '#8a5a30', secondary: '#4a2c16', accent: '#d3a065' } },
        soilRim: { colors: { primary: '#8a5a30', secondary: '#4a2c16', accent: '#d3a065' } },
        crumbs: { colors: { primary: '#96653a', secondary: '#54331b', accent: '#e0b076' } },
        dust: { colors: { secondary: '#a06e40', accent: '#d9ae78', core: '#fff0d0' } },
        lettuce: { colors: { accent: '#e3c24a', primary: '#8a7a24', core: '#fff7c2' } },
        outerLeaves: { colors: { accent: '#c7ad3c', primary: '#7a6c22', core: '#f7ecaf' } },
        looseLeaves: { colors: { accent: '#edd06a', primary: '#9a8a30', secondary: '#6b5e20' } },
      },
    },
    giant: {
      about: 'A huge purple prize head with a wide bare circle, hauled up slowly and heavily.',
      speed: 0.84,
      params: { radius: 0.86, headSize: 0.78, height: 1.58, liftTime: 0.88, open: 1.12, tilt: 0.6, looseLeaves: 7, crumbs: 16, dust: 26 },
      parts: {
        soil: { colors: { primary: '#5a3a26', secondary: '#2b1a10', accent: '#9e6f4a' } },
        soilRim: { colors: { primary: '#5a3a26', secondary: '#2b1a10', accent: '#9e6f4a' } },
        crumbs: { colors: { primary: '#65422a', secondary: '#321e12', accent: '#ad7c54' } },
        dust: { colors: { secondary: '#77502f', accent: '#b3875e', core: '#ecd5b6' } },
        lettuce: { colors: { accent: '#8f3f6e', primary: '#4a1f45', core: '#f6d7e4' } },
        outerLeaves: { colors: { accent: '#73325c', primary: '#3d1838', core: '#eac3d6' } },
        looseLeaves: { colors: { accent: '#a1547e', primary: '#582450', secondary: '#351433' } },
      },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
