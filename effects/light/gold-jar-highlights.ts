import { defineEffect, keys } from '../../core/index.ts';
import { goldJarHighlights } from '../../shapes/gold-jar-highlights.ts';

// Height of the vessel's centre above the floor (the default 1.12 vessel's 0.727 uv foot): the solid stands on the
// floor, and the play's declared centre moves with it so the flat 2D framing stays exactly where it was.
const JAR_LIFT = 0.72;
// Flat 2D hosts draw ground solids from 30 degrees above, foreshortening height by cos 30 = sqrt(0.75).
const FLAT_SQUASH = Math.sqrt(0.75);
// The solid's own height offset: unscaled by sqrt(0.75) in the flat view, so its projection matches the drawn face.
const MESH_LIFT = JAR_LIFT / FLAT_SQUASH;

export default defineEffect({
  id: 'light.gold-jar-highlights',
  title: 'Flickering gold jar highlights',
  category: 'light',
  kind: 'glints',
  objects: ['jar'],
  use: 'Centre on a treasure jar to catch torchlight along its lip and belly, with objects off for an existing jar sprite.',
  find: {
    en: ['flickering gold jar highlights', 'gilded pot glints', 'golden urn shimmer', 'treasure jar sparkle', 'torchlight on polished brass'],
    zh: ['金罐高光闪烁', '金壶反光', '宝罐闪光', '镀金陶罐', '黄铜光泽'],
  },
  events: ['pickup.coin'],
  timing: 'loop',
  duration: 3,
  release: 0.42,
  extent: 1.15,
  extentMax: 1.58,
  center: [0, JAR_LIFT],
  params: {
    radius: { default: 1.12, min: 0.78, max: 1.55, about: 'Scale the vessel and its reflections together.' },
    breadth: { default: 1, min: 0.73, max: 1.23, about: 'Stretch the rounded shoulders and their reflections sideways.' },
    mouth: { default: 0.44, min: 0.34, max: 0.55, about: 'Set the width of the mouth and spacing of the lip glints.' },
    sheen: { default: 0.12, min: 0.065, max: 0.21, about: 'Widen the curved strips of reflected light.' },
    rays: { default: 0.183, min: 0.09, max: 0.27, about: 'Length of the four points at each bright catch.' },
    count: { default: 4, min: 2, max: 6, about: 'Number of glint sites from the shoulder to the foot.' },
    beats: { default: 4, min: 2, max: 7, about: 'Number of flickers at each site in a three-second cycle.' },
  },
  variants: {
    moonSilver: { about: 'A slim silver vase with long, slow glints for a moonlit room.', colors: ['#c2d7f2', '#273250', '#f6ffff'], params: { breadth: 0.77, rays: 0.24, beats: 2 } },
    copperPot: { about: 'A broad hammered copper pot with wide strips of reflected firelight.', colors: ['#f47832', '#641932', '#ffda85'], params: { breadth: 1.19, mouth: 0.53, count: 2, sheen: 0.2 } },
    lootGlints: { about: 'Wide amber reflections and rapid pinpricks for an existing treasure sprite.', objects: false, colors: ['#df6c13', '#ffbd3d', '#ffdc69'], blend: 'normal', params: { count: 6, beats: 6, sheen: 0.19, rays: 0.24 } },
    moonGlass: { about: 'A cool glass jar with broad moonlit reflections sweeping slowly across its body.', colors: ['#9fe3ea', '#1f5a6e', '#f6ffff'], speed: 0.65, glow: 1.6, params: { radius: 1.18, breadth: 1.12, mouth: 0.48, sheen: 0.21, rays: 0.09, count: 3, beats: 2 } },
  },
  build: build(0),
  reduced: build(1),
});

function build(calm: number): Parameters<typeof defineEffect>[0]['build'] {
  return (fx) => {
    const { radius, breadth, mouth, sheen, rays, count, beats } = fx.p as Record<'radius' | 'breadth' | 'mouth' | 'sheen' | 'rays' | 'count' | 'beats', number>;
    const size = radius * Math.sqrt(fx.intensity);
    const close = { size: keys([0, 1], [0.22, 0.96], [0.67, 0.25], [0.88, 0], [1, 0]) };
    // The solid is gone a moment before the drawn vessel's last slivers, whose soft edge would let it show through.
    const solidClose = { size: close.size, alpha: keys([0, 1], [0.74, 1], [0.84, 0]) };
    const p = { breadth, mouth, sheen, rays, count: Math.round(count), beats: Math.round(beats), calm };

    // ---- Solid vessel: a lathe of the drawn jar's own belly and shoulder, standing on the floor with depth across
    // the scene, so the main subject is a real 3D jar. In flat 2D hosts the solid sits wholly inside the drawn jar's
    // opaque body, while the drawn passes ride upright as a painted face just in front of its belly.
    const body = { kind: 'lathe', profile: jarProfile('body', mouth, breadth), segments: JAR_SEGMENTS } as const;
    const band = { kind: 'lathe', profile: jarProfile('band', mouth, breadth), segments: JAR_SEGMENTS } as const;
    fx.mesh({
      name: 'jar', at: 0.2, dur: 3, close: solidClose, geometry: body, size, pos: [0, 0, MESH_LIFT], variation: 0,
      color: 'gold', color2: 'gold', color3: 'accent', rim: 0.5, emissive: 0.06, fallback: 'none',
    });
    fx.mesh({
      name: 'jar', at: 0.2, dur: 3, close: solidClose, geometry: band, size, pos: [0, 0, MESH_LIFT], variation: 0,
      color: 'gold', color2: 'secondary', color3: 'accent', rim: 0.55, emissive: 0.06, fallback: 'none',
    });
    fx.shape(goldJarHighlights, {
      name: 'jar', size, close, dur: 3, color: 'gold', color2: 'secondary', color3: 'accent', glow: 0,
      pos: [0, JAR_LIFT, 0], facing: 'upright',
      p: { ...p, pass: 0, tint: fx.recoloured('jar') ? 1 : 0 },
    });
    fx.shape(goldJarHighlights, {
      name: 'reflections', size, close, dur: 3, color: 'gold', glow: 0.24,
      pos: [0, JAR_LIFT, 0], facing: 'upright',
      color2: fx.recoloured('reflections') ? 'accent' : 'light',
      color3: fx.recoloured('reflections') ? 'primary' : 'light',
      p: { ...p, pass: 1 },
    });
    fx.shape(goldJarHighlights, {
      name: 'glints', size, close, dur: 3, color: 'gold', color2: 'accent', glow: 0.58,
      pos: [0, JAR_LIFT, 0], facing: 'upright',
      color3: fx.recoloured('glints') ? 'primary' : 'light',
      p: { ...p, pass: 2 },
    });
    fx.sound('coin');
  };
}

// ---- The vessel's solid outline, in the same local units as the drawn shape's uv space (x and y in -1..1).
const JAR_SEGMENTS = 20;
// Margin inside the drawn jar's fully opaque core: its fillw edge fades over about 0.05 (and the lip's own SDF is
// scaled by 0.14, so its translucent band is wider). The solid stays clear of it so the flat 2D view never changes.
const JAR_CORE = 0.075;
// Screen heights (uv) of the solid profile, from the base to the shoulder: inside the drawn jar's opaque body.
const JAR_BODY_ROWS: readonly number[] = [
  -0.626, -0.615, -0.595, -0.560, -0.520, -0.470, -0.410, -0.340, -0.270, -0.200, -0.130,
  -0.060, 0.010, 0.080, 0.150, 0.220, 0.290, 0.350, 0.400, 0.440, 0.470, 0.480,
];
const JAR_BAND_ROWS: readonly number[] = [-0.355, -0.300, -0.250, -0.200, -0.145];

/** The drawn jar's outline distance at (x, y) of its uv q-space: negative inside, zero on the outline. */
function jarDistance(x: number, y: number, mouth: number): number {
  const a = Math.abs(x);
  const belly = 0.635 * Math.sqrt(Math.max(0.001, 1 - Math.abs((y + 0.105) / 0.72) ** 2));
  const neck = mouth - 0.055;
  const t = Math.min(1, Math.max(0, (y - 0.27) / (0.495 - 0.27)));
  const r = belly + (neck - belly) * (t * t * (3 - 2 * t));
  const body = Math.max(a - r, Math.max(y - 0.565, -0.705 - y + a * a * 0.34));
  const foot = Math.hypot(Math.max(a - 0.323, 0), y + 0.666 - 0.28 * a * a) - 0.061;
  const lipY = y - 0.613;
  const lip = (Math.hypot(x / mouth, Math.max(Math.abs(lipY) - 0.038, 0) / 0.111) - 1) * 0.14;
  return Math.min(body, foot, lip);
}

/** Widest radius at height y that still lies in the drawn jar's fully opaque core. */
function jarCoreRadius(y: number, mouth: number): number {
  if (y < -0.727 || y > 0.762 || jarDistance(0, y, mouth) > -JAR_CORE) return 0;
  let last = 0;
  for (let i = 1; i <= 240; i += 1) {
    const x = (i / 240) * 0.8;
    if (jarDistance(x, y, mouth) <= -JAR_CORE) last = x;
  }
  return last;
}

/**
 * Profile of the solid in lathe coordinates. Rows are screen heights of the flat 2D silhouette (where the solid is
 * squashed by sqrt(0.75) about the play origin); the height is stretched back out so that projection lands on the
 * same row, and the extra lift offset keeps the vessel aligned with its drawn face in 3D as well.
 */
function jarProfile(kind: 'body' | 'band', mouth: number, breadth: number): readonly (readonly [number, number])[] {
  const rows = kind === 'body' ? JAR_BODY_ROWS : JAR_BAND_ROWS;
  return rows.map((row) => {
    const r = kind === 'body' ? jarCoreRadius(row, mouth) : jarCoreRadius(row, mouth) + 0.010;
    return [Math.max(0, r) * breadth, row / FLAT_SQUASH] as const;
  });
}
