import { defineEffect, keys, TAU } from '../../core/index.ts';
import { sunsetReflections, sunsetTimber } from '../../shapes/sunset-floating-logs.ts';

/** Half-size of the original shape quad, in effect units, before intensity. */
const SHAPE_SIZE = 2.65;
const TRUNK_SEGMENTS = 12;
const STUB_SEGMENTS = 6;
/** Flat hosts draw meshes in an elevated view: ground depth is halved and height scales by sqrt(3/4). */
const FLAT_VERTICAL = Math.sqrt(0.75);
/** Per-row trunk size, direction along the screen and centre offset, as in the drawn timber. */
const ROW_DEPTH = [0.76, 1, 0.88];
const ROW_DIR = [1, -1, 1];
const ROW_MID_X = [-0.24, 0.105, -0.135];
/** Base screen slope (dy/dx) of each row's trunk before the tilt parameter. */
const ROW_SLOPE = [0.115, 0.142, 0.169];
/** How far the rounded far end of a trunk sticks out past its side, in radii. */
const FAR_BULGE = 1 / 1.86;
/**
 * Trunk profile from the sawn end (z = 0) to the broken far end (z = 1): radius factor and length share.
 * The slight swellings are the bark rings of the original drawing; the last point closes the rounded far end.
 */
const TRUNK_RINGS: readonly (readonly [number, number])[] = [
  [1.04, 0], [1.04, 0.12], [0.97, 0.3], [1.04, 0.48], [0.985, 0.66], [0.96, 0.8], [0.9, 0.91], [0.62, 0.97], [0.32, 1],
];
const TRUNK_MAX_RADIUS = 1.04;
const TRUNK_CUT_RADIUS = 1.04;
const TRUNK_FAR_RADIUS = 0.32;
/** A short tapered branch stub standing on the log's upper side, in shares of its own length. */
const STUB_RINGS: readonly (readonly [number, number])[] = [
  [0.30, 0], [0.32, 0.22], [0.29, 0.55], [0.22, 0.85], [0.12, 1],
];
const STUB_GEOMETRY = { kind: 'lathe', profile: STUB_RINGS, segments: STUB_SEGMENTS } as const;
/** Lean of the branch stub in the plane of the screen, matching the drawn stub's 0.48 slope. */
const STUB_TILT = Math.atan(0.48 * FLAT_VERTICAL);

function floatingLogs(calm: number): Parameters<typeof defineEffect>[0]['build'] {
  return function build(fx) {
    const { count, length, thickness, spacing, bob, drift, tilt, rim, spread } = fx.p as Record<'count' | 'length' | 'thickness' | 'spacing' | 'bob' | 'drift' | 'tilt' | 'rim' | 'spread', number>;
    const size = SHAPE_SIZE * Math.sqrt(fx.intensity);
    const close = { size: keys([0, 1], [0.19, 0.88], [0.56, 0.19], [0.68, 0], [1, 0]) };
    const base = { size, dur: 4, close };
    // One seeded rocking phase for the whole play, shared by the solid logs and the drawn rim and ripple passes.
    const phase = fx.rand.next() * TAU;
    // The path of reflected sunlight lies on the water surface.
    fx.shape(sunsetReflections, {
      ...base, name: 'reflections', color: 'accent', color2: 'gold', glow: 0.22, space: 'ground', pos: [0, 0, 0.01],
      p: { spread, calm },
    });
    const n = Math.round(count);
    for (let j = 0; j < n; j++) {
      const row = n === 1 ? 1 : j;
      const dir = ROW_DIR[row]!;
      const depth = ROW_DEPTH[row]!;
      const rUv = 0.125 * depth * thickness;
      const rPhys = rUv * size;
      const lenUv = (row === 0 ? 0.43 : 0.48) * length * depth;
      const lenPhys = lenUv * size;
      const midX = ROW_MID_X[row]! * size;
      const midY = (1 - row) * 0.343 * spacing * size;
      const slopeBase = ROW_SLOPE[row]! * tilt;
      // The drawn trunk line rises to the right on rows 0 and 2, and falls on row 1.
      const phi0 = dir * Math.atan(slopeBase / FLAT_VERTICAL);
      const cosPhi = Math.cos(phi0);
      const sinPhi = Math.sin(phi0);
      // Centre of the visible trunk band (the drawn waterline cuts it at -0.62 radii, its top at +0.88).
      const axisY = midY + 0.13 * rPhys;
      // Lathe geometry units are the original shape's uv units, scaled by `size`; the flat silhouette is 0.866 tall.
      const rhoUv = (0.75 * rPhys) / (size * FLAT_VERTICAL * cosPhi * TRUNK_MAX_RADIUS);
      const radius3D = rhoUv * TRUNK_MAX_RADIUS * size;
      // Height of the log's axis above the water: the same share above the waterline as the drawing.
      const height = 1.5 * rPhys - radius3D;
      // Ground depth chosen so the elevated flat projection puts the log exactly where the drawing had it.
      const groundY = 2 * (axisY - FLAT_VERTICAL * height);
      const left = dir > 0 ? midX - lenPhys : midX - lenPhys - FAR_BULGE * rPhys;
      const right = dir > 0 ? midX + lenPhys + FAR_BULGE * rPhys : midX + lenPhys;
      const rho0 = rhoUv * (dir > 0 ? TRUNK_CUT_RADIUS : TRUNK_FAR_RADIUS);
      const rhoL = rhoUv * (dir > 0 ? TRUNK_FAR_RADIUS : TRUNK_CUT_RADIUS);
      // The lathe's radius shows sideways in the flat view by |sin(phi)| of the length direction's turn.
      const shift0 = rho0 * size * Math.abs(sinPhi);
      const shiftL = rhoL * size * Math.abs(sinPhi);
      const px = left + shift0;
      const lengthUv = (right - left - shift0 - shiftL) / (size * cosPhi);
      // The sawn end is flat (full radius); the far end tapers to the rounded broken end.
      const profile = TRUNK_RINGS.map(([f, zf]): [number, number] => [rhoUv * f, (dir > 0 ? zf : 1 - zf) * lengthUv]);
      profile.sort((a, b) => a[1] - b[1]);
      // Rocking, drift and yaw as curves of the layer's phase, matching the drawn passes.
      const slideRoll = (u: number): number => calm * Math.sin(TAU * u + phase + row * 2.25);
      const slopeAt = (u: number): number => slopeBase + 0.035 * bob * slideRoll(u);
      const yawAt = (u: number): number => Math.atan(slopeAt(u) * dir);
      const tiltAt = (u: number): number => Math.PI / 2 - dir * Math.atan(slopeAt(u) / FLAT_VERTICAL);
      // Travel along the log's own heading by the drawn horizontal drift, so depth moves with the current.
      const slideAt = (u: number): number => (0.068 * size * drift * slideRoll(u)) / Math.cos(yawAt(u));
      const logColor3 = fx.recoloured('logs') ? 'accent' : 'gold';
      const p = { row, span: length, radius: thickness, spacing, bob, drift, tilt, rim, calm, phase };
      // The log itself: a lathe-turned solid floating half in the water, with the drawn timber as Canvas fallback.
      fx.mesh({
        ...base, name: 'logs',
        geometry: { kind: 'lathe', profile, segments: TRUNK_SEGMENTS },
        pos: [px, groundY, height],
        rot: yawAt, tilt: tiltAt, radius: slideAt, variation: 0,
        color: 'secondary', color2: 'primary', color3: logColor3,
        rim: 1.0, emissive: 0,
        fallback: {
          shape: sunsetTimber,
          spec: { ...base, name: 'logs', color: 'secondary', color2: 'primary', color3: logColor3, glow: 0, p },
        },
      });
      // The branch stub: a slim tapered lathe leaning off the log's upper side, at the drawn stub's place.
      const stubX = (0.32 - 0.32 * row) * lenPhys;
      const stubBaseX = midX + dir * stubX;
      const stubBaseY = axisY + slopeBase * stubX + 0.53 * rPhys;
      const stubHeight = height + 0.66 * rPhys;
      const stubGroundY = 2 * (stubBaseY - FLAT_VERTICAL * stubHeight);
      fx.mesh({
        ...base, name: 'logs',
        geometry: STUB_GEOMETRY,
        size: 1.0377 * rPhys,
        pos: [stubBaseX, stubGroundY, stubHeight],
        rot: yawAt, tilt: dir * STUB_TILT, radius: slideAt, variation: 0,
        color: 'secondary', color2: 'primary', color3: logColor3,
        rim: 0.65, emissive: 0, fallback: 'none',
      });
      // The sunlit rim and waterline, laid on the water surface as a glow.
      fx.shape(sunsetTimber, {
        ...base, name: 'sunRim', color: fx.recoloured('sunRim') ? 'accent' : 'gold', color2: 'core', glow: 0.55,
        space: 'ground', pos: [0, 0, 0.018], p: { ...p, pass: 1 },
      });
      // The ripples lapping around each end.
      fx.shape(sunsetTimber, {
        ...base, name: 'ripples', color: fx.recoloured('ripples') ? 'accent' : 'primary', color2: 'accent', glow: 0.18,
        space: 'ground', pos: [0, 0, 0.014], p: { ...p, pass: 2 },
      });
    }
    fx.sound('rain', { loop: true, volume: 0.13 });
  };
}

export default defineEffect({
  id: 'nature.sunset-floating-logs',
  title: 'Floating logs at sunset',
  category: 'nature',
  use: 'Place on a river or lake surface to show driftwood bobbing in the last slanting light of day.',
  find: {
    en: ['floating logs with sunset rim', 'backlit driftwood', 'timber bobbing on water', 'logs in golden river ripples'],
    zh: ['夕阳下的漂浮原木', '水面浮木', '落日轮廓光', '河面上的木头和波纹'],
  },
  events: ['water.splash'],
  timing: 'loop',
  duration: 4,
  release: 0.65,
  extent: 2.65,
  extentMax: 2.9,
  kind: 'reflect',
  objects: ['logs'],
  params: {
    count: { default: 3, min: 1, max: 3, about: 'Number of floating trunks, starting with the largest.' },
    length: { default: 1, min: 0.65, max: 1.14, about: 'Length of the logs between cut ends.' },
    thickness: { default: 1, min: 0.78, max: 1.2, about: 'Diameter of the trunks and their sawn faces.' },
    spacing: { default: 1, min: 0.9, max: 1.38, about: 'Distance between successive rows of timber.' },
    bob: { default: 1, min: 0.2, max: 1.45, about: 'Vertical heave and rocking of each floating log.' },
    drift: { default: 1, min: 0.15, max: 1.6, about: 'Sideways travel with the current during each swell.' },
    tilt: { default: 1, min: 0.2, max: 1.35, about: 'Angle at which the logs recede from the viewer.' },
    rim: { default: 1, min: 0.6, max: 1.85, about: 'Thickness of the sunlit edge and waterline.' },
    spread: { default: 1, min: 0.42, max: 1.55, about: 'Width of the broken path of reflected sunlight.' },
  },
  variants: {
    lastEmber: {
      about: 'One heavy trunk with a copper edge drifts slowly through the last red light.',
      colors: ['#c66735', '#4d2431', '#ffac54', '#ffef9a'], speed: 0.65,
      params: { count: 1, thickness: 1.2, rim: 1.7, spread: 0.58 },
    },
    moonlitPair: {
      about: 'Two pale blue logs barely rock on a wide silver reflection at night.',
      colors: ['#648cc0', '#242e58', '#9adefa', '#ecfbff'],
      params: { count: 2, spacing: 1.31, tilt: 0.45, bob: 0.28, spread: 1.5 },
    },
    rapids: {
      about: 'Short scattered logs pitch in a fast current with little sky reflection.',
      speed: 1.6, params: { length: 0.71, spacing: 1.23, bob: 1.4, drift: 1.55, tilt: 1.32 },
      parts: { reflections: { off: true } },
    },
    wagonLoad: {
      about: 'A tight stack of full-length timber rocks and shifts together over bumps, without water or current.',
      colors: ['#8a5a3a', '#4a2f22', '#d19a5e', '#f2d9a6'],
      speed: 1.2, params: { count: 3, length: 1.14, thickness: 1.2, spacing: 0.9, bob: 1.45, drift: 0.15, tilt: 0.2, rim: 0.75 },
      parts: { reflections: { off: true }, sunRim: { off: true }, ripples: { off: true } },
    },
  },
  build: floatingLogs(1),
  reduced: floatingLogs(0.16),
});
