import { defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { orbitalNumeral } from '../../shapes/orbital-countdown.ts';

type Controls = 'start' | 'turns' | 'radius' | 'tilt' | 'planetSize' | 'digitSize' | 'tube' | 'bands' | 'tail';

// ---- 3D-first design: the planet is a solid banded sphere (lathe cloud zones plus a storm patch), the orbit is
// a real inclined circle in space whose 2D projection is the original ellipse, and the numerals ride that spatial
// orbit with their tails. The effect now has a mesh layer, so the host stands its origin on the floor: every layer
// is lifted by LIFT and the declared center by the same amount, which leaves the 2D framed picture where it was.
const LIFT = 1.28 * 2.93 / 1.45;
const FLAT_HEIGHT = Math.sqrt(0.75);
// Away offset of the planet so its flat 2D height (scaled by 0.866) lands on the same centre as the shapes.
const AWAY = 2 * (1 - FLAT_HEIGHT) * LIFT;
// The orbit and planet sit at the same depth; shapes and ribbons read depth on +z, mesh pos away on -z.
const ORBIT_Z = -AWAY;
// Roll of the banded planet about the view axis, matching the original planet drawing's -0.22 rotation.
const ROLL = 0.22;

const PLANET_SEGMENTS = 16;
const BAND_STEPS = 3;
const UNSQUASH = 1 / Math.sqrt(0.75);
const STORM_LAT = -0.23;
const STORM_H = Math.sqrt(1 - STORM_LAT * STORM_LAT);
const STORM_AMP = 0.34;

type BandSolid = { kind: 'lathe'; profile: readonly (readonly [number, number])[]; segments: number };
type StormSolid = { kind: 'custom'; positions: readonly number[]; indices: readonly number[]; normals: readonly number[] };
type BandPaint = { color: 'secondary' | 'primary' | 'accent'; color2: 'secondary' | 'primary'; color3: 'accent' };

const bandCache = new Map<string, BandSolid>();

/** One horizontal cloud band of a unit gas giant: a lathe zone from latitude lat0 to lat1. */
function bandSolid(i: number, n: number): BandSolid {
  const key = `${i}/${n}`;
  const found = bandCache.get(key);
  if (found) return found;
  const lat0 = -Math.PI / 2 + Math.PI * i / n;
  const lat1 = -Math.PI / 2 + Math.PI * (i + 1) / n;
  const profile: (readonly [number, number])[] = [];
  for (let j = 0; j <= BAND_STEPS; j++) {
    const lat = lat0 + (lat1 - lat0) * (j / BAND_STEPS);
    const pole = (j === 0 && i === 0) || (j === BAND_STEPS && i === n - 1);
    profile.push([pole ? 0 : Math.cos(lat), UNSQUASH * Math.sin(lat)]);
  }
  const solid: BandSolid = { kind: 'lathe', profile, segments: PLANET_SEGMENTS };
  bandCache.set(key, solid);
  return solid;
}

/** Alternating cloud-band roles of the theme palette, from south cap to north cap. */
function bandPaint(i: number, n: number): BandPaint {
  if (i === 0 || i === n - 1) return { color: 'primary', color2: 'secondary', color3: 'accent' };
  if (n === 3 && i === 1) return { color: 'accent', color2: 'secondary', color3: 'accent' };
  return i % 2 === 1
    ? { color: 'secondary', color2: 'primary', color3: 'accent' }
    : { color: 'accent', color2: 'secondary', color3: 'accent' };
}

/** A small solid storm patch tangent to the unit sphere at its front, latitude STORM_LAT. */
function stormSolid(): StormSolid {
  const center: readonly [number, number, number] = [0, -STORM_H, STORM_LAT];
  const U: readonly [number, number, number] = [1, 0, 0];
  const V: readonly [number, number, number] = [0, STORM_LAT, STORM_H];
  const N: readonly [number, number, number] = [0, -STORM_H, STORM_LAT];
  const A = 0.16, B = 0.085, C = 0.03;
  const M = 10, RINGS = 5;
  const verts: { x: number; y: number; z: number; nx: number; ny: number; nz: number }[] = [];
  const add = (beta: number, theta: number): number => {
    const cb = Math.cos(beta), sb = Math.sin(beta), ct = Math.cos(theta), st = Math.sin(theta);
    const x = center[0] + A * cb * ct * U[0] + B * cb * st * V[0] + C * sb * N[0];
    const y = center[1] + A * cb * ct * U[1] + B * cb * st * V[1] + C * sb * N[1];
    const z = center[2] + A * cb * ct * U[2] + B * cb * st * V[2] + C * sb * N[2];
    const du = cb * ct / A, dv = cb * st / B, dn = sb / C;
    const nx = du * U[0] + dv * V[0] + dn * N[0];
    const ny = du * U[1] + dv * V[1] + dn * N[1];
    const nz = du * U[2] + dv * V[2] + dn * N[2];
    const len = Math.hypot(nx, ny, nz) || 1;
    verts.push({ x, y, z, nx: nx / len, ny: ny / len, nz: nz / len });
    return verts.length - 1;
  };
  const indices: number[] = [];
  const tri = (a: number, b: number, c: number): void => {
    const p = verts[a]!, q = verts[b]!, r = verts[c]!;
    const ux = q.x - p.x, uy = q.y - p.y, uz = q.z - p.z;
    const vx = r.x - p.x, vy = r.y - p.y, vz = r.z - p.z;
    const fx = uy * vz - uz * vy, fy = uz * vx - ux * vz, fz = ux * vy - uy * vx;
    const nx = p.nx + q.nx + r.nx, ny = p.ny + q.ny + r.ny, nz = p.nz + q.nz + r.nz;
    if (fx * nx + fy * ny + fz * nz >= 0) indices.push(a, b, c); else indices.push(a, c, b);
  };
  const south = add(-Math.PI / 2, 0);
  const rings: number[][] = [];
  for (let j = 1; j < RINGS; j++) {
    const beta = -Math.PI / 2 + Math.PI * j / RINGS;
    const ring: number[] = [];
    for (let i = 0; i < M; i++) ring.push(add(beta, TAU * i / M));
    rings.push(ring);
  }
  const north = add(Math.PI / 2, 0);
  for (let i = 0; i < M; i++) tri(south, rings[0]![i]!, rings[0]![(i + 1) % M]!);
  for (let j = 0; j < rings.length - 1; j++) {
    for (let i = 0; i < M; i++) {
      const a = rings[j]![i]!, b = rings[j]![(i + 1) % M]!;
      const c = rings[j + 1]![(i + 1) % M]!, d = rings[j + 1]![i]!;
      tri(a, b, c); tri(a, c, d);
    }
  }
  const last = rings[rings.length - 1]!;
  for (let i = 0; i < M; i++) tri(north, last[(i + 1) % M]!, last[i]!);
  const positions: number[] = [], normals: number[] = [];
  for (const v of verts) {
    positions.push(v.x, v.y, UNSQUASH * v.z);
    const nz = v.nz / UNSQUASH;
    const len = Math.hypot(v.nx, v.ny, nz) || 1;
    normals.push(v.nx / len, v.ny / len, nz / len);
  }
  return { kind: 'custom', positions, indices, normals };
}

const STORM_SOLID = stormSolid();

function build(fx: Fx<Controls>) {
  const { start, turns, radius, tilt, planetSize, digitSize, tube, bands, tail } = fx.p as Record<Controls, number>;
  const k = Math.sqrt(fx.intensity);
  const calm = fx.reduced;
  const first = Math.round(start);
  const phase = fx.rand.range(-0.19, 0.19);
  const drift = fx.rand.range(-2.8, 2.8);
  const end = 5 / fx.duration;
  const clock = (u: number) => Math.min(1, u / end);
  const step = (u: number) => Math.floor(first * clock(u));
  const beat = (u: number) => Math.exp(-7 * (first * u / end - step(u)));
  const scale = keys([0, 0.2], [0.05, 1], [0.87, 1], [0.97, 0]);
  const spin = (u: number) => -TAU / 4 + phase + (calm ? 0 : TAU * turns * (clock(u)-1));
  // The short axis always clears the cloud deck, even with the largest tubes.
  const minor = planetSize + digitSize * 0.84 + radius * tilt;
  const major = planetSize + digitSize * 0.68 + radius;
  const orbDepth = Math.sqrt(Math.max(0, major * major - minor * minor));
  // A true circle in an inclined plane: its (x, y) projection is the original ellipse and z is its depth.
  const point = (a: number, u: number): [number, number, number] => {
    const s = k * scale(u);
    const px = s * major * Math.cos(a);
    const py = s * minor * Math.sin(a);
    const pz = s * orbDepth * Math.sin(a);
    return [0.96*px - 0.28*py, 0.28*px + 0.96*py + LIFT, pz + ORBIT_Z];
  };
  // Solid banded gas giant: lathe cloud zones through the theme roles, standing in space around the orbit centre.
  const zones = Math.max(3, Math.min(6, Math.round(bands)));
  const planetPos: readonly [number, number, number] = [0, AWAY, LIFT];
  const planetR = (u: number): number => k * planetSize * scale(u);
  for (let i = 0; i < zones; i++) {
    const paint = bandPaint(i, zones);
    fx.mesh({
      name: 'planet', geometry: bandSolid(i, zones), pos: planetPos, size: planetR,
      count: 1, variation: 0, rot: 0, tilt: ROLL, spin: 0, speed: 0, lift: 0, gravity: 0, drag: 0,
      color: paint.color, color2: paint.color2, color3: paint.color3, rim: 0.5, emissive: 0.18,
      fallback: 'none',
    });
  }
  // Storm patch: a small raised oval riding the planet's latitude as the cloud deck drifts.
  if (zones <= 5) {
    fx.mesh({
      name: 'planet', geometry: STORM_SOLID, pos: planetPos, size: planetR,
      count: 1, variation: 0, tilt: ROLL, spin: 0, speed: 0, lift: 0, gravity: 0, drag: 0,
      rot: (u: number) => Math.asin(Math.max(-1, Math.min(1, STORM_AMP * Math.cos(drift + (calm ? 0 : 2.1 * u)) / STORM_H))),
      color: 'secondary', color2: 'secondary', color3: 'accent', rim: 0.35, emissive: 0.05,
      fallback: 'none',
    });
  }
  // Each comet tail stops short of the preceding tube, leaving a reading gap.
  for (let i = 0; i < 3; i++) {
    const angle = (u: number) => spin(u) - i * TAU / 3;
    const present = (u: number) => Math.min(1, Math.max(0, first - u * first / end - i + 1) * 3);
    const visible = (u: number) => i === 0 ? scale(u) : scale(u) * present(u);
    const digit = (u: number) => Math.max(0, first - step(u) - i);
    const weight = i === 0 ? 1 : 0.68;
    const gap = Math.max(0.29, 1.04 * digitSize * weight / minor);
    fx.ribbon({
      name: 'orbit', dur: 5, segments: 40,
      path: (s, u) => point(angle(u*end) - gap - (1-s)*Math.min(tail, TAU/3 - gap - 0.29), u*end),
      width: u => k * 0.115 * visible(u*end) * weight * Math.min(1, (1-u)*16), taper: s => 0.26 + 0.74*s*s,
      color: ['secondary', 'primary', 'accent'], glow: 0.46,
    });
    fx.shape(orbitalNumeral, {
      name: i === 0 ? 'countdown' : 'upcoming', pos: u => point(angle(u), u),
      size: u => k * digitSize * weight * Math.sqrt(visible(u)) * (1 + (calm ? 0 : 0.1*beat(u) - 0.08*Math.sin(angle(u)))),
      alpha: u => visible(u),
      color: i === 0 ? 'accent' : 'primary', color2: i === 0 ? 'core' : 'accent', color3: 'primary',
      p: { digit, tube, light: u => calm ? 0.8 : 0.72 + 0.46*beat(u) }, glow: 0.36,
    });
  }
  // At zero the last digit hangs in front as the finish line draws itself around the planet.
  fx.ribbon({ name: 'finish', at: 5, dur: 1.16, segments: 80,
    path: (s,u) => point(-TAU/4 + phase + 0.31 + (TAU-0.62)*s, (5+1.16*u)/fx.duration),
    head: u => calm ? 1 : ease.outCubic(Math.min(1,u*2.2)),
    width: keys([0,0],[0.16,0.085*k],[0.46,0.045*k],[0.86,0]),
    color: ['accent','core','primary','secondary'], glow: 0.52,
  });
  for (let j = 0; j < first; j++) {
    fx.sound('pop', { at: 5 * j / first, volume: 0.21, pitch: 0.9 + 0.42*j/first });
  }
  fx.sound('sparkle', { at: 5, volume: 0.4, pitch: 1.14 });
  fx.signal('zero', 5);
}

export default defineEffect({
  id: 'cosmic.orbital-countdown', title: 'Glowing countdown digits orbit a planet', category: 'cosmic',
  use: 'Centre on a launch destination to count down to orbital insertion and signal zero after five seconds.',
  find: {
    en: ['glowing countdown digits orbit planet', 'planetary launch countdown', 'orbiting neon numbers', 'gas giant timer', 'space countdown to zero'],
    zh: ['环绕行星的发光倒计时数字', '太空倒计时', '星球发射计时', '轨道数字', '气态巨行星'],
  },
  events: ['level.start'], timing: 'once', duration: 6.4, elemental: true,
  extent: 2.93, extentMax: 3.85, center: [0, LIFT], kind: 'orbit', objects: ['planet'],
  params: {
    start: { default: 5, min: 3, max: 9, about: 'First whole digit of the countdown to zero.' },
    turns: { default: 1, min: 0.5, max: 1.65, about: 'Revolutions completed by the last tick.' },
    radius: { default: 0.84, min: 0.58, max: 1.12, about: 'Clearance beyond the planet and digit on the long axis.' },
    tilt: { default: 0.24, min: 0.04, max: 0.84, about: 'Share of the orbital clearance retained on the short axis.' },
    planetSize: { default: 0.94, min: 0.68, max: 1.2, about: 'Radius of the banded planet.' },
    digitSize: { default: 0.65, min: 0.5, max: 0.82, about: 'Half size of the leading luminous numeral.' },
    tube: { default: 0.1, min: 0.078, max: 0.135, about: 'Radius of the glowing strokes in a numeral.' },
    bands: { default: 4.6, min: 2.4, max: 7.6, about: 'Cloud bands across the gas giant.' },
    tail: { default: 1.49, min: 0.65, max: 1.62, about: 'Arc in radians swept behind each number.' },
  },
  variants: {
    launch: { about: 'Three heavy amber numbers sweep low around a red giant before launch.',
      colors: ['#ff753f','#93234e','#ffbe42','#fff2b7'], params: { start: 3, turns: 0.65, planetSize: 1.2, tilt: 0.06, tube: 0.13 } },
    iceMoon: { about: 'Nine blue digits count down around a small moon in a wide orbit.',
      colors: ['#68e5fc','#314399','#b5fbff','#ffffff'], params: { start: 9, radius: 1.1, planetSize: 0.69, tilt: 0.78, bands: 2.6 } },
    sprint: { about: 'A quick, close pass with large digits and short trailing lines.',
      speed: 1.3, params: { turns: 1.55, radius: 0.6, tail: 0.71, digitSize: 0.81 } },
    rivers: { about: 'Three turquoise rivers stream around a deep blue ocean planet with no numbers.',
      colors: ['#2fe0c8','#1746a8','#9affea','#eaffff'],
      glow: 1.35,
      params: { turns: 1.4, radius: 0.8, tilt: 0.84, planetSize: 1.12, digitSize: 0.5, bands: 2.4, tail: 1.62 },
      parts: { countdown: { off: true }, upcoming: { off: true }, orbit: { size: 2.9, glow: 1.6 } } },
  },
  build, reduced: build,
});
