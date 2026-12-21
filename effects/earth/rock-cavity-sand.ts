import { defineEffect, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { cavityDrift } from '../../shapes/cavity-drift.ts';

type Param = 'width' | 'height' | 'flow' | 'grainSize' | 'arc' | 'spread' | 'piles' | 'dust' | 'chips';

/** Three seconds: a whole number of drawings in both stepped themes (45 at 15 fps toon, 36 at 12 fps pixel). */
const PERIOD = 3;
const RELEASE = 0.7;
const UP = Math.PI / 2;
const BASE_W = 2.8;
const BASE_H = 1.95;

/** Stones of the outcrop: x right, z toward the viewer, y height, s radius. The gaps between them are the pockets. */
const STONES = [
  { x: -0.96, z: 0.08, y: 0.46, s: 0.50, tilt: -0.05 },
  { x: 0.96, z: 0.06, y: 0.48, s: 0.50, tilt: 0.06 },
  { x: -0.98, z: 0.02, y: 1.16, s: 0.48, tilt: -0.07 },
  { x: 0.98, z: 0.00, y: 1.18, s: 0.48, tilt: 0.08 },
  { x: -0.02, z: 0.00, y: 0.36, s: 0.34, tilt: 0.03 },
  { x: 0.00, z: -0.06, y: 1.56, s: 0.42, tilt: 0.02 },
] as const;

/** Openings sand pours from: x, y height, z toward the viewer, tilt out, weight, speed, life, grain scale. */
const MOUTHS = [
  { x: -0.48, y: 0.92, z: 0.16, t: 0.32, w: 1.0, v: 0.98, life: 0.6, s: 1.0 },
  { x: -0.02, y: 1.00, z: 0.34, t: 0.58, w: 0.86, v: 0.88, life: 0.5, s: 0.94 },
  { x: 0.48, y: 0.90, z: 0.12, t: 0.32, w: 0.94, v: 0.96, life: 0.6, s: 1.0 },
] as const;

/** Shared builder: `calm` is the reduced-motion version (gentler arcs, fewer chips, thin dust). */
function make(fx: Fx<Param>, calm: boolean): void {
  const { width, height, flow, grainSize, arc, spread, piles, dust, chips } = fx.p as Record<Param, number>;
  const k = Math.sqrt(fx.intensity);
  const hs = (width / BASE_W) * Math.sqrt(k);
  const vs = (height / BASE_H) * Math.sqrt(k);
  const rs = 0.55 * hs + 0.45 * vs;
  const soft = fx.look.edge > 0.2;
  const pixel = fx.look.theme.pixel > 0;
  const grainK = (0.62 + 0.38 * Math.sqrt(k)) * (pixel ? 1.12 : 1);
  const calmFlow = calm ? 0.45 : 1;
  const seedTurn = fx.rand.range(-0.12, 0.12);
  // Everything closes by shrinking to nothing in the last part of the release, so flat themes end empty.
  const shut = keys([0, 1], [0.24, 1], [0.86, 0], [1, 0]);

  // ---- The rock outcrop (the object): two stone pillars and a centre column with a brow stone, a dark hollow behind ----
  const stone = {
    name: 'rock', geometry: 'chunks' as const, dur: PERIOD,
    speed: 0, lift: 0, gravity: 0, spin: 0,
    color: 'primary' as const, color2: 'secondary' as const, color3: 'accent' as const,
    close: { size: shut }, fallback: 'none' as const,
  };
  fx.mesh({
    ...stone, count: 5, radius: 0.16 * hs, pos: [0, 0.86 * hs, 0.76 * vs], rot: 0.6 + seedTurn,
    variation: 0, size: 0.84 * rs, color: 'dark', color2: 'secondary', color3: 'secondary', rim: 0, emissive: 0,
  });
  for (let i = 0; i < STONES.length; i += 1) {
    const st = STONES[i]!;
    fx.mesh({
      ...stone, count: 1, pos: [(st.x + fx.rand.range(-0.02, 0.02)) * hs, -st.z * hs, st.y * vs],
      rot: i * 1.73 + seedTurn * 2 + fx.rand.range(-0.3, 0.3),
      tilt: st.tilt, variation: 0, size: st.s * rs * fx.rand.range(0.97, 1.03), rim: 0.58, emissive: 0.07,
    });
  }

  // ---- Sand heaps spilled on the floor at the foot of the rock ----
  const pk = piles * Math.sqrt(k);
  fx.shape(cavityDrift, {
    name: 'drifts', space: 'ground', dur: PERIOD,
    pos: [0.02 * hs, -0.36 * hs], size: [1.34 * hs * pk, 0.58 * hs * pk],
    color: 'primary', color2: 'secondary', color3: 'accent', glow: soft ? 0.05 : 0,
    close: { size: shut }, p: { grit: 1 },
  });

  // ---- Sand: a steady stream pouring out of each pocket, arcing toward the viewer and falling ----
  const rateBase = flow * fx.intensity * calmFlow;
  const fan = (0.05 + 0.075 * spread) / Math.sqrt(k);
  const gSize = grainSize * grainK;
  for (const m of MOUTHS) {
    const mx = (m.x + fx.rand.range(-0.03, 0.03)) * hs;
    const my = m.y * vs;
    const mz = (m.z + fx.rand.range(-0.02, 0.02)) * hs;
    const tilt = m.t * arc * (calm ? 0.8 : 1);
    const cosT = Math.cos(tilt);
    const v0 = m.v * (0.86 + 0.22 * arc) * fx.rand.range(0.95, 1.05);
    const fall = 0.85 * m.life;
    const grav = Math.max(1.6, (2 * (my - v0 * cosT * fall)) / (fall * fall));
    const g = gSize * m.s;
    fx.field({
      name: 'sand', sprite: 'mote', dur: PERIOD, rate: rateBase * m.w * fx.rand.range(0.88, 1.12), life: [m.life * 0.82, m.life],
      from3d: { shape: 'sphere', at: [mx, my, mz], r: 0.05 * m.s * Math.sqrt(hs) },
      dir: -UP, spread: fan, tilt, speed: [v0 * 0.64, v0 * 1.36], gravity: grav, dragZ: 0.5,
      size: [g * 0.62, g * 1.2], sizeOver: keys([0, 0.06], [0.45, 1], [0.82, 0.95], [1, 0]),
      color: ['core', 'accent', 'primary'], alphaOver: keys([0, 0], [0.06, 1], [0.86, 1], [1, 0]),
      glow: soft ? 0.72 : 0.04, close: { size: shut },
    });
  }

  // ---- Coarse grit tumbling out of the pockets and dropping onto the heaps ----
  fx.sprites({
    name: 'chips', sprite: 'shard', dur: PERIOD,
    rate: chips * fx.intensity * calmFlow, life: [0.4, 0.6],
    from: { shape: 'disc', r: 0.46 * hs, at: [0, 0.94 * vs] },
    flight: { from3d: { shape: 'sphere', at: [0, 0.94 * vs, 0.16 * hs], r: 0.52 * hs }, tilt: 0.34 * arc, dragZ: 0.6 },
    dir: -UP, spread: 0.5, speed: [0.7 * Math.sqrt(k), 1.9 * Math.sqrt(k)],
    gravity: 5.4 * k, drag: 0.25,
    size: [0.046 * grainK, 0.098 * grainK], aspect: [1, 1.5], rot: [0, Math.PI * 2], spin: [-7, 7],
    sizeOver: keys([0, 0.14], [0.12, 1], [0.74, 0.9], [1, 0]),
    color: ['secondary', 'primary', 'accent'], glow: soft ? 0.5 : 0.04, close: { size: shut },
    each: (p) => { if (p.y < 0.04) p.alpha = 0; },
  });

  // ---- Fine dust hanging around the streams and settling on the floor ----
  const dustRate = 100 * dust * fx.intensity * calmFlow * (calm ? 0.5 : 1);
  fx.field({
    name: 'dust', sprite: 'mote', dur: PERIOD, rate: dustRate, life: [0.45, 0.75],
    from3d: { shape: 'box', at: [0.0, 0.9 * vs, 0.26 * hs], w: 2.0 * hs, h: 1.35 * vs, d: 0.6 * hs },
    dir: -UP, spread: 2.6, tilt: 0.15,
    speed: [0.08, 0.42], gravity: -0.12 * k, drag: 1.0,
    flow: { strength: 0.1, scale: 0.65, scroll: 0.9, z: 0.06 },
    size: [0.022 * Math.sqrt(k), 0.048 * Math.sqrt(k)],
    alphaOver: keys([0, 0], [0.14, 1], [0.56, 1], [1, 0]),
    color: ['accent', 'primary', 'secondary'], glow: soft ? 0.42 : 0.05, close: { size: shut },
  });

  fx.sound('rain', { loop: true, volume: 0.3, pitch: 1.5 });
}

export default defineEffect({
  id: 'earth.rock-cavity-sand',
  title: 'Sand streaming from rock cavities',
  category: 'earth',
  use: 'Place at the foot of a weathered rock outcrop to show fine sand steadily draining from eroded pockets in the stone.',
  find: {
    en: ['sand streaming from rock cavities', 'sand pouring out of holes in rock', 'sand draining from stone pockets',
      'eroded rock cavities leaking sand', 'granular seep from cliff pockets', 'sandfall from cave holes'],
    zh: ['沙子从岩石孔洞流出', '岩石缝隙流沙', '石壁孔洞漏沙', '岩洞流沙'],
  },
  events: ['ambient.dust'],
  elemental: true,
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: 0,
  extent: 1.62,
  extentMax: 2.55,
  center: [0, 0.62],
  kind: 'grains',
  objects: ['rock'],
  params: {
    width: { default: 2.8, min: 2.1, max: 3.5, about: 'Width of the rock outcrop.' },
    height: { default: 1.95, min: 1.55, max: 2.5, about: 'Height of the rock outcrop.' },
    flow: { default: 270, min: 100, max: 460, about: 'Sand grains poured per second from each main stream.' },
    grainSize: { default: 0.086, min: 0.058, max: 0.112, about: 'Radius of the sand grains.' },
    arc: { default: 1, min: 0.35, max: 1.9, about: 'How far the streams arc out from the rock toward the viewer.' },
    spread: { default: 1, min: 0.45, max: 2.1, about: 'Fan width of each falling stream.' },
    piles: { default: 1, min: 0.55, max: 1.45, about: 'Size of the sand heaps gathered at the foot.' },
    dust: { default: 1, min: 0.25, max: 2.2, about: 'Fine dust hanging around the outcrop.' },
    chips: { default: 15, min: 5, max: 30, about: 'Coarse grit tumbling out of the pockets per second.' },
  },
  variants: {
    sandstone: {
      about: 'Warm ochre sandstone with long arcs of coarse sand and thick heaps at its foot.',
      colors: ['#dca15d', '#7a4429', '#ffe4ac', '#fff6dd'],
      params: { width: 3.1, height: 2.1, arc: 1.35, flow: 300, grainSize: 0.094, chips: 18, piles: 1.18 },
      intensity: 1.05,
    },
    fineTrickle: {
      about: 'A slow narrow trickle of pale fine sand from a smaller, damp-looking outcrop.',
      colors: ['#e9dcc2', '#8f8270', '#fff8e6', '#ffffff'],
      params: { width: 2.3, height: 1.7, flow: 140, grainSize: 0.066, arc: 0.58, spread: 0.66, piles: 0.82, chips: 6, dust: 0.55 },
      speed: 0.88,
    },
    slateDrain: {
      about: 'Cool grey slate with a heavy fast torrent of dark wet grit and thick hanging dust.',
      colors: ['#9aa6b4', '#3f4a58', '#dbe7f2', '#f8fbff'],
      params: { width: 3.2, height: 2.3, flow: 380, grainSize: 0.102, arc: 1.55, spread: 1.5, chips: 26, dust: 1.75, piles: 1.25 },
      intensity: 1.08,
    },
    crumbling: {
      about: 'A crumbling low outcrop where loose sand pours from every pocket with lots of falling chips.',
      colors: ['#e0b27a', '#6f4630', '#ffdba0', '#fff3d6'],
      params: { width: 2.7, height: 1.65, flow: 290, arc: 0.9, chips: 30, dust: 1.3, piles: 1.35, grainSize: 0.09 },
      speed: 1.12,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
