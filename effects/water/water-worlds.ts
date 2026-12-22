import { defineEffect, ease, fall, keys, TAU } from '../../core/index.ts';
import type { Fx, Particle, Vec2 } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { oceanPlanet } from '../../shapes/water-planet.ts';

type Params = 'radius' | 'laps' | 'rings' | 'crest' | 'spin' | 'stormAngle' | 'sun' | 'lag' | 'flashes';

/** The loop's length in seconds: a whole number of frames at 12 and 15 fps. One swell is born, circles and dies in it. */
const PERIOD = 6;
// Seconds the ending takes after stop().
const RELEASE = 0.8;
// The quad the planet is drawn in is this much bigger than the planet, leaving room for its rim of air.
const ROOM = 1.35;
// How much of its strength a swell keeps from one lap to the next.
const KEEP = 0.7;
// Sample the crest densely enough to form a continuous line at the equator.
const SAMPLES = 144;

type V3 = readonly [number, number, number];
const dot = (a: V3, b: V3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const norm = (a: V3): V3 => {
  const l = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const smooth = (a: number, b: number, x: number): number => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Both versions share one builder; `calm` is the reduced-motion one: the planet holds still and no flashes fire. */
function make(fx: Fx<Params>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  const R = fx.p.radius;
  const laps = Math.max(1, Math.round(fx.p.laps));
  const rings = Math.max(2, Math.round(fx.p.rings));
  const crest = fx.p.crest;
  const flat = fx.look.solid > 0;

  // The light and the storm, as directions from the middle of the planet; z points at the viewer.
  const sunAt = (fx.p.sun * Math.PI) / 180;
  const stormAt = (fx.p.stormAngle * Math.PI) / 180;
  const L = norm([Math.cos(sunAt) * 0.8, Math.sin(sunAt) * 0.8, 0.55]);
  const S = norm([Math.cos(stormAt) * 0.7, Math.sin(stormAt) * 0.7, 0.55]);
  // Two directions across the storm's, so a swell at angle theta from it is the circle cos(t) S + sin(t) (cos(f) A + sin(f) B).
  const A = norm(cross(S, [0, 1, 0]));
  const B = cross(S, A);
  const az = Math.hypot(A[2], B[2]);
  const phi0 = Math.atan2(B[2], A[2]);

  // One swell: out from the storm to the far side of the planet and back, `laps` times in the loop, slowing at both ends.
  const reach = (u: number): number => Math.PI * 0.5 * (1 - Math.cos(TAU * laps * u));
  // Its strength: it dims every lap and fades in as it leaves the storm. The whole swell is gone before the loop ends.
  const strength = (u: number): number => {
    if (u <= 0) return 0;
    return KEEP ** Math.floor(laps * u) * smooth(0, 0.04, u);
  };
  // The part of the ring facing us is one arc of the circle: half-width `span` round `phi0`, or none.
  const facing = (theta: number): number => {
    const a = Math.cos(theta) * S[2];
    const r = Math.sin(theta) * az;
    if (r < 1e-5) return a > 0 ? Math.PI : 0;
    const c = -a / r;
    return c >= 1 ? 0 : c <= -1 ? Math.PI : Math.acos(c);
  };
  const point = (theta: number, phi: number): V3 => {
    const c = Math.cos(theta);
    const s = Math.sin(theta);
    const cp = Math.cos(phi);
    const sp = Math.sin(phi);
    return [c * S[0] + s * (cp * A[0] + sp * B[0]), c * S[1] + s * (cp * A[1] + sp * B[1]), c * S[2] + s * (cp * A[2] + sp * B[2])];
  };
  // The swell stands a little off the water, the more so the higher its crest.
  const lift = 1 + 0.035 * crest;
  const dying = { size: fall(0, ease.out), alpha: keys([0, 1], [0.7, 1], [0.94, 0]) };

  // ---- The air, then the planet.
  fx.shape(glow, {
    name: 'atmosphere', pos: [0, 0, -0.28], size: R * 1.5, color: 'accent', color2: 'core', glow: 1, alpha: calm ? 0.45 : (u) => 0.5 + 0.1 * Math.sin(TAU * u),
    p: { radius: 1, power: 2.4 },
  });
  const shellClose = { size: keys([0, 1], [0.75, 1], [1, 0]) };
  const spin = calm ? 0 : Math.round(fx.p.spin);
  // Keep the ocean's spherical shading at the airborne origin. Ground meshes
  // would anchor its equator to the floor, cutting the planet in half.
  fx.shape(oceanPlanet, {
    name: 'planet', size: R * ROOM, color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.3,
    p: { radius: 1 / ROOM, lx: L[0], ly: L[1], lz: L[2], spin, air: 1 }, close: shellClose,
  });

  // The storm and its flashes share a centre just above the water.
  const storm: Vec2 = [S[0] * R, S[1] * R];
  const centre: V3 = [storm[0], storm[1], S[2] * R];
  const pulse = fx.rand.angle();
  const stormAnchor = {
    name: 'storm', count: 1, life: PERIOD, from: { shape: 'point' as const, at: storm },
    flight: { from3d: { shape: 'sphere' as const, at: centre, r: 0 } }, glow: 1, close: shellClose,
  };
  fx.sprites({
    ...stormAnchor, sprite: 'glow', size: R * 0.4, color: 'accent',
    alphaOver: (u) => 0.55 + 0.25 * Math.sin(TAU * 3 * u + pulse),
  });
  fx.sprites({ ...stormAnchor, sprite: 'glow', size: R * 0.14, color: 'core', alphaOver: 0.9 });
  if (!calm && fx.p.flashes > 0) {
    fx.sprites({
      name: 'storm', sprite: 'flare', rate: fx.p.flashes * k, life: [0.15, 0.3], from: { shape: 'disc', r: R * 0.14, at: storm }, speed: 0,
      flight: { from3d: { shape: 'sphere', at: centre, r: R * 0.14 } },
      size: [0.1, 0.2], sizeOver: keys([0, 0.4], [0.3, 1], [1, 0]), color: ['core', 'accent'], glow: 1, close: { size: fall(0) },
    });
  }

  // ---- The swell, as bright as it is high: a hot line over a wider band of the main colour. Behind it trail dimmer rings.
  for (let ring = 0; ring < rings; ring += 1) {
    const lead = ring === 0;
    const behind = ring * fx.p.lag;
    const each = (p: Particle): void => {
      const t = p.u - behind;
      const amp = strength(t) * (1 - smooth(0.82, 0.97, p.u));
      const theta = reach(Math.max(0, t));
      const span = facing(theta);
      if (!span || amp < 0.02) { p.alpha = 0; return; }
      const phi = phi0 + span * (2 * (p.i + 0.5) / p.n - 1);
      const q = point(theta, phi);
      p.x += q[0] * R * lift - storm[0];
      p.y += q[1] * R * lift - storm[1];
      // The spatial launch starts at the storm's depth; its planar counterpart
      // starts at zero. Rotate that depth onto the swell without moving flat marks
      // outside the 2D clip plane.
      p.z *= q[2] * lift / S[2];
      const day = 0.3 + 0.7 * smooth(-0.35, 0.3, dot(q, L));
      const spacing = 2 * span * Math.sin(theta) * R * lift / p.n;
      p.size = Math.max(spacing * 0.8, p.size * Math.pow(amp, 0.6) * day);
      // Fade into the limb and compensate for overlapping samples on small waves.
      p.alpha *= Math.min(1, spacing / p.size) * Math.sqrt(amp * day) * smooth(0, 0.12, q[2]);
    };
    const edge = {
      count: SAMPLES, life: PERIOD, sprite: 'disc' as const, each, alphaOver: 1, close: dying,
      from: stormAnchor.from, flight: stormAnchor.flight,
    };
    const width = 0.1 * crest * k * KEEP ** ring;
    if (lead) {
      fx.sprites({ ...edge, name: 'swell', size: 2.2 * width, color: 'primary', glow: 0.9 });
      fx.sprites({ ...edge, name: 'swell', size: 0.8 * width, color: 'core', glow: 1 });
    } else {
      fx.sprites({ ...edge, name: 'wake', size: 1.6 * width, color: ['secondary', 'accent', 'secondary'], glow: flat ? 0.4 : 0.8 });
    }
  }

  fx.sound('rise', { volume: 0.3 });
  if (!calm) fx.feel({ shake: 0.02 });
}

export default defineEffect({
  id: 'water.water-worlds',
  title: 'Planet swell ring',
  category: 'water',
  kind: 'orbit',
  objects: ['planet'],
  use: 'An ocean world seen from space: a swell leaves a distant storm and circles the whole globe as a bright ring, dimming every lap. Play it centred on the planet.',
  find: {
    en: ['ocean planet', 'water world', 'global swell', 'tidal wave ring', 'planet storm', 'wave ring', 'sea planet', 'tsunami globe'],
    zh: ['水世界', '海洋星球', '环球巨浪', '星球风暴', '海浪环', '行星'],
  },
  events: ['water.splash'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.4,
  extent: 2.3,
  extentMax: 3.6,
  params: {
    radius: { default: 1.5, min: 0.8, max: 2.4, about: 'Radius of the planet in units.' },
    laps: { default: 2, min: 1, max: 3, about: 'Times the swell goes out to the far side of the planet and back in one loop; each lap is weaker. Rounded to a whole number.' },
    rings: { default: 3, min: 2, max: 5, about: 'Rings in the swell: the bright lead ring and the dimmer ones trailing it. Rounded to a whole number.' },
    crest: { default: 1, min: 0.4, max: 2, about: 'How high the swell stands: low is a thin pale line, high a thick bright wall that stands off the water.' },
    spin: { default: 1, min: 0, max: 3, about: 'Times the wave bands turn about the planet in one loop; 0 holds the planet still. Rounded to a whole number.' },
    stormAngle: { default: -30, min: -180, max: 180, about: 'Where the storm sits on the planet, as an angle round its face in degrees: 0 is to the right, 90 up.' },
    sun: { default: 150, min: -180, max: 180, about: 'Where the sunlight comes from, as an angle round the planet in degrees: 0 is from the right, 90 from above.' },
    lag: { default: 0.06, min: 0.03, max: 0.14, about: 'How far each trailing ring lags the one in front, as a share of the loop.' },
    flashes: { default: 3, min: 0, max: 10, about: 'Lightning flashes a second in the storm; 0 for none.' },
  },
  variants: {
    stormy: {
      about: 'A dark, violent world: a thick swell, a storm that flashes constantly and a planet that turns quickly.',
      params: { crest: 1.7, flashes: 9, spin: 3, laps: 3 }, colors: ['#3d7cff', '#0a1f5c', '#ffe9a8'], shake: 2,
    },
    calm: {
      about: 'A slow, faint swell on a quiet blue world, one lap with no storm lightning.',
      params: { laps: 1, rings: 2, crest: 0.6, flashes: 0, spin: 1 }, volume: 0.6, shake: 0,
    },
    lava: {
      about: 'An ocean of molten rock with glowing rings of fire circling it.',
      colors: ['#ff6a1a', '#4a0a00', '#ffd27a'], params: { crest: 1.3, flashes: 5, rings: 5 },
    },
    crustRipple: {
      about: 'A bright amber ripple spreads across a still planet’s dark crust, trailed by thin red echoes.',
      colors: ['#ff941c', '#e93b12', '#ffb234', '#fff4b8'], glow: 1.4,
      parts: { planet: { colors: ['#49393c', '#17131f', '#a94d2a'] }, storm: { off: true } },
      params: { spin: 0, laps: 1, rings: 5, lag: 0.059, crest: 0.6, flashes: 0, stormAngle: 35, sun: 95 },
    },
    moon: {
      about: 'A small, pale ice moon with one sharp ring and a faint echo, and no storm.',
      colors: ['#bfe6ff', '#4a6a9a', '#ffffff'], params: { radius: 0.9, rings: 2, laps: 2, flashes: 0, crest: 0.8, spin: 0 },
    },
    ringed: {
      about: 'A big world wrapped in a tight bundle of rings, each only a little behind the last.',
      params: { radius: 2.1, rings: 5, lag: 0.04, crest: 1.2, laps: 2 },
    },
  },
  source: 'water-worlds/swell-ring-around-the-globe',
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
