import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { disc, ring } from '../../shapes/basic.ts';
import { spacerSocket, tileBed } from '../../shapes/tile-spacer.ts';

type Param = 'tileGap' | 'spacerSize' | 'socket' | 'reach' | 'toss' | 'spin' | 'crumbs' | 'crumbSize' | 'dust';

/** Total play length in seconds. */
const DURATION = 1.5;
/** Seconds before the cross spacer snaps free of the mortar. */
const PULL = 0.22;
/** Seconds of flight from the joint to its landing on the tiles. */
const FLIGHT = 0.98;
/** Moment the pulled spacer comes back down to the tile surface. */
const LAND = PULL + FLIGHT;
/** Half-width of the tile patch quad in world units. */
const BED = 1.5;
/** Air drag on the thrown spacer, in 1/s. */
const DRAG = 1.4;
/** Outward launch speed along the ground at reach 1, units/s. */
const LAUNCH = 2.1;
/** Upward launch speed of the arc at toss 1, units/s. */
const LIFT = 3.5;
/** Downward acceleration of the arc at toss 1, units/s². */
const GRAV = 5.85;
/** Direction the spacer is pulled away from the joint: right and a little up the floor. */
const AZI = 0.5;
/** Half-width of each arm of the cross spacer relative to its half-length. */
const ARM = 0.17;

type V2 = readonly [number, number];

/** Outline of a cross-shaped tile spacer: two arms of half-width `w` crossing at the origin. */
function crossOutline(w: number): readonly V2[] {
  return [
    [-w, 1], [w, 1], [w, w], [1, w], [1, -w], [w, -w], [w, -1], [-w, -1],
    [-w, -w], [-1, -w], [-1, w], [-w, w],
  ];
}

/** Distance travelled under linear drag after `age` seconds. */
const travel = (age: number): number => (1 - Math.exp(-DRAG * age)) / DRAG;
/** Displacement of a constant-acceleration term under linear drag. */
const accel = (age: number): number => (age - travel(age)) / DRAG;

function assemble(fx: Fx<Param>, calm: boolean): void {
  const p = fx.p;
  const k = Math.sqrt(fx.intensity);
  const bed = BED * k;
  const S = p.spacerSize * k;
  const reach = p.reach * (calm ? 0.78 : 1);
  const toss = p.toss * (calm ? 0.62 : 1);
  const spin = p.spin * (calm ? 0.26 : 1);
  const speed = LAUNCH * reach * k;
  const lift = LIFT * toss * k;
  const gravity = GRAV * toss * k;
  // The upright cross stands wedged in the joint, its bottom arm sunk a little into the mortar.
  const zSeat = S * 0.86;
  const landX = speed * travel(FLIGHT) * Math.cos(AZI);
  const landY = speed * travel(FLIGHT) * Math.sin(AZI);
  const groundX = (age: number): number => speed * travel(age) * Math.cos(AZI);
  const groundY = (age: number): number => speed * travel(age) * Math.sin(AZI);
  const height = (age: number): number => zSeat + lift * travel(age) - gravity * accel(age);

  // ---- 1. Surrounding tiles and mortar bed, lying on the floor and staying in place.
  fx.shape(tileBed, {
    name: 'tiles', space: 'ground', dur: DURATION, size: bed,
    color: 'primary', color2: 'secondary', color3: 'accent',
    glow: 0.04, alpha: keys([0, 1], [0.88, 1], [0.965, 0]),
    p: { gap: p.tileGap, bevel: 0.032, outer: 0.92, grain: 15 },
  });

  // ---- 2. The empty cross socket left in the mortar once the spacer is yanked free.
  const socketQ = S * 1.55 * p.socket;
  // Joint half-width in the tile patch, as a fraction of the socket quad, slightly widened by the pull.
  const armUv = Math.min(0.42, Math.max(0.08, (p.tileGap * BED * 1.15) / (p.spacerSize * 1.55 * p.socket)));
  fx.shape(spacerSocket, {
    name: 'jointMark', space: 'ground', at: PULL, dur: 1.2,
    size: socketQ, pos: [0, 0],
    color: 'secondary', color2: 'accent', color3: 'primary',
    glow: 0.04,
    alpha: keys([0, 0], [0.03, 1], [0.68, 1], [1, 0]),
    p: { span: 0.72, arm: armUv, rough: 0.62 },
  });

  // ---- 3. Contact marks on the floor where the spacer touches down: a dust puff and a tight ring.
  fx.shape(disc, {
    name: 'landing', space: 'ground', at: LAND - 0.04, dur: 0.16,
    pos: [landX, landY], size: (u) => (0.16 + 0.12 * ease.outCubic(u)) * k,
    color: 'secondary', color2: 'primary', alpha: keys([0, 0], [0.16, 0.75], [1, 0]),
    glow: 0.06, p: { radius: 0.85, hole: -0.1, bloom: 0.4 },
  });
  fx.shape(ring, {
    name: 'landing', space: 'ground', at: LAND - 0.02, dur: 0.16,
    pos: [landX, landY], size: 0.36 * k,
    color: 'accent', color2: 'primary',
    alpha: keys([0, 0], [0.14, 0.9], [1, 0]), glow: 0.28,
    p: {
      radius: (u) => 0.2 + 0.72 * ease.outCubic(u),
      width: (u) => 0.16 * (1 - u) + 0.03,
      bloom: 0.5,
    },
  });

  // ---- 4. Solid cross spacer, extruded plastic with real depth, spinning up out of the joint.
  const geom = { kind: 'extrude' as const, outline: crossOutline(ARM), depth: 0.14, bevel: 0.028 };

  // Seated in the joint: a short tremble as it works loose, then it hands off to the flight.
  const strainYaw = (u: number): number => Math.sin(u * 21) * 0.055 * (1 - u) * Math.min(1, u * 4);
  const strainTilt = (u: number): number => Math.sin(u * 17) * 0.04 * (1 - u) * Math.min(1, u * 4);
  fx.mesh({
    name: 'spacer', geometry: geom, dur: PULL, pos: [0, 0, zSeat], size: S,
    count: 1, variation: 0, rot: (u) => AZI + strainYaw(u), tilt: strainTilt, spin: 0,
    speed: 0, lift: 0, gravity: 0, drag: 0,
    color: 'accent', color2: 'primary', color3: 'core', rim: 0.55, emissive: 0.1,
    alpha: keys([0, 1], [0.94, 1], [1, 0]),
    fallback: 'none',
  });

  // The pulled spacer: launched out along the floor and up in an arc, tumbling under gravity.
  fx.mesh({
    name: 'spacer', geometry: geom, at: PULL, dur: FLIGHT, pos: [0, 0, zSeat],
    size: (u) => S * (1 - 0.38 * clamp01((u - 0.86) / 0.14) ** 2),
    count: 1, variation: 0, rot: AZI, tilt: 0, spin,
    speed, lift, gravity, drag: DRAG,
    color: 'accent', color2: 'primary', color3: 'core', rim: 0.62, emissive: 0.14,
    alpha: keys([0, 1], [0.72, 1], [0.88, 0.85], [1, 0]),
    erode: keys([0, 0], [0.84, 0], [1, 1]),
    fallback: 'none',
  });

  // ---- 5. Fast pull smear behind the cross, lifted along the same arc.
  fx.ribbon({
    name: 'streak', space: 'ground', at: PULL, dur: 0.32,
    width: (u) => 0.11 * k * Math.max(0, Math.sin(Math.PI * u)) ** 0.8,
    taper: (s) => Math.pow(clamp01(s), 0.75),
    color: ['accent', 'core'], glow: 0.6,
    alpha: keys([0, 0], [0.12, 0.95], [0.5, 0.6], [1, 0]),
    path: (s, u) => {
      const head = u * 0.34 * (calm ? 0.8 : 1);
      const tail = head * 0.38;
      const a = tail + (head - tail) * s;
      return [groundX(a), groundY(a), height(a)] as const;
    },
  });

  // ---- 6. Mortar crumbs knocked loose in 3D, tumbling under gravity.
  const crumbCount = Math.max(4, Math.round(p.crumbs * fx.intensity * (calm ? 0.55 : 1)));
  fx.field({
    name: 'crumbs', sprite: 'shard', at: PULL, count: crumbCount, emit: 0.07,
    life: [0.34, 0.6],
    from: { shape: 'disc', at: [0, 0.12 * k], r: 0.15 * k },
    from3d: { shape: 'box', at: [0, 0.12 * k, 0], w: 0.26 * k, h: 0.1 * k, d: 0.26 * k },
    dir: Math.PI / 2, spread: 2.3, tilt: 0.42,
    speed: [0.5 * k, 2.1 * k],
    gravity: 4.2, gravityZ: 0.35, drag: 1.5, dragZ: 1.3,
    size: [0.034 * k, p.crumbSize * k],
    aspect: [1.25, 2.1],
    rot: [0, TAU], spin: [-13, 13],
    sizeOver: keys([0, 0.55], [0.12, 1], [0.7, 0.9], [1, 0.15]),
    alphaOver: keys([0, 0], [0.05, 1], [0.62, 1], [1, 0]),
    color: ['core', 'primary', 'secondary'], glow: 0,
  });

  // ---- 7. Dust puffs lifting from the emptied joint in 3D.
  const dustCount = Math.max(3, Math.round(p.dust * fx.intensity * (calm ? 0.55 : 1)));
  fx.field({
    name: 'dust', sprite: 'puff', at: PULL, count: dustCount, emit: 0.12,
    life: [0.4, 0.68],
    from: { shape: 'disc', at: [0, 0.12 * k], r: 0.12 * k },
    from3d: { shape: 'sphere', at: [0, 0.16 * k, 0], r: 0.14 * k },
    dir: Math.PI / 2, spread: 2.0, tilt: 0.35,
    speed: [0.24 * k, 0.88 * k],
    gravity: -0.3, gravityZ: 0.12, drag: 1.8, dragZ: 1.5,
    flow: { strength: 0.18 * k, scale: 0.55 * k, scroll: 0.9, z: 0.1 * k },
    size: [0.055 * k, 0.115 * k],
    sizeOver: keys([0, 0.45], [0.22, 1], [0.7, 1.25], [1, 1.5]),
    alphaOver: keys([0, 0], [0.1, 1], [0.48, 0.65], [1, 0]),
    color: ['core', 'primary', 'secondary'], glow: 0.14,
  });

  fx.signal('pull', PULL);
  fx.sound('click', { at: PULL, pitch: 1.12, volume: 0.5 });
  fx.sound('whoosh', { at: PULL + 0.01, pitch: 1.25, volume: 0.28 });
  fx.sound('tick', { at: LAND - 0.02, pitch: 0.86, volume: 0.34 });
  fx.feel({ at: PULL, shake: 0.05 });
  fx.feel({ at: LAND, shake: 0.025 });
}

export default defineEffect({
  id: 'earth.tile-spacer-pull',
  title: 'Tile spacer pulled from mortar',
  category: 'earth',
  use: 'Place on a tiled floor corner where a cross spacer sits in the mortar joint, to show it pulled free while the surrounding tiles stay in place.',
  find: {
    en: ['tile spacer pulled from mortar', 'cross spacer pried out of tile joint', 'remove tile spacer from mortar', 'tile laying spacer tick pulled out', 'mortar joint spacer flicks free', 'tile grout spacer popped out'],
    zh: ['从砂浆中拔出瓷砖十字卡', '瓷砖定位十字卡取出', '拔出瓷砖缝十字卡', '瓷砖找平卡子弹出', '泥浆缝中的十字卡', '铺砖定位卡取掉'],
  },
  events: ['pickup.item'],
  timing: 'once',
  duration: DURATION,
  extent: 1.64,
  extentMax: 2.1,
  kind: 'debris',
  objects: ['tiles'],
  params: {
    tileGap: { default: 0.062, min: 0.04, max: 0.09, about: 'Half-width of the mortar joint as a share of the tile patch half-width.' },
    spacerSize: { default: 0.36, min: 0.26, max: 0.46, about: 'Half-length of one arm of the cross spacer in world units.' },
    socket: { default: 1, min: 0.75, max: 1.35, about: 'Size of the empty cross socket left in the mortar relative to the spacer.' },
    reach: { default: 1, min: 0.7, max: 1.35, about: 'How far the spacer is pulled away, scaling its outward launch speed.' },
    toss: { default: 1, min: 0.7, max: 1.35, about: 'Height of the spacer arc up out of the joint.' },
    spin: { default: 5.4, min: 2, max: 9.5, about: 'Tumbling spin of the pulled spacer in radians per second.' },
    crumbs: { default: 24, min: 8, max: 40, about: 'Number of mortar crumbs knocked loose when the spacer snaps free.' },
    crumbSize: { default: 0.06, min: 0.045, max: 0.08, about: 'Half-size of the largest mortar crumb in world units.' },
    dust: { default: 10, min: 4, max: 22, about: 'Number of dust puffs lifting from the joint.' },
  },
  variants: {
    highFlick: {
      about: 'A brisk hard pull flicks the spacer high across the tiles in a fast tumble.',
      colors: ['#ffb347', '#5a2d1c', '#ffe7b8'],
      speed: 1.06,
      params: { reach: 1.28, toss: 1.32, spin: 8.8, spacerSize: 0.4, socket: 1.1, crumbs: 30, dust: 16 },
    },
    slowPry: {
      about: 'A careful low pull eases the cross spacer loose with a slow turn and a thin puff of dust.',
      colors: ['#aebccb', '#3d4a58', '#eef7ff'],
      speed: 0.88,
      params: { reach: 0.78, toss: 0.72, spin: 2.3, socket: 0.82, crumbs: 9, dust: 5 },
    },
    crumbly: {
      about: 'Dry brittle mortar crumbles into a thick shower of crumbs and dust as the spacer comes free.',
      colors: ['#d8c48f', '#6e5a3c', '#fff4cd'],
      params: { crumbs: 40, crumbSize: 0.08, dust: 22, socket: 1.28, spacerSize: 0.33, spin: 4.6 },
    },
  },
  build(fx) {
    assemble(fx, false);
  },
  reduced(fx) {
    assemble(fx, true);
  },
});
