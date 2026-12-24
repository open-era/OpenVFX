import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { floodDrips, floodFixture, floodHalo, floodMist, floodShadow } from '../../shapes/girder-floodlight.ts';

type Params =
  | 'poolSize' | 'shadowLength' | 'shadowWidth' | 'bays' | 'softness'
  | 'flicker' | 'flickerRate' | 'postHeight' | 'rain' | 'beam';

/** Three seconds: a whole number of drawings at 15 fps (45) and 12 fps (36), so the loop never stutters. */
const PERIOD = 3;
const RELEASE = 0.85;
/** Floodlight post foot on the deck, in effect units before intensity scaling. */
const LAMP_X = -1.42;
/** Centre of the lit pool on the deck. */
const POOL_X = 0.12;
const POOL_Y = 0.02;
/** Half depth of the pool relative to its half width. */
const POOL_DEPTH = 0.56;
/** Yaw of the girder shadow across the pool, radians from +x. */
const SHADOW_ANGLE = -0.09;
/** Tilt of the floodlight head: its lens points down and to the right. */
const HEAD_TILT = 2.62;

/** Lamp post profile: [radius, height], local units (height 0..1), bottom to top. */
const POST_PROFILE: readonly (readonly [number, number])[] = [
  [0.068, 0], [0.074, 0.03], [0.042, 0.065], [0.034, 0.12], [0.030, 0.55], [0.028, 0.82],
  [0.038, 0.86], [0.038, 0.92], [0.026, 0.95], [0.020, 1],
];
/** Bracket arm cut from a flat outline: [right, up] in the same local units. */
const ARM_OUTLINE: readonly (readonly [number, number])[] = [
  [-0.035, -0.055], [0.10, -0.02], [0.41, 0.045], [0.455, 0.085], [0.44, 0.125],
  [0.39, 0.13], [0.13, 0.105], [-0.035, 0.075],
];
/** Floodlight head can: [radius, height], local units, mount at 0 to the lens face at 0.42. */
const HEAD_PROFILE: readonly (readonly [number, number])[] = [
  [0.045, 0.0], [0.09, 0.02], [0.12, 0.06], [0.132, 0.12], [0.134, 0.24], [0.152, 0.27],
  [0.164, 0.31], [0.17, 0.36], [0.166, 0.42],
];
/** Bright lens face set just in front of the head cap. */
const LENS_PROFILE: readonly (readonly [number, number])[] = [
  [0.118, 0.0], [0.134, 0.014], [0.118, 0.028],
];

/** Shared builder for the full play and the calm reduced-motion version. */
function make(fx: Fx<Params>, calm: boolean): void {
  const p = fx.p;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;

  const poolW = p.poolSize * k;
  const poolD = poolW * POOL_DEPTH;
  const poolX = POOL_X * k;
  const poolY = POOL_Y * k;
  const H = p.postHeight * k;
  const lampX = LAMP_X * k;
  const bays = Math.max(2, Math.min(6, Math.round(p.bays)));
  const rate = Math.max(1, Math.round(p.flickerRate));
  const beam = p.beam;
  const flickAmt = p.flicker * (calm ? 0.35 : 1);
  const motion = calm ? 0.25 : 1;

  // Per-play seeded phases: every play flickers differently while the loop stays seamless.
  const ph1 = fx.rand.angle();
  const ph2 = fx.rand.angle();
  const ph3 = fx.rand.angle();

  // Flicker wave over loop time u: whole harmonics of `rate` plus one slow term so the pattern never repeats at
  // half or a third of the period, and u = 0 and u = 1 match exactly.
  const wobble = (u: number): number => {
    const t = TAU * rate * u;
    return 0.5 + 0.5 * (0.42 * Math.sin(t + ph1) + 0.26 * Math.sin(2 * t + ph2)
      + 0.18 * Math.sin(3 * t + ph3) + 0.14 * Math.sin(TAU * u + ph2 + ph3));
  };
  const sway = (u: number): number => {
    const t = TAU * rate * u;
    return 0.50 * Math.sin(2 * t + ph1 + ph3) + 0.34 * Math.sin(3 * t + ph2) + 0.16 * Math.sin(TAU * u + ph1);
  };
  // Lamp strength: 0.2 at the deepest dip, 1 for a steady lamp.
  const lamp = (u: number): number => 1 - flickAmt * (0.22 + 0.58 * (1 - wobble(u)));

  // Shut curves: standing parts shrink away during the release, soft glows fade a little sooner.
  const shut = keys([0, 1], [0.55, 0], [1, 0]);
  const fadeOut = keys([0, 1], [0.45, 1], [0.9, 0]);
  const hardClose = { size: shut };
  // Flat themes cannot fade by alpha (it becomes a ghost), so only soft themes fade a glow out; all shrink.
  const softClose = flat ? hardClose : { size: shut, alpha: fadeOut };

  // ---- 1. The floodlight pool on the wet deck (GROUND: the halo lies on the floor), with a soft outer wash layer.
  const washW = poolW * (1.05 + 0.10 * beam);
  if (soft) {
    fx.shape(floodHalo, {
      name: 'halo', space: 'ground', pos: [poolX, poolY], size: [washW, washW * POOL_DEPTH],
      color: 'secondary', color2: 'accent', color3: 'core', glow: 0.4,
      p: { flat: 0, layer: 0, flick: lamp, streaks: p.softness, spread: p.flicker },
      close: softClose,
    });
  }
  fx.shape(floodHalo, {
    name: 'halo', space: 'ground',
    pos: (u): [number, number] => [poolX + 0.03 * k * (lamp(u) - 0.6) * motion, poolY],
    size: [(u) => poolW * (0.95 + 0.06 * lamp(u)), (u) => poolD * (0.95 + 0.06 * lamp(u))],
    color: 'accent', color2: 'primary', color3: 'core',
    glow: soft ? 0.55 : 0,
    p: { flat: flat ? 1 : 0, layer: 1, flick: lamp, streaks: p.softness, spread: p.flicker },
    close: softClose,
  });

  // ---- 2. Lit drizzle haze hanging in the beam (upright volume in three.js; the pale shaft shape elsewhere).
  const mistHalfH = 0.66 * H;
  fx.volume({
    name: 'mist', material: 'steam', fallback: floodMist,
    pos: [poolX, 0.05 * H + mistHalfH], size: [poolW * 1.05, mistHalfH], thickness: 0.72,
    density: (u) => (flat ? 1 : beam * (0.8 + 0.4 * lamp(u))),
    turbulence: 0.55, flow: (u) => 0.35 * motion,
    color: 'secondary', color2: 'primary', color3: 'core', glow: soft ? 0.35 : 0,
    p: { flat: flat ? 1 : 0, pulse: lamp },
    close: softClose,
  });

  // ---- 3. The long lattice-girder shadow cast across the pool (GROUND). Near end sits on the light line from
  // the lamp foot, and the whole lattice stretches, bends and skews as the floodlight flickers.
  const nearX = poolX - 0.78 * poolW;
  const nearY = poolY + 0.14 * poolW;
  const shadowHalf = (u: number): number => poolW * 0.82 * p.shadowLength * (0.74 + 0.30 * lamp(u));
  const shadowAngle = (u: number): number => SHADOW_ANGLE + 0.045 * flickAmt * motion * sway(u);
  const shadowPos = (u: number): [number, number] => {
    const a = shadowAngle(u);
    const L = shadowHalf(u);
    return [nearX + Math.cos(a) * L, nearY + Math.sin(a) * L];
  };
  fx.shape(floodShadow, {
    name: 'shadow', space: 'ground',
    pos: shadowPos,
    size: [(u) => shadowHalf(u), (u) => p.shadowWidth * k * (0.88 + 0.16 * lamp(u))],
    rot: shadowAngle,
    color: 'secondary', color2: 'accent', color3: 'primary', glow: 0,
    p: {
      solid: flat ? 1 : 0, soft: p.softness, flick: lamp, bays,
      wave: (u) => 0.55 * flickAmt * motion * sway(u), wavePhase: ph3,
    },
    close: hardClose,
  });

  // ---- 4. Ripple rings where the drizzle strikes the wet pool (contact marks on the floor only).
  const dripCount = Math.max(2, Math.min(6, 2 + Math.floor(p.rain / 30)));
  fx.shape(floodDrips, {
    name: 'drips', space: 'ground', pos: [poolX, poolY],
    size: [poolW * 0.99, poolD * 0.99],
    color: 'accent', color2: 'core', color3: 'primary', glow: soft ? 0.35 : 0,
    p: { solid: flat ? 1 : 0, flick: lamp, count: dripCount, rate, time: (u) => u },
    close: softClose,
  });

  // ---- 5. Drizzle falling through the beam in 3D (spatial spray from a box above the pool).
  fx.field({
    name: 'motes', sprite: 'spark',
    rate: p.rain * fx.intensity, life: [0.5, 1.0],
    from3d: { shape: 'box', w: poolW * 1.55, h: 0.12, d: poolD * 1.4, at: [poolX, 1.3 * k, -poolY] },
    dir: -Math.PI / 2, spread: 0.36, tilt: 0.06,
    speed: [0.10 * k, 0.45 * k], gravity: 2.9 * k, drag: 0.12,
    flow: { strength: 0.08 * k, z: 0.14 * k, scale: 0.8 },
    size: [0.015 * k, 0.03 * k], aspect: [2.4, 4.2], rot: 'velocity',
    color: ['core', 'primary', 'accent'],
    alphaOver: keys([0, 0], [0.14, 1], [0.78, 1], [1, 0]),
    glow: soft ? 0.7 : 0.1,
    close: { size: keys([0, 1], [0.2, 0]) },
  });

  // ---- 6. The pier floodlight: a solid post, bracket arm, head can and bright lens standing on the deck at the
  // left edge of the pool (the object). Its 2D fallback shapes draw the fixture for flat hosts.
  const armPos: [number, number, number] = [lampX, 0, 0.94 * H];
  const headPos: [number, number, number] = [lampX + 0.40 * H, 0, 1.02 * H];
  const headSize = 0.72 * H;
  const dirX = Math.sin(HEAD_TILT);
  const dirZ = Math.cos(HEAD_TILT);
  const lensX = headPos[0] + dirX * 0.42 * headSize;
  const lensZ = headPos[2] + dirZ * 0.42 * headSize;
  const fixtureFallback = (part: number, pos2: [number, number], size2: [number, number], rot = 0) => ({
    shape: floodFixture,
    spec: {
      name: 'floodlight', pos: pos2, size: size2, rot,
      color: 'primary' as const, color2: 'secondary' as const, color3: 'core' as const, glow: 0,
      p: { part, flick: lamp, flat: flat ? 1 : 0 }, close: hardClose,
    },
  });
  fx.mesh({
    name: 'floodlight', geometry: { kind: 'lathe', segments: 12, profile: POST_PROFILE },
    pos: [lampX, 0, 0], size: H, rot: 0, tilt: 0, variation: 0,
    color: 'primary', color2: 'secondary', color3: 'core', rim: 0.55, emissive: 0.06,
    fallback: fixtureFallback(0, [lampX, 0.5 * H], [0.115 * H, 0.5 * H]),
    close: hardClose,
  });
  fx.mesh({
    name: 'floodlight', geometry: { kind: 'extrude', outline: ARM_OUTLINE, depth: 0.07, bevel: 0.014 },
    pos: armPos, size: H, rot: 0, tilt: 0, variation: 0,
    color: 'primary', color2: 'secondary', color3: 'core', rim: 0.5, emissive: 0.04,
    fallback: fixtureFallback(1, [lampX + 0.21 * H, 0.99 * H], [0.27 * H, 0.125 * H]),
    close: hardClose,
  });
  fx.mesh({
    name: 'floodlight', geometry: { kind: 'lathe', segments: 12, profile: HEAD_PROFILE },
    pos: headPos, size: headSize, rot: 0, tilt: HEAD_TILT, variation: 0,
    color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.6, emissive: 0.08,
    fallback: fixtureFallback(2, [lampX + 0.472 * H, 0.907 * H], [0.19 * H, 0.27 * H], -HEAD_TILT),
    close: hardClose,
  });
  fx.mesh({
    name: 'floodlight', geometry: { kind: 'lathe', segments: 12, profile: LENS_PROFILE },
    pos: [lensX, 0, lensZ], size: headSize, rot: 0, tilt: HEAD_TILT, variation: 0,
    color: 'core', color2: 'primary', color3: 'accent', rim: 0.2, emissive: 1,
    fallback: fixtureFallback(3, [lampX + 0.547 * H, 0.776 * H], [0.2 * H, 0.2 * H], -HEAD_TILT),
    close: hardClose,
  });

  // ---- 7. The floodlight itself lights hosts that model lighting, brightening and dipping with the flicker.
  fx.light({
    name: 'floodlight', color: 'primary',
    pos: [lensX, lensZ, 0],
    radius: 3.3 * k,
    intensity: (u) => 0.6 * lamp(u),
    close: { alpha: fadeOut },
  });

  fx.sound('hum', { loop: true, volume: 0.2, pitch: 0.82 });
  fx.sound('rain', { loop: true, volume: 0.14, pitch: 1.05 });
}

export default defineEffect({
  id: 'shadow.girder-floodlight',
  title: 'Girder shadow in flickering floodlight',
  category: 'shadow',
  use: 'Place on a wet pier or dock deck where a pier floodlight flickers and throws the wavering lattice shadow of a girder across its pool of light.',
  find: {
    en: ['girder shadow in flickering floodlight', 'pier floodlight halo with girder shadow', 'lattice shadow flickering in floodlight', 'dock lamp flickering shadow', 'floodlight pool girder shadow'],
    zh: ['闪烁泛光灯下的钢梁影子', '码头泛光灯与钢架阴影', '码头上摇晃的梁影', '泛光灯光晕里的钢桁架投影', '夜雾中闪烁的码头灯'],
  },
  events: ['ambient.dust'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.15,
  center: [-0.08, 0.58],
  extent: 1.7,
  extentMax: 2.35,
  kind: 'shadow',
  objects: ['floodlight'],
  params: {
    poolSize: { default: 1.15, min: 0.85, max: 1.4, about: 'Half-width of the floodlit pool on the deck.' },
    shadowLength: { default: 1, min: 0.68, max: 1.28, about: 'How far the girder shadow stretches across the lit pool.' },
    shadowWidth: { default: 0.36, min: 0.24, max: 0.55, about: 'Half-width of the girder shadow at its far end.' },
    bays: { default: 4, min: 2, max: 6, about: 'Number of bracing bays along the girder shadow.' },
    softness: { default: 0.52, min: 0.1, max: 1, about: 'Width of the soft penumbra around the girder shadow.' },
    flicker: { default: 0.62, min: 0, max: 1, about: 'Depth of the floodlight flicker; 0 leaves a steady lamp.' },
    flickerRate: { default: 3, min: 1, max: 6, about: 'Flicker beats in each three-second cycle.' },
    postHeight: { default: 1.5, min: 1.18, max: 1.82, about: 'Height of the floodlight post in effect units.' },
    rain: { default: 60, min: 20, max: 130, about: 'Drizzle drops falling through the beam each second.' },
    beam: { default: 0.6, min: 0.15, max: 1.2, about: 'Density of the lit mist hanging in the beam.' },
  },
  variants: {
    stormSurge: {
      about: 'Cold blue harbour storm: a broad pool, heavy drizzle and deep slow flicker in thick mist.',
      colors: ['#9fd8ff', '#274f7c', '#dff4ff', '#f6fdff'],
      speed: 0.92,
      params: { poolSize: 1.34, flicker: 0.88, flickerRate: 2, softness: 0.75, rain: 130, beam: 1.02, shadowLength: 1.08 },
    },
    failingBulb: {
      about: 'A tired bulb sputtering in a small dim pool with fast erratic dips and almost no mist.',
      speed: 1.12,
      params: { poolSize: 0.88, shadowLength: 0.78, flicker: 1, flickerRate: 6, beam: 0.2, rain: 36, softness: 0.28 },
    },
    sodiumGlow: {
      about: 'A warm sodium lamp on a short post throws a thick, softly feathered lattice shadow.',
      colors: ['#ffb54d', '#6f3415', '#ffdf9a', '#fff5d6'],
      speed: 0.86,
      params: { bays: 5, postHeight: 1.2, shadowWidth: 0.38, shadowLength: 0.92, softness: 0.42, flicker: 0.42, flickerRate: 2, rain: 55 },
    },
  },
  build(fx) {
    make(fx as Fx<Params>, false);
  },
  reduced(fx) {
    make(fx as Fx<Params>, true);
  },
});
