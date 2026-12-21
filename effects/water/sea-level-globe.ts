import { defineEffect, fade, keys, TAU } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { seaGlobe, seaSurface, seaLine, seaHalo } from '../../shapes/sea-level-globe.ts';

type Params =
  | 'radius' | 'level' | 'tilt' | 'waves' | 'swell' | 'thickness'
  | 'drift' | 'spin' | 'mist' | 'rise' | 'halo' | 'surge';

// A whole number of drawings at 12 and 15 fps.
const PERIOD = 3;
// Seconds the ending takes after stop().
const RELEASE = 0.6;
// The sphere's radius in the shape quad's uv, so a globe of radius R is drawn in a quad of half-size R / RS.
const RS = 0.72;
// Camera elevation above the globe, radians: the waterline is the front arc of a tilted latitude circle.
const ELEV = 0.42;
// Shape quad half-size multiplier for a globe of radius R.
const ROOM = 1 / RS;

// Shape layers shrink shut over the release, so nothing is left behind in the flat themes.
const closing = { size: keys([0, 1], [0.16, 0.96], [0.7, 0], [1, 0]) };
// Spray motes collapse over the release.
const spill = { size: keys([0, 1], [0.45, 0], [1, 0]) };

/** Both versions share one builder; `calm` is the reduced-motion one: the waves, globe and tide hold still. */
function paint(fx: Fx<Params>, calm: boolean): void {
  const { radius, level, tilt, waves, swell, thickness, drift, spin, mist, rise, halo, surge } =
    fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const R = radius * k;
  const size = R * ROOM;
  const soft = fx.look.edge > 0.2 ? 1 : 0;

  const w = Math.max(2, Math.round(waves));
  const turns = calm ? 0 : Math.max(0, Math.round(drift));
  const spinTurns = calm ? 0 : Math.max(0, Math.round(spin));
  const tide = calm ? 0 : surge;
  const lift = calm ? rise * 0.45 : rise;
  const ce = Math.cos(ELEV);
  const se = Math.sin(ELEV);

  // Shared shape inputs, so the globe, sea and waterline use one projection, tilt and wave train.
  const shared = { level, tilt, elev: ELEV, swell, waves: w, turns, surge: tide };

  // ---- The halo behind the globe.
  fx.shape(seaHalo, {
    name: 'halo', size, color: 'primary', color2: 'accent', color3: 'core', glow: 0.3, close: closing,
    p: { soft, strength: halo, pulse: calm ? 0.5 : (u: number) => 0.5 + 0.5 * Math.sin(TAU * u) },
  });

  // ---- The globe (object) with its drifting continents and lit side.
  fx.shape(seaGlobe, {
    name: 'globe', size, color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.22, close: closing,
    p: { turn: spinTurns, tilt, elev: ELEV },
  });

  // ---- The luminous sea filling the globe below the waterline.
  fx.shape(seaSurface, {
    name: 'sea', size, color: 'secondary', color2: 'primary', color3: 'core', glow: 0.18, close: closing,
    p: { ...shared },
  });

  // ---- The glowing wavy waterline wrapping the globe.
  fx.shape(seaLine, {
    name: 'waterline', size, color: 'core', color2: 'accent', color3: 'primary', glow: 0.6, close: closing,
    p: { ...shared, width: thickness, soft, bloom: 0.9 },
  });

  // ---- Luminous sea spray lifting off the water just below the deepest part of the waterline.
  // The shader turns shape space by tilt, so the emitter line is turned back by tilt to lie along the sea.
  const c = Math.cos(tilt);
  const s = Math.sin(tilt);
  const at = (qx: number, qy: number): Vec2 => [R * (c * qx - s * qy), R * (s * qx + c * qy)];
  const y0 = Math.max(level / ce - se - 0.13, -0.72);
  const half = 0.55 * Math.sqrt(Math.max(0.1, 1 - y0 * y0));
  fx.sprites({
    name: 'spray', sprite: 'mote', rate: mist * fx.intensity, life: [0.5, 1.0],
    from: { shape: 'line', from: at(-half, y0), to: at(half, y0) },
    dir: Math.PI / 2, spread: 0.55,
    speed: [0.12 * lift, 0.42 * lift],
    gravity: -0.35 * lift, drag: 0.5,
    size: [0.038 * k, 0.085 * k], aspect: [1, 1.3],
    sizeOver: keys([0, 0.55], [0.22, 1], [0.75, 0.8], [1, 0]),
    alphaOver: fade(0.16, 0.5),
    color: ['core', 'accent', 'primary'], glow: 0.9,
    close: spill,
  });

  fx.sound('water', { loop: true, volume: 0.32 });
}

export default defineEffect({
  id: 'water.sea-level-globe',
  title: 'Sea-level globe',
  category: 'water',
  use: 'Center this luminous globe on a world map, climate readout or spell target to show glowing sea level wrapping around the planet.',
  find: {
    en: ['sea level globe', 'glowing sea level', 'waterline around globe', 'planet waterline', 'global sea level',
      'ocean globe', 'luminous tide line', 'rising sea globe', 'world ocean ring'],
    zh: ['海平面', '发光海平面', '环球海平面', '地球海平面', '海平面上升', '星球水线', '海洋地球仪', '发光水线'],
  },
  events: ['weather.rain'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  extent: 1.55,
  extentMax: 2.0,
  kind: 'sky',
  objects: ['globe'],
  params: {
    radius: { default: 1.05, min: 0.72, max: 1.45, about: 'Radius of the globe in units.' },
    level: { default: 0.1, min: -0.35, max: 0.55, about: 'How high the sea sits on the globe, from a low pool near the bottom to high over the northern half, in globe radii.' },
    tilt: { default: 0.22, min: -0.6, max: 0.6, about: 'Tilt of the globe and its waterline in radians.' },
    waves: { default: 5, min: 2, max: 8, about: 'Number of wave crests along the waterline; rounded to a whole number.' },
    swell: { default: 0.11, min: 0.02, max: 0.18, about: 'Height of the waves along the waterline, in globe radii.' },
    thickness: { default: 0.05, min: 0.025, max: 0.1, about: 'Thickness of the glowing waterline band as a share of the globe.' },
    drift: { default: 1, min: 0, max: 3, about: 'Whole turns the wave crests travel around the waterline each loop; 0 holds the waves still. Rounded to a whole number.' },
    spin: { default: 1, min: 0, max: 2, about: 'Whole turns the continents make around the globe each loop; 0 holds the globe still. Rounded to a whole number.' },
    mist: { default: 18, min: 5, max: 38, about: 'Luminous sea-spray motes rising from the waterline per second.' },
    rise: { default: 0.7, min: 0.25, max: 1.4, about: 'How fast the sea spray lifts off the water, in units per second.' },
    halo: { default: 0.75, min: 0.25, max: 1.2, about: 'Strength of the glow around the globe; low dims it, high widens and brightens it.' },
    surge: { default: 0.05, min: 0, max: 0.16, about: 'How far the tide raises and lowers the waterline each loop; 0 for a still sea level.' },
  },
  variants: {
    tidal: {
      about: 'A high tide floods most of the globe under a thick bright waterline with tall waves and heavy spray.',
      colors: ['#2ad4ff', '#1140a8', '#ff8df0', '#eaffff'],
      params: { level: 0.42, swell: 0.17, thickness: 0.075, mist: 30, surge: 0.1, waves: 7 },
    },
    molten: {
      about: 'A fiery sea of molten light with taller crests, quick waves and warm gold and orange colours.',
      colors: ['#ff7a1a', '#7a1e0c', '#ffd44a', '#fff6c8'],
      params: { swell: 0.18, thickness: 0.085, waves: 7, drift: 2, spin: 2, mist: 28, level: 0.14 },
    },
    still: {
      about: 'A calm, thin, low ice-blue waterline with gentle ripples, no drift and only a few slowly rising motes.',
      colors: ['#bfefff', '#39608f', '#ffd9f7', '#f5ffff'],
      params: { swell: 0.03, thickness: 0.032, waves: 3, drift: 0, spin: 0, mist: 7, halo: 0.4, surge: 0 },
    },
    storm: {
      about: 'A storm sea with big fast waves, strong spray and a high surging tide.',
      colors: ['#6ff2c2', '#0e4a5e', '#ffe066', '#f2fff9'],
      params: { swell: 0.18, waves: 8, drift: 3, thickness: 0.07, mist: 38, surge: 0.14, level: 0.16 },
    },
  },
  build(fx) {
    paint(fx, false);
  },
  reduced(fx) {
    paint(fx, true);
  },
});
