import { bump, clamp01, defineEffect, ease, fall, keys, ramp } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { burst, disc, ring } from '../../shapes/basic.ts';
import { metalHoop } from '../../shapes/metal-hoop.ts';

type Params =
  | 'ringSize'
  | 'spin'
  | 'recoil'
  | 'impactSize'
  | 'sparks'
  | 'sparkSpeed'
  | 'embers'
  | 'clashBurst';

/** Total play length in seconds. */
const DURATION = 1.05;
/** When the two hoops strike each other, in seconds. */
const T_C = 0.24;
/** How long the recoil of each hoop takes after the clash, in seconds. */
const RECOIL_T = 0.54;
/** Starting gap between each hoop's rim and the contact point, in units. */
const GAP = 0.72;
/** Seconds at which the hoops begin to fade and are gone (before the end, so nothing pops). */
const FADE0 = 0.62;
const FADE1 = 0.94;
/** Outer radius of the drawn metal hoop inside its own quad (uv units). */
const HOOP_OUTER = 0.855;

/**
 * Shared builder for the normal and the reduced-motion play. Two solid metal hoops (ring3 meshes, with the
 * metal-hoop shape as their flat fallback) fly in from opposite sides on distinct 3D lines and strike at their
 * rims at the same point in space; the contact throws a white-hot starburst, a shock ring, a spray of sparks
 * and slower embers from that exact point, while a ripple and a scorch mark land on the floor below.
 */
function make(fx: Fx<Params>, calm: boolean): void {
  const p = fx.p;
  const k = Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0;
  const R = p.ringSize * k;
  const spin = p.spin * (calm ? 0.25 : 1);
  const recoil = p.recoil;
  const impact = p.impactSize * k;
  const burstR = p.clashBurst * k;

  // Both hoops stand on the floor: centre height equals their outer radius, so the clash point is at height R.
  const H = R;

  // Approach lines: one hoop from the right and in front, the other from the left and behind, so the pair is
  // clearly three-dimensional when the camera turns: both lean in from the camera side of the clash.
  const alphaA = fx.rand.range(0.62, 0.82);
  const alphaB = fx.rand.range(0.62, 0.82);
  const angA = -alphaA;
  const angB = Math.PI - alphaB;
  // Centre distance at the moment of contact, chosen so the two hoops' flat projections kiss at the contact
  // point (x = 0, y = H).
  const rCA = R / Math.cos(alphaA);
  const rCB = R / Math.cos(alphaB);
  // Lean the hoops toward the camera side, and take the tumbling tilt out of `spin` so they stay open to both
  // camera angles while the spin still turns each hoop about the vertical.
  const lean = 0.68;
  const tiltA = (u: number): number => lean - spin * u * DURATION;
  const tiltB = (u: number): number => -lean - spin * u * DURATION;

  const radiusAt = (rC: number, u: number): number => {
    const t = u * DURATION;
    if (t < T_C) {
      const x = clamp01(t / T_C);
      const e = calm ? ease.smooth(x) : 0.35 * x + 0.65 * ease.inCubic(x);
      return rC + GAP - GAP * e;
    }
    const x = clamp01((t - T_C) / RECOIL_T);
    return rC + recoil * (calm ? ease.outCubic(x) * 0.8 : ease.outCubic(x));
  };
  // Soft themes fade the hoops away; flat themes have no see-through paint, so the hoops shrink away instead.
  const fadeAt = (u: number): number => {
    const t = u * DURATION;
    return t <= FADE0 ? 1 : 1 - clamp01((t - FADE0) / (FADE1 - FADE0));
  };
  const alphaAt = (u: number): number => (flat ? 1 : fadeAt(u));
  const sizeAt = (u: number): number => R * (flat ? fadeAt(u) : 1);
  const turnAt = (u: number): number => spin * u * DURATION * 2;

  // ---- 1. The two metal hoops: solid ring3 meshes in 3D, drawn as the metal-hoop shape on flat hosts ----
  const hoop = (ang: number, rC: number, tilt: (u: number) => number, color: Role): void => {
    const rAt = (u: number): number => radiusAt(rC, u);
    const hx = (u: number): number => rAt(u) * Math.cos(ang);
    fx.mesh({
      name: 'hoops',
      geometry: 'ring3',
      count: 1,
      variation: 0,
      at: 0,
      dur: DURATION,
      pos: [0, 0, H],
      radius: rAt,
      rot: ang,
      tilt,
      spin,
      size: sizeAt,
      alpha: alphaAt,
      color,
      color2: 'secondary',
      color3: 'core',
      rim: 0.72,
      emissive: 0.12,
      fallback: {
        shape: metalHoop,
        spec: {
          at: 0,
          dur: DURATION,
          pos: (u: number): [number, number] => [hx(u), H],
          size: (u: number): number => sizeAt(u) / HOOP_OUTER,
          color,
          color2: 'secondary',
          color3: 'core',
          alpha: alphaAt,
          glow: 0.35,
          p: { radius: 0.76, tube: 0.19, turn: turnAt, gloss: 1 },
        },
      },
    });
  };
  hoop(angA, rCA, tiltA, 'primary');
  hoop(angB, rCB, tiltB, 'accent');

  // ---- 2. Clash flash: a starburst at the exact contact point, its shock ring, and a brief light there ----
  const contact: [number, number] = [0, H];
  fx.shape(burst, {
    name: 'clash',
    at: T_C,
    dur: 0.2,
    pos: contact,
    size: ramp(0.3 * burstR, 0.9 * burstR, ease.outExpo),
    rot: fx.rand.angle(),
    color: 'accent',
    color2: 'core',
    alpha: fall(0.34),
    glow: 0.92,
    p: { spikes: 9, sharp: 2.25, inner: ramp(0.3, 0.12), jitter: calm ? 0.18 : 0.5 },
  });
  fx.shape(ring, {
    name: 'clash',
    at: T_C + 0.02,
    dur: 0.34,
    pos: contact,
    size: (0.55 + 0.6 * impact) / 0.9,
    color: 'secondary',
    color2: 'core',
    alpha: fall(0.18, ease.out),
    glow: 0.82,
    p: { radius: ramp(0.32, 0.9, ease.outCubic), width: ramp(0.17, 0.025, ease.out) },
  });
  fx.light({
    name: 'clash',
    at: T_C,
    dur: 0.26,
    color: 'primary',
    pos: contact,
    intensity: keys([0, 0], [0.12, 1.7], [1, 0]),
    radius: 1.5 + 1.1 * impact,
  });

  // ---- 3. Hot sparks flung out of the contact point through space, pulled down by gravity ----
  fx.field({
    name: 'sparks',
    sprite: 'spark',
    count: Math.round(p.sparks * fx.intensity),
    at: T_C,
    dur: DURATION - T_C,
    life: [0.22, 0.5],
    from3d: { shape: 'sphere', r: 0.04, at: [0, H, 0] },
    speed: [3.4, p.sparkSpeed],
    gravity: 6.2,
    drag: 2.2,
    size: [0.065, 0.12],
    sizeOver: fall(0.45),
    alphaOver: (u: number): number => 1 - u * u,
    color: ['core', 'secondary', 'accent'],
    glow: 0.95,
  });

  // ---- 4. Slower embers that linger and cool after the clash ----
  if (p.embers >= 1) {
    fx.field({
      name: 'embers',
      sprite: 'mote',
      count: Math.round(p.embers * fx.intensity),
      at: T_C + 0.04,
      dur: DURATION - T_C - 0.04,
      life: [0.42, 0.68],
      from3d: { shape: 'sphere', r: 0.06, at: [0, H, 0] },
      speed: [0.8, 3.1],
      gravity: 4.5,
      drag: 1.6,
      size: [0.055, 0.1],
      sizeOver: bump(0.25),
      alphaOver: keys([0, 0.9], [0.55, 0.62], [1, 0]),
      color: ['secondary', 'accent', 'primary'],
      glow: 0.9,
    });
  }

  // ---- 5. Floor contact: the ring ripple and hot scar the clash leaves on the ground below ----
  fx.shape(ring, {
    name: 'ripple',
    space: 'ground',
    at: T_C,
    dur: 0.52,
    pos: [0, 0],
    size: (0.5 + 0.65 * impact) / 0.9,
    color: 'secondary',
    color2: 'accent',
    alpha: keys([0, 0.95], [0.65, 0.55], [1, 0]),
    glow: 0.6,
    p: { radius: ramp(0.16, 0.9, ease.outCubic), width: ramp(0.2, 0.03, ease.out), bloom: 0.8 },
  });
  fx.shape(disc, {
    name: 'ripple',
    space: 'ground',
    at: T_C,
    dur: 0.34,
    pos: [0, 0],
    size: (0.34 + 0.32 * impact) * k / 0.82,
    color: 'accent',
    color2: 'core',
    alpha: keys([0, 0.95], [0.45, 0.55], [1, 0]),
    glow: 0.7,
    p: { radius: 0.8, hole: -0.1, bloom: 0.9 },
  });

  // ---- 6. Feel and sound: a quick metallic clang as the rims meet ----
  fx.sound('whoosh', { volume: calm ? 0.25 : 0.4 });
  fx.sound('heavy', { at: T_C, pitch: 1.32, volume: 0.85 });
  fx.sound('sparkle', { at: T_C + 0.05, pitch: 1.25, volume: 0.5 });
  if (calm) fx.feel({ at: T_C, shake: 0.06 });
  else fx.feel({ at: T_C, shake: 0.22, hitstop: 42, zoom: 0.03 });
}

export default defineEffect({
  id: 'impact.metal-ring-clash',
  title: 'Metal ring clash',
  category: 'impact',
  use: 'Two metal hoops fly in from opposite sides, strike at their rims and throw sparks: play it where two metal rings, hoops or cymbals clash.',
  find: {
    en: ['metal rings collide', 'metal ring clash', 'hoops clash', 'rings collide and spark', 'ring collision', 'steel rings strike', 'cymbals clash'],
    zh: ['金属环碰撞', '金属环相撞', '铁环撞击', '圆环相撞火花', '金属圈碰撞'],
  },
  events: ['hit.blocked', 'hit.heavy'],
  timing: 'once',
  duration: DURATION,
  extent: 2.9,
  extentMax: 4.6,
  kind: 'rings',
  objects: ['hoops'],
  params: {
    ringSize: { default: 0.62, min: 0.42, max: 0.85, about: 'Outer radius of each metal hoop in units; larger hoops meet higher and reach further.' },
    spin: { default: 0.8, min: 0, max: 1.8, about: 'How fast the hoops spin about the vertical as they fly in, in radians per second; 0 for none.' },
    recoil: { default: 0.95, min: 0.35, max: 1.6, about: 'How far each hoop bounces back after the clash, in units.' },
    impactSize: { default: 1, min: 0.55, max: 1.6, about: 'Size of the shock ring, the floor ripple and the hot contact spot at the clash.' },
    sparks: { default: 36, min: 8, max: 56, about: 'How many hot sparks fly out of the contact point.' },
    sparkSpeed: { default: 8, min: 4, max: 14, about: 'Top speed of the sparks in units per second; faster sparks fly further.' },
    embers: { default: 8, min: 0, max: 20, about: 'How many slow embers linger after the clash; 0 for none.' },
    clashBurst: { default: 1, min: 0.5, max: 1.8, about: 'Size of the starburst flash at the contact point.' },
  },
  variants: {
    heavy: {
      about: 'A heavy clash of big, slow rings: a wider recoil, a bigger burst and a dense spray of sparks.',
      params: { ringSize: 0.82, spin: 0.6, recoil: 1.55, impactSize: 1.4, sparks: 44, sparkSpeed: 9.5, embers: 16, clashBurst: 1.5 },
      shake: 2.4,
    },
    quick: {
      about: 'A light, quick tap of small hoops: a small burst, a short recoil and almost no embers.',
      params: { ringSize: 0.46, spin: 1.5, recoil: 0.5, impactSize: 0.6, sparks: 12, sparkSpeed: 6.5, embers: 2, clashBurst: 0.6 },
      parts: { embers: { off: true } },
    },
    sparkler: {
      about: 'A bright warm shower: a small hoop clash spraying many long, fast golden sparks and embers.',
      colors: ['#fff3c4', '#ff9f1c', '#ff5a1f'],
      params: { ringSize: 0.56, spin: 1.3, recoil: 0.8, impactSize: 0.85, sparks: 56, sparkSpeed: 12.5, embers: 20, clashBurst: 1.15 },
    },
    blueSteel: {
      about: 'Cold blue steel rings spinning fast, tumbling far apart with a long shock ring.',
      colors: ['#a9d6ff', '#3f6fff', '#eaf6ff'],
      params: { ringSize: 0.7, spin: 1.7, recoil: 1.35, impactSize: 1.15, sparks: 34, sparkSpeed: 11, embers: 12, clashBurst: 1.05 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
