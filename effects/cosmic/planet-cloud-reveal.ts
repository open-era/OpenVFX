import { defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { planetCraters } from '../../shapes/planet-craters.ts';

type Params = 'planetSize' | 'cloudCover' | 'parting' | 'bandWidth' | 'bandTilt' | 'dawnWidth' | 'craters' | 'wisps';
type LatheSolid = { kind: 'lathe'; profile: readonly (readonly [number, number])[]; segments: number };

// ---- 3D-first design: the planet is a solid lathe sphere floating above the floor; two solid lumpy cloud domes
// (lathe zones) wrap it and slide apart as they dissolve; the teal band and the dawn line are real ribbons lying on
// the globe's front surface in 3D; cloud wisps stream out of a 3D sphere shell around it; the only floor mark is the
// planet's contact shadow directly beneath. Every layer is lifted by LIFT and framed on the same centre, leaving the
// flat 2D projection centred, with the mesh's away axis compensated by AWAY so its 2D height matches the shapes.
const D = 2.6;
const LIFT = 1.5;
const AWAY = 2 * (1 - Math.sqrt(0.75)) * LIFT;
// Shapes and ribbons read depth toward the viewer on +z; mesh pos reads away on -z.
const PLANET_Z = -AWAY;
const ROLL = -0.22;
const PLANET_SEGMENTS = 18;
const CLOUD_SEGMENTS = 16;
const BAND_SPAN = 2.05;
const DAWN_SPAN = 1.35;
const DAWN_LAT = 1.12;
const BAND_AT = 0.2;
const BAND_DUR = 1.85;
const DAWN_AT = 0.26;
const DAWN_DUR = 1.5;

const clamp01 = (v: number): number => Math.max(0, Math.min(1, v));

/** Planet and cloud shells grow in quickly, hold, then close away before the end. */
const grow = keys([0, 0.55], [0.05, 1], [0.86, 1], [0.985, 0], [1, 0]);

/** Rotate a point in the screen plane (the planet's roll about the view axis). */
function roll(x: number, y: number, a: number): [number, number] {
  const c = Math.cos(a), s = Math.sin(a);
  return [x * c - y * s, x * s + y * c];
}

/** A unit-radius solid sphere lathed around the up axis. */
function sphereSolid(): LatheSolid {
  const profile: [number, number][] = [];
  for (let j = 0; j <= 8; j++) {
    const lat = -Math.PI / 2 + Math.PI * j / 8;
    profile.push([j === 0 || j === 8 ? 0 : Math.cos(lat), Math.sin(lat)]);
  }
  return { kind: 'lathe', profile, segments: PLANET_SEGMENTS };
}
const SPHERE_SOLID = sphereSolid();

const domeCache = new Map<string, LatheSolid>();
/** One lumpy cloud dome covering from latitude `latGap` to the pole on side `side` (+1 north, -1 south). */
function domeSolid(latGap: number, side: 1 | -1, phase: number): LatheSolid {
  const key = `${latGap.toFixed(3)}/${side}/${phase.toFixed(2)}`;
  const found = domeCache.get(key);
  if (found) return found;
  const STEPS = 8;
  const cut = side === 1 ? latGap : -latGap;
  const base = side === 1 ? 1.07 : 1.05;
  const rAt = (lat: number): number =>
    base + 0.03 * Math.sin(lat * 6.5 + phase) + 0.012 * Math.sin(lat * 13 + phase * 2.1);
  const hCut = Math.sin(cut);
  const rCut = Math.cos(cut) * rAt(cut);
  const lip = 0.08;
  const profile: [number, number][] = [];
  if (side === 1) {
    // Rounded underside lip closing to the axis, then the outer dome up to the north pole.
    profile.push([0, hCut - lip], [0.55 * rCut, hCut - 0.55 * lip], [0.88 * rCut, hCut - 0.18 * lip]);
    for (let j = 0; j <= STEPS; j++) {
      const lat = latGap + (Math.PI / 2 - latGap) * (j / STEPS);
      profile.push([j === STEPS ? 0 : Math.cos(lat) * rAt(lat), Math.sin(lat)]);
    }
  } else {
    for (let j = 0; j <= STEPS; j++) {
      const lat = -Math.PI / 2 + (cut + Math.PI / 2) * (j / STEPS);
      profile.push([j === 0 ? 0 : Math.cos(lat) * rAt(lat), Math.sin(lat)]);
    }
    // Rounded top lip closing to the axis from the south dome's upper cut.
    profile.push([0.88 * rCut, hCut + 0.18 * lip], [0.55 * rCut, hCut + 0.55 * lip], [0, hCut + lip]);
  }
  const solid: LatheSolid = { kind: 'lathe', profile, segments: CLOUD_SEGMENTS };
  domeCache.set(key, solid);
  return solid;
}

/** Shared builder: the reduced-motion version keeps the same planet, band, craters and sounds, without the sweeps. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { planetSize, cloudCover, parting, bandWidth, bandTilt, dawnWidth, craters, wisps } =
    fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const R = planetSize * k;
  const craterSeed = fx.rand.range(0.05, 0.95);
  const cloudPhase = fx.rand.range(0, TAU);
  const liftBias = fx.rand.range(0.9, 1.12);
  const bandLat = 0.05 + fx.rand.range(-0.06, 0.06);
  const Rk = (u: number): number => R * grow(clamp01(u));
  const latGap = Math.max(-0.08, 0.5 - 0.9 * (cloudCover - 0.45));

  // ---- 1. Bare planet: solid lathe sphere floating above the floor in space.
  fx.mesh({
    name: 'planet', geometry: SPHERE_SOLID, pos: [0, AWAY, LIFT], size: u => Rk(u),
    count: 1, variation: 0, tilt: ROLL, spin: 0, speed: 0, lift: 0, gravity: 0, drag: 0,
    color: 'accent', color2: 'secondary', color3: 'primary', rim: 0.5, emissive: 0.16,
    fallback: 'none',
  });

  // ---- 2. Contact shadow: the only mark on the floor, directly beneath the planet.
  fx.shape(disc, {
    name: 'planet', space: 'ground', pos: [0, AWAY], size: u => Rk(u) * 1.0,
    color: 'secondary', color2: 'secondary', color3: 'primary',
    alpha: keys([0, 0.42], [0.8, 0.42], [0.95, 0], [1, 0]),
    glow: 0, p: { radius: 0.9, hole: -0.1, bloom: 0.35 },
  });

  // ---- 3. Bare craters: a crater field over the globe face; the dawn line lights each rim as it passes.
  const dawnPhi = (u: number): number => calm ? 0 : -DAWN_SPAN + 2 * DAWN_SPAN * ease.inOut(clamp01(u));
  const dawnScreen = (u: number): number => {
    const t = (u * D - DAWN_AT) / DAWN_DUR;
    return Math.sin(dawnPhi(clamp01(t))) * 0.93;
  };
  fx.shape(planetCraters, {
    name: 'planet', pos: [0, LIFT, PLANET_Z], size: u => Rk(u) * 0.99,
    color: 'primary', color2: 'secondary', color3: 'core', glow: 0,
    p: { count: craters, seed: craterSeed, dawn: u => calm ? 0 : dawnScreen(u) },
  });

  // ---- 4. Cloud cover: two solid lumpy lathe domes around the planet. They lift and tilt apart, then erode away.
  const partCurve = keys([0, 0], [0.09, 0], [0.3, 0.5], [0.55, 1], [1, 1]);
  const part = (u: number): number => calm ? 0.12 : partCurve(u) * parting;
  const liftAmt = (u: number): number => 0.4 * Rk(u) * liftBias * part(u);
  const cloudErode = calm
    ? keys([0, 0.25], [0.14, 0.55], [0.3, 1], [1, 1])
    : keys([0, 0], [0.12, 0.02], [0.38, 0.45], [0.66, 0.9], [0.8, 1], [1, 1]);
  const cloudAlpha = calm
    ? keys([0, 1], [0.12, 1], [0.3, 0], [1, 0])
    : keys([0, 1], [0.5, 1], [0.76, 0], [1, 0]);
  const dome = (side: 1 | -1, phase: number): void => {
    fx.mesh({
      name: 'clouds', geometry: domeSolid(latGap, side, phase), pos: u => [0, AWAY, LIFT + side * liftAmt(u)],
      size: u => Rk(u) * (1 - 0.15 * clamp01(part(u) / Math.max(0.2, parting))),
      count: 1, variation: 0, tilt: u => ROLL + side * 0.42 * clamp01(part(u) / Math.max(0.2, parting)),
      spin: 0, speed: 0, lift: 0, gravity: 0, drag: 0,
      alpha: cloudAlpha, erode: cloudErode,
      color: 'primary', color2: 'secondary', color3: 'core', rim: 0.3, emissive: 0.06,
      fallback: 'none',
    });
  };
  dome(1, cloudPhase);
  dome(-1, cloudPhase + 2.3);

  // ---- 5. Cloud wisps: 3D puffs streaming out of a sphere shell around the planet as the cover parts.
  const wSpeed = (calm ? 0.18 : 1) * k;
  fx.field({
    name: 'clouds', sprite: 'puff', at: 0.16, emit: 0.7, count: Math.round(wisps * fx.intensity),
    life: [0.55, 0.95],
    from3d: { shape: 'sphere', at: [0, LIFT, PLANET_Z], r: R * 1.05 },
    speed: [0.3 * wSpeed, 1.05 * wSpeed], drag: 1.6,
    size: [0.08 * k, 0.17 * k],
    sizeOver: keys([0, 0.55], [0.22, 1], [0.8, 0.8], [1, 0]),
    alphaOver: keys([0, 0], [0.14, 1], [0.62, 0.85], [1, 0]),
    color: ['core', 'primary', 'secondary'],
    glow: 0.35,
  });

  // ---- 6. Teal planetary band: a real ribbon lying on the globe's front surface, sweeping round the stripe.
  fx.ribbon({
    name: 'band', at: BAND_AT, dur: BAND_DUR, segments: 56,
    path: (s, u) => {
      const ug = clamp01((BAND_AT + BAND_DUR * u) / D);
      const rb = Rk(ug) * 1.035;
      const phi = -BAND_SPAN + 2 * BAND_SPAN * s;
      const x = rb * Math.cos(bandLat) * Math.sin(phi);
      const y = rb * Math.sin(bandLat);
      const z = rb * Math.cos(bandLat) * Math.cos(phi);
      const [rx, ry] = roll(x, y, ROLL + bandTilt);
      return [rx, LIFT + ry, PLANET_Z + z];
    },
    head: u => calm ? 1 : ease.outCubic(clamp01(u * 1.05)),
    tail: 0,
    width: u => bandWidth * R * k * keys([0, 0.08], [0.1, 1], [0.76, 1], [0.95, 0], [1, 0])(u),
    color: ['primary', 'accent', 'primary', 'core', 'primary', 'accent', 'primary'],
    glow: 0.75,
  });

  // ---- 7. Dawn line: a bright meridian arc on the globe that sweeps left to right over the bare craters.
  fx.ribbon({
    name: 'dawn', at: DAWN_AT, dur: DAWN_DUR, segments: 40,
    path: (s, u) => {
      const ug = clamp01((DAWN_AT + DAWN_DUR * u) / D);
      const rd = Rk(ug) * 1.03;
      const phi = dawnPhi(clamp01(u));
      const lat = -DAWN_LAT + 2 * DAWN_LAT * s;
      const x = rd * Math.cos(lat) * Math.sin(phi);
      const y = rd * Math.sin(lat);
      const z = rd * Math.cos(lat) * Math.cos(phi);
      const [rx, ry] = roll(x, y, ROLL);
      return [rx, LIFT + ry, PLANET_Z + z];
    },
    head: u => calm ? 1 : ease.outCubic(clamp01(u * 3.6)),
    tail: 0,
    width: u => dawnWidth * R * k * keys([0, 0.1], [0.1, 1], [0.72, 1], [0.95, 0], [1, 0])(u),
    taper: s => 0.4 + 0.6 * Math.sin(Math.PI * s),
    color: ['accent', 'core', 'primary'],
    glow: 0.85,
  });

  // ---- 8. Sound.
  fx.sound('sweep', { at: 0.12, pitch: 0.82, volume: 0.35 });
  fx.sound('rise', { at: 0.3, pitch: 0.75, volume: 0.3 });
  fx.sound('chime', { at: calm ? 0.4 : 1.0, pitch: 0.8, volume: 0.3 });
}

export default defineEffect({
  id: 'cosmic.planet-cloud-reveal',
  category: 'cosmic',
  title: 'Planet cloud reveal',
  use: 'Place at the centre of an orbital vista where a cloud-covered world parts its clouds to reveal a teal band under a moving dawn line.',
  find: {
    en: ['planet clouds reveal teal stripe', 'cloud cover parts revealing a planetary band', 'dawn line over bare craters', 'teal planetary stripe reveal', 'planet reveal'],
    zh: ['行星云层揭开', '云层散开露出行星带', '晨昏线扫过陨石坑', '青绿色行星带'],
  },
  events: ['level.start', 'achievement'],
  timing: 'once',
  duration: D,
  elemental: true,
  extent: 1.85,
  extentMax: 2.05,
  center: [0, LIFT],
  kind: 'sweep',
  objects: ['planet'],
  params: {
    planetSize: { default: 0.95, min: 0.72, max: 1.2, about: 'Radius of the bare planet in units.' },
    cloudCover: { default: 1.02, min: 0.45, max: 1.12, about: 'How far the cloud cover reaches toward the equator; low values leave the band bare.' },
    parting: { default: 1, min: 0.4, max: 1.35, about: 'How far the cloud halves slide apart as they dissolve.' },
    bandWidth: { default: 0.3, min: 0.16, max: 0.4, about: 'Thickness of the teal planetary stripe relative to the planet radius.' },
    bandTilt: { default: 0, min: -0.55, max: 0.55, about: 'Extra tilt of the stripe across the globe in radians; 0 follows the planet.' },
    dawnWidth: { default: 0.075, min: 0.04, max: 0.12, about: 'Thickness of the sweeping dawn line relative to the planet radius.' },
    craters: { default: 6, min: 2, max: 8, about: 'Number of bare craters on the planet face.' },
    wisps: { default: 32, min: 0, max: 60, about: 'Cloud wisps drifting off as the cover parts; 0 for none.' },
  },
  variants: {
    tealBand: {
      about: 'A deep teal band and pale aqua clouds make the stripe the brightest feature.',
      colors: ['#1fe6c8', '#0b5f73', '#9bfff2', '#f4fffe'],
      params: { bandWidth: 0.23, cloudCover: 0.85, dawnWidth: 0.08 },
    },
    bareDawn: {
      about: 'The cloud cover has already gone, leaving the dawn line to cross bare craters and the stripe.',
      colors: ['#ffc866', '#6f3a76', '#ffe7a8', '#fffaf0'],
      params: { craters: 8, dawnWidth: 0.09, bandWidth: 0.21 },
      parts: { clouds: { off: true } },
    },
    amberDusk: {
      about: 'A warm amber dusk tints the planet while the clouds peel away quickly to show the band.',
      colors: ['#ff9e4a', '#7b2f55', '#ffd98a', '#fff8e8'],
      params: { bandTilt: 0.34, parting: 1.25, cloudCover: 1.05, dawnWidth: 0.085 },
    },
    quickReveal: {
      about: 'A compact, fast reveal with a small planet, fewer craters and a tight band.',
      speed: 1.35,
      params: { planetSize: 0.8, cloudCover: 0.72, bandWidth: 0.17, craters: 4, wisps: 14 },
    },
  },
  build: (fx) => make(fx, false),
  reduced: (fx) => make(fx, true),
});
