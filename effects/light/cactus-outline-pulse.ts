import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Vec3 } from '../../core/index.ts';
import { cactusContour, cactusFoot } from '../../shapes/light-cactus-outline-pulse.ts';

type Controls = 'radius' | 'reach' | 'girth' | 'lift' | 'line' | 'spread' | 'beats' | 'rows';

// Lowest point of the cactus contour in the shape's uv space (-1..1): the base of the trunk.
const FOOT = 0.744;
// Default radius: the framing square is centred where the cactus stands on the floor at its foot.
const RADIUS = 1.65;
const CENTER_Y = FOOT * RADIUS;

export default defineEffect({
  id: 'light.cactus-outline-pulse',
  title: 'Pulsing cactus outline',
  category: 'light',
  use: 'Center on a desert cactus to mark it as ready to harvest, then stop when picked.',
  find: {
    en: ['glowing outline pulsing on cactus', 'saguaro rim light', 'cactus harvest highlight', 'pulsing desert plant silhouette'],
    zh: ['仙人掌轮廓脉冲发光', '仙人掌高亮', '沙漠植物采集提示'],
  },
  events: ['ui.target'],
  timing: 'loop', duration: 2, release: 0.42,
  extent: 1.65, extentMax: 2.25, center: [0, CENTER_Y],
  elemental: true, kind: 'glow', objects: ['cactus'],
  params: {
    radius: { default: 1.65, min: 1.1, max: 2.25, about: 'Half size of the cactus and its surrounding light in units.' },
    reach: { default: 0.5, min: 0.425, max: 0.6, about: 'Distance of each arm from the trunk as a fraction of the radius.' },
    girth: { default: 0.155, min: 0.12, max: 0.185, about: 'Half width of the trunk relative to the radius.' },
    lift: { default: 0.5, min: 0.37, max: 0.61, about: 'Height of the two upright shoots above their joints.' },
    line: { default: 0.047, min: 0.027, max: 0.073, about: 'Thickness of the luminous contour at mid pulse.' },
    spread: { default: 0.119, min: 0.065, max: 0.165, about: 'Reach of the light beyond the contour.' },
    beats: { default: 2, min: 1, max: 4, about: 'Number of full light pulses per two second cycle.' },
    rows: { default: 7, min: 4, max: 10, about: 'Density of staggered spine clusters along the ribs.' },
  },
  variants: {
    harvest: { about: 'A broad jade cactus breathes slowly when its fruit is ready.', colors: ['#47ea91', '#136453', '#ffcf50'], params: { beats: 1, reach: 0.58, girth: 0.175 } },
    hazard: { about: 'A prickly red warning flashes faster around a narrow cactus.', colors: ['#ff562d', '#7b1649', '#ffb93a'], params: { beats: 4, girth: 0.13, line: 0.068, rows: 10 } },
    outlineOnly: { about: 'A fine glowing outline leaves the center clear for an existing plant.', objects: false, params: { line: 0.033, spread: 0.085 } },
  },
  build(fx) {
    const { radius, reach, girth, lift, line, spread, beats, rows } = fx.p as Record<Controls, number>;
    const offset = (fx.rand.next() - 0.5) * 0.089;
    const cycles = fx.reduced ? 1 : Math.round(beats);
    const phase = fx.rand.next() * 0.12;
    const pulse = (u: number) => {
      const wave = 0.5 - 0.5 * Math.cos(TAU * (u * cycles + phase));
      return fx.reduced ? 0.4 + 0.2 * wave : wave * wave;
    };
    const strength = Math.sqrt(fx.intensity);
    const profile = { reach, girth, lift, offset, rows, line: line * strength, spread: spread * strength };
    const close = { size: keys([0, 1], [0.26, 0.71], [0.57, 0.23], [0.8, 0]) };
    // 3D-first: the saguaro stands upright on the floor through the effect origin, its foot at height 0 and its
    // middle at `center`. Its parts sit at different distances in space: the outer pulse swells backward behind the
    // body as its band travels outward, the glowing rim breathes forward of the body, and a soft contact light
    // pools on the floor under the trunk.
    const foot = FOOT * radius;
    const haloBeat = (u: number) => pulse(u - 0.045 / cycles);
    const haloAt = (u: number): Vec3 => [0, foot, -radius * (0.05 + 0.07 * haloBeat(u))];
    const bodyAt: Vec3 = [0, foot, 0];
    const rimAt = (u: number): Vec3 => [0, foot, radius * (0.012 + 0.022 * pulse(u))];
    fx.shape(cactusContour, {
      name: 'halo', size: radius, color: 'accent', color2: 'secondary', glow: 0.85, close,
      pos: haloAt, facing: 'upright',
      p: { ...profile, layer: 1, beat: haloBeat },
    });
    fx.shape(cactusContour, {
      name: 'cactus', size: radius, color: 'secondary', color2: 'primary', color3: 'accent', glow: 0, close,
      pos: bodyAt, facing: 'upright',
      p: { ...profile, layer: 0 },
    });
    fx.shape(cactusContour, {
      name: 'rim', size: radius, color: 'primary', color2: 'accent', color3: 'core', glow: 0.78, close,
      pos: rimAt, facing: 'upright',
      p: { ...profile, layer: 2, beat: pulse },
    });
    fx.shape(cactusFoot, {
      name: 'foot', space: 'ground', pos: [0, -0.04 * radius], size: [radius * 0.72, radius * 0.4], close,
      color: 'accent', color2: 'secondary', glow: 0.5,
      p: { beat: pulse },
    });
    // Loose spine glints lift off the ribs in a slab of real depth around the body: they turn and drift with the
    // scene's wind and gravity, scattered in front of and behind the drawn cactus so its volume reads at an angle.
    fx.field({
      name: 'cactus', sprite: 'mote', count: Math.max(4, Math.round(rows * 4 * fx.intensity)), emit: 1.6,
      life: [0.5, 1.05],
      from3d: { shape: 'box', at: [0, foot + 0.03 * radius, 0.02 * radius], w: 1.08 * radius, h: 1.34 * radius, d: 0.34 * radius },
      speed: [0.02 * radius, 0.14 * radius], drag: 1.8, dragZ: 1.4, tilt: 0.25,
      gravity: -0.06, flow: { strength: 0.05 * radius, z: 0.06 * radius, scale: 0.5, scroll: 1 },
      size: [0.016 * radius, 0.038 * radius],
      sizeOver: keys([0, 0], [0.18, 1], [0.72, 0.8], [1, 0]),
      alphaOver: keys([0, 0], [0.14, 0.9], [0.66, 0.62], [1, 0]),
      color: ['core', 'accent'], glow: 0.85,
    });
    fx.sound('sparkle', { volume: 0.23, pitch: 1.12 });
  },
});
