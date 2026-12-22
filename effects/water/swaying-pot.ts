import { defineEffect, keys } from '../../core/index.ts';
import type { MeshSpec, Vec2 } from '../../core/index.ts';
import { potBelly, potLip, potRipples, potShadow, potWater } from '../../shapes/swaying-pot.ts';

// 3D-first. The pot itself is a turned solid centred on the play point, and the painted drawing is
// its upright face standing just in front of it; x and y stay where the drawing always was, depth
// goes into z only. The solid's flat cutout stays inside the opaque painted pot. A flat host looks
// down 30 degrees at a solid, squashing its height by FLAT_H, so profile heights are divided by
// FLAT_H. The painted faces stand CARD_Z pot-sizes toward the viewer, just in front of the belly.
const FLAT_H = Math.sqrt(0.75);
const CARD_Z = 0.47;
// Slim pot silhouette in card coordinates (radius, height); it sits inside the opaque painted
// belly, foot and lip, and low enough that its far cap stays behind the painted rim in 3D.
// Below the middle the card's belly and foot scale with the depth parameter.
const POT_PROFILE: readonly Vec2[] = [
  [0.0, -0.665], [0.03, -0.66], [0.071, -0.648], [0.112, -0.632], [0.142, -0.6],
  [0.169, -0.57], [0.199, -0.545], [0.236, -0.51], [0.277, -0.465], [0.322, -0.41],
  [0.36, -0.35], [0.394, -0.285], [0.42, -0.22], [0.439, -0.155], [0.45, -0.09],
  [0.452, -0.03], [0.449, 0.035], [0.44, 0.08], [0.432, 0.105], [0.44, 0.115], [0.43, 0.122],
];
const WATER_UV_LO = 0.122;
const WATER_UV_HI = 0.135;
const WATER_RADIUS = 0.36;

export default defineEffect({
  id: 'water.swaying-pot',
  title: 'Swaying water in a pot',
  category: 'water',
  use: 'Place at the centre of a glazed pot to show the water rocking and sending ripples across its mouth.',
  find: {
    en: ['swaying water ripples in pot', 'sloshing water in pottery', 'water rocking in a bowl', 'ripples in a cooking pot'],
    zh: ['锅里晃动的水波', '陶罐水面涟漪', '盆中水荡漾'],
  },
  events: ['water.splash'],
  timing: 'loop', duration: 3, release: 0.48,
  extent: 1.94, extentMax: 2.5,
  kind: 'reflect', objects: ['shadow', 'pot', 'rim'],
  params: {
    radius: { default: 2, min: 1.45, max: 2.42, about: 'Scale of the vessel and its water together.' },
    sway: { default: 1, min: 0.25, max: 1.35, about: 'Strength of the side to side slosh.' },
    opening: { default: 0.37, min: 0.27, max: 0.43, about: 'Depth of the oval mouth as seen from above.' },
    depth: { default: 1, min: 0.85, max: 1.12, about: 'Depth of the rounded ceramic belly.' },
    count: { default: 3, min: 2, max: 4, about: 'Number of concentric waves per surface radius.' },
    width: { default: 1, min: 0.65, max: 1.6, about: 'Thickness of the bright water crests.' },
    shadowWidth: { default: 1, min: 0.7, max: 1.33, about: 'Width of the oval shadow below each pot.' },
    pots: { default: 1, min: 1, max: 2, about: 'One resting bowl or two smaller pots hanging from cords.' },
  },
  variants: {
    hangingShadows: {
      about: 'Two suspended pots swing out of step and cast moving oval shadows below the cords.',
      params: { pots: 2, sway: 1.22, opening: 0.29, shadowWidth: 1.27, count: 2 },
      colors: ['#54bbce', '#793e41', '#f5ad57', '#fff6ce'],
    },
    jadeBasin: {
      about: 'A wide shallow jade basin holds slow, broad ripples for a quiet courtyard.',
      speed: 0.68, params: { count: 2, opening: 0.43, depth: 0.85, sway: 0.5, width: 1.4 },
      colors: ['#47e4ca', '#104358', '#3c9f87', '#edffdb'],
    },
    bubblingBrew: {
      about: 'Closely spaced purple eddies race around a small deep potion pot.',
      speed: 1.42, params: { radius: 1.56, count: 4, sway: 1.3, width: 0.78, depth: 1.1 },
      colors: ['#d878fa', '#4b285e', '#e48741', '#fff1ca'],
    },
    tankSlosh: {
      about: 'A broad deep tank holds a heavy body of water that rocks from side to side in wide waves.',
      speed: 0.84,
      params: { radius: 2.38, sway: 1.35, opening: 0.43, depth: 1.12, count: 2, width: 1.32, shadowWidth: 1.28 },
      colors: ['#4fb4e8', '#24313f', '#607688', '#eef9ff'],
    },
  },
  build(fx) { draw(fx, false); },
  reduced(fx) { draw(fx, true); },
});

function draw(fx: Parameters<Parameters<typeof defineEffect>[0]['build']>[0], calm: boolean) {
  const a = fx.p;
  const pair = Math.round(a.pots!) - 1;
  const p = {
    pair, hang: pair, opening: a.opening!, depth: a.depth!, rings: a.count!,
    sway: a.sway! * (calm ? 0.16 : 1), drift: calm ? 0 : 1,
  };
  const size = a.radius! * Math.sqrt(fx.intensity);
  const layer = {
    dur: 3, size, glow: 0,
    close: { size: keys([0, 1], [0.16, 0.93], [0.68, 0.08], [0.8, 0]) },
  };
  if (pair === 0) {
    // Solid turned pot and its water surface, centred behind the painted card.
    const depth = a.depth!;
    const pot: MeshSpec['geometry'] = {
      kind: 'lathe', segments: 20,
      profile: POT_PROFILE.map(([r, y]): Vec2 => [r, (y < 0 ? y * depth : y) / FLAT_H]),
    };
    const water: MeshSpec['geometry'] = {
      kind: 'lathe', segments: 16,
      profile: [[0, WATER_UV_LO / FLAT_H], [WATER_RADIUS, WATER_UV_LO / FLAT_H],
        [WATER_RADIUS, WATER_UV_HI / FLAT_H], [0, WATER_UV_HI / FLAT_H]],
    };
    const solid = {
      size, pos: [0, 0, 0] as [number, number, number], variation: 0,
      close: layer.close, fallback: 'none' as const,
    };
    fx.mesh({
      ...solid, name: 'pot', geometry: pot, color: 'accent', color2: 'secondary', color3: 'primary',
      rim: 0.55, emissive: 0.18,
    });
    fx.mesh({
      ...solid, name: 'water', geometry: water, color: 'primary', color2: 'secondary', color3: 'core',
      rim: 0.5, emissive: 0.2,
    });
  }
  const card = CARD_Z * size;
  fx.shape(potShadow, { ...layer, name: 'shadow', pos: [0, 0, 0], color: 'dark', p: { ...p, width: a.shadowWidth! } });
  fx.shape(potBelly, { ...layer, name: 'pot', pos: [0, 0, card], facing: [0, 0, 1], color: 'accent', color2: 'secondary', color3: 'primary', p });
  fx.shape(potLip, { ...layer, name: 'rim', pos: [0, 0, card + 0.02], facing: [0, 0, 1], color: 'secondary', color2: 'accent', color3: 'core', p });
  fx.shape(potWater, { ...layer, name: 'water', pos: [0, 0, card + 0.04], facing: [0, 0, 1], color: 'primary', color2: 'secondary', color3: 'core', p });
  fx.shape(potRipples, { ...layer, name: 'ripples', pos: [0, 0, card + 0.06], facing: [0, 0, 1], color: 'core', color2: 'secondary', color3: 'primary', p: { ...p, width: a.width! } });
  fx.sound('water' as Parameters<typeof fx.sound>[0], { loop: true, volume: 0.18 });
}
