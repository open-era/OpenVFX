import { defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { floodBanks, floodBasin, floodBeacon, floodGauge } from '../../shapes/water-rising-flood-mark.ts';

type Controls = 'span' | 'ridge' | 'target' | 'riseTime' | 'swell' | 'crests' | 'foam' | 'markSize';

// Flat 2D hosts draw ground solids squashed by cos 30 = sqrt(0.75); three.js shows the true solid. The solid
// outlines are expressed in the drawn cards' uv rows, stretched vertically so the flat projection lands on the
// drawn rows, and the painted faces stand upright just in front of their solids at separate depths in space.
const FLAT = Math.sqrt(0.75);
const BED = 0.68;
const VALLEY_DEPTH = 0.30;
const VALLEY_FACE_Z = 0.16;
const WATER_DEPTH = 0.12;
const WATER_CENTER_Z = 0.23;
const WATER_FACE_Z = 0.30;
const POST_RADIUS = 0.036;
const POST_Z = 0.21;
const GAUGE_FACE_Z = 0.25;
const BEACON_Z = 0.64;
// The solids stand in for the drawn cards only while the cards are at full size (0.10..0.815), so in flat 2D
// hosts every solid stays inside the opaque drawing and the projection is unchanged.
const solidOn = keys([0, 0], [0.10, 0], [0.16, 1], [0.78, 1], [0.815, 0], [1, 0]);
// The water body fits inside the painted basin from u = 0.5 on, below the lowest painted wave trough then.
const waterOn = keys([0, 0], [0.50, 0], [0.56, 1], [0.78, 1], [0.815, 0], [1, 0]);

const bankBase = (x: number): number => -0.77 + 0.13 * x * x + 0.20 * x ** 8;
const bankSummit = (t: number): number => Math.max(
  0.76 - 2.6 * Math.abs(t - 0.8),
  0.44 - 1.92 * Math.abs(t - 0.54),
  0.22 - 1.74 * Math.abs(t - 0.37),
);

/** Top row of the extruded valley inside both the painted ridge and the painted face's 3D silhouette. */
function bankRowTop(x: number, ridge: number, side: number): number {
  const t = Math.abs(x) + 0.047 * side;
  // The painted ridge's ledge swings within +-0.063, so stay below its lowest swing.
  const top = (bankSummit(t) - 0.063) * ridge - 0.08 * side;
  const opaque = top - 0.05;
  // In three.js the solid stretches by 1/FLAT about the floor: keep its top under the painted ridge there too.
  const cap = FLAT * (BED + top) - BED - 0.03;
  return Math.min(opaque, cap);
}

/** Extruded valley banks outline in local solid units [right, up]. */
function bankOutline(ridge: number): [number, number][] {
  const n = 24;
  const xs: number[] = [];
  for (let i = 0; i <= n; i++) xs.push(-0.82 + (1.64 * i) / n);
  const bottom = xs.map((x) => bankBase(x) + 0.06);
  const top = xs.map((x, i) => {
    let row = bankRowTop(x, ridge, x >= 0 ? 1 : 0);
    if (x === 0) row = Math.min(row, bankRowTop(0, ridge, 0));
    return Math.max(row, bottom[i]! + 0.012);
  });
  const pts: [number, number][] = [];
  for (let i = 0; i <= n; i++) pts.push([xs[i]!, top[i]! / FLAT]);
  for (let i = n; i >= 0; i--) pts.push([xs[i]!, bottom[i]! / FLAT]);
  return pts;
}

/** Extruded flood body outline in local solid units, capped below the lowest painted wave crest. */
function waterOutline(fitTop: number): [number, number][] {
  const m = 14;
  const pts: [number, number][] = [];
  for (let i = 0; i <= m; i++) {
    const x = -0.80 + (1.60 * i) / m;
    pts.push([x, (bankBase(x) + 0.06) / FLAT]);
  }
  pts.push([0.80, fitTop / FLAT]);
  pts.push([-0.80, fitTop / FLAT]);
  return pts;
}

/** Lathe profile of the gauge post in local solid units: thin enough to stay inside the painted post's core. */
function gaugeProfile(target: number): [number, number][] {
  const bottom = -0.67;
  // In flat 2D hosts this solid is lifted by (BED + 0.5 * POST_Z) so the depth-offset mesh placement lands on
  // the drawn gauge; in three.js the same lift stretches its height, so the top stays under the painted post.
  const top = FLAT * (BED + target + 0.29 - 0.85 * POST_RADIUS - 0.02) - BED - 0.5 * POST_Z;
  return [
    [POST_RADIUS, bottom / FLAT],
    [POST_RADIUS, top / FLAT],
  ];
}

function flood(fx: Fx<Controls>, calm: boolean) {
  const { span, ridge, target, riseTime, swell, crests, foam, markSize } = fx.p;
  const offset = fx.rand.next() * TAU;
  const k = Math.sqrt(fx.intensity);
  const dur = fx.duration;
  const scale = (u: number) => k * ease.smooth(Math.max(0, Math.min(1, u / 0.10, (0.985 - u) / 0.17)));
  const size = (u: number) => 0.72 * span * scale(u);
  const hold = 0.72 * span * k;
  const bed = BED;
  const centreY = (u: number) => bed * size(u);
  const rise = (u: number) => ease.smooth(Math.min(1, u / riseTime));
  const level = (u: number) => target + 0.045 - (1 - rise(u)) * (calm ? 0.34 : target + 0.59);
  const pulse = (u: number) => 0.52 + 0.48 * Math.cos((u - riseTime) * TAU * (calm ? 1 : 3));
  const power = (u: number) => 0.35 + 0.35 * rise(u) + 0.3 * pulse(u);

  const phase = (u: number) => offset + u * (calm ? 2 : 10);
  const amplitude = swell * (calm ? 0.3 : 1);
  const waves = crests * Math.PI;
  const surface = (u: number, x: number, z: number) => {
    const a = x * waves + phase(u) + 3 * z;
    return level(u) + amplitude * (Math.sin(a) + 0.48 * Math.sin(1.83 * a - 2.5 * phase(u) + 0.7));
  };
  // The solid water body fits inside the painted basin from u = 0.5 on, below the lowest wave trough then.
  // Solid water body: below the painted wave trough from u = 0.5 on in flat 2D, and under the painted surface
  // in three.js too after the flat-projection lift of the depth-offset mesh.
  const fitTop = FLAT * (BED + level(0.5) - amplitude * 1.48) - BED - 0.5 * WATER_CENTER_Z - 0.025;

  fx.shape(disc, {
    name: 'flood', space: 'ground', dur, color: 'secondary', color2: 'primary', color3: 'accent', glow: 0,
    size: [size, u => size(u) * (0.30 + 0.13 * rise(u))], p: { radius: 0.94, bloom: 0 },
  });
  // Crags along the two shores, with the tallest outcrops toward the back.
  for (const side of [-1, 1]) {
    for (const [x, away, height] of [[0.63, 0.23, 0.75], [0.68, -0.04, 0.5], [0.73, -0.25, 0.21]] as const) {
      fx.mesh({
        name: 'valley', geometry: 'spikes', dur, fallback: 'none',
        color: 'secondary', color2: 'accent', color3: 'primary', emissive: 0, rim: 0.16,
        radius: u => size(u) * Math.hypot(x, away), rot: Math.atan2(away, side * x),
        size: u => size(u) * (bed + height * ridge * (side > 0 ? 0.88 : 1)),
      });
    }
  }
  // Solid cutaway of the valley banks standing on the floor behind its upright painted face.
  fx.mesh({
    name: 'valley', dur, variation: 0, fallback: 'none', alpha: solidOn,
    geometry: { kind: 'extrude', outline: bankOutline(ridge), depth: VALLEY_DEPTH },
    pos: [0, 0, (bed * hold) / FLAT], size,
    color: 'secondary', color2: 'accent', color3: 'primary', emissive: 0, rim: 0.16,
  });
  fx.shape(floodBanks, {
    name: 'valley', dur, size, pos: u => [0, centreY(u), VALLEY_FACE_Z * size(u)], facing: 'upright',
    color: 'secondary', color2: 'accent', color3: 'primary', glow: 0,
    p: { ridge },
  });
  // The original short column under the gauge face stands as before.
  fx.mesh({
    name: 'gauge', geometry: 'column', dur, fallback: 'none',
    size: u => size(u) * (bed + target) * 0.51,
    color: 'secondary', color2: 'accent', color3: 'core', emissive: 0, rim: 0.12,
  });
  // Solid gauge post standing on the floor, with the painted gauge face upright just in front of it.
  fx.mesh({
    name: 'gauge', dur, variation: 0, fallback: 'none', alpha: solidOn,
    geometry: { kind: 'lathe', profile: gaugeProfile(target), segments: 12 },
    pos: [0, -POST_Z * hold, ((bed + 0.5 * POST_Z) * hold) / FLAT], size,
    color: 'secondary', color2: 'accent', color3: 'core', emissive: 0, rim: 0.12,
  });
  fx.shape(floodGauge, {
    name: 'gauge', dur, size, pos: u => [0, centreY(u), GAUGE_FACE_Z * size(u)], facing: 'upright',
    color: 'secondary', color2: 'accent', color3: 'core', glow: 0,
    p: { target },
  });
  // Solid water body slab in front of the valley cut, with the painted water cross-section upright in front.
  fx.mesh({
    name: 'flood', dur, variation: 0, fallback: 'none', alpha: waterOn,
    geometry: { kind: 'extrude', outline: waterOutline(fitTop), depth: WATER_DEPTH },
    pos: [0, -WATER_CENTER_Z * hold, ((bed + 0.5 * WATER_CENTER_Z) * hold) / FLAT], size,
    color: 'secondary', color2: 'primary', color3: 'accent', emissive: 0.05, rim: 0.32,
  });
  fx.shape(floodBasin, {
    name: 'flood', dur, size, pos: u => [0, centreY(u), WATER_FACE_Z * size(u)], facing: 'upright',
    color: 'secondary', color2: 'primary', color3: 'accent', glow: 0.03,
    p: { level, phase, swell: amplitude, waves, foam },
  });
  // Foam breaking around the post follows the same wave profile as the cutaway, fanned forward to sit
  // on the water face in the lit floor view while flat hosts project it safely at local z = 0.
  fx.sprites({
    name: 'flood', sprite: 'disc', count: 42, life: dur, size: foam, alphaOver: 1,
    from: { shape: 'point' }, drag: 12,
    flight: { from3d: { shape: 'sphere', at: [0, 0, 0], r: span * foam * 0.5 } },
    depthOffset: p => 0.32 * size(p.u) + 0.03,
    color: ['primary', 'accent'], glow: 0.12,
    each(p) {
      const s = size(p.u);
      const x = (p.r[0] - 0.5) * 1.04;
      const z = (0.05 + 0.20 * p.r[1]) * (1 - x * x);
      p.x += s * x;
      p.y += s * (bed + surface(p.u, x, z) - foam * p.r[2]);
      p.z += s * z;
      p.size = s * foam * (0.24 + 0.36 * p.r[3]);
      p.aspect = 2.7;
    },
  });
  fx.shape(floodBeacon, {
    name: 'mark', dur, size: u => size(u) * markSize * 1.55 * (0.84 + 0.16 * power(u)),
    pos: u => [0, size(u) * (bed + target), BEACON_Z * size(u)], facing: 'upright',
    color: 'accent', color2: 'core', color3: 'secondary', glow: 0.24,
    p: { power },
  });
  fx.sound('rain', { at: 0.04, volume: 0.33, pitch: 0.76 });
  fx.sound('rise', { at: dur * riseTime * 0.32, volume: 0.27, pitch: 0.69 });
  fx.sound('sparkle', { at: dur * riseTime, volume: 0.27, pitch: 1.16 });
}

export default defineEffect({
  id: 'water.rising-flood-mark',
  title: 'Rising flood with glowing mark',
  category: 'water',
  use: 'Place at the centre of a valley to warn as floodwater climbs a graduated post and reaches its glowing high-water mark.',
  find: {
    en: ['rising flood water glowing mark', 'high water warning', 'river level gauge', 'valley fills with water', 'flood stage beacon'],
    zh: ['洪水上涨发光标记', '水位警戒线', '河谷涨水', '发光水位尺'],
  },
  events: ['water.splash'],
  timing: 'once', duration: 2.8, extent: 2.6, extentMax: 4.5,
  kind: 'liquid', objects: ['valley', 'gauge'], elemental: true,
  params: {
    span: { default: 2.6, min: 1.8, max: 3.2, about: 'Half-width of the flood basin in game units.' },
    ridge: { default: 1, min: 0.68, max: 1.18, about: 'Height of the rocky banks above the river.' },
    target: { default: 0.23, min: 0.04, max: 0.43, about: 'Height of the warning line above the valley centre as a fraction of span.' },
    riseTime: { default: 0.7, min: 0.44, max: 0.81, about: 'Fraction of the play before the water crests at the mark.' },
    swell: { default: 0.045, min: 0.012, max: 0.10, about: 'Height of the crossing waves relative to the basin.' },
    crests: { default: 3.6, min: 1.6, max: 6.5, about: 'Number of rolling crests across the valley.' },
    foam: { default: 0.034, min: 0.017, max: 0.069, about: 'Thickness of the froth on the waterline.' },
    markSize: { default: 0.37, min: 0.24, max: 0.54, about: 'Reach of the glowing diamond and its level bars.' },
  },
  variants: {
    darkValley: {
      about: 'Dark water floods a moonlit mountain valley without the warning post or beacon.',
      colors: { primary: '#195179', secondary: '#0b193d', accent: '#7e91b9', core: '#8abacf' },
      parts: { gauge: { off: true }, mark: { off: true }, valley: { colors: ['#687999', '#ac90b8', '#d5daed'] } },
      params: { ridge: 1.16, target: 0.32, swell: 0.065, foam: 0.022, riseTime: 0.78 },
    },
    flashFlood: {
      about: 'A fast muddy torrent boils past a broad amber hazard light.',
      speed: 1.45, colors: ['#de8953', '#683037', '#ffb000', '#fff2be'],
      params: { riseTime: 0.46, swell: 0.094, crests: 5.4, foam: 0.06, markSize: 0.51 },
    },
    reservoir: {
      about: 'A still turquoise reservoir rises slowly against a solitary gauge without the banks.',
      speed: 0.82, colors: ['#42ddc0', '#145384', '#ff4270', '#e0ffff'],
      parts: { valley: { off: true } }, params: { target: 0.1, swell: 0.014, crests: 2, markSize: 0.27 },
    },
    muddySteps: {
      about: 'A thick brown river creeps up between courses of stone banks and drowns them, with no gauge or beacon.',
      speed: 0.82, colors: ['#7d5a33', '#342314', '#a88758', '#e4d4b0'],
      parts: { gauge: { off: true }, mark: { off: true }, valley: { colors: ['#938a7a', '#5d564a', '#aaa18e'] } },
      params: { ridge: 1.14, target: 0.36, riseTime: 0.81, swell: 0.024, crests: 2.2, foam: 0.038 },
    },
  },
  build(fx) { flood(fx, false); },
  reduced(fx) { flood(fx, true); },
});
