import { defineEffect, keys, pulse } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { lakeFogBank, lakeSunbeams, lakeSunlit, sunVeiled } from '../../shapes/weather-sun-breaks-lake-fog.ts';

type Params = 'sunSize' | 'beams' | 'spread' | 'fog' | 'lift' | 'sparkle' | 'path' | 'drift' | 'ripple';

// 6 s: a whole number of drawings in both stepped themes (90 at 15 fps, 72 at 12 fps), and divisible by each
// particle layer's longest life (3 s and 1.5 s), so the loop closes on itself without a jump.
const PERIOD = 6;
const RELEASE = 0.93;
const SUN_Y = 1.78;
const LAKE_Y = -0.58;
const LAKE_W = 1.85;
const LAKE_H = 0.9;
const FOG_Y = 0.84;
const FOG_W = 2.25;
const FOG_H = 1.06;
const BEAM_Y = 0.86;
const BEAM_W = 2.15;
const BEAM_H = 1.25;
const UP = Math.PI / 2;

/** Shared builder for the normal and reduced-motion plays; `calm` holds the fog half-cleared and quiets the drift. */
function compose(fx: Fx<Params>, calm: boolean): void {
  const { sunSize, beams, spread, fog, lift, sparkle, path, drift, ripple } = fx.p;
  const soft = fx.look.edge > 0.2;
  const k = Math.sqrt(fx.intensity);
  const phase = fx.rand.next();
  const driftNow = calm ? drift * 0.3 : drift;
  const liftNow = calm ? lift * 0.35 : lift;
  // Periodic breakthrough 0..1: fog thick at the loop seam, the sun fully through mid-loop. Calm holds it open.
  const openAt = (u: number): number => (calm ? 0.66 : 0.12 + 0.88 * Math.pow(pulse(1)(u), 1.35));
  // Closing curve: keeps its weight through most of the release, then shrinks shut before the end.
  const shrink = { size: keys([0, 1], [0.3, 0]) };

  // 1. Lake fog bank: an upright ray-marched box of mist whose clearing opens as the sun burns through, with the
  //    same bank drawn as an ordinary shape where ray marching is not available.
  fx.volume({
    name: 'fog', material: 'steam', fallback: lakeFogBank, dur: PERIOD,
    pos: [0, FOG_Y], size: [FOG_W * k, FOG_H * k],
    thickness: 0.55,
    density: (u) => (1.0 + 0.55 * (1 - openAt(u))) * (0.9 + 0.25 * fog),
    turbulence: (u) => 0.45 + 0.35 * (1 - openAt(u)),
    flow: 0.32,
    color: 'accent', color2: 'core', color3: 'core', glow: soft ? 0.18 : 0,
    p: { open: openAt, thick: fog, drift: driftNow, phase },
    close: shrink,
  });

  // 2. Lifting mist puffs: 3D vapour born just over the water that drifts up and thins, twisted by a breeze.
  fx.field({
    name: 'fog', sprite: 'puff',
    rate: (5 + 2.4 * fog) * fx.intensity * (calm ? 0.6 : 1) * (soft ? 1 : 0.5),
    life: [1.5, 3],
    from3d: { shape: 'box', w: 2.9 * k, h: 0.8, d: 0.5, at: [0, 0.42, 0] },
    dir: UP, spread: 0.55,
    speed: [0.16 * liftNow, 0.42 * liftNow],
    gravity: -0.26 - 0.05 * liftNow, drag: 0.75,
    size: soft ? [0.36 + 0.1 * fog, 0.64 + 0.16 * fog] : [0.13 + 0.02 * fog, 0.24 + 0.04 * fog],
    sizeOver: keys([0, 0.18], [0.35, 0.85], [0.72, 1], [1, 0.25]),
    alpha: soft ? 0.38 : 1,
    alphaOver: keys([0, 0], [0.18, 1], [0.7, 0.85], [1, 0]),
    flow: { strength: 0.16 * driftNow, scale: 0.6, scroll: 0.7, z: 0.12 },
    color: ['accent', 'core'],
    glow: soft ? 0.25 : 0,
    close: shrink,
  });

  // 3. Sun disc: the burning heart breaking through, its corona pulsing brighter as the fog clears.
  fx.shape(sunVeiled, {
    name: 'sun', dur: PERIOD, pos: [0, SUN_Y], size: sunSize * k * 2.05,
    color: 'core', color2: 'primary', color3: 'accent', glow: soft ? 0.8 : 0,
    p: { open: openAt, phase },
    close: shrink,
  });
  fx.light({
    name: 'sun', pos: [0, SUN_Y], color: 'core',
    intensity: (u) => 0.4 + 0.7 * openAt(u), radius: 3.2,
    close: { alpha: keys([0, 1], [0.6, 0]) },
  });

  // 4. Sunbeams fanning down from the sun through the thinning fog onto the water.
  fx.shape(lakeSunbeams, {
    name: 'beams', dur: PERIOD, pos: [0, BEAM_Y], size: [BEAM_W * k, BEAM_H * k],
    color: 'core', color2: 'primary', color3: 'secondary', glow: soft ? 0.55 : 0,
    p: { count: Math.round(beams), spread, lean: 0.04 * driftNow, open: openAt, phase },
    close: shrink,
  });

  // 5. Lake surface: the sunlit pool, ripple rings and the reflection path stretching toward the viewer, lying
  //    flat on the water plane.
  fx.shape(lakeSunlit, {
    name: 'lake', space: 'ground', dur: PERIOD, pos: [0, LAKE_Y], size: [LAKE_W * k, LAKE_H * k],
    color: 'secondary', color2: 'accent', color3: 'core', glow: soft ? 0.62 : 0,
    p: { open: openAt, path, ripple: calm ? ripple * 0.3 : ripple, phase },
    close: shrink,
  });

  // 6. Water glints: twinkling sparks of sunlight scattered across the lit lake surface.
  fx.field({
    name: 'glints', sprite: 'mote', space: 'ground',
    rate: (16 + 1.5 * sparkle) * fx.intensity * (calm ? 0.7 : 1),
    life: [0.75, 1.5],
    from3d: { shape: 'box', w: 2.3, h: 1.5, d: 0.02, at: [0, -0.55, 0.03] },
    dir: 0, spread: 0.5,
    speed: [0.008, 0.05],
    gravity: 0,
    size: [0.035, 0.075],
    sizeOver: keys([0, 0.25], [0.5, 1], [1, 0.2]),
    alpha: soft ? 0.95 : 1,
    alphaOver: keys([0, 0], [0.42, 1], [1, 0]),
    flow: { strength: 0.04 * ripple, scale: 0.45, scroll: 0.6 },
    color: ['core', 'accent', 'primary'],
    glow: soft ? 0.9 : 0,
    close: shrink,
  });

  // 7. Motes: specks of lit mist drifting up through the beams.
  fx.field({
    name: 'motes', sprite: 'mote',
    rate: (10 + 0.9 * beams) * fx.intensity * (calm ? 0.65 : 1),
    life: [1.5, 3],
    from3d: { shape: 'box', w: 2.6 * k, h: 1.2, d: 0.8, at: [0, 1.1, 0] },
    dir: UP, spread: 1.5,
    speed: calm ? [0.01, 0.06] : [0.03, 0.18],
    gravity: -0.05, drag: 0.5,
    size: [0.024, 0.052],
    sizeOver: keys([0, 0.2], [0.5, 1], [1, 0.2]),
    alpha: soft ? 0.85 : 1,
    alphaOver: keys([0, 0], [0.2, 1], [0.8, 0.9], [1, 0]),
    flow: { strength: 0.16 * (calm ? 0.3 : 1), scale: 0.5, scroll: 0.8, z: 0.12 },
    color: ['core', 'accent', 'primary'],
    glow: soft ? 0.85 : 0,
    close: shrink,
  });

  fx.sound('whoosh', { loop: true, volume: 0.11, pitch: 0.55 });
}

export default defineEffect({
  id: 'weather.sun-breaks-lake-fog',
  title: 'Sun burning through lake fog',
  category: 'weather',
  use: 'Place over a misty lake at dawn or a fogbound pond when the rising sun should burn the fog open and light a shimmering path across the water beneath it.',
  find: {
    en: ['sun burning through lake fog', 'sun breaks through mist', 'lake fog lifting in sunlight', 'sunbeams over a misty lake', 'morning fog burning off water'],
    zh: ['阳光穿透湖雾', '晨雾散开见太阳', '湖面雾散阳光', '阳光驱散晨雾', '湖上阳光'],
  },
  events: ['weather.fog'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.35,
  extent: 2.4,
  extentMax: 2.75,
  center: [0, 0.65],
  kind: 'lightcast',
  objects: [],
  params: {
    sunSize: { default: 0.4, min: 0.26, max: 0.58, about: 'Radius of the sun disc breaking through the fog.' },
    beams: { default: 5, min: 3, max: 8, about: 'Number of sunbeams fanning down through the fog.' },
    spread: { default: 0.55, min: 0.3, max: 0.82, about: 'How wide the fan of sunbeams opens across the water.' },
    fog: { default: 1, min: 0.45, max: 1.5, about: 'Thickness of the lake fog the sun burns through.' },
    lift: { default: 1, min: 0.4, max: 1.8, about: 'How fast the lit mist lifts off the water.' },
    sparkle: { default: 26, min: 10, max: 48, about: 'Glints of sunlight twinkling on the water.' },
    path: { default: 1, min: 0.55, max: 1.4, about: 'Reach of the sun reflection path stretching across the lake.' },
    drift: { default: 1, min: -1.4, max: 1.4, about: 'Sideways drift of the fog, with negative values blowing left.' },
    ripple: { default: 1, min: 0.35, max: 1.8, about: 'How many ripples spread across the lit water.' },
  },
  variants: {
    dawnGold: {
      about: 'A low peach-gold sunrise with thick mist and a short warm reflection on the lake.',
      colors: ['#ffb36b', '#c95a4a', '#ffe2a8', '#fff6d8'],
      params: { sunSize: 0.34, beams: 4, spread: 0.44, fog: 1.3, lift: 0.7, sparkle: 20, path: 0.95 },
      speed: 0.8,
    },
    clearNoon: {
      about: 'A high bright sun burning off thin fog over wide gleaming water.',
      colors: ['#7fd8ff', '#2f7fc4', '#c9f3ff', '#ffffff'],
      params: { sunSize: 0.52, beams: 7, spread: 0.7, fog: 0.55, lift: 1.5, sparkle: 44, path: 1.25, drift: 0.5 },
    },
    stormBreak: {
      about: 'Narrow silver sunbeams break through heavy storm fog drifting the other way.',
      colors: ['#a9c0dc', '#42567a', '#d6e4f4', '#f6fbff'],
      params: { sunSize: 0.3, beams: 3, spread: 0.35, fog: 1.4, lift: 1.2, sparkle: 14, path: 0.8, drift: -1.2 },
    },
    gentleMist: {
      about: 'Slow soft morning mist keeps thick while the sun glows quietly and no motes rise.',
      colors: ['#e6d8c4', '#9d8a78', '#f4ebdc', '#fffaf0'],
      params: { sunSize: 0.32, beams: 4, spread: 0.4, fog: 1.45, lift: 0.55, sparkle: 16, path: 0.7 },
      parts: { motes: { off: true } },
      speed: 0.75,
    },
  },
  build(fx) { compose(fx, false); },
  reduced(fx) { compose(fx, true); },
});
