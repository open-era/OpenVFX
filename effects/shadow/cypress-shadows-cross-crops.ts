import { defineEffect, TAU } from '../../core/index.ts';
import { cropField, cropRows, cypressShadow, cypressTree } from '../../shapes/cypress-shadows-cross-crops.ts';

type Builder = Parameters<Parameters<typeof defineEffect>[0]['build']>[0];

const SLOTS = 5;
const RING_ROLES = ['primary', 'secondary', 'accent', 'accent', 'secondary'] as const;
const SHADOW_ROLES = ['primary', 'secondary', 'accent'] as const;
const CYPRESS_GEO = {
  kind: 'lathe' as const,
  segments: 10,
  profile: [
    [0.03, 0], [0.042, 0.05], [0.072, 0.11], [0.098, 0.19], [0.09, 0.26], [0.11, 0.34], [0.098, 0.42],
    [0.106, 0.5], [0.09, 0.58], [0.082, 0.68], [0.062, 0.79], [0.04, 0.88], [0.018, 0.955], [0, 1],
  ] as [number, number][],
};

function grove(fx: Builder, motion: number) {
  const { span, rows, grain, trees, reach, slant, sway, gusts, softness, chaff } = fx.p as Record<
    'span' | 'rows' | 'grain' | 'trees' | 'reach' | 'slant' | 'sway' | 'gusts' | 'softness' | 'chaff', number>;
  const spanW = span * Math.sqrt(fx.intensity);
  const n = Math.max(1, Math.round(rows));
  const count = Math.max(0, Math.min(SLOTS, Math.round(trees)));
  const turns = Math.max(1, Math.round(gusts));
  const flat = fx.look.solid > 0;
  const seed = fx.rand.range(0.1, 8.7);
  const close = { size: (u: number) => Math.sqrt(Math.max(0, 1 - 1.25 * u)) };

  // Tilled bed and barley rows lying on the ground.
  fx.shape(cropField, {
    name: 'field', space: 'ground', size: spanW, dur: fx.duration, glow: 0, close,
    color: 'gold', color2: 'secondary', color3: 'accent', p: { rows: n, seed },
  });
  fx.shape(cropRows, {
    name: 'crops', space: 'ground', size: spanW, dur: fx.duration, glow: 0, close,
    color: 'good', color2: 'gold', color3: 'secondary',
    p: { rows: n, seed, grain, sway: sway * motion * 1.35, turns },
  });

  // Fixed tree slots (always drawn from the same sequence of random values, whatever the tree count).
  const slots = Array.from({ length: SLOTS }, (_, i) => {
    const t = SLOTS > 1 ? i / (SLOTS - 1) : 0.5;
    return {
      x: -0.66 + 1.32 * t + fx.rand.range(-0.045, 0.045),
      away: 0.4 + fx.rand.range(-0.022, 0.022),
      h: 0.58 + 0.14 * fx.rand.range(0, 1),
      phase: fx.rand.range(0, TAU),
      bend: fx.rand.range(-0.08, 0.08),
      lvar: fx.rand.range(0.86, 1.08),
      wvar: fx.rand.range(0.88, 1.14),
    };
  });
  const chosen = Array.from({ length: count }, (_, i) => (count === 1 ? 2 : Math.round((i * (SLOTS - 1)) / (count - 1))));
  const tinted = fx.recoloured('shadows');

  for (const [k, idx] of chosen.entries()) {
    const sp = slots[idx]!;
    const h = spanW * sp.h;
    const swayAmp = sway * motion * (0.72 + 0.45 * sp.h);
    const wave = (u: number) => 0.28 + 0.78 * Math.sin(TAU * turns * u + sp.phase) + 0.16 * Math.sin(TAU * turns * u * 2 + sp.phase * 0.7 + 0.9);
    const tilt = (u: number) => swayAmp * wave(u);

    // Cast shadow lying flat over the crop rows and swinging with its tree.
    fx.shape(cypressShadow, {
      name: 'shadows', space: 'ground', size: spanW, dur: fx.duration, glow: 0, close,
      color: RING_ROLES[k]!,
      color2: tinted ? SHADOW_ROLES[(k + 1) % 3]! : 'dark',
      color3: tinted ? SHADOW_ROLES[(k + 2) % 3]! : RING_ROLES[k]!,
      p: {
        rootX: sp.x, rootY: sp.away, slant, len: reach * sp.lvar, width: 0.075 * sp.wvar,
        bend: sp.bend, sway: (h / spanW) * swayAmp * 1.35, phase: sp.phase, turns, soft: softness,
        seed: seed + idx * 1.37, tint: tinted ? 0.95 : 0.24, weight: flat ? 1 : 0.82,
      },
    });

    // Upright cypress standing on the far edge of the bed; its 2D silhouette is the drawn spire.
    const tx = sp.x * spanW;
    const rootY = sp.away * spanW;
    fx.mesh({
      name: 'cypresses', geometry: CYPRESS_GEO, pos: [tx, rootY, 0], size: h, tilt, close, rot: seed * 0.7 + idx,
      color: 'good', color2: 'secondary', color3: 'gold', rim: 0.26, emissive: 0.02, variation: 0,
      fallback: {
        shape: cypressTree,
        spec: {
          pos: [tx, rootY + 0.5 * h], size: [0.3 * h, 0.52 * h], close,
          color: 'good', color2: 'secondary', color3: 'gold',
          p: { seed: seed + idx * 2.1, lean: u => 2 * tilt(u) },
        },
      },
    });
  }

  // Chaff carried low over the field on the same wind.
  if (chaff > 0) {
    fx.field({
      name: 'chaff', sprite: 'mote', rate: chaff * fx.intensity, life: [1, 2],
      from3d: { shape: 'box', w: spanW * 1.35, h: 1.6, d: spanW * 1.18, at: [0, 0.95, 0.2 * spanW] },
      dir: 0.05, spread: 0.45, speed: [0.25, 0.7], gravity: 0.14, drag: 0.9,
      flow: { strength: 0.28 * motion, scale: 0.85, scroll: 0.5, z: 0.12 * motion },
      size: [0.02, 0.04], sizeOver: (u: number) => 0.7 + 0.3 * Math.sin(Math.PI * u),
      alphaOver: (u: number) => Math.min(1, u * 4) * Math.min(1, (1 - u) * 2.5),
      color: ['gold', 'core', 'secondary'], glow: motion < 0.5 ? 0.12 : 0.3,
      close: { size: (u: number) => Math.max(0, 1 - 1.8 * u) },
    });
  }
  fx.sound('wind', { loop: true, volume: 0.13 });
}

export default defineEffect({
  id: 'shadow.cypress-shadows-cross-crops',
  title: 'Cypress shadows cross crops',
  category: 'shadow',
  use: 'Place at ground level over a tilled crop field for tall cypresses swaying in the wind while their long shadows sweep across the rows.',
  find: {
    en: ['swaying cypress shadows cross crops', 'cypress shadows on barley', 'wind in cypress and crop rows', 'long tree shadows over a field', 'cypress grove field shade'],
    zh: ['柏树影子划过庄稼', '风吹柏树和麦田', '农田上的长树影', '柏树林阴影', '摇曳的树影'],
  },
  events: ['ambient.dust'],
  timing: 'loop',
  duration: 4,
  release: 0.7,
  attack: 0,
  extent: 3.3,
  extentMax: 4,
  center: [0, 0.55],
  kind: 'shadow',
  objects: ['field', 'crops', 'cypresses'],
  params: {
    span: { default: 3.1, min: 2.6, max: 3.8, about: 'Half-size of the crop bed in ground units.' },
    rows: { default: 7, min: 4, max: 10, about: 'Number of planted barley rows across the bed.' },
    grain: { default: 1, min: 0.72, max: 1.28, about: 'Size of each barley ear, awn and blade.' },
    trees: { default: 4, min: 2, max: 5, about: 'Number of cypresses standing along the far edge.' },
    reach: { default: 1, min: 0.62, max: 1.18, about: 'Length of each cypress shadow across the crops.' },
    slant: { default: 0.42, min: -0.35, max: 0.78, about: 'Sideways lean of the low sun, slanting the shadows across the rows.' },
    sway: { default: 0.11, min: 0.03, max: 0.2, about: 'Wind lean of each cypress in radians, matched by its shadow and the crops.' },
    gusts: { default: 2, min: 1, max: 4, about: 'Whole back-and-forth sways in one loop.' },
    softness: { default: 0.55, min: 0.18, max: 1.1, about: 'Width of the soft penumbra around each shadow.' },
    chaff: { default: 44, min: 0, max: 110, about: 'Drifting chaff motes carried on the wind each second; 0 for none.' },
  },
  variants: {
    gust: {
      about: 'A brisk wind bends the cypresses hard and throws long shadows swinging across the rows.',
      speed: 1.5,
      params: { sway: 0.145, gusts: 4, reach: 1.12, slant: 0.58, softness: 0.42 },
    },
    highSun: {
      about: 'A calm midday sun leaves only two cypresses and short shadows lying near their roots.',
      speed: 0.8,
      params: { trees: 2, reach: 0.64, slant: 0.14, sway: 0.032, gusts: 1, softness: 0.36 },
    },
    grove: {
      about: 'Five tall cypresses crowd the far edge and their broad shadows overlap across a wider field.',
      params: { trees: 5, span: 3.6, rows: 9, grain: 1.15, reach: 0.98, slant: 0.32 },
    },
    ploughed: {
      about: 'Freshly turned soil shows the swaying cypress shadows with no standing grain.',
      parts: { crops: { off: true } },
      params: { softness: 0.72, slant: 0.5 },
    },
  },
  build(fx) { grove(fx, 1); },
  reduced(fx) { grove(fx, 0.14); },
});
