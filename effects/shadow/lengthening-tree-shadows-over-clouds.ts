import { clamp01, defineEffect, ease, fade } from '../../core/index.ts';
import type { Fx, Role, Vec3 } from '../../core/index.ts';
import { cloudSea, lowSun, pineShadow } from '../../shapes/tree-shadows-over-clouds.ts';

type Control = 'length' | 'height' | 'breadth' | 'slant' | 'tiers' | 'billow' | 'deck' | 'sunset' | 'depth';

/** A tiered conifer silhouette, standing on the ground: [right, up], base at 0, tip at 1. */
const PINE: readonly [number, number][] = [
  [-0.06, 0], [0.06, 0], [0.06, 0.18], [0.24, 0.18], [0.11, 0.4],
  [0.3, 0.4], [0.13, 0.64], [0.26, 0.64], [0, 1],
  [-0.26, 0.64], [-0.13, 0.64], [-0.3, 0.4], [-0.11, 0.4],
  [-0.24, 0.18], [-0.06, 0.18],
];

/** Feet of the pines on the cloud deck: [right, away], with a relative height factor. */
const PINES: readonly { x: number; y: number; k: number }[] = [
  { x: -1.45, y: -0.3, k: 0.78 },
  { x: -0.8, y: -0.08, k: 1 },
  { x: -0.15, y: 0.12, k: 0.7 },
];

function paint(fx: Fx<Control>, calm: boolean): void {
  const { length, height, breadth, slant, tiers, billow, deck, sunset, depth } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const progress = (u: number) => ease.smooth(clamp01((u - 0.05) / sunset));
  const stretch = (u: number) => (calm ? 0.84 + 0.1 * progress(u) : 0.3 + 0.7 * progress(u));
  const envelope = (u: number) => ease.out(clamp01(u / 0.09)) * ease.smooth(clamp01((0.985 - u) / 0.18));
  const seedA = fx.rand.next();
  const cloudX = 0.35 * k, cloudY = -0.5 * k;
  const cloudW = 3.5 * deck * k, cloudH = 1.75 * deck * k;
  const sunX = -2.05 * k, sunZ = -1.5 * k;

  // ---- The cloud deck: a wide billowing bank on the ground, with humped tops and drifting vapour.
  fx.shape(cloudSea, {
    name: 'clouds', space: 'ground', dur: fx.duration,
    pos: [cloudX, cloudY, 0],
    size: [(u: number) => cloudW * envelope(u), (u: number) => cloudH * envelope(u)],
    color: 'primary', color2: 'accent', color3: 'secondary', glow: 0,
    p: { seed: seedA, billow, warm: 0.55 },
  });
  fx.mesh({
    name: 'clouds', geometry: 'dome', count: 4, radius: 0.6 * deck * k, rot: 0.9,
    pos: [cloudX, cloudY, 0.03], variation: 0.42,
    size: (u) => 0.55 * billow * k * envelope(u),
    color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.55, emissive: 0.1,
    fallback: 'none',
  });
  const drift = calm ? 0.45 : 1;
  fx.sprites({
    name: 'clouds', sprite: 'puff', count: Math.round(26 * fx.intensity), emit: 0.85,
    life: [2.1, 2.9],
    from: { shape: 'box', w: 4.6 * k, h: 1.5 * k, at: [0.25 * k, -0.3 * k] },
    flight: { from3d: { shape: 'sphere', at: [cloudX, 0.62 * k, 0], r: 0.42 * k }, tilt: 0.12, dragZ: 0.9, flowZ: 0.05 },
    depthOffset: p => ((p.r[3] - 0.5) * 2.2 + (p.r[2] - 0.5) * 1.1) * k,
    dir: 0.16, spread: 2.2, speed: [0.05 * drift, 0.18 * drift],
    gravity: -0.018, drag: 0.9,
    size: [0.45 * k, 0.85 * k], sizeOver: u => 0.72 + 0.5 * Math.sin(Math.PI * u),
    alphaOver: fade(0.25, 0.28), rot: [0, 6.283], spin: [-0.2, 0.2],
    color: ['core', 'primary', 'accent'], glow: 0.06,
  });

  // ---- Pines standing upright on the deck, and their shadows thrown long across the cloud tops.
  const trees = PINES.map(t => ({
    ...t,
    seed: fx.rand.next(),
    lean: slant + fx.rand.range(-0.03, 0.03),
    scale: 0.94 + 0.12 * fx.rand.next(),
  }));
  const shadeDeep: Role = fx.recoloured('shadows') ? 'secondary' : 'dark';
  const shadeRim: Role = fx.recoloured('shadows') ? 'primary' : 'secondary';
  for (const t of trees) {
    const ang = t.lean;
    const c = Math.cos(ang), s = Math.sin(ang);
    const footX = t.x * k, footY = t.y * k;
    const halfLen = (u: number) => 1.5 * length * (0.75 + 0.25 * height) * t.k * k * stretch(u) * envelope(u);
    const halfW = breadth * k * (0.82 + 0.18 * t.k);
    fx.shape(pineShadow, {
      name: 'shadows', space: 'ground', dur: fx.duration,
      pos: (u): Vec3 => {
        const h = halfLen(u);
        return [footX + c * h, footY + s * h, 0.014];
      },
      size: [halfLen, halfW], rot: ang,
      color: shadeDeep, color2: shadeRim, color3: 'accent', glow: 0,
      p: { seed: t.seed, tiers: Math.round(tiers), weight: depth, dapple: 0.3 },
    });
  }

  // ---- The low sun setting on the left, sinking as the shadows lengthen.
  fx.shape(lowSun, {
    name: 'sunlight', dur: fx.duration,
    pos: (u): Vec3 => [sunX, (1.35 - 0.75 * progress(u)) * k, sunZ],
    size: (u) => (0.75 + 0.14 * progress(u)) * envelope(u),
    color: 'primary', color2: 'core', color3: 'secondary', glow: 0.75,
    p: { sun: 0.42, glow: 0.5 },
  });

  // ---- The standing pines themselves, solid extruded silhouettes.
  for (const t of trees) {
    fx.mesh({
      name: 'pines', geometry: { kind: 'extrude', outline: PINE, depth: 0.11, bevel: 0.02 },
      size: (u) => 3.3 * height * t.k * t.scale * k * envelope(u), count: 1,
      pos: [t.x * k, t.y * k, 0],
      color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.45, emissive: 0.06,
      fallback: 'none',
    });
  }

  fx.light({
    name: 'sunlight', color: 'core', radius: 4 * k,
    intensity: (u) => (0.9 + 0.7 * progress(u)) * envelope(u),
    pos: [sunX, 0.85 * k, sunZ],
  });
  fx.sound('whoosh', { at: fx.duration * sunset * 0.42, pitch: 0.6, volume: 0.15 });
}

export default defineEffect({
  id: 'shadow.lengthening-tree-shadows-over-clouds',
  title: 'Lengthening tree shadows over clouds',
  category: 'shadow',
  kind: 'shadow',
  objects: ['clouds', 'pines'],
  use: 'Play over a sunlit cloud deck to show pines standing on the clouds while their shadows stretch long across the cloud tops as the sun lowers.',
  find: {
    en: ['lengthening tree shadows over clouds', 'pine shadows stretching over cloud tops', 'long sunset shadows across clouds', 'trees above a cloud sea'],
    zh: ['云层上拉长的树影', '松树影子越过云顶', '夕阳云海上的长影', '云上松影'],
  },
  events: ['weather.thunder', 'checkpoint'],
  timing: 'once',
  duration: 4,
  center: [0.35, 0.45],
  extent: 3.5,
  extentMax: 4.8,
  params: {
    length: { default: 1.05, min: 0.6, max: 1.3, about: 'Final reach of the pine shadows across the cloud tops.' },
    height: { default: 1, min: 0.72, max: 1.3, about: 'Height of the standing pines.' },
    breadth: { default: 0.46, min: 0.3, max: 0.62, about: 'Half-width of the widest boughs in the shadow, in effect units.' },
    slant: { default: 0.06, min: -0.2, max: 0.16, about: 'Sideways lean of the shadows across the cloud deck, in radians.' },
    tiers: { default: 5, min: 3, max: 8, about: 'Number of branch tiers scalloping each shadow.' },
    billow: { default: 1, min: 0.55, max: 1.6, about: 'Size of the cloud billows beneath the shadows.' },
    deck: { default: 1, min: 0.68, max: 1.32, about: 'Half span of the cloud deck.' },
    sunset: { default: 0.7, min: 0.4, max: 0.86, about: 'Fraction of the play spent lowering the sun.' },
    depth: { default: 0.82, min: 0.55, max: 0.95, about: 'How dark and solid the umbra of each shadow is.' },
  },
  variants: {
    dusk: {
      about: 'A low copper sun drags long dark shadows across violet cloud tops at dusk.',
      colors: ['#ff9d5c', '#6b2f63', '#ffe2a8'],
      params: { length: 1.28, slant: 0.15, sunset: 0.82, depth: 0.9 },
      speed: 0.85,
    },
    midday: {
      about: 'Short crisp shadows fall over bright white clouds under a high pale sun.',
      colors: ['#dff1ff', '#4b6fa8', '#fff2c8'],
      params: { length: 0.62, slant: -0.05, height: 1.05, sunset: 0.84 },
      speed: 1.2,
    },
    storm: {
      about: 'Heavy grey storm clouds carry broad ragged shadows that stretch quickly.',
      colors: ['#a9b6c2', '#2f3a48', '#ffd27f'],
      params: { billow: 1.5, tiers: 8, breadth: 0.6, length: 1.3, depth: 0.94, sunset: 0.5 },
      speed: 1.15,
    },
    dawn: {
      about: 'Pale rose clouds lit pink carry soft, long shadows at sunrise.',
      colors: ['#ffd7d0', '#a8557a', '#fff0b0'],
      params: { billow: 0.62, slant: -0.16, deck: 1.2, length: 1.18 },
      speed: 0.9,
    },
  },
  build(fx) { paint(fx, false); },
  reduced(fx) { paint(fx, true); },
});
