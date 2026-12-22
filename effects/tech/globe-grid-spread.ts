import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx, Vec3 } from '../../core/index.ts';

type Params = 'radius' | 'rings' | 'meridians' | 'thickness' | 'spread' | 'spin' | 'tilt' | 'motes';

/** Seconds the globe grid takes to sweep from the equatorial band to both poles and clear. */
const DURATION = 2.6;
/** Height of the globe's centre above the effect origin: the origin is the floor point the globe hovers over. */
const CENTER_Y = 1.25;
/** Fixed yaw that turns the pole off the view axis, so the equator and latitudes read as a sphere in 2D. */
const YAW = 0.36;
const LAT_SEGMENTS = 48;
const MER_SEGMENTS = 24;

/** Shared builder: the calm version slows the spin and the drifting motes for reduced motion. */
function buildGlobe(fx: Fx<Params>, calm: boolean): void {
  const { radius, rings, meridians, thickness, spread, spin, tilt, motes } = fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const R = radius * k;
  const nRings = Math.max(1, Math.round(rings));
  const nMers = Math.max(1, Math.round(meridians));
  const flat = fx.look.solid > 0;
  const line = thickness * k * (flat ? 1.35 : 1);
  // Seed: the seam of the rings, the meridian bearing and a small lean differ every play.
  const seam = fx.rand.angle();
  const bearing = fx.rand.angle();
  const tiltNow = tilt + fx.rand.range(-0.06, 0.06);
  const yaw = YAW + fx.rand.range(-0.05, 0.05);
  const turns = spin * (calm ? 0.22 : 1);

  // The grid grows out from the equatorial band: the equator flashes on, the latitudes and meridians fan out
  // toward both poles, hold fully drawn, then thin to nothing so no ghost is left in the flat themes.
  const growEnd = Math.min(0.78, 0.06 + 0.56 / Math.max(0.2, spread));
  const holdEnd = Math.max(0.82, growEnd + 0.08);
  const grow = (u: number): number => ease.inOut(clamp01((u - 0.04) / Math.max(0.02, growEnd - 0.04)));
  const env = (u: number): number =>
    ease.outCubic(clamp01(u / 0.05)) * (1 - ease.inCubic(clamp01((u - holdEnd) / Math.max(0.02, 0.95 - holdEnd))));
  const fade = keys([0, 1], [holdEnd, 1], [0.95, 0]);
  const swell = (u: number): number => 1 + 0.3 * Math.sin(Math.PI * clamp01((u - (growEnd - 0.07)) / 0.18));

  const ct = Math.cos(tiltNow);
  const st = Math.sin(tiltNow);
  const cyaw = Math.cos(yaw);
  const syaw = Math.sin(yaw);
  // A local globe point (pole along +y) leaned toward the viewer, yawed a little, and lifted over the floor.
  const lift = (lx: number, ly: number, lz: number): Vec3 => {
    const y1 = ly * ct - lz * st;
    const z1 = ly * st + lz * ct;
    return [lx * cyaw + z1 * syaw, CENTER_Y + y1, -lx * syaw + z1 * cyaw];
  };
  // A latitude ring at target latitude `lat`: its latitude scales with the spread, so every ring is born flat on
  // the equator and fans up or down to its place on the sphere.
  const latPath = (lat: number) => (s: number, u: number): Vec3 => {
    const phi = lat * grow(u);
    const r = R * Math.cos(phi);
    const y = R * Math.sin(phi);
    const lam = s * TAU + seam + turns * TAU * u;
    return lift(r * Math.cos(lam), y, r * Math.sin(lam));
  };
  // A meridian at longitude `theta`: s runs from the south pole (0) through the equator (0.5) to the north pole (1).
  const merPath = (theta: number) => (s: number, u: number): Vec3 => {
    const lam = (s - 0.5) * Math.PI;
    const cl = Math.cos(lam);
    const ang = theta + turns * TAU * u;
    return lift(R * cl * Math.cos(ang), R * Math.sin(lam), R * cl * Math.sin(ang));
  };

  // 1. Latitude rings: born bundled on the equatorial band and fanned out to their latitude on both hemispheres.
  for (let i = 1; i <= nRings; i += 1) {
    const lat = (i / (nRings + 1)) * (Math.PI / 2);
    for (const side of [1, -1]) {
      fx.ribbon({
        name: 'latitudes', segments: LAT_SEGMENTS, path: latPath(side * lat),
        width: u => line * 0.8 * env(u), alpha: fade, taper: () => 1,
        color: ['primary', 'secondary', 'primary'], glow: 0.55,
      });
    }
  }

  // 2. Meridians: each arc grows from the equator toward the south and the north pole at once.
  for (let i = 0; i < nMers; i += 1) {
    const theta = bearing + (i * TAU) / nMers;
    fx.ribbon({
      name: 'meridians', segments: MER_SEGMENTS, path: merPath(theta),
      head: u => 0.5 + 0.5 * grow(u), tail: u => 0.5 - 0.5 * grow(u),
      width: u => line * 0.86 * env(u), alpha: fade, taper: q => 0.2 + 0.8 * Math.sin(Math.PI * q) ** 0.45,
      color: ['secondary', 'accent', 'core', 'accent', 'secondary'], glow: 0.6,
    });
  }

  // 3. The equatorial band that seeds the spread: wider and brighter, swelling as the grid closes at the poles.
  fx.ribbon({
    name: 'equator', segments: LAT_SEGMENTS, path: latPath(0),
    width: u => line * 2.1 * env(u) * swell(u), alpha: fade, taper: () => 1,
    color: ['primary', 'accent', 'core', 'accent', 'primary'], glow: 0.75,
  });

  // 4. Motes shed by the rising grid: in space around the sphere in 3D, on a ring around it in the 2D projection.
  const driftK = calm ? 0.45 : 1;
  fx.sprites({
    name: 'motes', sprite: 'mote', at: 0.1, emit: 1.3,
    count: Math.round(motes * fx.intensity),
    life: [0.35, 0.78],
    from: { shape: 'ring', r: R * 0.94, at: [0, CENTER_Y] },
    flight: { from3d: { shape: 'sphere', at: [0, CENTER_Y, 0], r: R * 0.97 } },
    speed: [0.1 * driftK, 0.32 * driftK], drag: 1.6, gravity: -0.25,
    size: [0.04 * k, 0.068 * k],
    sizeOver: keys([0, 0.35], [0.25, 1], [1, 0.45]),
    alphaOver: keys([0, 0], [0.16, 1], [0.55, 0.85], [1, 0]),
    color: ['core', 'accent', 'primary'], glow: 1,
  });

  fx.sound('sweep', { at: 0.02, volume: 0.42, pitch: 0.9 });
  fx.sound('sparkle', { at: DURATION * growEnd + 0.02, volume: 0.3, pitch: 1.15 });
}

export default defineEffect({
  id: 'tech.globe-grid-spread',
  title: 'Globe grid spread',
  category: 'tech',
  use: 'Play on a map table, holo-projector or scanner when a world globe locks in and its grid spreads from the equator to both poles.',
  find: {
    en: ['globe grid spreads from equator', 'globe grid', 'spherical grid mesh', 'wireframe globe reveal', 'latitude longitude grid', 'holo globe scan', 'world grid growing from equator'],
    zh: ['地球网格', '从赤道展开的球面网格', '经纬线球体', '全息地球仪', '球面网格展开'],
  },
  events: ['spawn', 'ui.select'],
  timing: 'once',
  duration: DURATION,
  extent: 1.22,
  extentMax: 1.45,
  center: [0, CENTER_Y],
  kind: 'trace',
  objects: [],
  elemental: true,
  params: {
    radius: { default: 0.95, min: 0.68, max: 1.12, about: 'Radius of the globe grid.' },
    rings: { default: 2, min: 1, max: 3, about: 'Latitude rings on each hemisphere, between the equator and the pole.' },
    meridians: { default: 5, min: 3, max: 6, about: 'Longitude lines running from pole to pole.' },
    thickness: { default: 0.044, min: 0.026, max: 0.065, about: 'Thickness of the grid lines.' },
    spread: { default: 1, min: 0.5, max: 2, about: 'How quickly the grid fans out from the equator to both poles.' },
    spin: { default: 0.75, min: 0, max: 2, about: 'Turns of the globe about its pole axis while it reveals; 0 keeps the meridians still.' },
    tilt: { default: 0.42, min: 0.16, max: 0.8, about: 'How far the polar axis leans toward the viewer, in radians.' },
    motes: { default: 30, min: 10, max: 48, about: 'Glittering motes shed by the rising grid.' },
  },
  variants: {
    mini: {
      about: 'A compact trainer globe with a single ring on each hemisphere and four quick meridians.',
      colors: ['#7cffb2', '#1b8a73', '#e8fff4'],
      params: { radius: 0.74, rings: 1, meridians: 4, thickness: 0.032, motes: 14, spin: 1.1 },
    },
    dense: {
      about: 'A thick amber lattice carrying every ring and meridian and spinning fast.',
      colors: ['#ffb347', '#b94a0e', '#fff2c2'],
      params: { rings: 3, meridians: 6, thickness: 0.034, spin: 1.8, motes: 40 },
    },
    slow: {
      about: 'A thick violet sweep that fans out gently with a slow turn and only a few motes.',
      colors: ['#8f6bff', '#2f1a8a', '#e8dcff'],
      params: { spread: 0.55, spin: 0.2, thickness: 0.052, motes: 10 },
    },
    blueprint: {
      about: 'A pale graph-paper globe that holds still without motes, for a technical readout.',
      colors: ['#dfe9ff', '#5f7fb8', '#ffd86b'],
      params: { spin: 0, tilt: 0.3, thickness: 0.03, rings: 3, meridians: 4 },
      parts: { motes: { off: true } },
    },
  },
  build(fx) {
    buildGlobe(fx, false);
  },
  reduced(fx) {
    buildGlobe(fx, true);
  },
});
