import { defineEffect } from '../../core/index.ts';
import type { Vec2 } from '../../core/index.ts';
import { pebbleGleam, pebbleShade, riverPebble } from '../../shapes/gleaming-pebbles.ts';

/** Upright waterworn stone, unit radius, given height: flattened seat, rounded flanks and a low crown. */
const stoneProfile = (height: number, grain: number): readonly Vec2[] => {
  const waist = 0.44 + 0.07 * Math.sin(grain);
  const seat = 0.5 + 0.07 * Math.cos(grain * 1.7);
  const shoulder = 0.78 + 0.07 * Math.sin(grain * 2.3);
  return [
    [0, 0], [seat, 0], [shoulder, 0.08 * height], [0.96, 0.24 * height], [1, waist * height],
    [0.95, (waist + 0.19) * height], [shoulder, 0.81 * height], [0.47, 0.94 * height], [0, height],
  ];
};

export default defineEffect({
  id: 'earth.gleaming-pebbles',
  title: 'Gleaming pebbles',
  category: 'earth',
  use: 'Place at the centre of a patch of wet river stones to catch a passing light and cast soft shadows.',
  find: {
    en: ['gleaming pebbles soft shadows', 'wet river stones', 'sun glint on smooth rocks', 'polished gravel', 'pebble highlights'],
    zh: ['闪亮的鹅卵石和柔和阴影', '湿润的河石', '卵石反光', '光滑石子', '石头上的阳光'],
  },
  events: [],
  timing: 'loop',
  duration: 4,
  release: 0.6,
  extent: 1.95,
  extentMax: 2.45,
  kind: 'glints',
  objects: ['pebbles'],
  params: {
    count: { default: 5, min: 3, max: 5, about: 'Number of stones in the cluster.' },
    radius: { default: 1, min: 0.76, max: 1.14, about: 'Size of each pebble and its reflection.' },
    spread: { default: 1, min: 0.91, max: 1.24, about: 'Spacing between neighbouring stones.' },
    height: { default: 1, min: 0.71, max: 1.18, about: 'Roundness of the pebbles in profile.' },
    reach: { default: 0.4, min: 0.18, max: 0.57, about: 'Length of the shadows cast away from the light.' },
    softness: { default: 0.4, min: 0.2, max: 0.5, about: 'Width of the feathered edge on each shadow.' },
    polish: { default: 0.85, min: 0.32, max: 1.32, about: 'Strength of the wet sheen across the stone faces.' },
    glint: { default: 0.29, min: 0.18, max: 0.42, about: 'Radius of the star highlights on the stones.' },
    linger: { default: 7, min: 3, max: 16, about: 'Sharpness of the glint in time, with higher values giving a briefer sparkle.' },
  },
  variants: {
    tidePool: { about: 'A scatter of small sea-green stones with crisp glints for a shallow pool.',
      colors: ['#63dfca', '#4186ac', '#ebffff'], params: { count: 5, radius: 0.8, spread: 1.14, glint: 0.39, linger: 14 } },
    basalt: { about: 'Three broad, dark volcanic stones catch a slow silver reflection.',
      colors: ['#778290', '#485062', '#ecf4ff'], speed: 0.68, params: { count: 3, radius: 1.13, height: 0.76, polish: 0.52, linger: 4 } },
    amberShore: { about: 'Honey-coloured stones cast long evening shadows with a warm persistent sheen.',
      colors: ['#ffbd64', '#dd6d35', '#fff7cb'], params: { count: 5, reach: 0.56, softness: 0.48, height: 1.14, polish: 1.24 } },
  },
  build(fx) {
    const { count, radius, spread, height, reach, softness, polish, glint, linger } = fx.p;
    const strength = Math.sqrt(fx.intensity);
    const close = { size: (u: number) => Math.max(0, 1 - u * 1.32) ** 2 };
    const sun = (u: number) => Math.sin(u * Math.PI * 2);
    // Back to front after choosing the main stones and any smaller outliers.
    const stones = ([
      [-0.24, 0.24, 0.96, 0.65, -0.12], [0.84, -0.08, 0.68, 0.76, 0.29],
      [-0.62, -0.52, 0.62, 0.62, 0.19], [-1.15, 0.13, 0.4, 0.71, -0.38],
      [0.4, -0.72, 0.43, 0.66, -0.15],
    ] as [number, number, number, number, number][]).slice(0, Math.round(count)).sort((a, b) => b[1] - a[1]);
    for (const [x, y, r, h] of stones) {
      // Contact shadows lie on the floor under and behind each stone.
      fx.shape(pebbleShade, {
        name: 'shadows', space: 'ground', pos: [x * spread, y * spread, 0], size: r * radius * strength * 1.7,
        color: 'accent', color2: 'primary', color3: 'core', glow: 0, close,
        p: { height: h * height, reach, soft: softness, sun },
      });
    }
    for (const [x, y, r, h, tilt] of stones) {
      const pos: Vec2 = [x * spread, y * spread];
      const size = r * radius * strength;
      const profile = h * height;
      const grain = 3.1 * x + 5.7 * y;
      const phase = 0.45 + 0.27 * x - 0.11 * y;
      const peak = (u: number) => (0.5 + 0.5 * Math.cos((u - phase) * Math.PI * 2)) ** linger;
      const color = y < -0.4 ? 'primary' : x < 0 ? 'accent' : 'core';
      const color2 = x < 0 ? 'primary' : 'accent';
      const color3 = y < -0.4 ? 'accent' : 'core';
      // Full height of the solid stone above the floor, matching the drawn oval's profile.
      const crown = 1.56 * profile * size;
      // Each stone is a turned solid standing on the ground; the original shape draws it flat in 2D.
      fx.mesh({
        name: 'pebbles', pos: [pos[0], pos[1], 0], size: 0.78 * size,
        geometry: { kind: 'lathe', profile: stoneProfile(2 * profile, grain), segments: 14 },
        color, color2, color3, rot: tilt, rim: 0.2 + 0.35 * polish, emissive: 0.04 * polish, close,
        fallback: {
          shape: riverPebble,
          spec: {
            name: 'pebbles', pos, size, color, color2, color3, glow: 0, close,
            p: { height: profile, tilt, polish, grain, sun },
          },
        },
      });
      // Wet glints rest on the stone crown, lifted off the floor to the top face.
      fx.shape(pebbleGleam, {
        name: 'gleams', space: 'ground', pos: [pos[0], pos[1], 1.02 * crown], size,
        color: 'core', color2: 'primary', color3: 'accent', glow: 0.32, close,
        p: { height: profile, tilt, radius: glint, peak, sun },
      });
    }
    fx.sound('chime' as Parameters<typeof fx.sound>[0], { volume: 0.12 });
  },
});
