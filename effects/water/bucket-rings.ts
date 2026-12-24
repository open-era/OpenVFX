import { defineEffect, keys } from '../../core/index.ts';
import type { Vec2, Vec3 } from '../../core/index.ts';
import { pail, pailSparkle, pailWater, pailWave } from '../../shapes/bucket-rings.ts';

type Builder = Parameters<Parameters<typeof defineEffect>[0]['build']>[0];
const duration = 1.8;
const AWAY = (2 - Math.sqrt(3)) * 0.85;

// Tapered pail silhouette with curved bottom and rim ellipse matching shapes/bucket-rings.ts (inset for 2D).
function buildBucketOutline(depth: number, pitch: number): readonly Vec2[] {
  const d = depth * 0.94;
  const rTop = 0.72;
  const rBot = 0.56;
  const pts: Vec2[] = [];
  // Bottom elliptical arc from left to right.
  for (let i = 0; i <= 6; i++) {
    const a = Math.PI + (i / 6) * Math.PI;
    pts.push([Math.cos(a) * rBot, -d + Math.sin(a) * rBot * 0.5 * pitch]);
  }
  // Right wall up to the rolled lip.
  pts.push([rTop, 0]);
  // Top rim elliptical arc from right to left.
  for (let i = 1; i < 8; i++) {
    const a = (i / 8) * Math.PI;
    pts.push([Math.cos(a) * rTop, Math.sin(a) * 0.72 * pitch]);
  }
  pts.push([-rTop, 0]);
  return pts;
}

function draw(fx: Builder, calm: boolean) {
  const { radius, pitch, depth, arch, count, travel, width, film, glint } = fx.p as Record<'radius' | 'pitch' | 'depth' | 'arch' | 'count' | 'travel' | 'width' | 'film' | 'glint', number>;
  const span = radius * Math.sqrt(fx.intensity);
  const size = keys([0, 0], [0.05, 0.86 * span], [0.11, span], [0.79, span], [0.86, 0.91 * span], [0.96, 0]);
  const planeZ = -AWAY;
  const faceZ = (front: number) => (u: number): Vec3 => [0, 0, planeZ + front * size(u)];
  const base = { pos: faceZ(0.228), facing: 'upright' as const, dur: duration, size, glow: 0 };
  const bucketSolid = { kind: 'extrude' as const, depth: 0.44, bevel: 0.05, outline: buildBucketOutline(depth, pitch) };
  const bucketFallback = {
    shape: pail,
    spec: { pos: faceZ(0.228), facing: 'upright' as const, dur: duration, size, glow: 0, color: 'accent' as const, color2: 'secondary' as const, color3: 'core' as const, p: { pitch, depth, arch } },
  };

  // 1. Chunky beveled 3D tapered bucket body centered behind the painted front face.
  fx.mesh({
    name: 'bucket', dur: duration, geometry: bucketSolid, pos: [0, AWAY, 0], size,
    variation: 0, rot: 0, color: 'accent', color2: 'secondary', color3: 'core',
    emissive: 0, rim: 0.24,
    fallback: bucketFallback,
  });

  fx.shape(pail, {
    ...base, name: 'bucket', color: 'accent', color2: 'secondary', color3: 'core', p: { pitch, depth, arch },
  });
  fx.shape(pailWater, {
    ...base, pos: faceZ(0.244),
    name: 'water', color: 'primary', color2: 'secondary', color3: 'core', p: { pitch },
  });

  // Stagger the fronts, slowing them just before they meet the rolled lip.
  const waves = calm ? Math.min(2, Math.round(count)) : Math.round(count);
  const crestWidth = width / (1 + Math.max(0, waves - 3) * (0.18 + film * 0.48) * travel);
  const origin = fx.rand.range(-0.115, 0.115);
  const travelTime = travel * (calm ? 1.24 : 1);
  for (let i = 0; i < waves; i++) {
    const start = 0.085 + i * 0.48 / Math.max(2, waves - 1);
    const progress = (u: number) => Math.min(1, Math.max(0, (u * duration - start) / travelTime));
    const front = (u: number) => {
      const t = progress(u);
      const offset = calm ? 0.39 - 0.21 * i : 0.045 + 0.19 * film;
      return offset + ((calm ? 0.19 : 0.626 - offset) * t * (1.52 - 0.52 * t));
    };
    const strength = keys([0, 0], [0.09, 1], [0.55, 0.87], [0.84, 0.67], [1, 0]);
    fx.shape(pailWave, {
      ...base, pos: faceZ(0.258),
      name: 'rings', color: 'core', color2: 'secondary', color3: 'accent',
      p: { pitch, origin, film, radius: front, band: u => crestWidth * strength(progress(u)) },
    });
    const angle = fx.rand.range(0, Math.PI * 2);
    const peak = fx.rand.range(0.33, 0.69);
    fx.shape(pailSparkle, {
      ...base, pos: faceZ(0.272),
      name: 'glints', color: 'primary', color2: 'core',
      p: {
        x: u => front(u) * Math.cos(angle) + origin * (1 - front(u) / 0.66),
        y: u => pitch * (front(u) * Math.sin(angle) + 0.025 * (1 - front(u) / 0.66)),
        reach: u => glint * (calm ? 0.48 : 1) * Math.max(0, 1 - Math.abs(progress(u) - peak) / 0.26),
      },
    });
  }
  fx.sound('pop', { at: 0.1 });
}

export default defineEffect({
  id: 'water.bucket-rings',
  title: 'Water rings in a small bucket',
  category: 'water',
  use: 'Place at the water surface of a small pail when a drip sends concentric ripples to its rim.',
  find: {
    en: ['water rings in small bucket', 'ripples inside a pail', 'bucket of water', 'drip in a bucket'],
    zh: ['小水桶里的水波纹', '水桶涟漪', '水滴落入桶中'],
  },
  events: ['hit.light'],
  timing: 'once', duration, extent: 1.04, extentMax: 1.4,
  kind: 'rings', objects: ['bucket'],
  params: {
    radius: { default: 1, min: 0.72, max: 1.35, about: 'Scale of the pail and its contents.' },
    pitch: { default: 0.54, min: 0.39, max: 0.68, about: 'How far down the viewer looks into the pail.' },
    depth: { default: 0.63, min: 0.49, max: 0.68, about: 'Depth of the tapered bucket wall.' },
    arch: { default: 0.8, min: 0.61, max: 0.9, about: 'Height of the wire handle above the water.' },
    count: { default: 3, min: 1, max: 5, about: 'Number of wave fronts following the impact.' },
    travel: { default: 0.92, min: 0.63, max: 1.28, about: 'Seconds for a crest to reach the wall.' },
    width: { default: 0.071, min: 0.031, max: 0.115, about: 'Thickness of each crest on the water.' },
    film: { default: 0, min: 0, max: 1, about: 'Uneven floating film along the crest, with 0 for clean water.' },
    glint: { default: 0.088, min: 0.055, max: 0.14, about: 'Size of the light glints on passing waves.' },
  },
  variants: {
    greyFilm: {
      about: 'A broad grey film ring spreads across still water in a cleaning bucket.',
      colors: ['#5a92a2', '#23394a', '#95acbf', '#dce7e9'],
      parts: { rings: { colors: { core: '#a6a6a6', secondary: '#525252', accent: '#cdcdcd' } }, glints: { off: true } },
      params: { count: 1, film: 1, width: 0.115, travel: 1.28, pitch: 0.64 },
    },
    rainPail: {
      about: 'Quick fine rings crowd a deep blue pail in heavy rain.',
      colors: ['#3aaee0', '#183164', '#427aaa', '#e5ffff'],
      params: { count: 5, travel: 0.68, width: 0.035, depth: 0.68, arch: 0.89 },
    },
    brassTub: {
      about: 'Two slow ripples cross a shallow golden tub seen from above.',
      colors: ['#39c8bb', '#634135', '#ed982a', '#fff8cd'],
      params: { count: 2, travel: 1.15, depth: 0.49, pitch: 0.68, arch: 0.63, width: 0.076 },
    },
    sloshRim: {
      about: 'Broad uneven waves slosh up a sunlit zinc pail and catch bright glints along its rim.',
      colors: ['#35b4d4', '#12384f', '#b9b4a4', '#fff5c9'],
      glow: 1.25,
      parts: {
        bucket: { glow: 1.35, brightness: 1.05 },
        rings: { offset: [0.045, 0] },
        glints: { offset: [0.045, 0], size: 1.6, glow: 1.7, colors: { primary: '#ffe08a', core: '#fffdf2' } },
      },
      params: { count: 2, travel: 1.12, width: 0.11, film: 0.5, glint: 0.14, pitch: 0.62, depth: 0.56, arch: 0.84 },
    },
    cementSet: {
      about: 'Slow grey raindrop rings spread across a bare patch of wet cement and dim to a stony ring, with no pail in sight.',
      colors: ['#9a958c', '#5a564f', '#bcb6aa', '#ddd8cc'],
      glow: 0.6,
      parts: { bucket: { off: true }, water: { colors: { core: '#b3aea4' } }, glints: { off: true } },
      params: { count: 2, travel: 1.24, width: 0.1, film: 0.3, pitch: 0.6, glint: 0.055 },
    },
    milkPail: {
      about: 'Thick opaque white milk waves roll out to the rim and slop back inside a tall steel milk pail.',
      colors: ['#fffdf5', '#e9e1cf', '#a9b6c0', '#ffffff'],
      glow: 0.78,
      parts: {
        bucket: { colors: { accent: '#9fb0bc', secondary: '#5b6f7c', core: '#eaf0f3' } },
        water: { brightness: 1.12, colors: { primary: '#fffdf6', secondary: '#efe9db', core: '#ffffff' } },
        rings: { colors: { core: '#ffffff', secondary: '#ded6c4', accent: '#ffffff' } },
        glints: { off: true },
      },
      params: { radius: 1.08, count: 2, travel: 1.06, width: 0.115, film: 0.75, glint: 0.055, pitch: 0.63, depth: 0.68, arch: 0.76 },
    },
  },
  build(fx) { draw(fx, false); },
  reduced(fx) { draw(fx, true); },
});
